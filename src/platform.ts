import { DEFAULT_MUSIC_SETTINGS, sanitizeMusicSettings, type MusicSettings } from './music';
import {
  DEFAULT_CONTROL_SETTINGS,
  type ControlSchemeId,
  type ControlSettings,
  type GameMode,
  type LevelId,
  type LineLengthId,
  type LineWeightId,
} from './types';

export interface PersistentData {
  bestScore: number;
  bestTimeSec: number;
  preferredMode: GameMode;
  preferredLine: LineWeightId;
  preferredLength: LineLengthId;
  preferredLevel: LevelId;
  progressiveStageIndex: number;
  progressiveHighestUnlocked: number;
  progressiveTourCompleted: boolean;
  muted: boolean;
  settings: ControlSettings;
  music: MusicSettings;
}

const DEFAULT_SAVE: PersistentData = {
  bestScore: 0,
  bestTimeSec: 0,
  preferredMode: 'regular',
  preferredLine: 'medium',
  preferredLength: 'standard',
  preferredLevel: 'summit',
  progressiveStageIndex: 0,
  progressiveHighestUnlocked: 0,
  progressiveTourCompleted: false,
  muted: false,
  settings: { ...DEFAULT_CONTROL_SETTINGS },
  music: { ...DEFAULT_MUSIC_SETTINGS },
};

const STORAGE_KEY = 'aero_breeze_records_v2';
const memoryFallback = new Map<string, string>();

function readFallback(): PersistentData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? memoryFallback.get(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<PersistentData>;
    return sanitizeSave(parsed);
  } catch {
    const raw = memoryFallback.get(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    try {
      return sanitizeSave(JSON.parse(raw) as Partial<PersistentData>);
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }
}

function writeFallback(data: PersistentData): void {
  const serialized = JSON.stringify(data);
  memoryFallback.set(STORAGE_KEY, serialized);
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Sandboxed iframe without localStorage access; memoryFallback retains session state
  }
}

function sanitizeSettings(raw: Partial<ControlSettings> | undefined): ControlSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CONTROL_SETTINGS };
  const validScheme: ControlSchemeId =
    raw.controlScheme === 'symmetric' ||
    raw.controlScheme === 'standard' ||
    raw.controlScheme === 'dualsense' ||
    raw.controlScheme === 'mouse'
      ? raw.controlScheme
      : DEFAULT_CONTROL_SETTINGS.controlScheme;
  return {
    steerSensitivity:
      Number.isFinite(raw.steerSensitivity)
        ? Math.min(2.0, Math.max(0.4, raw.steerSensitivity as number))
        : DEFAULT_CONTROL_SETTINGS.steerSensitivity,
    deadzone:
      Number.isFinite(raw.deadzone)
        ? Math.min(0.25, Math.max(0.0, raw.deadzone as number))
        : DEFAULT_CONTROL_SETTINGS.deadzone,
    invertPitch: Boolean(raw.invertPitch),
    bridlePresetDeg:
      Number.isFinite(raw.bridlePresetDeg)
        ? Math.min(44, Math.max(10, raw.bridlePresetDeg as number))
        : DEFAULT_CONTROL_SETTINGS.bridlePresetDeg,
    controlScheme: validScheme,
    practiceWindMph:
      Number.isFinite(raw.practiceWindMph)
        ? Math.min(25, Math.max(5, Math.round(raw.practiceWindMph as number)))
        : DEFAULT_CONTROL_SETTINGS.practiceWindMph,
  };
}

