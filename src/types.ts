export type LineWeightId = 'light' | 'medium' | 'heavy';
export type LineLengthId = 'short' | 'standard' | 'long';
export type LevelId = 'pass' | 'summit' | 'beach';
export type ControlSchemeId = 'standard' | 'symmetric' | 'dualsense' | 'mouse';
export type GameMode = 'regular' | 'progressive';
export type ProgressiveStageStatus = 'none' | 'active' | 'stage_complete' | 'tour_complete' | 'stage_failed';

export interface LevelSpec {
  id: LevelId;
  name: string;
  badge: string;
  windRangeLabel: string;
  windMinMph: number;
  windMaxMph: number;
  description: string;
}

export const LEVEL_SPECS: Record<LevelId, LevelSpec> = {
  summit: {
    id: 'summit',
    name: 'Summit Practice',
    badge: 'Level 1 • Wide Alpine Ridge',
    windRangeLabel: 'Light 6–9 mph (or Custom)',
    windMinMph: 6,
    windMaxMph: 9,
    description: 'Expansive mountaintop meadow with a clear launch zone and perimeter pines, boulders, and trail markers.',
  },
  pass: {
    id: 'pass',
    name: 'Mountain Pass',
    badge: 'Level 2 • Gusts & Hazards',
    windRangeLabel: 'Moderate 9–13 mph',
    windMinMph: 9,
    windMaxMph: 13,
    description: 'Alpine canyon with moderate wind, gust tunnels, soaring birds, rock pillars, fallen logs, and dense pines.',
  },
  beach: {
    id: 'beach',
    name: 'Exotic Beach',
    badge: 'Level 3 • Coastal Wind',
    windRangeLabel: 'Heavier 14–19 mph',
    windMinMph: 14,
    windMaxMph: 19,
    description: 'Golden tropical shoreline with heavier onshore wind, swaying palms, lifeguard towers, umbrellas, driftwood, and beachgoers.',
  },
};

export interface ProgressiveStageSpec {
  stageNumber: 1 | 2 | 3;
  levelId: LevelId;
  name: string;
  shortName: string;
  windLabel: string;
  windMinMph: number;
  windMaxMph: number;
  targetScore: number;
  timeLimitSec: number;
  recommendedLine: LineWeightId;
  recommendedBridleDeg: number;
  description: string;
}

export const PROGRESSIVE_STAGES: ProgressiveStageSpec[] = [
  {
    stageNumber: 1,
    levelId: 'summit',
    name: 'Stage 1: Summit Practice',
    shortName: 'Summit Practice',
    windLabel: 'Light 6–10 mph',
    windMinMph: 6,
    windMaxMph: 10,
    targetScore: 14000,
    timeLimitSec: 210,
    recommendedLine: 'light',
    recommendedBridleDeg: 28,
    description: 'Light summit breeze. Work the center wind window, chain precision rings, Golden Birds & tricks for 14,000 pts in 3:30.',
  },
  {
    stageNumber: 2,
    levelId: 'pass',
    name: 'Stage 2: Mountain Pass',
    shortName: 'Mountain Pass',
    windLabel: 'Moderate 10–15 mph',
    windMinMph: 10,
    windMaxMph: 15,
    targetScore: 24000,
    timeLimitSec: 240,
    recommendedLine: 'medium',
    recommendedBridleDeg: 24,
    description: 'Gusty canyon pass & central hazards. Match line weight, carve the power zone & score 24,000 pts in 4:00 cleanly.',
  },
  {
    stageNumber: 3,
    levelId: 'beach',
    name: 'Stage 3: Exotic Beach',
    shortName: 'Exotic Beach',
    windLabel: 'Heavier 15–22 mph',
    windMinMph: 15,
    windMaxMph: 22,
    targetScore: 36000,
    timeLimitSec: 270,
    recommendedLine: 'heavy',
    recommendedBridleDeg: 18,
    description: 'Heavy onshore coastal wind & surges. Master center-window precision, Golden Birds & high-combo tricks for 36,000 pts in 4:30.',
  },
];

