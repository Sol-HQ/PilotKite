/**
 * Callsign + password accounts for the shared leaderboard.
 * The browser only has the publishable key. Passwords are checked in the database
 * and never stored here. Session tokens live in localStorage.
 */

const SUPABASE_URL = 'https://lycqqbontfaidvpobkou.supabase.co';
const SUPABASE_KEY = 'sb_publishable_2RCXL4WpNOGawZYJIbZLXA_bqPCTxlF';
const TOKEN_KEY = 'aero_breeze_auth_token_v1';

export interface PilotSession {
  token: string;
  accountId: string;
  callsign: string;
  highScore: number;
  bestCombo: number;
  bestComboMultiplier: number;
  bestFlightTimeSec: number;
  totalFlights: number;
  totalTricks: number;
  totalGates: number;
  totalLandings: number;
  totalCrashes: number;
}

export interface RemoteBoardEntry {
  accountId: string;
  callsign: string;
  highScore: number;
  bestCombo: number;
  bestComboMultiplier: number;
  bestFlightTimeSec: number;
  totalFlights: number;
  totalTricks: number;
}

export type AuthResult<T> = { ok: true; data: T } | { ok: false; message: string };

interface ScorePayload {
  highScore: number;
  bestCombo: number;
  bestComboMultiplier: number;
  bestFlightTimeSec: number;
  totalFlights: number;
  totalTricks: number;
  totalGates: number;
  totalLandings: number;
  totalCrashes: number;
}

function num(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

function readSession(raw: unknown, token: string): PilotSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const accountId = typeof row.account_id === 'string' ? row.account_id : '';
  const callsign = typeof row.callsign === 'string' ? row.callsign : '';
  const sessionToken = typeof row.token === 'string' && row.token ? row.token : token;
  if (!accountId || !callsign || !sessionToken) return null;
  return {
    token: sessionToken,
    accountId,
    callsign,
    highScore: num(row.high_score),
    bestCombo: num(row.best_combo),
    bestComboMultiplier: num(row.best_combo_multiplier, 1),
    bestFlightTimeSec: num(row.best_flight_time_sec),
    totalFlights: num(row.total_flights),
    totalTricks: num(row.total_tricks),
    totalGates: num(row.total_gates),
    totalLandings: num(row.total_landings),
    totalCrashes: num(row.total_crashes),
  };
}

async function rpc(name: string, body: Record<string, unknown>): Promise<AuthResult<unknown>> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        parsed = null;
      }
    }
    if (!res.ok) {
      const message =
        parsed && typeof parsed === 'object' && typeof (parsed as { message?: unknown }).message === 'string'
          ? (parsed as { message: string }).message
          : 'Could not reach the score server. Try again.';
      return { ok: false, message };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, message: 'Could not reach the score server. Try again.' };
  }
}

export function readSavedToken(): string | null {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    return token && token.length >= 32 ? token : null;
  } catch {
    return null;
  }
}

export function saveToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Private browsing can block storage; the session still works until reload.
  }
}

export function clearSavedToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export async function createPilotAccount(callsign: string, password: string): Promise<AuthResult<PilotSession>> {
  const result = await rpc('create_pilot_account', { p_callsign: callsign, p_password: password });
  if (!result.ok) return result;
  const session = readSession(result.data, '');
  if (!session) return { ok: false, message: 'Could not create that account. Try again.' };
  saveToken(session.token);
  return { ok: true, data: session };
}

export async function signInPilot(callsign: string, password: string): Promise<AuthResult<PilotSession>> {
  const result = await rpc('sign_in_pilot', { p_callsign: callsign, p_password: password });
  if (!result.ok) return result;
  const session = readSession(result.data, '');
  if (!session) return { ok: false, message: 'Wrong callsign or password.' };
  saveToken(session.token);
  return { ok: true, data: session };
}

export async function restorePilotSession(token: string): Promise<AuthResult<PilotSession>> {
  const result = await rpc('restore_pilot_session', { p_token: token });
  if (!result.ok) return result;
  const session = readSession(result.data, token);
  if (!session) return { ok: false, message: 'Sign in again.' };
  return { ok: true, data: session };
}

export async function signOutPilot(token: string): Promise<void> {
  await rpc('sign_out_pilot', { p_token: token });
  clearSavedToken();
}

export async function submitPilotScore(token: string, stats: ScorePayload): Promise<AuthResult<PilotSession>> {
  const result = await rpc('submit_pilot_score', {
    p_token: token,
    p_high_score: Math.floor(stats.highScore),
    p_best_combo: Math.floor(stats.bestCombo),
    p_best_combo_multiplier: stats.bestComboMultiplier,
    p_best_flight_time_sec: stats.bestFlightTimeSec,
    p_total_flights: Math.floor(stats.totalFlights),
    p_total_tricks: Math.floor(stats.totalTricks),
    p_total_gates: Math.floor(stats.totalGates),
    p_total_landings: Math.floor(stats.totalLandings),
    p_total_crashes: Math.floor(stats.totalCrashes),
  });
  if (!result.ok) return result;
  const session = readSession(result.data, token);
  if (!session) return { ok: false, message: 'Could not save that score. Try again.' };
  return { ok: true, data: session };
}

export async function fetchLeaderboard(limit = 12): Promise<RemoteBoardEntry[] | null> {
  try {
    const params = new URLSearchParams({
      select: 'account_id,callsign,high_score,best_combo,best_combo_multiplier,best_flight_time_sec,total_flights,total_tricks',
      order: 'high_score.desc,best_combo.desc,best_flight_time_sec.desc',
      limit: String(limit),
    });
    const res = await fetch(`${SUPABASE_URL}/rest/v1/pilot_scores?${params.toString()}`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
      },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as unknown;
    if (!Array.isArray(rows)) return null;
    return rows
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const row = item as Record<string, unknown>;
        const accountId = typeof row.account_id === 'string' ? row.account_id : '';
        const callsign = typeof row.callsign === 'string' ? row.callsign : '';
        if (!accountId || !callsign) return null;
        return {
          accountId,
          callsign,
          highScore: num(row.high_score),
          bestCombo: num(row.best_combo),
          bestComboMultiplier: num(row.best_combo_multiplier, 1),
          bestFlightTimeSec: num(row.best_flight_time_sec),
          totalFlights: num(row.total_flights),
          totalTricks: num(row.total_tricks),
        };
      })
      .filter((row): row is RemoteBoardEntry => row !== null);
  } catch {
    return null;
  }
}