function sanitizeSave(raw: Partial<PersistentData> | null | undefined): PersistentData {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_SAVE);
  const validMode: GameMode =
    raw.preferredMode === 'progressive' || raw.preferredMode === 'regular'
      ? raw.preferredMode
      : DEFAULT_SAVE.preferredMode;
  const validLine: LineWeightId =
    raw.preferredLine === 'light' || raw.preferredLine === 'medium' || raw.preferredLine === 'heavy'
      ? raw.preferredLine
      : DEFAULT_SAVE.preferredLine;
  const validLength: LineLengthId =
    raw.preferredLength === 'short' || raw.preferredLength === 'standard' || raw.preferredLength === 'long'
      ? raw.preferredLength
      : DEFAULT_SAVE.preferredLength;
  const validLevel: LevelId =
    raw.preferredLevel === 'pass' || raw.preferredLevel === 'summit' || raw.preferredLevel === 'beach'
      ? raw.preferredLevel
      : DEFAULT_SAVE.preferredLevel;
  const highestUnlocked =
    Number.isFinite(raw.progressiveHighestUnlocked)
      ? Math.min(2, Math.max(0, Math.floor(raw.progressiveHighestUnlocked as number)))
      : 0;
  const stageIdx =
    Number.isFinite(raw.progressiveStageIndex)
      ? Math.min(highestUnlocked, Math.max(0, Math.floor(raw.progressiveStageIndex as number)))
      : 0;
  return {
    bestScore: Number.isFinite(raw.bestScore) && (raw.bestScore as number) >= 0 ? Math.floor(raw.bestScore as number) : 0,
    bestTimeSec: Number.isFinite(raw.bestTimeSec) && (raw.bestTimeSec as number) >= 0 ? (raw.bestTimeSec as number) : 0,
    preferredMode: validMode,
    preferredLine: validLine,
    preferredLength: validLength,
    preferredLevel: validLevel,
    progressiveStageIndex: stageIdx,
    progressiveHighestUnlocked: highestUnlocked,
    progressiveTourCompleted: Boolean(raw.progressiveTourCompleted),
    muted: Boolean(raw.muted),
    settings: sanitizeSettings(raw.settings),
    music: sanitizeMusicSettings(raw.music),
  };
}

export async function loadPersistentData(): Promise<PersistentData> {
  const storage = window.pillowfort?.storage;
  if (!storage) {
    return readFallback();
  }
  try {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 500));
    const raw = await Promise.race([storage.get<Partial<PersistentData>>(STORAGE_KEY, undefined), timeout]);
    return sanitizeSave(raw);
  } catch {
    return readFallback();
  }
}

export async function savePersistentData(data: PersistentData): Promise<void> {
  const clean = sanitizeSave(data);
  const storage = window.pillowfort?.storage;
  if (!storage) {
    writeFallback(clean);
    return;
  }
  try {
    await storage.set(STORAGE_KEY, clean);
  } catch {
    writeFallback(clean);
  }
}

export function registerAutoSave(getter: () => PersistentData): () => void {
  const storage = window.pillowfort?.storage;
  if (!storage?.onAutoSave) {
    return () => {};
  }
  return storage.onAutoSave(
    () => ({
      [STORAGE_KEY]: sanitizeSave(getter()),
    }),
    { intervalMs: 10000 }
  );
}

export function updateTouchGamepad(
  active: boolean,
  needsDrone: boolean,
  controlScheme: ControlSchemeId = 'standard'
): void {
  if (!window.pillowfort?.gamepad?.setControls) return;
  if (!active) {
    window.pillowfort?.gamepad?.setControls(null);
    return;
  }
  if (controlScheme === 'symmetric') {
    const controls: Record<string, unknown> = {
      dpad: 'arrows',
      x: { label: 'L Hand', key: 'S' },
      y: { label: 'Axel', key: 'Q' },
      a: { label: 'R Hand', key: 'Semicolon' },
      b: needsDrone ? { label: 'Drone', key: 'T' } : { label: 'Pull', key: 'Space' },
    };
    window.pillowfort?.gamepad?.setControls(controls);
    return;
  }
  const controls: Record<string, unknown> = {
    dpad: 'wasd',
    a: { label: 'Pull', key: 'Space' },
    b: { label: 'Pop', key: 'F' },
    y: { label: 'Sprint', key: 'Shift' },
    x: needsDrone ? { label: 'Drone', key: 'T' } : { label: 'Reset', key: 'R' },
  };
  window.pillowfort?.gamepad?.setControls(controls);
}
