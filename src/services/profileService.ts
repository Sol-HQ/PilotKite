/**
 * Pilot profiles and the shared leaderboard.
 *
 * A callsign is only protected once the player creates a password. Until then,
 * scores stay on this device. Signed-in scores are published to the shared board,
 * and a lower score cannot replace a higher one.
 */

import {
  clearSavedToken,
  createPilotAccount,
  fetchLeaderboard,
  readSavedToken,
  restorePilotSession,
  signInPilot,
  signOutPilot,
  submitPilotScore,
  type PilotSession,
} from './pilotAuth';

export interface PilotStats {
  highScore: number;
  bestCombo: number;
  bestComboMultiplier: number;
  bestFlightTimeSec: number;
  totalFlights: number;
  totalTricks: number;
  totalGates: number;
  totalLandings: number;
  totalCrashes: number;
  lastPlayedAt: string;
}

export interface PilotProfile {
  id: string;
  callsign: string;
  createdAt: string;
  stats: PilotStats;
}

export interface FlightRunSnapshot {
  score: number;
  bestCombo: number;
  bestComboMultiplier: number;
  flightTimeSec: number;
  tricksCount: number;
  gatesCleared: number;
  landingsCount: number;
  crashesCount: number;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  callsign: string;
  highScore: number;
  bestCombo: number;
  bestComboMultiplier: number;
  bestFlightTimeSec: number;
  totalFlights: number;
  totalTricks: number;
  isCurrent: boolean;
}

export interface ProfileStoreData {
  schemaVersion: number;
  activePilotId: string | null;
  profiles: PilotProfile[];
}

export interface ProfileStoreBackend {
  load(): Promise<ProfileStoreData>;
  save(data: ProfileStoreData): Promise<void>;
}

const PROFILES_STORAGE_KEY = 'aero_breeze_pilot_profiles_v1';
const memoryFallback = new Map<string, string>();

export function createDefaultStats(): PilotStats {
  return {
    highScore: 0,
    bestCombo: 0,
    bestComboMultiplier: 1.0,
    bestFlightTimeSec: 0,
    totalFlights: 0,
    totalTricks: 0,
    totalGates: 0,
    totalLandings: 0,
    totalCrashes: 0,
    lastPlayedAt: new Date().toISOString(),
  };
}

export function sanitizeCallsign(raw: string): string {
  // Keep printable alphanumeric, spaces, hyphens, and underscores; collapse spaces; cap length
  const cleaned = raw
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  return cleaned;
}

function makePilotId(callsign: string): string {
  const slug = callsign
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'pilot';
  return `pilot_${slug}_${Date.now().toString(36).slice(-4)}`;
}

function sanitizeStats(raw: Partial<PilotStats> | undefined): PilotStats {
  const base = createDefaultStats();
  if (!raw || typeof raw !== 'object') return base;
  return {
    highScore: Number.isFinite(raw.highScore) && (raw.highScore as number) >= 0 ? Math.floor(raw.highScore as number) : 0,
    bestCombo: Number.isFinite(raw.bestCombo) && (raw.bestCombo as number) >= 0 ? Math.floor(raw.bestCombo as number) : 0,
    bestComboMultiplier:
      Number.isFinite(raw.bestComboMultiplier) && (raw.bestComboMultiplier as number) >= 1
        ? Math.min(3.0, Math.round((raw.bestComboMultiplier as number) * 10) / 10)
        : 1.0,
    bestFlightTimeSec:
      Number.isFinite(raw.bestFlightTimeSec) && (raw.bestFlightTimeSec as number) >= 0
        ? (raw.bestFlightTimeSec as number)
        : 0,
    totalFlights: Number.isFinite(raw.totalFlights) && (raw.totalFlights as number) >= 0 ? Math.floor(raw.totalFlights as number) : 0,
    totalTricks: Number.isFinite(raw.totalTricks) && (raw.totalTricks as number) >= 0 ? Math.floor(raw.totalTricks as number) : 0,
    totalGates: Number.isFinite(raw.totalGates) && (raw.totalGates as number) >= 0 ? Math.floor(raw.totalGates as number) : 0,
    totalLandings: Number.isFinite(raw.totalLandings) && (raw.totalLandings as number) >= 0 ? Math.floor(raw.totalLandings as number) : 0,
    totalCrashes: Number.isFinite(raw.totalCrashes) && (raw.totalCrashes as number) >= 0 ? Math.floor(raw.totalCrashes as number) : 0,
    lastPlayedAt: typeof raw.lastPlayedAt === 'string' && raw.lastPlayedAt ? raw.lastPlayedAt : base.lastPlayedAt,
  };
}