export interface LineWindAdvice {
  status: 'optimal' | 'workable' | 'heavy_drag' | 'snap_risk';
  badge: string;
  message: string;
  recommendedLine: LineWeightId;
}

export function evaluateLineWindMatch(
  windMinMph: number,
  windMaxMph: number,
  lineWeight: LineWeightId
): LineWindAdvice {
  const avgWind = (windMinMph + windMaxMph) * 0.5;
  const recommendedLine: LineWeightId = avgWind <= 9.5 ? 'light' : avgWind <= 14.5 ? 'medium' : 'heavy';

  if (avgWind <= 9.5) {
    if (lineWeight === 'light') {
      return {
        status: 'optimal',
        badge: 'Optimal Match',
        message: `Light 50 lb glides effortlessly in ${windMinMph}–${windMaxMph} mph air with crisp steering and zero sag.`,
        recommendedLine,
      };
    }
    if (lineWeight === 'medium') {
      return {
        status: 'workable',
        badge: 'Slightly Heavy',
        message: `Medium 90 lb flies steadily in ${windMinMph}–${windMaxMph} mph wind, though Light 50 lb is livelier.`,
        recommendedLine,
      };
    }
    return {
      status: 'heavy_drag',
      badge: 'Heavy & Draggy',
      message: `Heavy 150 lb sags and turns sluggishly in light ${windMinMph}–${windMaxMph} mph wind — try Light 50 lb!`,
      recommendedLine,
    };
  }

  if (avgWind <= 14.5) {
    if (lineWeight === 'medium') {
      return {
        status: 'optimal',
        badge: 'Optimal Match',
        message: `Medium 90 lb balances crisp control with gust protection for ${windMinMph}–${windMaxMph} mph wind.`,
        recommendedLine,
      };
    }
    if (lineWeight === 'light') {
      return {
        status: 'snap_risk',
        badge: 'Snap Risk in Gusts',
        message: `Light 50 lb is razor-fast but risks snapping in ${windMinMph}–${windMaxMph} mph gusts — Medium 90 lb is safer.`,
        recommendedLine,
      };
    }
    return {
      status: 'workable',
      badge: 'Safe / Heavier',
      message: `Heavy 150 lb won't snap here, though it feels slightly draggier in lulls than Medium 90 lb.`,
      recommendedLine,
    };
  }

  // Heavier wind (> 14.5 mph)
  if (lineWeight === 'heavy') {
    return {
      status: 'optimal',
      badge: 'Optimal Match',
      message: `Heavy 150 lb tames ${windMinMph}–${windMaxMph} mph coastal wind with rock-solid pull and reliable control.`,
      recommendedLine,
    };
  }
  if (lineWeight === 'medium') {
    return {
      status: 'workable',
      badge: 'High Load',
      message: `Medium 90 lb runs near its limit in ${windMinMph}–${windMaxMph} mph surges — watch power dives or use Heavy 150 lb.`,
      recommendedLine,
    };
  }
  return {
    status: 'snap_risk',
    badge: 'High Snap Risk',
    message: `Light 50 lb will snap quickly in heavier ${windMinMph}–${windMaxMph} mph wind — switch to Heavy 150 lb!`,
    recommendedLine,
  };
}

export interface LineSpec {
  id: LineWeightId;
  name: string;
  weightLabel: string;
  maxTensionN: number;
  maxSafeWraps: number;
  dragCoeff: number;
  lightWindLiftBonus: number;
  sagFactor: number;
  colorHex: number;
  thickness: number;
  description: string;
}

export interface LineLengthSpec {
  id: LineLengthId;
  label: string;
  meters: number;
  badge: string;
  description: string;
}

export const LINE_LENGTH_SPECS: Record<LineLengthId, LineLengthSpec> = {
  short: {
    id: 'short',
    label: '15m Short',
    meters: 15,
    badge: 'Agile / Fast',
    description: 'Compact window with razor-sharp turns and crisp freestyle slack pops.',
  },
  standard: {
    id: 'standard',
    label: '25m Standard',
    meters: 25,
    badge: 'All-Around / Trick',
    description: 'Classic stunt-kite line set balancing trick slack, wind window, and pass soaring.',
  },
  long: {
    id: 'long',
    label: '35m Long',
    meters: 35,
    badge: 'Precision / Power',
    description: 'Wide sweeping mountain-pass window for precision passes and deep gust tunnels.',
  },
};

