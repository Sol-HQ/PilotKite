/**
 * Modular Pilot Profile & Score Persistence Service.
 *
 * Stores non-PII in-game Pilot Callsigns, personal bests, combo records,
 * flight stats, and a local leaderboard.
 *
 * Architecture note for Supabase migration:
 *   Implement the `ProfileStoreBackend` interface (e.g. `SupabaseProfileBackend`)
 *   and pass it to `new ProfileService(backend)` to seamlessly swap local storage
 *   for a remote Supabase Postgres table without touching game or UI code.
 */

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

export class ProfileService {
  private backend: ProfileStoreBackend;
  private data: ProfileStoreData = { schemaVersion: 1, activePilotId: null, profiles: [] };
  private initialized = false;

  constructor(backend: ProfileStoreBackend = new LocalProfileBackend()) {
    this.backend = backend;
  }

  public async init(legacyBestScore = 0, legacyBestTimeSec = 0): Promise<PilotProfile> {
    this.data = await this.backend.load();
    this.initialized = true;

    // Ensure at least one default pilot exists so players can launch immediately
    if (this.data.profiles.length === 0) {
      const guest = this.createProfileInternal('SkyPilot');
      if (legacyBestScore > 0) guest.stats.highScore = Math.floor(legacyBestScore);
      if (legacyBestTimeSec > 0) guest.stats.bestFlightTimeSec = legacyBestTimeSec;
      this.data.activePilotId = guest.id;
      await this.persist();
    } else if (!this.data.activePilotId) {
      this.data.activePilotId = this.data.profiles[0].id;
      await this.persist();
    }

    return this.getActivePilot();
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

  public getLeaderboard(limit = 10): LeaderboardEntry[] {
    const activeId = this.data.activePilotId;
    return [...this.data.profiles]
      .sort((a, b) => {
        if (b.stats.highScore !== a.stats.highScore) return b.stats.highScore - a.stats.highScore;
        if (b.stats.bestCombo !== a.stats.bestCombo) return b.stats.bestCombo - a.stats.bestCombo;
        return b.stats.bestFlightTimeSec - a.stats.bestFlightTimeSec;
      })
      .slice(0, limit)
      .map((p, idx) => ({
        rank: idx + 1,
        id: p.id,
        callsign: p.callsign,
        highScore: p.stats.highScore,
        bestCombo: p.stats.bestCombo,
        bestComboMultiplier: p.stats.bestComboMultiplier,
        bestFlightTimeSec: p.stats.bestFlightTimeSec,
        totalFlights: p.stats.totalFlights,
        totalTricks: p.stats.totalTricks,
        isCurrent: p.id === activeId,
      }));
  }

  /**
   * Signs in as an existing callsign (case-insensitive) or creates a new Pilot Profile.
   * Strictly non-PII (callsign/nickname only).
   */
  public async signInOrCreate(rawCallsign: string): Promise<{ pilot: PilotProfile; created: boolean } | null> {
    const clean = sanitizeCallsign(rawCallsign);
    if (clean.length < 2) return null;

    const existing = this.data.profiles.find(
      (p) => p.callsign.toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      this.data.activePilotId = existing.id;
      existing.stats.lastPlayedAt = new Date().toISOString();
      await this.persist();
      return { pilot: existing, created: false };
    }

    const created = this.createProfileInternal(clean);
    this.data.activePilotId = created.id;
    await this.persist();
    return { pilot: created, created: true };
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
    return { pilot, isNewBest };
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