function sanitizeStoreData(raw: Partial<ProfileStoreData> | null | undefined): ProfileStoreData {
  if (!raw || typeof raw !== 'object') {
    return { schemaVersion: 1, activePilotId: null, profiles: [] };
  }
  const seenIds = new Set<string>();
  const profiles: PilotProfile[] = [];
  if (Array.isArray(raw.profiles)) {
    for (const item of raw.profiles) {
      if (!item || typeof item !== 'object') continue;
      const callsign = sanitizeCallsign(typeof item.callsign === 'string' ? item.callsign : '');
      if (!callsign) continue;
      const id = typeof item.id === 'string' && item.id && !seenIds.has(item.id) ? item.id : makePilotId(callsign);
      seenIds.add(id);
      profiles.push({
        id,
        callsign,
        createdAt: typeof item.createdAt === 'string' && item.createdAt ? item.createdAt : new Date().toISOString(),
        stats: sanitizeStats(item.stats),
      });
    }
  }
  const activePilotId =
    typeof raw.activePilotId === 'string' && profiles.some((p) => p.id === raw.activePilotId)
      ? raw.activePilotId
      : profiles[0]?.id ?? null;

  return {
    schemaVersion: 1,
    activePilotId,
    profiles,
  };
}

/**
 * Default Local Storage + Pillowfort Bridge backend.
 * Works both inside sandboxed iframes (via window.pillowfort.storage / memory fallback)
 * and standalone web deployments (via window.localStorage).
 */
export class LocalProfileBackend implements ProfileStoreBackend {
  async load(): Promise<ProfileStoreData> {
    const pfStorage = window.pillowfort?.storage;
    if (pfStorage) {
      try {
        const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 450));
        const raw = await Promise.race([
          pfStorage.get<Partial<ProfileStoreData>>(PROFILES_STORAGE_KEY, undefined),
          timeout,
        ]);
        if (raw) {
          return sanitizeStoreData(raw);
        }
      } catch {
        // Fall through to localStorage / memory fallback
      }
    }

    try {
      const text = window.localStorage.getItem(PROFILES_STORAGE_KEY) ?? memoryFallback.get(PROFILES_STORAGE_KEY);
      if (text) {
        return sanitizeStoreData(JSON.parse(text) as Partial<ProfileStoreData>);
      }
    } catch {
      const text = memoryFallback.get(PROFILES_STORAGE_KEY);
      if (text) {
        try {
          return sanitizeStoreData(JSON.parse(text) as Partial<ProfileStoreData>);
        } catch {
          // Ignore malformed fallback
        }
      }
    }
    return { schemaVersion: 1, activePilotId: null, profiles: [] };
  }

  async save(data: ProfileStoreData): Promise<void> {
    const clean = sanitizeStoreData(data);
    const serialized = JSON.stringify(clean);
    memoryFallback.set(PROFILES_STORAGE_KEY, serialized);

    try {
      window.localStorage.setItem(PROFILES_STORAGE_KEY, serialized);
    } catch {
      // Sandboxed iframe without localStorage; handled by pillowfort.storage / memoryFallback
    }

    const pfStorage = window.pillowfort?.storage;
    if (pfStorage) {
      try {
        await pfStorage.set(PROFILES_STORAGE_KEY, clean);
      } catch {
        // Ignore host storage write errors when local fallback succeeded
      }
    }
  }
}