export const LINE_SPECS: Record<LineWeightId, LineSpec> = {
  light: {
    id: 'light',
    name: 'Light 50 lb',
    weightLabel: '50 lb • 68 N Max',
    maxTensionN: 68,
    maxSafeWraps: 5,
    dragCoeff: 0.007,
    lightWindLiftBonus: 1.3,
    sagFactor: 0.24,
    colorHex: 0x264854,
    thickness: 0.014,
    description: 'Featherweight Dyneema. Excels in light thermal lulls, but gusts or heavy wraps can snap it.',
  },
  medium: {
    id: 'medium',
    name: 'Medium 90 lb',
    weightLabel: '90 lb • 118 N Max',
    maxTensionN: 118,
    maxSafeWraps: 7,
    dragCoeff: 0.014,
    lightWindLiftBonus: 1.0,
    sagFactor: 0.46,
    colorHex: 0x2b241d,
    thickness: 0.019,
    description: 'Balanced Spectra braid. Crisp freestyle control with dependable strength in moderate gusts.',
  },
  heavy: {
    id: 'heavy',
    name: 'Heavy 150 lb',
    weightLabel: '150 lb • 185 N Max',
    maxTensionN: 185,
    maxSafeWraps: 9,
    dragCoeff: 0.025,
    lightWindLiftBonus: 0.78,
    sagFactor: 0.82,
    colorHex: 0x5c3924,
    thickness: 0.026,
    description: 'Gale-rated Dacron. Sags in calm lulls (gain ground!), yet holds firm in roaring gust tunnels.',
  },
};

export type GameScreen = 'title' | 'playing' | 'gameover';

export type KiteStatus = 'flying' | 'stalled' | 'landed' | 'crashed' | 'tangled' | 'rescuing' | 'snapped';

export type CrashAttitude = 'none' | 'nose-down' | 'wingtip' | 'tumbled';

export type WindZoneLabel = 'Power Zone' | 'Mid Window' | 'Window Edge' | 'Zenith';

export type KitingDiscipline = 'Precision' | 'Freestyle' | 'Power';

export type Vec3Tuple = [number, number, number];

export interface GustTunnel {
  id: number;
  name: string;
  center: Vec3Tuple;
  radius: number;
  length: number;
  speedBoost: number;
  turbulence: number;
  colorHex: number;
}

export interface WindGate {
  id: number;
  orderIndex: number;
  az: number;
  el: number;
  position: Vec3Tuple;
  radius: number;
  passed: boolean;
  clearedAt: number;
  points: number;
  hue: number;
  patternName: string;
}

export interface TreeHazard {
  id: number;
  position: Vec3Tuple;
  canopyCenter: Vec3Tuple;
  canopyRadius: number;
  height: number;
  scale: number;
}

export interface ButtressSpec {
  id: number;
  x: number;
  z: number;
  radius: number;
  height: number;
  rotY: number;
}

export interface BoulderSpec {
  id: number;
  x: number;
  z: number;
  radiusX: number;
  radiusY: number;
  radiusZ: number;
  rotY: number;
}

export interface RockPillarSpec {
  id: number;
  x: number;
  z: number;
  baseRadius: number;
  topRadius: number;
  height: number;
  rotY: number;
}

export interface FallenLogSpec {
  id: number;
  x: number;
  z: number;
  length: number;
  radius: number;
  rotY: number;
  isDriftwood?: boolean;
}

export interface SignpostSpec {
  id: number;
  x: number;
  z: number;
  height: number;
  rotY: number;
}