const LOCAL_GUEST_ID = 'local-guest';

export interface AccountResult {
  ok: true;
  pilot: PilotProfile;
  created: boolean;
}

export interface AccountFailure {
  ok: false;
  message: string;
}

export class ProfileService {
  private backend: ProfileStoreBackend;
  private data: ProfileStoreData = { schemaVersion: 1, activePilotId: null, profiles: [] };
  private initialized = false;
  private sessionToken: string | null = null;
  private remoteBoard: LeaderboardEntry[] = [];
  private boardOffline = false;
  private authNotice = '';
  private pushTimer = 0;
  private pushChain: Promise<void> = Promise.resolve();

  constructor(backend: ProfileStoreBackend = new LocalProfileBackend()) {
    this.backend = backend;
  }

  public async init(legacyBestScore = 0, legacyBestTimeSec = 0): Promise<PilotProfile> {
    this.data = await this.backend.load();
    this.initialized = true;

    if (this.data.profiles.length === 0) {
      const guest = this.ensureLocalGuest();
      if (legacyBestScore > 0) guest.stats.highScore = Math.floor(legacyBestScore);
      if (legacyBestTimeSec > 0) guest.stats.bestFlightTimeSec = legacyBestTimeSec;
      this.data.activePilotId = guest.id;
    } else if (!this.data.activePilotId) {
      this.data.activePilotId = this.data.profiles[0].id;
    }

    const savedToken = readSavedToken();
    if (savedToken) {
      const restored = await restorePilotSession(savedToken);
      if (restored.ok) {
        this.sessionToken = restored.data.token;
        this.adoptSession(restored.data, 'replace');
      } else {
        clearSavedToken();
        this.sessionToken = null;
      }
    }

    await this.persist();
    await this.refreshLeaderboard();
    return this.getActivePilot();
  }

  public isSignedIn(): boolean {
    return this.sessionToken !== null;
  }

  public consumeAuthNotice(): string {
    const notice = this.authNotice;
    this.authNotice = '';
    return notice;
  }

  public isLeaderboardOffline(): boolean {
    return this.boardOffline && this.remoteBoard.length === 0;
  }

  public getStoreSnapshot(): ProfileStoreData {
    return sanitizeStoreData(this.data);
  }

  public getActivePilot(): PilotProfile {
    const found = this.data.profiles.find((p) => p.id === this.data.activePilotId);
    if (found) return found;
    if (this.data.profiles.length > 0) {
      this.data.activePilotId = this.data.profiles[0].id;
      return this.data.profiles[0];
    }
    const created = this.createProfileInternal('SkyPilot');
    this.data.activePilotId = created.id;
    return created;
  }

  public getProfiles(): PilotProfile[] {
    return [...this.data.profiles];
  }

  public getLeaderboard(limit = 12): LeaderboardEntry[] {
    const activeId = this.sessionToken ? this.data.activePilotId : null;
    return this.remoteBoard.slice(0, limit).map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
      isCurrent: entry.id === activeId,
    }));
  }

  public async refreshLeaderboard(): Promise<void> {
    const rows = await fetchLeaderboard(12);
    if (!rows) {
      this.boardOffline = this.remoteBoard.length === 0;
      return;
    }
    this.boardOffline = false;
    const activeId = this.sessionToken ? this.data.activePilotId : null;
    this.remoteBoard = rows.map((row, idx) => ({
      rank: idx + 1,
      id: row.accountId,
      callsign: row.callsign,
      highScore: row.highScore,
      bestCombo: row.bestCombo,
      bestComboMultiplier: row.bestComboMultiplier,
      bestFlightTimeSec: row.bestFlightTimeSec,
      totalFlights: row.totalFlights,
      totalTricks: row.totalTricks,
      isCurrent: row.accountId === activeId,
    }));
    if (this.sessionToken && activeId) {
      const mine = this.remoteBoard.find((entry) => entry.id === activeId);
      const pilot = this.data.profiles.find((profile) => profile.id === activeId);
      if (mine && pilot) {
        this.mergeStats(pilot.stats, {
          highScore: mine.highScore,
          bestCombo: mine.bestCombo,
          bestComboMultiplier: mine.bestComboMultiplier,
          bestFlightTimeSec: mine.bestFlightTimeSec,
          totalFlights: mine.totalFlights,
          totalTricks: mine.totalTricks,
          totalGates: pilot.stats.totalGates,
          totalLandings: pilot.stats.totalLandings,
          totalCrashes: pilot.stats.totalCrashes,
          lastPlayedAt: pilot.stats.lastPlayedAt,
        });
      }
    }
  }

  public async createAccount(rawCallsign: string, password: string): Promise<AccountResult | AccountFailure> {
    const clean = sanitizeCallsign(rawCallsign);
    if (clean.length < 2) return { ok: false, message: 'Callsign must be at least 2 characters.' };
    if (password.length < 8 || password.length > 72) {
      return { ok: false, message: 'Password must be 8 to 72 characters.' };
    }
    const guestStats = this.sessionToken ? null : { ...this.getActivePilot().stats };
    const created = await createPilotAccount(clean, password);
    if (!created.ok) return created;
    this.sessionToken = created.data.token;
    this.adoptSession(created.data, 'replace');
    if (guestStats && this.statsWorthPublishing(guestStats)) {
      const pilot = this.getActivePilot();
      this.mergeStats(pilot.stats, guestStats);
      await this.pushNow();
    }
    await this.persist();
    await this.refreshLeaderboard();
    return { ok: true, pilot: this.getActivePilot(), created: true };
  }

  public async signInAccount(rawCallsign: string, password: string): Promise<AccountResult | AccountFailure> {
    const clean = sanitizeCallsign(rawCallsign);
    if (clean.length < 2) return { ok: false, message: 'Callsign must be at least 2 characters.' };
    if (!password) return { ok: false, message: 'Wrong callsign or password.' };
    const signedIn = await signInPilot(clean, password);
    if (!signedIn.ok) return signedIn;
    this.sessionToken = signedIn.data.token;
    this.adoptSession(signedIn.data, 'replace');
    await this.persist();
    await this.refreshLeaderboard();
    return { ok: true, pilot: this.getActivePilot(), created: false };
  }

  public async signOutAccount(): Promise<void> {
    const token = this.sessionToken;
    this.sessionToken = null;
    if (this.pushTimer) {
      window.clearTimeout(this.pushTimer);
      this.pushTimer = 0;
    }
    if (token) await signOutPilot(token);
    else clearSavedToken();
    const guest = this.ensureLocalGuest();
    guest.callsign = 'SkyPilot';
    guest.stats = createDefaultStats();
    this.data.activePilotId = guest.id;
    await this.persist();
    await this.refreshLeaderboard();
  }

  public async selectPilot(pilotId: string): Promise<PilotProfile | null> {
    const found = this.data.profiles.find((p) => p.id === pilotId);
    if (!found) return null;
    this.data.activePilotId = found.id;
    found.stats.lastPlayedAt = new Date().toISOString();
    await this.persist();
    return found;
  }

  public async deletePilot(pilotId: string): Promise<PilotProfile> {
    if (this.data.profiles.length <= 1) {
      // Keep at least one profile; reset its stats if deleted
      const only = this.getActivePilot();
      only.stats = createDefaultStats();
      await this.persist();
      return only;
    }
    this.data.profiles = this.data.profiles.filter((p) => p.id !== pilotId);
    if (this.data.activePilotId === pilotId) {
      this.data.activePilotId = this.data.profiles[0]?.id ?? null;
    }
    await this.persist();
    return this.getActivePilot();
  }

  /**
   * Updates personal bests mid-flight (non-destructive; does not increment totalFlights).
   */
  public async syncLiveRecords(run: FlightRunSnapshot): Promise<boolean> {
    const pilot = this.getActivePilot();
    const score = Math.max(0, Math.floor(run.score));
    let isNewBest = false;

    if (score > pilot.stats.highScore) {
      pilot.stats.highScore = score;
      isNewBest = true;
    }
    if (run.bestCombo > pilot.stats.bestCombo) {
      pilot.stats.bestCombo = Math.floor(run.bestCombo);
    }
    if (run.bestComboMultiplier > pilot.stats.bestComboMultiplier) {
      pilot.stats.bestComboMultiplier = Math.round(run.bestComboMultiplier * 10) / 10;
    }
    if (run.flightTimeSec > pilot.stats.bestFlightTimeSec) {
      pilot.stats.bestFlightTimeSec = run.flightTimeSec;
    }
    pilot.stats.lastPlayedAt = new Date().toISOString();

    if (this.initialized) {
      await this.persist();
    }
    if (this.sessionToken) {
      if (isNewBest) this.enqueuePush(true);
      else this.enqueuePush(false);
    }
    return isNewBest;
  }

  /**
   * Commits a completed flight run to the active pilot's cumulative stats and high scores.
   */
  public async recordCompletedRun(run: FlightRunSnapshot): Promise<{ pilot: PilotProfile; isNewBest: boolean }> {
    const pilot = this.getActivePilot();
    const score = Math.max(0, Math.floor(run.score));
    const isNewBest = score > pilot.stats.highScore && score > 0;

    if (score > pilot.stats.highScore) {
      pilot.stats.highScore = score;
    }
    if (run.bestCombo > pilot.stats.bestCombo) {
      pilot.stats.bestCombo = Math.floor(run.bestCombo);
    }
    if (run.bestComboMultiplier > pilot.stats.bestComboMultiplier) {
      pilot.stats.bestComboMultiplier = Math.round(run.bestComboMultiplier * 10) / 10;
    }
    if (run.flightTimeSec > pilot.stats.bestFlightTimeSec) {
      pilot.stats.bestFlightTimeSec = run.flightTimeSec;
    }

    if (run.flightTimeSec >= 1.0 || score > 0) {
      pilot.stats.totalFlights += 1;
      pilot.stats.totalTricks += Math.max(0, Math.floor(run.tricksCount));
      pilot.stats.totalGates += Math.max(0, Math.floor(run.gatesCleared));
      pilot.stats.totalLandings += Math.max(0, Math.floor(run.landingsCount));
      pilot.stats.totalCrashes += Math.max(0, Math.floor(run.crashesCount));
    }
    pilot.stats.lastPlayedAt = new Date().toISOString();

    if (this.initialized) {
      await this.persist();
    }
    if (this.sessionToken) this.enqueuePush(true);
    return { pilot, isNewBest };
  }

  private ensureLocalGuest(): PilotProfile {
    const existing = this.data.profiles.find((profile) => profile.id === LOCAL_GUEST_ID);
    if (existing) return existing;
    const now = new Date().toISOString();
    const guest: PilotProfile = {
      id: LOCAL_GUEST_ID,
      callsign: 'SkyPilot',
      createdAt: now,
      stats: createDefaultStats(),
    };
    this.data.profiles.push(guest);
    return guest;
  }

  private adoptSession(session: PilotSession, mode: 'replace'): void {
    let pilot = this.data.profiles.find((profile) => profile.id === session.accountId);
    if (!pilot) {
      pilot = {
        id: session.accountId,
        callsign: session.callsign,
        createdAt: new Date().toISOString(),
        stats: createDefaultStats(),
      };
      this.data.profiles.push(pilot);
    }
    pilot.callsign = session.callsign;
    if (mode === 'replace') {
      pilot.stats = this.statsFromSession(session);
    }
    this.data.activePilotId = pilot.id;
  }

  private statsFromSession(session: PilotSession): PilotStats {
    return {
      highScore: Math.max(0, Math.floor(session.highScore)),
      bestCombo: Math.max(0, Math.floor(session.bestCombo)),
      bestComboMultiplier: Math.min(3, Math.max(1, Math.round(session.bestComboMultiplier * 10) / 10)),
      bestFlightTimeSec: Math.max(0, session.bestFlightTimeSec),
      totalFlights: Math.max(0, Math.floor(session.totalFlights)),
      totalTricks: Math.max(0, Math.floor(session.totalTricks)),
      totalGates: Math.max(0, Math.floor(session.totalGates)),
      totalLandings: Math.max(0, Math.floor(session.totalLandings)),
      totalCrashes: Math.max(0, Math.floor(session.totalCrashes)),
      lastPlayedAt: new Date().toISOString(),
    };
  }

  private mergeStats(target: PilotStats, incoming: PilotStats): void {
    target.highScore = Math.max(target.highScore, incoming.highScore);
    if (incoming.bestCombo > target.bestCombo) target.bestCombo = incoming.bestCombo;
    if (incoming.bestComboMultiplier > target.bestComboMultiplier) {
      target.bestComboMultiplier = incoming.bestComboMultiplier;
    }
    if (incoming.bestFlightTimeSec > target.bestFlightTimeSec) {
      target.bestFlightTimeSec = incoming.bestFlightTimeSec;
    }
    target.totalFlights = Math.max(target.totalFlights, incoming.totalFlights);
    target.totalTricks = Math.max(target.totalTricks, incoming.totalTricks);
    target.totalGates = Math.max(target.totalGates, incoming.totalGates);
    target.totalLandings = Math.max(target.totalLandings, incoming.totalLandings);
    target.totalCrashes = Math.max(target.totalCrashes, incoming.totalCrashes);
    target.lastPlayedAt = new Date().toISOString();
  }

  private statsWorthPublishing(stats: PilotStats): boolean {
    return (
      stats.highScore > 0 ||
      stats.bestCombo > 0 ||
      stats.bestFlightTimeSec > 0 ||
      stats.totalFlights > 0
    );
  }

  private enqueuePush(immediate: boolean): void {
    if (!this.sessionToken) return;
    if (this.pushTimer) {
      window.clearTimeout(this.pushTimer);
      this.pushTimer = 0;
    }
    if (immediate) {
      this.pushChain = this.pushChain.then(() => this.pushNow()).catch(() => undefined);
      return;
    }
    this.pushTimer = window.setTimeout(() => {
      this.pushTimer = 0;
      this.pushChain = this.pushChain.then(() => this.pushNow()).catch(() => undefined);
    }, 800);
  }

  private async pushNow(): Promise<void> {
    const token = this.sessionToken;
    if (!token) return;
    const pilot = this.getActivePilot();
    if (pilot.id === LOCAL_GUEST_ID) return;
    const result = await submitPilotScore(token, pilot.stats);
    if (!result.ok) {
      if (/sign in again/i.test(result.message)) {
        this.sessionToken = null;
        clearSavedToken();
        this.authNotice = 'Sign in again to save your score.';
      }
      return;
    }
    const current = this.data.profiles.find((profile) => profile.id === result.data.accountId);
    if (current) this.mergeStats(current.stats, this.statsFromSession(result.data));
  }

  private createProfileInternal(callsign: string): PilotProfile {
    const now = new Date().toISOString();
    const profile: PilotProfile = {
      id: makePilotId(callsign),
      callsign,
      createdAt: now,
      stats: createDefaultStats(),
    };
    this.data.profiles.push(profile);
    return profile;
  }

  private async persist(): Promise<void> {
    await this.backend.save(this.data);
  }
}

export const profileService = new ProfileService();