export interface LifeguardTowerSpec {
  id: number;
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

export interface TrickEvent {
  id: number;
  name: string;
  discipline: KitingDiscipline;
  basePoints: number;
  comboMultiplier: number;
  totalPoints: number;
}

export interface ControlSettings {
  steerSensitivity: number; // 0.4 .. 2.0
  deadzone: number;         // 0.0 .. 0.25
  invertPitch: boolean;
  bridlePresetDeg: number;  // 10 .. 44
  controlScheme: ControlSchemeId;
  practiceWindMph: number;  // 5 .. 25 mph steady wind on Summit Practice
}

export const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  steerSensitivity: 1.0,
  deadzone: 0.05,
  invertPitch: false,
  bridlePresetDeg: 24,
  controlScheme: 'standard',
  practiceWindMph: 12,
};

export interface TelemetryState {
  screen: GameScreen;
  gameMode: GameMode;
  levelId: LevelId;
  controlScheme: ControlSchemeId;
  progressiveStageIndex: number;
  progressiveHighestUnlocked: number;
  progressiveTourCompleted: boolean;
  progressiveStatus: ProgressiveStageStatus;
  stageTargetScore: number;
  stageTimeLimitSec: number;
  stageTimeRemainingSec: number;
  stageFailHint: string | null;
  lineWeightSagFactor: number;
  score: number;
  bestScore: number;
  flightTimeSec: number;
  bestTimeSec: number;
  windSpeed: number;
  windSpeedKts: number;
  windSpeedMph: number;
  apparentWindSpeed: number;
  apparentWindMph: number;
  windAzimuthDeg: number;
  windLabel: string;
  windZone: WindZoneLabel;
  windAlignment: number;
  windowAngleDeg: number;
  tensionN: number;
  leftTensionN: number;
  rightTensionN: number;
  maxTensionN: number;
  effectiveMaxTensionN: number;
  tensionRatio: number;
  bridlePitchDeg: number;
  aoaDeg: number;
  lineLengthId: LineLengthId;
  lineLengthM: number;
  actualDistM: number;
  slackAmount: number;
  lineTwistTurns: number;
  wrapCount: number;
  lineSnagged: boolean;
  leftLineSnagged: boolean;
  rightLineSnagged: boolean;
  snagSeverity: 'none' | 'foliage' | 'deep';
  snagObstacleLabel: string | null;
  snagFreeLengthM: number;
  snagWrapDeg: number;
  airspeed: number;
  airspeedKts: number;
  sinkRateMs: number;
  altitudeM: number;
  leftTear: number;
  rightTear: number;
  sparHealth: number;       // 0..1 carbon frame integrity
  kiteCondition: number;    // 0..1 combined sail & spar health
  leftLineHealth: number;   // 0..1 left line integrity (fray/wear)
  rightLineHealth: number;  // 0..1 right line integrity (fray/wear)
  axelState: 'none' | 'spinning' | 'recovering';
  turtleState: 'none' | 'active' | 'recovering';
  pitchTipRad: number;
  flatSpinVel: number;
  kiteStatus: KiteStatus;
  crashAttitude: CrashAttitude;
  statusReason: string;
  landingReady: boolean;
  inGustTunnelName: string | null;
  droneProgress: number;
  loopsCount: number;
  gatesCleared: number;
  goldenBirdsHit: number;
  activePatternName: string;
  patternClearedCount: number;
  patternTotalCount: number;
  tricksCount: number;
  landingsCount: number;
  crashesCount: number;
  comboCount: number;
  bestCombo: number;
  comboMultiplier: number;
  bestComboMultiplier: number;
  comboTimer: number;
  recentTrick: TrickEvent | null;
  lineWeight: LineWeightId;
  kitePos: Vec3Tuple;
  pilotPos: Vec3Tuple;
  pilotSpeed: number;
  pilotSpeedMph: number;
  pilotMotionLabel: 'Gain Ground' | 'Give Ground' | 'Sidestep' | 'Planted' | 'Power Sprint';
  gamepadConnected: boolean;
  gamepadName: string | null;
  muted: boolean;
}

export type QuickTrickTrigger = 'none' | 'axel-left' | 'axel-right' | 'turtle' | 'fade' | 'lazy-susan';

export interface InputState {
  steer: number;            // -1 left, +1 right
  leftHandlePull: number;   // 0..1 symmetric left-hand pull (L2 / S / A)
  rightHandlePull: number;  // 0..1 symmetric right-hand pull (R2 / ; / D)
  bridlePitchDelta: number; // -1..+1 analog bridle pitch trim (Right Stick Y / D-Pad Up-Down)
  moveForward: number;      // +1 walk forward / Give Ground, -1 walk back / Gain Ground
  moveStrafe: number;       // -1 sidestep left, +1 sidestep right
  sprint: boolean;          // Shift / L3: run faster when gaining/giving ground
  backSprintBurst?: boolean; // Quick double-tap walk-back: rapid run backward power burst
  pullFlare: boolean;       // Space / Cross / R1 / L2+R2: dual-hand pull / stall flare / relaunch
  popSlack: boolean;        // F / L1: sharp wrist slack pop for tricks
  quickTrick: QuickTrickTrigger; // 1-5, Q/E/F, or DualSense face buttons
  deployDrone: boolean;     // T / Touchpad / Share: deploy rescue drone
}

export interface GameHandle {
  state: {
    screen: GameScreen;
    gameMode: GameMode;
    levelId: LevelId;
    controlScheme: ControlSchemeId;
    progressiveStageIndex: number;
    progressiveStatus: ProgressiveStageStatus;
    score: number;
    lives: number;
    player: {
      x: number;
      y: number;
      z: number;
      pilotX: number;
      pilotY: number;
      pilotZ: number;
      pilotSpeed: number;
      pilotMotionLabel: string;
      airspeed: number;
      airspeedKts: number;
      sinkRateMs: number;
      tensionN: number;
      leftTensionN: number;
      rightTensionN: number;
      tensionRatio: number;
      effectiveMaxTensionN: number;
      bridlePitchDeg: number;
      aoaDeg: number;
      lineLengthId: LineLengthId;
      lineLengthM: number;
      actualDistM: number;
      wrapCount: number;
      lineSnagged: boolean;
      leftLineSnagged: boolean;
      rightLineSnagged: boolean;
      snagSeverity: 'none' | 'foliage' | 'deep';
      snagFreeLengthM: number;
      snagWrapDeg: number;
      windZone: WindZoneLabel;
      windowAngleDeg: number;
      slackAmount: number;
      landingReady: boolean;
      kiteStatus: KiteStatus;
      crashAttitude: CrashAttitude;
      lineWeight: LineWeightId;
      leftLineHealth: number;
      rightLineHealth: number;
      sparHealth: number;
      kiteCondition: number;
      axelState: 'none' | 'spinning' | 'recovering';
      turtleState: 'none' | 'active' | 'recovering';
      pitchTipRad: number;
      flatSpinVel: number;
    };
    telemetry: TelemetryState;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  launch(lineWeight?: LineWeightId, lineLength?: LineLengthId, levelId?: LevelId): void;
  launchProgressive?(stageIndex?: number, lineWeight?: LineWeightId, lineLength?: LineLengthId): void;
  setGameMode?(mode: GameMode, stageIndex?: number): void;
  setLevel(levelId: LevelId): void;
  setControlScheme?(scheme: ControlSchemeId): void;
  resetCleanLaunch(): void;
  setInput(partial: Partial<InputState>): void;
  setLineSet?(weight: LineWeightId, lengthId: LineLengthId): void;
  setWrapsTest?(turns: number): void;
  triggerAxelTest?(dir?: -1 | 1): void;
  triggerTurtleTest?(): void;
  spawnGoldenBirdTest?(): void;
  inflictLineWearTest?(amount: number): void;
  triggerTangleTest?(): void;
  triggerSnapTest?(): void;
  deployDrone(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get<T = unknown>(key: string, defaultValue?: T): Promise<T | null>;
        set<T>(key: string, value: T): Promise<T>;
        delete(key: string): Promise<void>;
        clear(): Promise<void>;
        keys(): Promise<string[]>;
        onAutoSave(
          callback: (reason: string) => Record<string, unknown> | unknown | void | Promise<Record<string, unknown> | unknown | void>,
          options?: { intervalMs?: number; key?: string }
        ): () => void;
      };
      gamepad?: {
        setControls(controls: Record<string, unknown> | null): void;
      };
      multiplayer?: unknown;
    };
  }
}
