import * as THREE from 'three';
import {
  DEFAULT_CONTROL_SETTINGS,
  LINE_LENGTH_SPECS,
  LINE_SPECS,
  PROGRESSIVE_STAGES,
  evaluateLineWindMatch,
  type ControlSettings,
  type CrashAttitude,
  type GameMode,
  type GameScreen,
  type InputState,
  type KiteStatus,
  type KitingDiscipline,
  type LevelId,
  type LineLengthId,
  type LineWeightId,
  type ProgressiveStageStatus,
  type TelemetryState,
  type TrickEvent,
  type WindGate,
  type WindZoneLabel,
} from '../types';
import {
  BEACH_WATER_Y,
  GUST_TUNNELS,
  HANDS_ORIGIN,
  PALM_SPECS,
  getActiveTrees,
  getObstacleCenter,
  getObstacleWrapRadius,
  getPilotStart,
  getTerrainHeight,
  getTerrainNormal,
  isOverBeachWater,
  resetBeachgoers,
  resolvePilotCollision,
  sampleAnyObstacleCollision,
  sampleBeachgoerCollision,
  sampleBoulderCollision,
  sampleCliffCollision,
  sampleFallenLogCollision,
  sampleLifeguardTowerCollision,
  samplePalmCollision,
  sampleRockPillarCollision,
  sampleSignpostCollision,
  sampleSingleObstacleCollision,
  sampleTreeCollision,
  sampleUmbrellaCollision,
  setActiveLevel,
  updateBeachgoers,
  type ObstacleKind,
} from './terrain';

const MS_TO_KTS = 1.943844;
const MS_TO_MPH = 2.236936;

export interface LineSnagState {
  active: boolean;
  severity: 'none' | 'foliage' | 'deep';
  obstacleKind: ObstacleKind | 'none';
  obstacleId: number;
  hitPart: 'trunk' | 'canopy' | 'rock' | 'person' | 'none';
  pivot: THREE.Vector3;
  obstacleCenter: THREE.Vector3;
  normal: THREE.Vector3;
  lastKiteAngle: number;
  wrapAngleRad: number;
  snagDuration: number;
  tautLengthFromPilot: number;
  freeLength: number;
  foliageBreakTensionN: number;
  cooldown: number;
}

function createEmptySnagState(lineLengthM: number): LineSnagState {
  return {
    active: false,
    severity: 'none',
    obstacleKind: 'none',
    obstacleId: -1,
    hitPart: 'none',
    pivot: new THREE.Vector3(),
    obstacleCenter: new THREE.Vector3(),
    normal: new THREE.Vector3(0, 1, 0),
    lastKiteAngle: 0,
    wrapAngleRad: 0,
    snagDuration: 0,
    tautLengthFromPilot: 0,
    freeLength: lineLengthM,
    foliageBreakTensionN: 28,
    cooldown: 0,
  };
}

export interface BirdState {
  id: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  phase: number;
  speed: number;
  orbitCenter: THREE.Vector3;
  rx: number;
  rz: number;
  ry: number;
  flapPhase: number;
}

export interface GoldenBirdState {
  id: number;
  active: boolean;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  progress: number;
  duration: number;
  sizeScale: number;
  depthM: number;
  points: number;
  flapPhase: number;
  bobPhase: number;
  bobAmp: number;
}

export interface GoldenBirdHitEvent {
  points: number;
  position: THREE.Vector3;
  sizeScale: number;
  depthM: number;
}

export interface GateClearedEvent {
  points: number;
  position: THREE.Vector3;
  sequenceIndex: number;
  inOrder: boolean;
  patternComplete: boolean;
  patternName: string;
  hue: number;
}

export interface SimCallbacks {
  onLineSnap?: (reason: string) => void;
  onLineSnag?: (side: 'left' | 'right', severity: 'foliage' | 'deep', pivot: THREE.Vector3) => void;
  onLineUnsnag?: (side: 'left' | 'right', pulledLoose: boolean, pivot: THREE.Vector3) => void;
  onPanelTear?: (side: 'left' | 'right') => void;
  onImpact?: (severity: number) => void;
  onWaterSplash?: (pos: THREE.Vector3) => void;
  onTangle?: (treeId: number) => void;
  onRescueComplete?: () => void;
  onBirdHit?: () => void;
  onGoldenBirdHit?: (event: GoldenBirdHitEvent) => void;
  onGateCleared?: (event: GateClearedEvent) => void;
  onTrick?: (trick: TrickEvent) => void;
  onLanding?: (style: string, bonus: number) => void;
  onStageComplete?: (stageNumber: number, tourComplete: boolean) => void;
  onStageFailed?: (reason: string, hint: string | null) => void;
  onToast?: (msg: string, tone?: 'info' | 'warn') => void;
}

export class KiteSimulation {
  // Live 3D Pilot Position, Velocity & Anchored Handle Origin
  public pilotPos = new THREE.Vector3(...getPilotStart());
  public pilotVel = new THREE.Vector3();
  public hands = new THREE.Vector3(...HANDS_ORIGIN);
  public pilotMotionLabel: 'Gain Ground' | 'Give Ground' | 'Sidestep' | 'Planted' | 'Power Sprint' = 'Planted';

  public screen: GameScreen = 'title';
  public gameMode: GameMode = 'regular';
  public levelId: LevelId = 'summit';
  public lineWeight: LineWeightId = 'medium';
  public lineLengthId: LineLengthId = 'standard';
  public kiteStatus: KiteStatus = 'flying';
  public crashAttitude: CrashAttitude = 'none';
  public statusReason = 'Soaring cleanly';

  // Progressive Play 3-Stage Tour State
  public progressiveStageIndex = 0; // 0 = Summit Practice, 1 = Mountain Pass, 2 = Exotic Beach
  public progressiveHighestUnlocked = 0;
  public progressiveTourCompleted = false;
  public progressiveStatus: ProgressiveStageStatus = 'none';
  public stageTimeRemainingSec = PROGRESSIVE_STAGES[0].timeLimitSec;
  public stageFailHint: string | null = null;
  public lineWeightSag = 0;

  public kitePos = new THREE.Vector3(0, 22.0, -1.0);
  public kiteQuat = new THREE.Quaternion();
  public headingPsi = 0; // 0 = nose up, +PI/2 = right, -PI/2 = left
  public airspeed = 8.2;
  public sinkRateMs = 0;
  public lineLengthM = LINE_LENGTH_SPECS.standard.meters;
  public actualDistM = LINE_LENGTH_SPECS.standard.meters;
  public bridlePitchDeg = 24.0;
  public aoaDeg = 24.0;

  // Slack & 3D Trick Attitude
  public slackAmount = 0; // 0 = taut, 1 = full slack
  public pitchTipRad = 0; // 0 = upright, -PI/2 = Turtle, +PI/2 = Pancake/Axel, -PI = Fade
  public flatSpinRad = 0;
  private flatSpinVel = 0;
  private pitchTipVel = 0;
  private smoothedSteer = 0;

  // Clean Axel, Turtle & Freestyle Maneuver State Machine
  public axelState: 'none' | 'spinning' | 'recovering' = 'none';
  private axelDir: -1 | 1 = 1;
  private axelProgressRad = 0;
  private axelRecoverTimer = 0;
  public turtleState: 'none' | 'active' | 'recovering' = 'none';
  private turtleRecoverTimer = 0;
  private turtleAge = 0;
  private fadeAge = 0;
  private prevSteerActive = false;
  public lazySusanActive = false;
  private lazySusanDir: -1 | 1 = 1;
  private lazySusanProgressRad = 0;
  private popBufferTimer = 0;
  private turtleAssistTimer = 0;
  private fadeAssistTimer = 0;
  private prevPopSlack = false;

  // Physical Line Wraps & Per-Line 3D Obstacle Snag/Pivot State
  public cumulativeTwistRad = 0;
  public lineTwistTurns = 0;
  public wrapCount = 0;
  public lineSnagged = false;
  public leftSnag: LineSnagState = createEmptySnagState(LINE_LENGTH_SPECS.standard.meters);
  public rightSnag: LineSnagState = createEmptySnagState(LINE_LENGTH_SPECS.standard.meters);
  private prevHandL = new THREE.Vector3();
  private prevHandR = new THREE.Vector3();
  private prevBridleL = new THREE.Vector3();
  private prevBridleR = new THREE.Vector3();
  private hasPrevLinePts = false;
  private lineSnagWarnCooldown = 0;
  private lineWearWarnShown = 0;

  // Tension, Line Integrity & Kite Condition
  public tensionN = 28.0;
  public leftTensionN = 14.0;
  public rightTensionN = 14.0;
  public effectiveMaxTensionN = LINE_SPECS.medium.maxTensionN;
  public tensionRatio = 0.24;
  public leftTear = 0;
  public rightTear = 0;
  public sparHealth = 1.0;       // 0..1 carbon frame integrity
  public leftLineHealth = 1.0;   // 0..1 left line integrity
  public rightLineHealth = 1.0;  // 0..1 right line integrity

  // Wind Window & Environment
  public windSpeed = 5.6;
  public apparentWindSpeed = 5.6;
  public windAzimuthDeg = 0;
  public windVector = new THREE.Vector3(0, 0.35, -5.6);
  public windLabel = 'Steady Breeze';
  public windZone: WindZoneLabel = 'Power Zone';
  public windAlignment = 0.92;
  public windowAngleDeg = 23.0;
  public inGustTunnelName: string | null = null;
  public landingReady = false;

  // Score, Tricks & Combos
  public score = 0;
  public bestScore = 0;
  public flightTimeSec = 0;
  public bestTimeSec = 0;
  public loopsCount = 0;
  public gatesCleared = 0;
  public goldenBirdsHit = 0;
  public tricksCount = 0;
  public landingsCount = 0;
  public crashesCount = 0;
  public comboCount = 0;
  public bestCombo = 0;
  public comboMultiplier = 1.0;
  public bestComboMultiplier = 1.0;
  public comboTimer = 0;
  public recentTrick: TrickEvent | null = null;
  private trickSeqId = 0;

  // Rescue drone state
  public droneActive = false;
  public droneProgress = 0;
  public dronePos = new THREE.Vector3(0, 15.8, 22.6);
  private rescueTargetPos = new THREE.Vector3();
  private rescueSnipFired = false;

  // Gates, Hazard Birds & Golden Point Birds
  public gates: WindGate[] = [];
  public birds: BirdState[] = [];
  public goldenBirds: GoldenBirdState[] = [];
  private goldenBirdSpawnTimer = 2.6;
  private goldenBirdIdCounter = 0;
  public activePatternName = 'Power Zone Figure-8';
  public nextExpectedGateOrder = 0;
  private patternIndex = 0;
  private patternRespawnTimer = 0;
  private patternIdleTimer = 0;
  private patternAllInOrder = true;
  private gateIdCounter = 0;
  private prevKitePos = new THREE.Vector3(0, 22.0, -1.0);

  // Settings
  public settings: ControlSettings = { ...DEFAULT_CONTROL_SETTINGS };

  // Internal timers, smoothers & trick detectors
  private simTime = 0;
  private overTensionTimer = 0;
  private highStressTearTimer = 0;
  private birdCooldown = 0;
  private impactCooldown = 0;
  private relaunchGraceTimer = 0;
  private loopAccum = 0;
  private prevTunnelName: string | null = null;
  private kiteVelocity = new THREE.Vector3(0, 2, 0);
  private tunnelBoostSmooth = 0;
  private tunnelTurbulenceSmooth = 0;
  private smoothedRightShare = 0.5;
  private lastValidRightAxis = new THREE.Vector3(1, 0, 0);

  // Trick state trackers across all 3 kiting disciplines
  private recentHighAirspeed = 0;
  private recentHighAirspeedTimer = 0;
  private snapStallCooldown = 0;
  private snapStallHoldTimer = 0;
  private axelSpinAccum = 0;
  private halfAxelAwarded = false;
  private axelAwarded = false;
  private axelCooldown = 0;
  private turtleHoldTimer = 0;
  private turtleAwarded = false;
  private turtleCooldown = 0;
  private lazySusanSpinAccum = 0;
  private lazySusanAwarded = false;
  private lazySusanCooldown = 0;
  private fadeHoldTimer = 0;
  private fadeAwarded = false;
  private fadeCooldown = 0;
  private edgeStallTimer = 0;
  private edgeStallCooldown = 0;
  private groundPassTimer = 0;
  private groundPassCooldown = 0;
  private powerDiveTimer = 0;
  private powerDiveCooldown = 0;
  private fig8Dir = 0;
  private fig8Timer = 0;
  private fig8CenterCrossed = false;
  private fig8TurnAccum = 0;
  private fig8Cooldown = 0;
  private skimTimer = 0;
  private skimCooldowns = new Map<string, number>();
  private wrapWarnShown = 0;
  private landedTime = 0;
  private landedFlat = false;
  private relaunchHoldTimer = 0;

  public input: InputState = {
    steer: 0,
    leftHandlePull: 0,
    rightHandlePull: 0,
    bridlePitchDelta: 0,
    moveForward: 0,
    moveStrafe: 0,
    sprint: false,
    backSprintBurst: false,
    pullFlare: false,
    popSlack: false,
    quickTrick: 'none',
    deployDrone: false,
  };

  public gamepadConnected = false;
  public gamepadName: string | null = null;

  private callbacks: SimCallbacks;

  constructor(callbacks: SimCallbacks = {}) {
    this.callbacks = callbacks;
    this.syncHandsFromPilot();
    this.initBirds();
    this.initGoldenBirds();
    this.initGates();
    this.resetKiteState(false);
  }

  private syncHandsFromPilot(): void {
    const dx = this.kitePos.x - this.pilotPos.x;
    const dz = this.kitePos.z - this.pilotPos.z;
    const hLen = Math.hypot(dx, dz);
    const fx = hLen > 0.25 ? dx / hLen : 0;
    const fz = hLen > 0.25 ? dz / hLen : -1;
    this.hands.set(this.pilotPos.x + fx * 0.42, this.pilotPos.y + 1.24, this.pilotPos.z + fz * 0.42);
  }

  private initBirds(): void {
    // Center-biased hazard bird orbits crossing the heart of the wind window
    const configs = [
      { cx: -2.0, cy: 23.0, cz: 0.5, rx: 10.5, rz: 6.5, ry: 2.4, speed: 0.48 },
      { cx: 2.5, cy: 26.5, cz: -2.5, rx: 11.0, rz: 7.0, ry: 2.2, speed: -0.44 },
      { cx: 0.0, cy: 20.5, cz: -4.5, rx: 9.0, rz: 5.5, ry: 1.9, speed: 0.54 },
      { cx: -3.5, cy: 25.0, cz: 3.5, rx: 8.5, rz: 6.0, ry: 2.1, speed: -0.50 },
      { cx: 3.5, cy: 22.0, cz: 2.0, rx: 9.0, rz: 6.0, ry: 2.0, speed: 0.46 },
      { cx: 0.0, cy: 29.0, cz: -7.5, rx: 12.5, rz: 7.5, ry: 2.6, speed: 0.38 },
    ];
    this.birds = configs.map((c, id) => ({
      id,
      position: new THREE.Vector3(c.cx, c.cy, c.cz),
      velocity: new THREE.Vector3(1, 0, 0),
      phase: id * 1.15,
      speed: c.speed,
      orbitCenter: new THREE.Vector3(c.cx, c.cy, c.cz),
      rx: c.rx,
      rz: c.rz,
      ry: c.ry,
      flapPhase: id * 0.9,
    }));
  }

  private initGoldenBirds(): void {
    this.goldenBirds = Array.from({ length: 4 }, (_, idx) => ({
      id: idx,
      active: false,
      position: new THREE.Vector3(0, -100, 0),
      velocity: new THREE.Vector3(1, 0, 0),
      startPos: new THREE.Vector3(0, -100, 0),
      endPos: new THREE.Vector3(0, -100, 0),
      progress: 1,
      duration: 5,
      sizeScale: 1.0,
      depthM: 25,
      points: 350,
      flapPhase: idx * 1.3,
      bobPhase: idx * 1.7,
      bobAmp: 0.9,
    }));
    this.goldenBirdSpawnTimer = 2.4;
  }

  private getGateRadius(): number {
    return THREE.MathUtils.clamp(this.lineLengthM * 0.135, 2.35, 4.35);
  }

  private initGates(): void {
    this.patternIndex = 0;
    this.patternRespawnTimer = 0;
    this.patternIdleTimer = 0;
    this.spawnSkyPattern(0);
  }

  private spawnSkyPattern(index: number): void {
    // Center-of-window precision patterns: force the pilot to carve through the heart of the power zone
    const patterns: Array<{
      name: string;
      hueBase: number;
      hueStep: number;
      nodes: Array<{ az: number; el: number }>;
    }> = [
      {
        name: 'Power Zone Figure-8',
        hueBase: 44,
        hueStep: 28,
        nodes: [
          { az: 0.0, el: 0.42 },
          { az: -0.34, el: 0.56 },
          { az: -0.44, el: 0.28 },
          { az: 0.0, el: 0.44 },
          { az: 0.34, el: 0.56 },
          { az: 0.44, el: 0.28 },
        ],
      },
      {
        name: 'Center Diamond',
        hueBase: 188,
        hueStep: -28,
        nodes: [
          { az: 0.0, el: 0.24 },
          { az: -0.36, el: 0.46 },
          { az: 0.0, el: 0.72 },
          { az: 0.36, el: 0.46 },
          { az: 0.0, el: 0.46 },
        ],
      },
      {
        name: 'Heart of the Window',
        hueBase: 162,
        hueStep: 24,
        nodes: [
          { az: -0.40, el: 0.32 },
          { az: -0.20, el: 0.56 },
          { az: 0.0, el: 0.36 },
          { az: 0.20, el: 0.56 },
          { az: 0.40, el: 0.32 },
        ],
      },
      {
        name: 'Power Core Slalom',
        hueBase: 205,
        hueStep: -26,
        nodes: [
          { az: -0.38, el: 0.60 },
          { az: -0.18, el: 0.26 },
          { az: 0.0, el: 0.64 },
          { az: 0.18, el: 0.26 },
          { az: 0.38, el: 0.60 },
        ],
      },
      {
        name: 'Centerline Spiral',
        hueBase: 36,
        hueStep: 36,
        nodes: [
          { az: -0.32, el: 0.26 },
          { az: 0.26, el: 0.36 },
          { az: 0.34, el: 0.58 },
          { az: -0.22, el: 0.66 },
          { az: 0.0, el: 0.44 },
        ],
      },
      {
        name: 'Window Axis Chevron',
        hueBase: 145,
        hueStep: -24,
        nodes: [
          { az: -0.44, el: 0.28 },
          { az: -0.22, el: 0.62 },
          { az: 0.0, el: 0.30 },
          { az: 0.22, el: 0.62 },
          { az: 0.44, el: 0.28 },
        ],
      },
    ];

    const spec = patterns[index % patterns.length];
    this.activePatternName = spec.name;
    this.nextExpectedGateOrder = 0;
    this.patternAllInOrder = true;
    this.patternRespawnTimer = 0;
    this.patternIdleTimer = 0;

    const r = this.getGateRadius();
    const mirror = Math.floor(index / patterns.length) % 2 === 1 ? -1 : 1;
    const azScale = this.levelId === 'pass' ? 0.92 : 1.0;

    this.gates = spec.nodes.map((node, orderIndex) => {
      const az = node.az * mirror * azScale;
      const el = node.el;
      const hue = ((spec.hueBase + orderIndex * spec.hueStep) % 360 + 360) % 360;
      const pos = this.computeGateWorldPos(az, el, r, orderIndex);
      this.gateIdCounter += 1;
      return {
        id: this.gateIdCounter,
        orderIndex,
        az,
        el,
        position: pos,
        radius: r,
        passed: false,
        clearedAt: -1,
        points: 160,
        hue,
        patternName: spec.name,
      };
    });
  }

  private computeGateWorldPos(az: number, el: number, radius: number, orderIndex: number): [number, number, number] {
    // Gentle living sky drift on the wider wind window so patterns feel dynamic yet easy to track
    const driftAz = az + Math.sin(this.simTime * 0.55 + orderIndex * 0.9) * 0.026;
    const driftEl = THREE.MathUtils.clamp(
      el + Math.cos(this.simTime * 0.48 + orderIndex * 0.7) * 0.018,
      0.16,
      1.18
    );
    const dist = this.lineLengthM;
    const [x, rawY, z] = this.sphereToWorld(driftAz, driftEl, dist);
    const minY = getTerrainHeight(x, z) + radius + 1.1;
    return [x, Math.max(rawY, minY), z];
  }

  private updateGates(dt: number): void {
    const r = this.getGateRadius();

    if (this.patternRespawnTimer > 0) {
      this.patternRespawnTimer -= dt;
      if (this.patternRespawnTimer <= 0) {
        this.patternIndex += 1;
        this.spawnSkyPattern(this.patternIndex);
        this.callbacks.onToast?.(`New Sky Pattern: ${this.activePatternName}`, 'info');
        return;
      }
    } else if (this.screen === 'playing' && (this.kiteStatus === 'flying' || this.kiteStatus === 'stalled')) {
      this.patternIdleTimer += dt;
      // Refresh into a fresh sky pattern if untouched for 42 seconds
      if (this.patternIdleTimer > 42.0 && this.gates.every((g) => !g.passed)) {
        this.patternIndex += 1;
        this.spawnSkyPattern(this.patternIndex);
        return;
      }
    }

    // Continuously anchor every ring to the pilot's LIVE wind-window tether sphere
    for (const gate of this.gates) {
      gate.radius = r;
      if (!gate.passed) {
        gate.position = this.computeGateWorldPos(gate.az, gate.el, r, gate.orderIndex);
      }
    }
  }

  private sphereToWorld(az: number, el: number, dist: number): [number, number, number] {
    const cosEl = Math.cos(el);
    const x = this.hands.x + Math.sin(az) * cosEl * dist;
    const y = this.hands.y + Math.sin(el) * dist;
    const z = this.hands.z - Math.cos(az) * cosEl * dist;
    return [x, y, z];
  }

  public applySettings(next: ControlSettings): void {
    this.settings = { ...next };
    if (this.screen !== 'playing') {
      this.bridlePitchDeg = THREE.MathUtils.clamp(next.bridlePresetDeg, 10, 44);
    }
  }

  public setLineSet(weight: LineWeightId, lengthId: LineLengthId): void {
    this.lineWeight = weight;
    this.lineLengthId = lengthId;
    this.lineLengthM = LINE_LENGTH_SPECS[lengthId].meters;
    this.updateGates(0);
  }

  public setGameMode(mode: GameMode, stageIndex?: number): void {
    this.gameMode = mode;
    if (stageIndex !== undefined) {
      this.progressiveStageIndex = THREE.MathUtils.clamp(Math.floor(stageIndex), 0, PROGRESSIVE_STAGES.length - 1);
    }
    if (mode === 'progressive') {
      const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
      this.setLevel(stage.levelId);
      this.stageTimeRemainingSec = stage.timeLimitSec;
      this.stageFailHint = null;
      if (this.screen !== 'playing') {
        this.progressiveStatus = 'none';
      }
    } else {
      this.progressiveStatus = 'none';
      this.stageFailHint = null;
    }
  }

  public setLevel(levelId: LevelId): void {
    this.levelId = levelId;
    setActiveLevel(levelId);
    if (levelId === 'beach') {
      resetBeachgoers();
    }
    if (this.screen === 'playing') {
      this.resetKiteState(false);
      this.initGates();
    } else {
      this.pilotPos.set(...getPilotStart());
      this.syncHandsFromPilot();
      this.initGates();
    }
  }

  public launchProgressive(stageIndex?: number, weight?: LineWeightId, lengthId?: LineLengthId): void {
    this.gameMode = 'progressive';
    if (stageIndex !== undefined) {
      this.progressiveStageIndex = THREE.MathUtils.clamp(Math.floor(stageIndex), 0, PROGRESSIVE_STAGES.length - 1);
    }
    const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
    if (weight) this.lineWeight = weight;
    if (lengthId) this.lineLengthId = lengthId;
    this.levelId = stage.levelId;
    setActiveLevel(stage.levelId);
    if (stage.levelId === 'beach') {
      resetBeachgoers();
    }
    this.lineLengthM = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    this.stageTimeRemainingSec = stage.timeLimitSec;
    this.progressiveStatus = 'active';
    this.stageFailHint = null;
    this.screen = 'playing';
    this.resetKiteState(true);
  }

  public launch(weight: LineWeightId, lengthId?: LineLengthId, levelId?: LevelId): void {
    if (this.gameMode === 'progressive') {
      this.launchProgressive(this.progressiveStageIndex, weight, lengthId);
      return;
    }
    this.lineWeight = weight;
    if (lengthId) {
      this.lineLengthId = lengthId;
    }
    if (levelId) {
      this.levelId = levelId;
      setActiveLevel(levelId);
    }
    if (this.levelId === 'beach') {
      resetBeachgoers();
    }
    this.lineLengthM = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    this.progressiveStatus = 'none';
    this.stageFailHint = null;
    this.screen = 'playing';
    this.resetKiteState(true);
  }

  private completeProgressiveStage(): void {
    if (this.gameMode !== 'progressive' || this.progressiveStatus !== 'active') return;
    const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
    const isTourComplete = this.progressiveStageIndex >= PROGRESSIVE_STAGES.length - 1;
    if (isTourComplete) {
      this.progressiveTourCompleted = true;
      this.progressiveStatus = 'tour_complete';
      this.statusReason = `All 3 stages conquered! Final score ${Math.floor(this.score)} pts with ${Math.ceil(this.stageTimeRemainingSec)}s to spare.`;
    } else {
      this.progressiveHighestUnlocked = Math.max(this.progressiveHighestUnlocked, this.progressiveStageIndex + 1);
      this.progressiveStatus = 'stage_complete';
      this.statusReason = `${stage.name} cleared! Reached ${Math.floor(this.score)} / ${stage.targetScore} pts with ${Math.ceil(this.stageTimeRemainingSec)}s left.`;
    }
    this.stageFailHint = null;
    this.screen = 'gameover';
    this.callbacks.onStageComplete?.(stage.stageNumber, isTourComplete);
  }

  private failProgressiveStage(reason: string): void {
    if (this.gameMode !== 'progressive' || this.progressiveStatus !== 'active') return;
    const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
    const advice = evaluateLineWindMatch(stage.windMinMph, stage.windMaxMph, this.lineWeight);
    let hint: string | null = null;
    if (advice.status === 'heavy_drag' || advice.status === 'snap_risk') {
      hint = advice.message;
    } else if (advice.status === 'workable') {
      hint = `Tip: ${LINE_SPECS[stage.recommendedLine].name} is the ideal match for ${stage.name}'s ${stage.windLabel} wind.`;
    } else if (this.stageTimeRemainingSec <= 0) {
      hint = `Tip: Chain Sky Pattern rings & quick tricks (Axels, Fades, Figure-8s) to build your combo multiplier faster!`;
    }
    this.progressiveStatus = 'stage_failed';
    this.stageFailHint = hint;
    this.statusReason = reason;
    this.screen = 'gameover';
    this.callbacks.onStageFailed?.(reason, hint);
  }

  public resetKiteState(fullResetScore: boolean): void {
    this.pilotPos.set(...getPilotStart());
    this.pilotVel.set(0, 0, 0);
    this.pilotMotionLabel = 'Planted';
    this.syncHandsFromPilot();

    this.kiteStatus = 'flying';
    this.crashAttitude = 'none';
    this.statusReason = 'Soaring cleanly';
    this.lineLengthM = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    this.actualDistM = this.lineLengthM;
    this.bridlePitchDeg = THREE.MathUtils.clamp(this.settings.bridlePresetDeg, 10, 44);
    this.aoaDeg = this.bridlePitchDeg;
    this.headingPsi = 0.0;
    this.airspeed = 9.5;
    this.sinkRateMs = 0;
    this.slackAmount = 0;
    this.pitchTipRad = 0;
    this.flatSpinRad = 0;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.smoothedSteer = 0;
    this.cumulativeTwistRad = 0;
    this.lineTwistTurns = 0;
    this.wrapCount = 0;
    this.wrapWarnShown = 0;
    this.clearLineSnags();
    this.lineSnagWarnCooldown = 0;
    this.lineWearWarnShown = 0;

    this.leftTear = 0;
    this.rightTear = 0;
    this.sparHealth = 1.0;
    this.leftLineHealth = 1.0;
    this.rightLineHealth = 1.0;
    this.effectiveMaxTensionN = LINE_SPECS[this.lineWeight].maxTensionN;
    this.overTensionTimer = 0;
    this.highStressTearTimer = 0;
    this.birdCooldown = 1.5;
    this.impactCooldown = 0;
    this.relaunchGraceTimer = 0.4;
    this.loopAccum = 0;
    this.droneActive = false;
    this.droneProgress = 0;
    this.rescueSnipFired = false;
    this.prevTunnelName = null;
    this.tunnelBoostSmooth = 0;
    this.tunnelTurbulenceSmooth = 0;
    this.smoothedRightShare = 0.5;
    this.lastValidRightAxis.set(1, 0, 0);
    this.landingReady = false;
    this.landedTime = 0;
    this.landedFlat = false;
    this.relaunchHoldTimer = 0;

    this.resetTrickTrackers();

    const pos = this.sphereToWorld(0.0, 0.30, this.lineLengthM);
    this.kitePos.set(pos[0], pos[1], pos[2]);
    this.prevKitePos.copy(this.kitePos);
    this.kiteVelocity.set(0, 3.0, 0);

    if (fullResetScore) {
      this.score = 0;
      this.flightTimeSec = 0;
      this.loopsCount = 0;
      this.gatesCleared = 0;
      this.goldenBirdsHit = 0;
      this.tricksCount = 0;
      this.landingsCount = 0;
      this.crashesCount = 0;
      this.comboCount = 0;
      this.bestCombo = 0;
      this.comboMultiplier = 1.0;
      this.bestComboMultiplier = 1.0;
      this.comboTimer = 0;
      this.recentTrick = null;
      this.skimCooldowns.clear();
      this.initGoldenBirds();
      this.initGates();
    }

    this.updateKiteQuaternion(0);
  }

  private clearLineSnags(): void {
    this.leftSnag = createEmptySnagState(this.lineLengthM);
    this.rightSnag = createEmptySnagState(this.lineLengthM);
    this.lineSnagged = false;
    this.hasPrevLinePts = false;
  }

  public getHandleAnchorWorld(side: 'left' | 'right', out = new THREE.Vector3()): THREE.Vector3 {
    const dx = this.kitePos.x - this.hands.x;
    const dz = this.kitePos.z - this.hands.z;
    const horizLen = Math.hypot(dx, dz);
    let rx = 1;
    let rz = 0;
    if (horizLen > 1e-4) {
      rx = -dz / horizLen;
      rz = dx / horizLen;
    }
    const sign = side === 'left' ? -0.32 : 0.32;
    return out.set(this.hands.x + rx * sign, this.hands.y, this.hands.z + rz * sign);
  }

  public getBridleAnchorWorld(side: 'left' | 'right', out = new THREE.Vector3()): THREE.Vector3 {
    const kScale = 1.15;
    out.set(side === 'left' ? -0.32 * kScale : 0.32 * kScale, 0.06 * kScale, 0.28 * kScale);
    return out.applyQuaternion(this.kiteQuat).add(this.kitePos);
  }

  /**
   * Computes a clean ground-launch point along the open downwind center corridor
   * at exact Euclidean distance `lineLengthM` from the pilot's hands (no spooling).
   */
  private findCleanGroundLaunchPoint(centerX: number): THREE.Vector3 {
    const targetDist = this.lineLengthM;
    let lo = this.hands.z - targetDist - 2.0;
    let hi = this.hands.z - 3.0;
    if (this.levelId === 'beach') {
      lo = Math.max(lo, -6.5);
    }
    for (let i = 0; i < 16; i++) {
      const mid = 0.5 * (lo + hi);
      const gy = Math.max(getTerrainHeight(centerX, mid), this.levelId === 'beach' ? BEACH_WATER_Y + 0.12 : -999) + 0.52;
      const d = Math.hypot(centerX - this.hands.x, gy - this.hands.y, mid - this.hands.z);
      if (d > targetDist) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const launchZ = 0.5 * (lo + hi);
    const groundY = Math.max(getTerrainHeight(centerX, launchZ), this.levelId === 'beach' ? BEACH_WATER_Y + 0.12 : -999);
    return new THREE.Vector3(centerX, groundY + 0.52, launchZ);
  }

  /**
   * Resets pilot & kite to a clean, upright launch position in the open pass
   * with fixed line length taut, 0 wraps, untangled lines, and fresh 100% gear.
   */
  public resetToCleanLaunch(): void {
    if (this.gameMode === 'progressive') {
      this.launchProgressive(this.progressiveStageIndex, this.lineWeight, this.lineLengthId);
      return;
    }
    if (this.screen === 'title') {
      this.launch(this.lineWeight, this.lineLengthId, this.levelId);
      return;
    }
    if (this.screen === 'gameover') {
      this.screen = 'playing';
    }

    this.pilotPos.set(...getPilotStart());
    this.pilotVel.set(0, 0, 0);
    this.pilotMotionLabel = 'Planted';
    this.syncHandsFromPilot();

    this.lineLengthM = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    const launchPt = this.findCleanGroundLaunchPoint(0.0);
    this.kitePos.copy(launchPt);
    this.kiteVelocity.set(0, 0, 0);
    this.actualDistM = this.kitePos.distanceTo(this.hands);

    this.kiteStatus = 'landed';
    this.crashAttitude = 'none';
    this.headingPsi = 0.0;
    this.pitchTipRad = -0.10;
    this.flatSpinRad = 0;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.smoothedSteer = 0;
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.slackAmount = 0.04;
    this.bridlePitchDeg = THREE.MathUtils.clamp(this.settings.bridlePresetDeg, 10, 44);
    this.aoaDeg = this.bridlePitchDeg;

    this.cumulativeTwistRad = 0;
    this.lineTwistTurns = 0;
    this.wrapCount = 0;
    this.wrapWarnShown = 0;
    this.clearLineSnags();
    this.lineWearWarnShown = 0;
    this.droneActive = false;
    this.droneProgress = 0;
    this.rescueSnipFired = false;
    this.overTensionTimer = 0;
    this.highStressTearTimer = 0;
    this.impactCooldown = 0.5;
    this.relaunchGraceTimer = 0;
    this.landingReady = false;
    this.landedFlat = false;
    this.landedTime = 0.4;
    this.relaunchHoldTimer = 0;
    this.leftTear = 0;
    this.rightTear = 0;
    this.sparHealth = 1.0;
    this.leftLineHealth = 1.0;
    this.rightLineHealth = 1.0;
    this.effectiveMaxTensionN = LINE_SPECS[this.lineWeight].maxTensionN;

    this.tensionN = 4.5;
    this.leftTensionN = 2.25;
    this.rightTensionN = 2.25;
    this.tensionRatio = this.tensionN / this.effectiveMaxTensionN;
    this.windAlignment = 0.96;
    this.windowAngleDeg = 16.0;
    this.windZone = 'Power Zone';

    this.resetTrickTrackers();
    const backKey =
      this.settings.controlScheme === 'symmetric'
        ? '[X / . / ↓]'
        : this.settings.controlScheme === 'mouse'
          ? '[S / ↓] or [Wheel ↑ / Left-Click]'
          : '[S]';
    this.statusReason = `Clean Launch Ready — Walk Back ${backKey} (Gain Ground), [Space], or [Enter] to launch`;
    this.updateKiteQuaternion(0);
  }

  public triggerQuickLaunch(): void {
    if (this.screen !== 'playing') return;
    if (this.kiteStatus === 'landed') {
      this.executeGroundRelaunch();
    } else if (this.kiteStatus === 'crashed' || this.kiteStatus === 'tangled') {
      this.resetToCleanLaunch();
    }
  }

  private resetTrickTrackers(): void {
    this.axelState = 'none';
    this.axelProgressRad = 0;
    this.axelRecoverTimer = 0;
    this.turtleState = 'none';
    this.turtleRecoverTimer = 0;
    this.turtleAge = 0;
    this.fadeAge = 0;
    this.prevSteerActive = false;
    this.lazySusanActive = false;
    this.lazySusanProgressRad = 0;
    this.popBufferTimer = 0;
    this.turtleAssistTimer = 0;
    this.fadeAssistTimer = 0;
    this.prevPopSlack = false;
    this.recentHighAirspeed = 0;
    this.recentHighAirspeedTimer = 0;
    this.snapStallCooldown = 0;
    this.snapStallHoldTimer = 0;
    this.axelSpinAccum = 0;
    this.halfAxelAwarded = false;
    this.axelAwarded = false;
    this.axelCooldown = 0;
    this.turtleHoldTimer = 0;
    this.turtleAwarded = false;
    this.turtleCooldown = 0;
    this.lazySusanSpinAccum = 0;
    this.lazySusanAwarded = false;
    this.lazySusanCooldown = 0;
    this.fadeHoldTimer = 0;
    this.fadeAwarded = false;
    this.fadeCooldown = 0;
    this.edgeStallTimer = 0;
    this.edgeStallCooldown = 0;
    this.groundPassTimer = 0;
    this.groundPassCooldown = 0;
    this.powerDiveTimer = 0;
    this.powerDiveCooldown = 0;
    this.fig8Dir = 0;
    this.fig8Timer = 0;
    this.fig8CenterCrossed = false;
    this.fig8TurnAccum = 0;
    this.fig8Cooldown = 0;
    this.skimTimer = 0;
  }

  public startAxel(dir: -1 | 1): void {
    if (this.kiteStatus !== 'flying' && this.kiteStatus !== 'stalled') return;
    if (this.axelState === 'spinning') return;
    // Real axels start from a dead stall with one wing slightly back, then a sharp pop + slack.
    // Set up that stall posture before the flat spin so the kite floats instead of flying through it.
    this.axelState = 'spinning';
    this.axelDir = dir;
    this.axelProgressRad = 0;
    this.axelRecoverTimer = 0;
    this.turtleState = 'none';
    this.turtleRecoverTimer = 0;
    this.turtleAge = 0;
    this.lazySusanActive = false;
    this.turtleAssistTimer = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.snapStallHoldTimer = 0;
    this.slackAmount = Math.max(this.slackAmount, 0.62);
    this.airspeed = Math.min(this.airspeed, 3.2);
    this.pitchTipRad = THREE.MathUtils.lerp(this.pitchTipRad, Math.PI * 0.42, 0.55);
    this.pitchTipVel = 0;
    this.flatSpinRad = 0;
    this.flatSpinVel = dir * 6.2;
    this.axelSpinAccum = 0;
    this.axelAwarded = false;
    this.halfAxelAwarded = false;
  }

  public startTurtle(): void {
    if (this.kiteStatus !== 'flying' && this.kiteStatus !== 'stalled') return;
    if (this.turtleState === 'active') {
      // Pressing Turtle again after entering cleanly pops the kite back into normal flight
      if (this.turtleAge > 0.25) {
        this.recoverFromTurtle();
      }
      return;
    }
    this.axelState = 'none';
    this.axelRecoverTimer = 0;
    this.lazySusanActive = false;
    this.lazySusanProgressRad = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.turtleState = 'active';
    this.turtleAge = 0;
    this.turtleRecoverTimer = 0;
    this.turtleAssistTimer = 4.2;
    this.flatSpinVel = 0;
    this.slackAmount = Math.max(this.slackAmount, 0.50);
    this.pitchTipVel = THREE.MathUtils.lerp(this.pitchTipVel, -3.5, 0.6);
  }

  public recoverFromTurtle(): void {
    if (
      this.turtleState === 'none' &&
      !this.lazySusanActive &&
      this.fadeAssistTimer <= 0 &&
      this.pitchTipRad > -0.45
    ) {
      return;
    }
    this.turtleState = 'recovering';
    this.turtleRecoverTimer = 0.44;
    this.turtleAssistTimer = 0;
    this.turtleAge = 0;
    this.lazySusanActive = false;
    this.lazySusanProgressRad = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.flatSpinVel = 0;
    this.flatSpinRad = 0;
    this.slackAmount = Math.min(this.slackAmount, 0.08);
    this.airspeed = Math.max(this.airspeed, 8.4);
    this.relaunchGraceTimer = Math.max(this.relaunchGraceTimer, 0.30);
    if (Math.abs(this.headingPsi) > 1.35) {
      this.headingPsi = Math.sign(this.headingPsi) * 0.65;
    }
  }

  public triggerAxelTest(dir: -1 | 1 = 1): void {
    this.startAxel(dir);
  }

  public triggerTurtleTest(): void {
    this.startTurtle();
  }

  public spawnGoldenBirdTest(): void {
    this.spawnGoldenBird(true);
  }

  public inflictLineWearTest(amount: number): void {
    this.inflictLineWear('both', amount, 'Line nicked in test!');
  }

  public setWrapsTest(turns: number): void {
    this.cumulativeTwistRad = turns * Math.PI * 2;
    this.syncWrapCounters();
  }

  public setTangleTest(): void {
    const trees = getActiveTrees();
    const tree = trees[2] ?? trees[0];
    this.kiteStatus = 'tangled';
    this.statusReason = tree
      ? 'Tangled in pine branches! Press [T] for Rescue Drone'
      : 'Tangled in palm fronds! Press [T] for Rescue Drone';
    if (tree) {
      this.kitePos.set(tree.canopyCenter[0], tree.canopyCenter[1], tree.canopyCenter[2]);
    } else if (PALM_SPECS[0]) {
      this.kitePos.set(...PALM_SPECS[0].crownCenter);
    }
    this.actualDistM = this.kitePos.distanceTo(this.hands);
    this.rescueTargetPos.copy(this.kitePos);
    this.tensionN = 4.0;
    this.tensionRatio = 4.0 / Math.max(12, this.effectiveMaxTensionN);
  }

  public triggerSnapTest(): void {
    this.snapLine('Line snapped in mountain gust test!');
  }

  public deployRescueDrone(): void {
    if (this.droneActive) return;
    if (this.screen === 'title') return;
    const recoverable =
      this.kiteStatus === 'tangled' ||
      this.kiteStatus === 'snapped' ||
      this.kiteStatus === 'crashed' ||
      this.lineSnagged;
    if (!recoverable) return;

    const wasSnapped = this.kiteStatus === 'snapped';
    const snagPivot = this.leftSnag.active
      ? this.leftSnag.pivot
      : this.rightSnag.active
        ? this.rightSnag.pivot
        : null;
    this.screen = 'playing';
    this.kiteStatus = 'rescuing';
    this.statusReason = wasSnapped
      ? 'Rescue drone retrieving kite & re-rigging lines...'
      : snagPivot
        ? 'Rescue drone flying to untangle snagged line...'
        : 'Rescue drone en route to untangle...';
    this.droneActive = true;
    this.droneProgress = 0;
    this.rescueSnipFired = false;

    const targetRef = snagPivot ?? this.kitePos;
    this.rescueTargetPos.set(
      THREE.MathUtils.clamp(targetRef.x, -22, 22),
      Math.max(getTerrainHeight(targetRef.x, targetRef.z) + 1.4, Math.min(34, targetRef.y)),
      THREE.MathUtils.clamp(targetRef.z, -24, this.hands.z - 2.5)
    );
    this.dronePos.set(this.hands.x + 1.2, this.hands.y + 0.6, this.hands.z - 1.2);
  }

  private applyDeadzone(val: number): number {
    const dz = this.settings.deadzone;
    if (Math.abs(val) <= dz) return 0;
    return Math.sign(val) * ((Math.abs(val) - dz) / Math.max(0.01, 1 - dz));
  }

  private syncWrapCounters(): void {
    this.lineTwistTurns = this.cumulativeTwistRad / (Math.PI * 2);
    const absT = Math.abs(this.lineTwistTurns);
    this.wrapCount = absT < 0.72 ? 0 : Math.sign(this.lineTwistTurns) * Math.floor(absT + 0.28);
  }

  private awardTrick(name: string, basePoints: number, discipline: KitingDiscipline): void {
    if (this.comboTimer > 0) {
      this.comboCount += 1;
    } else {
      this.comboCount = 1;
    }
    this.comboTimer = 5.2;
    this.comboMultiplier = Math.min(2.5, 1.0 + (this.comboCount - 1) * 0.25);
    if (this.comboCount > this.bestCombo) this.bestCombo = this.comboCount;
    if (this.comboMultiplier > this.bestComboMultiplier) this.bestComboMultiplier = this.comboMultiplier;

    const totalPoints = Math.round(basePoints * this.comboMultiplier);
    this.score += totalPoints;
    this.tricksCount += 1;
    this.trickSeqId += 1;

    const event: TrickEvent = {
      id: this.trickSeqId,
      name,
      discipline,
      basePoints,
      comboMultiplier: this.comboMultiplier,
      totalPoints,
    };
    this.recentTrick = event;
    this.callbacks.onTrick?.(event);
    const comboStr = this.comboMultiplier > 1 ? ` (${this.comboMultiplier.toFixed(1)}x)` : '';
    this.callbacks.onToast?.(`[${discipline}] ${name}! +${totalPoints}${comboStr}`, 'info');
  }

  private updatePilotMovement(dt: number): void {
    const moveSign = this.settings.invertPitch ? -1 : 1;
    const rawFwd = this.applyDeadzone(this.input.moveForward) * moveSign; // +1 = W (forward / -Z / Give Ground), -1 = S (back / +Z / Gain Ground)
    const rawStrafe = this.applyDeadzone(this.input.moveStrafe); // -1 = Q (-X), +1 = E (+X)

    const isBackBurst = Boolean(this.input.backSprintBurst) && rawFwd < -0.1;
    // Responsive 3D walk (~3.2 m/s), Shift sprint (~6.0 m/s), and Double-Tap Walk-Back Power Sprint (~7.4 m/s)
    const maxSpeed = isBackBurst ? 7.4 : this.input.sprint ? 6.0 : 3.2;
    let targetVx = rawStrafe * maxSpeed;
    let targetVz = -rawFwd * maxSpeed; // forward is -Z toward pass/kite; backward is +Z away from kite
    const mag = Math.hypot(targetVx, targetVz);
    if (mag > maxSpeed) {
      targetVx = (targetVx / mag) * maxSpeed;
      targetVz = (targetVz / mag) * maxSpeed;
    }

    const accelRate = isBackBurst ? 18.0 : mag > 0.05 ? 12.5 : 14.0;
    this.pilotVel.x = THREE.MathUtils.lerp(this.pilotVel.x, targetVx, Math.min(1, dt * accelRate));
    this.pilotVel.z = THREE.MathUtils.lerp(this.pilotVel.z, targetVz, Math.min(1, dt * accelRate));

    this.pilotPos.x += this.pilotVel.x * dt;
    this.pilotPos.z += this.pilotVel.z * dt;

    resolvePilotCollision(this.pilotPos, this.pilotVel, 0.65);
    this.syncHandsFromPilot();

    if (isBackBurst && this.pilotVel.z > 1.2) {
      this.pilotMotionLabel = 'Power Sprint';
    } else if (this.pilotVel.z > 0.35) {
      this.pilotMotionLabel = 'Gain Ground';
    } else if (this.pilotVel.z < -0.35) {
      this.pilotMotionLabel = 'Give Ground';
    } else if (Math.abs(this.pilotVel.x) > 0.35) {
      this.pilotMotionLabel = 'Sidestep';
    } else {
      this.pilotMotionLabel = 'Planted';
    }
  }

  public step(dt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0.0001, dt));
    this.simTime += clampedDt;

    this.updateWindField(this.simTime);
    this.updateBirds(clampedDt);
    this.updateGoldenBirds(clampedDt);
    updateBeachgoers(clampedDt);

    if (this.screen === 'title') {
      this.stepIdleDemo(clampedDt);
      this.updateGates(clampedDt);
      this.prevKitePos.copy(this.kitePos);
      return;
    }

    if (this.screen !== 'playing') {
      if (this.kiteStatus === 'snapped') {
        this.kitePos.addScaledVector(this.windVector, clampedDt * 0.65);
        const gy = getTerrainHeight(this.kitePos.x, this.kitePos.z) + 0.35;
        this.kitePos.y = Math.max(gy, this.kitePos.y - 1.8 * clampedDt);
        this.headingPsi += 1.6 * clampedDt;
        this.updateKiteQuaternion(clampedDt);
        if (this.input.deployDrone) {
          this.deployRescueDrone();
        }
      }
      this.updateGates(clampedDt);
      this.prevKitePos.copy(this.kitePos);
      return;
    }

    this.prevKitePos.copy(this.kitePos);

    // Update 3D Pilot Movement & Terrain/Obstacle Collisions
    this.updatePilotMovement(clampedDt);
    this.updateGates(clampedDt);

    if (this.birdCooldown > 0) this.birdCooldown -= clampedDt;
    if (this.impactCooldown > 0) this.impactCooldown -= clampedDt;
    if (this.snapStallCooldown > 0) this.snapStallCooldown -= clampedDt;
    if (this.axelCooldown > 0) this.axelCooldown -= clampedDt;
    if (this.lazySusanCooldown > 0) this.lazySusanCooldown -= clampedDt;
    if (this.turtleCooldown > 0) this.turtleCooldown -= clampedDt;
    if (this.fadeCooldown > 0) this.fadeCooldown -= clampedDt;
    if (this.fig8Cooldown > 0) this.fig8Cooldown -= clampedDt;
    if (this.edgeStallCooldown > 0) this.edgeStallCooldown -= clampedDt;
    if (this.groundPassCooldown > 0) this.groundPassCooldown -= clampedDt;
    if (this.powerDiveCooldown > 0) this.powerDiveCooldown -= clampedDt;
    if (this.lineSnagWarnCooldown > 0) this.lineSnagWarnCooldown -= clampedDt;
    if (this.relaunchGraceTimer > 0) this.relaunchGraceTimer = Math.max(0, this.relaunchGraceTimer - clampedDt);

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - clampedDt);
      if (this.comboTimer === 0) {
        this.comboCount = 0;
        this.comboMultiplier = 1.0;
      }
    }

    // Tick obstacle skim cooldowns
    for (const [k, v] of this.skimCooldowns.entries()) {
      if (v - clampedDt <= 0) this.skimCooldowns.delete(k);
      else this.skimCooldowns.set(k, v - clampedDt);
    }

    // Handle Rescue Drone sequence
    if (this.droneActive) {
      this.stepRescueDrone(clampedDt);
    }

    // Handle tangled / rescuing wait state
    if (this.kiteStatus === 'tangled' || this.kiteStatus === 'rescuing') {
      this.tensionN = 4.0 + Math.sin(this.simTime * 5.0) * 1.2;
      this.leftTensionN = this.tensionN * 0.5;
      this.rightTensionN = this.tensionN * 0.5;
      this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);
      this.sinkRateMs = 0;
      this.actualDistM = this.kitePos.distanceTo(this.hands);
      this.apparentWindSpeed = Math.max(0, new THREE.Vector3().subVectors(this.windVector, this.pilotVel).length());
      if (this.input.deployDrone && this.kiteStatus === 'tangled') {
        this.deployRescueDrone();
      }
      this.updateKiteQuaternion(clampedDt);
      return;
    }

    // Handle crashed state (wingtip-roll recovery, Drone [T], or [R] Clean Launch Reset)
    if (this.kiteStatus === 'crashed') {
      if (this.input.deployDrone) {
        this.deployRescueDrone();
        return;
      }
      this.stepCrashedState(clampedDt);
      return;
    }

    // Handle landed resting state & Gain-Ground / Space relaunch
    if (this.kiteStatus === 'landed') {
      this.stepLandedState(clampedDt);
      return;
    }

    // Active flight step
    this.flightTimeSec += clampedDt;
    const spec = LINE_SPECS[this.lineWeight];

    // 1. Local Spherical Tangent Basis at Kite Position — shifts to 3D snag pivot when snagged!
    const effectiveAnchor = this.getEffectiveTetherAnchor();
    const effectiveRadius = this.getEffectiveTetherRadius();
    const rVec = new THREE.Vector3().subVectors(this.kitePos, effectiveAnchor);
    const dist = Math.max(0.5, rVec.length());
    this.actualDistM = this.kitePos.distanceTo(this.hands);
    const rHat = rVec.clone().divideScalar(dist);
    const worldUp = new THREE.Vector3(0, 1, 0);

    let eRight = new THREE.Vector3().crossVectors(rHat, worldUp);
    if (eRight.lengthSq() < 0.0025) {
      eRight.copy(this.lastValidRightAxis);
    } else {
      eRight.normalize();
      this.lastValidRightAxis.copy(eRight);
    }
    const eUp = new THREE.Vector3().crossVectors(eRight, rHat).normalize();

    // 2. Pilot Gain Ground vs. Give Ground radial velocity along the lines
    // Positive pilotRadialVel = walking toward kite (Give Ground -> slack!)
    // Negative pilotRadialVel = walking away from kite (Gain Ground -> taut + pull!)
    const pilotToKiteHat = new THREE.Vector3().subVectors(this.kitePos, this.hands).normalize();
    const pilotRadialVel = this.pilotVel.dot(pilotToKiteHat);
    const giveGroundSpeed = Math.max(0, pilotRadialVel);
    const gainGroundSpeed = Math.max(0, -pilotRadialVel);

    // 3. Local True Wind, Gust Tunnels (Mountain Pass only), & TRUE Relative Wind: W_rel = W_true - V_pilot
    const localWind = this.windVector.clone();
    let activeTunnel: string | null = null;
    let targetTunnelBoost = 0;
    let targetTunnelTurb = 0;
    if (this.levelId === 'pass') {
      const tunnelScale = this.gameMode === 'progressive' ? 0.92 : 0.78;
      for (const tunnel of GUST_TUNNELS) {
        const dx = this.kitePos.x - tunnel.center[0];
        const dy = this.kitePos.y - tunnel.center[1];
        const dz = this.kitePos.z - tunnel.center[2];
        const radialSq = dx * dx + dy * dy;
        if (radialSq < tunnel.radius * tunnel.radius && Math.abs(dz) < tunnel.length * 0.5) {
          const falloff = 1.0 - Math.sqrt(radialSq) / tunnel.radius;
          targetTunnelBoost = tunnel.speedBoost * tunnelScale * (0.45 + 0.55 * falloff);
          targetTunnelTurb = tunnel.turbulence * (0.45 + 0.55 * falloff);
          activeTunnel = tunnel.name;
          break;
        }
      }
    }
    const tunnelAlpha = 1 - Math.exp(-7.5 * clampedDt);
    this.tunnelBoostSmooth = THREE.MathUtils.lerp(this.tunnelBoostSmooth, targetTunnelBoost, tunnelAlpha);
    this.tunnelTurbulenceSmooth = THREE.MathUtils.lerp(this.tunnelTurbulenceSmooth, targetTunnelTurb, tunnelAlpha);
    if (this.tunnelBoostSmooth > 0.01) {
      localWind.z -= this.tunnelBoostSmooth;
      localWind.y += this.tunnelBoostSmooth * 0.14;
    }
    const tunnelTurbulence = this.tunnelTurbulenceSmooth;
    this.inGustTunnelName = activeTunnel;
    if (activeTunnel && activeTunnel !== this.prevTunnelName) {
      this.callbacks.onToast?.(`Gust Tunnel: ${activeTunnel}`, 'info');
    }
    this.prevTunnelName = activeTunnel;

    // Exact pilot-frame relative wind vector: apparentWind = trueWind - pilotVelocity
    const relWind = new THREE.Vector3().subVectors(localWind, this.pilotVel);
    const trueWindHoriz = new THREE.Vector3(localWind.x, 0, localWind.z);
    const trueWindHorizSpeed = Math.max(0.01, trueWindHoriz.length());
    const trueWindAxis = trueWindHoriz.clone().divideScalar(trueWindHorizSpeed);

    // Downwind component of relative wind along true wind axis (becomes <= 0 if pilot walks forward >= true wind!)
    const relDownwindSpeed = relWind.dot(trueWindAxis);
    const relHoriz = new THREE.Vector3(relWind.x, 0, relWind.z);
    const relHorizSpeed = relHoriz.length();
    // Smooth apparent wind speed felt across the wind window (eliminates step spikes on gust/walk changes)
    const rawApparentWindMag = relDownwindSpeed <= 0
      ? 0
      : Math.min(relHorizSpeed, relDownwindSpeed + Math.max(0, relHorizSpeed - relDownwindSpeed) * 0.4);
    const windSmoothAlpha = 1 - Math.exp(-11.0 * clampedDt);
    const apparentWindMag = THREE.MathUtils.lerp(this.apparentWindSpeed, rawApparentWindMag, windSmoothAlpha);
    this.apparentWindSpeed = apparentWindMag;

    // Wind window axis (horizontal downwind direction of relative wind when positive, else true wind)
    const windowAxis = relDownwindSpeed > 0.35 && relHorizSpeed > 0.35
      ? relHoriz.clone().divideScalar(relHorizSpeed)
      : trueWindAxis;

    // Wind window angle: 0° = dead-center downwind (Power Zone), 90° = neutral edge / zenith plane
    const windAlignment = THREE.MathUtils.clamp(rHat.dot(windowAxis), 0, 1);
    this.windAlignment = windAlignment;
    this.windowAngleDeg = THREE.MathUtils.radToDeg(Math.acos(windAlignment));

    const elevDeg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(rHat.y, -1, 1)));
    if (elevDeg >= 75) {
      this.windZone = 'Zenith';
    } else if (this.windowAngleDeg >= 78) {
      this.windZone = 'Window Edge';
    } else if (this.windowAngleDeg <= 46 && elevDeg < 52) {
      this.windZone = 'Power Zone';
    } else {
      this.windZone = 'Mid Window';
    }

    // 4. Gather conditioned steering, analog bridle pitch trim & trick inputs
    const pitchDelta = this.applyDeadzone(this.input.bridlePitchDelta);
    if (Math.abs(pitchDelta) > 0.01) {
      this.bridlePitchDeg = THREE.MathUtils.clamp(this.bridlePitchDeg + pitchDelta * 18.0 * clampedDt, 10.0, 44.0);
    }
    const rawSteer =
      (this.settings.controlScheme === 'mouse' ? this.input.steer : this.applyDeadzone(this.input.steer)) *
      this.settings.steerSensitivity;
    const pullFlare = this.input.pullFlare;
    const popEdge = this.input.popSlack && !this.prevPopSlack;
    this.prevPopSlack = this.input.popSlack;
    if (popEdge) {
      this.popBufferTimer = 0.38;
    } else if (this.popBufferTimer > 0) {
      this.popBufferTimer = Math.max(0, this.popBufferTimer - clampedDt);
    }

    // Smooth steering damped by physical line wraps, line snag severity, spar condition, and line weight sag in light wind
    const absWraps = Math.abs(this.lineTwistTurns);
    const hasDeepSnag =
      (this.leftSnag.active && this.leftSnag.severity === 'deep') ||
      (this.rightSnag.active && this.rightSnag.severity === 'deep');
    const snagFriction = hasDeepSnag ? 1.95 : this.lineSnagged ? 1.35 : 1.0;
    const sparFactor = 0.65 + 0.35 * this.sparHealth;

    // Tangible line weight feel: Heavy 150 lb lines bow & sag in light wind (< 12 mph / 5.4 m/s),
    // causing noticeably slower turn response, extra drag, and heavier sink until wind builds.
    const lightWindNorm = THREE.MathUtils.clamp((5.4 - apparentWindMag) / 3.4, 0, 1);
    const targetWeightSag =
      this.lineWeight === 'heavy'
        ? lightWindNorm * 0.62 + 0.08
        : this.lineWeight === 'medium'
          ? lightWindNorm * 0.22 + 0.02
          : lightWindNorm * 0.05;
    this.lineWeightSag = THREE.MathUtils.lerp(this.lineWeightSag, targetWeightSag, 1 - Math.exp(-5.0 * clampedDt));
    const lineWeightAgility =
      this.lineWeight === 'light'
        ? 1.08
        : this.lineWeight === 'medium'
          ? 1.0 - this.lineWeightSag * 0.22
          : 0.90 - this.lineWeightSag * 0.44;

    const wrapFriction = (1.0 + absWraps * 0.24 + Math.pow(Math.max(0, absWraps - 3.0), 1.65) * 0.20) * snagFriction;
    const steerSlewRate = Math.max(2.0, (13.5 * sparFactor * lineWeightAgility) / wrapFriction);
    const clampedSteerTarget = THREE.MathUtils.clamp(rawSteer, -1.5, 1.5);
    this.smoothedSteer = THREE.MathUtils.lerp(
      this.smoothedSteer,
      clampedSteerTarget,
      1 - Math.exp(-steerSlewRate * clampedDt)
    );

    // Quick-trick 1-key or bumper triggers (1=Axel L, 2=Axel R, 3=Turtle, 4=Fade, 5=Lazy Susan)
    const quickTrick = this.input.quickTrick;
    if (quickTrick === 'axel-left') {
      this.startAxel(-1);
    } else if (quickTrick === 'axel-right') {
      this.startAxel(1);
    } else if (quickTrick === 'turtle') {
      this.startTurtle();
    } else if (quickTrick === 'fade') {
      if (this.fadeAssistTimer > 0 && this.fadeAge > 0.25) {
        this.recoverFromTurtle();
      } else {
        this.axelState = 'none';
        this.lazySusanActive = false;
        this.turtleState = 'none';
        this.turtleAssistTimer = 0;
        this.turtleAge = 0;
        // Fade = belly up, nose toward pilot (~ -π). Enter via slack pancake, then settle inverted.
        this.fadeAssistTimer = 3.4;
        this.fadeAge = 0;
        this.flatSpinVel = 0;
        this.slackAmount = Math.max(this.slackAmount, 0.55);
        this.pitchTipVel = -4.8;
      }
    } else if (quickTrick === 'lazy-susan') {
      if (!this.lazySusanActive) {
        this.axelState = 'none';
        this.turtleState = 'active';
        this.turtleAssistTimer = 1.4;
        this.fadeAssistTimer = 0;
        this.lazySusanActive = true;
        this.lazySusanAwarded = false;
        this.lazySusanDir = this.smoothedSteer < -0.1 ? -1 : 1;
        this.lazySusanProgressRad = 0;
        this.slackAmount = Math.max(this.slackAmount, 0.50);
      }
    }

    // 5. Steering, Clean 360° Axel & Freestyle Slack-Line Tricks (Axel, Turtle, Lazy Susan, Fade) & Line Wraps
    const tearBias = (this.rightTear - this.leftTear) * 1.35;
    const wrapBias = absWraps > 3.5 ? Math.sign(this.lineTwistTurns) * (absWraps - 3.5) * 0.22 : 0;
    let snagYawBias = 0;
    if (this.leftSnag.active && !this.rightSnag.active) {
      snagYawBias = this.leftSnag.severity === 'deep' ? -1.45 : -0.95;
    } else if (this.rightSnag.active && !this.leftSnag.active) {
      snagYawBias = this.rightSnag.severity === 'deep' ? 1.45 : 0.95;
    }
    const lengthAgility = THREE.MathUtils.clamp(25.0 / Math.max(4.0, effectiveRadius), 0.78, 1.55);
    const turnResponsiveness =
      ((0.82 + Math.min(1.4, this.airspeed / 9.5)) * lengthAgility * sparFactor * lineWeightAgility * (pullFlare ? 1.15 : 1.0)) /
      wrapFriction;

    let dPsi = 0;
    let dFlatSpin = 0;

    const inTurtle = this.turtleState === 'active';
    const steerActive = Math.abs(rawSteer) > 0.22 || Math.abs(this.smoothedSteer) > 0.25;
    const steerEdge = Math.abs(rawSteer) > 0.26 && !this.prevSteerActive;
    this.prevSteerActive = Math.abs(rawSteer) > 0.22;
    const steerDir: -1 | 1 = (Math.abs(rawSteer) > 0.15 ? rawSteer : this.smoothedSteer) >= 0 ? 1 : -1;

    const moveSign = this.settings.invertPitch ? -1 : 1;
    const rawFwdInput = this.applyDeadzone(this.input.moveForward) * moveSign;
    const pullingBack = gainGroundSpeed > 0.25 || rawFwdInput < -0.25;
    const wantsRecover = pullFlare || pullingBack || popEdge;

    // Clean, reliable pull-out / recovery from Turtle, Lazy Susan, or Fade on tension / pull / pop
    let recoveredThisFrame = false;
    if (this.lazySusanActive && wantsRecover && this.lazySusanProgressRad > 0.45) {
      this.recoverFromTurtle();
      recoveredThisFrame = true;
    } else if (inTurtle && this.turtleAge > 0.18 && wantsRecover) {
      this.recoverFromTurtle();
      recoveredThisFrame = true;
    } else if (this.fadeAssistTimer > 0 && this.fadeAge > 0.25 && wantsRecover) {
      this.recoverFromTurtle();
      recoveredThisFrame = true;
    }

    // Easy 2-key Axel trigger: F + A or F + D (or pop-buffer + A or D) — no W chord required!
    const wantsAxel =
      !recoveredThisFrame &&
      this.axelState === 'none' &&
      this.turtleState === 'none' &&
      !this.lazySusanActive &&
      steerActive &&
      (this.input.popSlack || this.popBufferTimer > 0);

    // Easy 1-key Turtle trigger: Tap F alone while upright
    const wantsTurtle =
      !recoveredThisFrame &&
      this.axelState === 'none' &&
      this.turtleState === 'none' &&
      !this.lazySusanActive &&
      this.fadeAssistTimer <= 0 &&
      popEdge &&
      !steerActive;

    // Easy Lazy Susan trigger: While in Turtle, fresh steer tap on keyboard/DualSense (Mouse uses Tap LMB / 5)
    const wantsLazySusan =
      !recoveredThisFrame &&
      inTurtle &&
      this.turtleAge > 0.22 &&
      !this.lazySusanActive &&
      this.axelState === 'none' &&
      this.settings.controlScheme !== 'mouse' &&
      steerEdge;

    if (wantsAxel) {
      this.startAxel(steerDir);
      this.popBufferTimer = 0;
    } else if (wantsTurtle) {
      this.startTurtle();
    } else if (wantsLazySusan) {
      this.lazySusanActive = true;
      this.lazySusanAwarded = false;
      this.lazySusanDir = steerDir;
      this.lazySusanProgressRad = 0;
      this.turtleAssistTimer = Math.max(this.turtleAssistTimer, 1.3);
    }

    // Tick Turtle & Fade timers with clean auto-recovery so the kite never gets stuck upside-down
    if (this.turtleState === 'active' && !this.lazySusanActive) {
      this.turtleAge += clampedDt;
      if (giveGroundSpeed > 0.45 && this.turtleAge < 4.2) {
        this.turtleAssistTimer = Math.max(this.turtleAssistTimer, 0.45);
      } else if (this.turtleAssistTimer > 0) {
        this.turtleAssistTimer = Math.max(0, this.turtleAssistTimer - clampedDt);
      }
      if (this.turtleAssistTimer <= 0) {
        this.recoverFromTurtle();
      }
    }
    if (this.fadeAssistTimer > 0) {
      this.fadeAge += clampedDt;
      this.fadeAssistTimer = Math.max(0, this.fadeAssistTimer - clampedDt);
      if (this.fadeAssistTimer <= 0) {
        this.recoverFromTurtle();
      }
    }

    // Slack induction: Give Ground (W) or outrunning the wind dumps tension; F adds a crisp wrist pop!
    if (this.input.popSlack && !recoveredThisFrame && this.turtleState !== 'recovering') {
      this.slackAmount = Math.min(1.0, this.slackAmount + 0.52);
    }
    if (this.axelState === 'recovering' || this.turtleState === 'recovering') {
      this.slackAmount = Math.max(0.0, this.slackAmount - clampedDt * 5.2);
    } else if (this.axelState === 'spinning' || this.lazySusanActive) {
      this.slackAmount = Math.max(0.45, this.slackAmount);
    } else if (this.turtleState === 'active' || this.fadeAssistTimer > 0) {
      this.slackAmount = Math.max(0.42, this.slackAmount - clampedDt * 0.15);
    } else if (relDownwindSpeed <= 0.25) {
      // Walking forward at or faster than the wind completely dumps line tension
      this.slackAmount = Math.min(1.0, this.slackAmount + clampedDt * (1.8 + Math.max(0, -relDownwindSpeed) * 0.45));
    } else if (giveGroundSpeed > 0.35 && this.apparentWindSpeed < 3.4) {
      // Giving ground in light/moderate wind creates real slack
      this.slackAmount = Math.min(1.0, this.slackAmount + giveGroundSpeed * 0.32 * clampedDt);
    } else if (giveGroundSpeed > 0.5) {
      this.slackAmount = Math.min(0.75, this.slackAmount + giveGroundSpeed * 0.16 * clampedDt);
    } else if (gainGroundSpeed > 0.25 || pullFlare) {
      // Gain Ground (S) or Dual Pull (Space) takes up slack rapidly; double-tap back-sprint snaps lines taut!
      const burstBonus = this.input.backSprintBurst ? 4.5 : 0;
      const takeUpRate = 2.6 + gainGroundSpeed * 0.85 + (pullFlare ? 2.0 : 0) + burstBonus;
      this.slackAmount = Math.max(0.0, this.slackAmount - clampedDt * takeUpRate);
    } else if (this.apparentWindSpeed >= 2.2) {
      // Steady wind naturally keeps lines taut
      this.slackAmount = Math.max(0.0, this.slackAmount - clampedDt * (0.9 + this.apparentWindSpeed * 0.18));
    }

    if (this.snapStallHoldTimer > 0) {
      // Snap Stall: dump the sail and park nose-up with wing tips level.
      dPsi = 0;
      this.flatSpinVel *= Math.exp(-14.0 * clampedDt);
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad *= Math.exp(-10.0 * clampedDt);
      this.pitchTipVel = THREE.MathUtils.lerp(
        this.pitchTipVel,
        (0.06 - this.pitchTipRad) * 11.0,
        1 - Math.exp(-12.0 * clampedDt)
      );
    } else if (this.axelState === 'spinning') {
      // Real Axel: flat belly-down spin under slack, floating in place through a full 360°.
      const spinSpeed = 6.2 / Math.sqrt(Math.max(1.0, wrapFriction * 0.85));
      this.flatSpinVel = this.axelDir * spinSpeed;
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad += dFlatSpin;
      this.axelProgressRad += Math.abs(dFlatSpin);

      // Hold pancake / flat attitude (~ +π/2) so the spin reads as a true axel, not a tip roll
      this.pitchTipVel = THREE.MathUtils.lerp(
        this.pitchTipVel,
        (Math.PI * 0.48 - this.pitchTipRad) * 10.5,
        1 - Math.exp(-12.0 * clampedDt)
      );

      // Optional Half-Axel exit if player deliberately pulls Space midway (~180°)
      if (pullFlare && this.axelProgressRad >= Math.PI * 0.85 && this.axelProgressRad < Math.PI * 1.55) {
        this.headingPsi += Math.PI;
        this.flatSpinRad = 0;
        this.flatSpinVel = 0;
        this.axelState = 'recovering';
        this.axelRecoverTimer = 0.34;
        if (!this.halfAxelAwarded && this.axelCooldown <= 0) {
          this.halfAxelAwarded = true;
          this.axelCooldown = 1.6;
          this.awardTrick('Half-Axel', 120, 'Freestyle');
        }
      } else if (this.axelProgressRad >= Math.PI * 2 - 0.06) {
        // Full 360° Axel complete — wrap flatSpin cleanly to 0 and fly straight out!
        this.flatSpinRad = 0;
        this.flatSpinVel = 0;
        this.axelState = 'recovering';
        this.axelRecoverTimer = 0.40;
        this.slackAmount = 0.05;
        this.airspeed = Math.max(this.airspeed, 8.6);
        this.relaunchGraceTimer = Math.max(this.relaunchGraceTimer, 0.25);
        if (!this.axelAwarded && this.axelCooldown <= 0) {
          this.axelAwarded = true;
          this.halfAxelAwarded = true;
          this.axelCooldown = 1.8;
          this.awardTrick('Axel', 220, 'Freestyle');
        }
      }
    } else if (this.axelState === 'recovering') {
      // Smooth aerodynamic fly-out back to live upright forward flight
      this.axelRecoverTimer -= clampedDt;
      this.pitchTipVel = THREE.MathUtils.lerp(
        this.pitchTipVel,
        -this.pitchTipRad * 10.5,
        1 - Math.exp(-12.0 * clampedDt)
      );
      this.flatSpinRad *= Math.exp(-14.0 * clampedDt);
      this.flatSpinVel = 0;
      const steerRate = this.smoothedSteer * 2.2 * turnResponsiveness + tearBias + wrapBias + snagYawBias;
      dPsi = steerRate * clampedDt;
      if (this.axelRecoverTimer <= 0) {
        this.axelState = 'none';
        if (Math.abs(this.pitchTipRad) < 0.04) this.pitchTipRad = 0;
        this.flatSpinRad = 0;
      }
    } else if (this.lazySusanActive) {
      // Lazy Susan: one 360° while held in Turtle (belly up, nose away / ~ -π/2)
      const spinSpeed = 5.8 / Math.sqrt(Math.max(1.0, wrapFriction * 0.85));
      this.flatSpinVel = this.lazySusanDir * spinSpeed;
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad += dFlatSpin;
      this.lazySusanProgressRad += Math.abs(dFlatSpin);
      this.pitchTipVel = THREE.MathUtils.lerp(
        this.pitchTipVel,
        (-Math.PI * 0.5 - this.pitchTipRad) * 9.0,
        1 - Math.exp(-10.0 * clampedDt)
      );
      if (this.lazySusanProgressRad >= Math.PI * 2 - 0.06) {
        if (!this.lazySusanAwarded && this.lazySusanCooldown <= 0) {
          this.lazySusanAwarded = true;
          this.lazySusanCooldown = 2.2;
          this.awardTrick('Lazy Susan', 230, 'Freestyle');
        }
        this.recoverFromTurtle();
      }
    } else if (this.turtleState === 'recovering') {
      // Smooth aerodynamic pull-out from Turtle/Fade/Lazy Susan back to upright forward flight
      this.turtleRecoverTimer -= clampedDt;
      this.pitchTipVel = THREE.MathUtils.lerp(
        this.pitchTipVel,
        -this.pitchTipRad * 11.5,
        1 - Math.exp(-13.0 * clampedDt)
      );
      this.flatSpinRad *= Math.exp(-14.0 * clampedDt);
      this.flatSpinVel = 0;
      const steerRate = this.smoothedSteer * 2.2 * turnResponsiveness + tearBias + wrapBias + snagYawBias;
      dPsi = steerRate * clampedDt;
      if (this.turtleRecoverTimer <= 0 || Math.abs(this.pitchTipRad) < 0.05) {
        this.turtleState = 'none';
        this.pitchTipRad = 0;
        this.pitchTipVel = 0;
        this.flatSpinRad = 0;
        this.flatSpinVel = 0;
      }
    } else if (this.turtleState === 'active') {
      // Turtle: belly up, nose away (~ -π/2), hold still — competition float is ≥ 2 seconds
      dPsi = 0;
      this.flatSpinVel *= Math.exp(-12.0 * clampedDt);
      if (Math.abs(this.flatSpinVel) < 0.02) this.flatSpinVel = 0;
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad *= Math.exp(-8.0 * clampedDt);
      this.pitchTipVel = THREE.MathUtils.lerp(
        this.pitchTipVel,
        (-Math.PI * 0.5 - this.pitchTipRad) * 7.2,
        1 - Math.exp(-9.0 * clampedDt)
      );
    } else {
      const steerRate = this.smoothedSteer * 2.55 * turnResponsiveness + tearBias + wrapBias + snagYawBias;
      dPsi = steerRate * clampedDt;
      this.flatSpinVel *= Math.exp(-6.5 * clampedDt);
      dFlatSpin = this.flatSpinVel * clampedDt;
      this.flatSpinRad += dFlatSpin;

      // Fade: belly up, nose toward the pilot (~ -π). Distinct from Turtle's nose-away.
      if (this.fadeAssistTimer > 0) {
        this.pitchTipVel = THREE.MathUtils.lerp(
          this.pitchTipVel,
          (-Math.PI * 0.94 - this.pitchTipRad) * 6.0,
          1 - Math.exp(-7.5 * clampedDt)
        );
      } else if (this.slackAmount > 0.30) {
        this.pitchTipVel = THREE.MathUtils.lerp(
          this.pitchTipVel,
          -this.pitchTipRad * 3.2,
          1 - Math.exp(-5.0 * clampedDt)
        );
      } else {
        // Taut lines hold the kite crisply at its upright bridle attitude!
        this.pitchTipVel = THREE.MathUtils.lerp(
          this.pitchTipVel,
          -this.pitchTipRad * 8.5,
          1 - Math.exp(-9.5 * clampedDt)
        );
        this.flatSpinRad *= Math.exp(-7.5 * clampedDt);
      }
    }

    this.pitchTipRad = THREE.MathUtils.clamp(this.pitchTipRad + this.pitchTipVel * clampedDt, -Math.PI, Math.PI * 0.72);

    // Gentle weathervane / self-righting stability when neutral & flying upright (disabled in Mouse Flight so horizontal paths hold cleanly)
    if (
      this.settings.controlScheme !== 'mouse' &&
      this.axelState === 'none' &&
      this.turtleState === 'none' &&
      !this.lazySusanActive &&
      Math.abs(this.smoothedSteer) < 0.05 &&
      Math.abs(tearBias) < 0.05 &&
      this.slackAmount < 0.18
    ) {
      const sinPsi = Math.sin(this.headingPsi);
      if (Math.cos(this.headingPsi) > -0.25) {
        dPsi -= sinPsi * 0.42 * clampedDt;
      }
    }
    this.headingPsi += dPsi;

    // Cumulative physical line wraps (loops and flat spins twist the lines!)
    this.cumulativeTwistRad += dPsi + dFlatSpin;
    this.syncWrapCounters();

    const absWrapInt = Math.abs(this.wrapCount);
    if (absWrapInt >= spec.maxSafeWraps - 1 && this.wrapWarnShown < absWrapInt) {
      this.wrapWarnShown = absWrapInt;
      const dirTxt =
        this.wrapCount > 0
          ? this.settings.controlScheme === 'mouse'
            ? 'Left (Mouse ←)'
            : 'Left (A)'
          : this.settings.controlScheme === 'mouse'
            ? 'Right (Mouse →)'
            : 'Right (D)';
      this.callbacks.onToast?.(`Heavy Line Twist (${absWrapInt})! Spin ${dirTxt} to unwrap`, 'warn');
    } else if (absWrapInt < Math.max(2, spec.maxSafeWraps - 2)) {
      this.wrapWarnShown = 0;
    }

    // Wrap shear breakage check (Light lines snap sooner under twist + wind load!)
    if (
      this.flightTimeSec > 1.2 &&
      (absWraps >= spec.maxSafeWraps + 1.5 ||
        (absWraps >= spec.maxSafeWraps - 0.5 && this.tensionRatio > 0.78))
    ) {
      this.snapLine(`${spec.name} sheared from ${absWrapInt} heavy wraps under load!`);
      return;
    }

    while (this.headingPsi > Math.PI) this.headingPsi -= Math.PI * 2;
    while (this.headingPsi < -Math.PI) this.headingPsi += Math.PI * 2;

    const fHat = new THREE.Vector3()
      .addScaledVector(eUp, Math.cos(this.headingPsi))
      .addScaledVector(eRight, Math.sin(this.headingPsi))
      .normalize();

    // 6. Aerodynamic Lift, Window Position Power, Zenith/Edge Park Stability, & Stall
    const kiteCondition = this.getKiteCondition();
    const tearPenalty = THREE.MathUtils.clamp(0.45 + 0.55 * kiteCondition, 0.45, 1.0);
    const lightWindFactor = apparentWindMag < 5.5 ? spec.lightWindLiftBonus : 1.0;

    // Minimum effective wind needed to sustain lift based on line weight
    const minFlyWind = this.lineWeight === 'light' ? 1.55 : this.lineWeight === 'medium' ? 1.95 : 2.55;

    // Window power factor: 1.0 dead-center downwind, stays strong across a wider sky, then tapers authentically near the 78°–89° edge
    const sideDot = fHat.dot(windowAxis);
    const windowFactor = THREE.MathUtils.clamp(Math.pow(windAlignment, 0.56), 0.14, 1.0);
    const zenithSailFactor = elevDeg >= 72 ? THREE.MathUtils.clamp(0.48 + (apparentWindMag / 10.0) * 0.16, 0.48, 0.68) : 0;
    // Turning the nose back inward or diving down from the wider window edge immediately catches clean recovery airflow
    const edgeRecoveryFactor =
      this.windowAngleDeg >= 68 && (sideDot > 0.10 || fHat.y < -0.22)
        ? THREE.MathUtils.clamp(Math.max(sideDot, -fHat.y * 0.85), 0, 1) * 0.68
        : 0;
    const effectiveWindowWind = apparentWindMag * Math.max(windowFactor, zenithSailFactor, edgeRecoveryFactor);

    // Effective Angle of Attack (AoA)
    const flareAoaDelta = pullFlare ? 14.0 : 0;
    const speedStreamline = THREE.MathUtils.clamp((this.airspeed - 5.5) * 0.42, -3.0, 4.0);
    const targetAoa = THREE.MathUtils.clamp(
      this.bridlePitchDeg + flareAoaDelta - speedStreamline + this.slackAmount * 12.0,
      5.0,
      56.0
    );
    this.aoaDeg = THREE.MathUtils.lerp(this.aoaDeg, targetAoa, Math.min(1, clampedDt * 8.0));

    const aoaRad = THREE.MathUtils.degToRad(this.aoaDeg);
    const stallDrop = this.aoaDeg > 37 ? Math.max(0.28, 1.0 - (this.aoaDeg - 37) * 0.055) : 1.0;

    // True kite-sail apparent wind: W_app = W_true - V_kite_world = W_rel - V_kite_rel
    const apparentKiteVec = new THREE.Vector3().subVectors(relWind, this.kiteVelocity);
    const apparentKiteSpeed = apparentKiteVec.length();
    const apparentFactor = THREE.MathUtils.clamp(
      apparentKiteSpeed / Math.max(1.5, apparentWindMag + 1.0),
      0.55,
      1.65
    );

    const headingUp = Math.max(0, Math.cos(this.headingPsi));
    const zenithClimbDamp = elevDeg > 70
      ? THREE.MathUtils.lerp(1.0, THREE.MathUtils.clamp((86.5 - elevDeg) / 16.5, 0.0, 1.0), headingUp)
      : 1.0;

    const edgeOutDamp = this.windowAngleDeg > 76 && sideDot < 0
      ? THREE.MathUtils.clamp((89.0 - this.windowAngleDeg) / 13.0, 0.08, 1.0)
      : 1.0;

    const windowPower = Math.pow(windAlignment, 0.85);
    const backSprintPowerBoost = this.input.backSprintBurst && gainGroundSpeed > 1.0 ? 1.24 : 1.0;
    const aeroDrive =
      apparentWindMag *
      (0.32 + 0.92 * Math.max(windowPower, edgeRecoveryFactor * 0.72)) *
      apparentFactor *
      (0.95 + 0.58 * Math.cos(aoaRad)) *
      (0.55 + 0.85 * Math.sin(aoaRad)) *
      stallDrop *
      lightWindFactor *
      tearPenalty *
      zenithClimbDamp *
      edgeOutDamp *
      backSprintPowerBoost *
      (1.0 - this.slackAmount * 0.72);

    const gravityAlongF = -9.81 * fHat.y;
    const weightDragBoost = 1.0 + this.lineWeightSag * 1.25;
    const lineDrag = (spec.dragCoeff * this.lineLengthM * weightDragBoost + absWraps * 0.055 + (this.lineSnagged ? 0.35 : 0)) * this.airspeed;
    const flareBrake = pullFlare ? 5.8 : 0;

    const inCleanManeuver =
      this.axelState !== 'none' ||
      this.turtleState !== 'none' ||
      this.lazySusanActive ||
      this.fadeAssistTimer > 0 ||
      this.snapStallHoldTimer > 0;
    const isInsufficientWind = effectiveWindowWind < minFlyWind;
    const isHighAoaStall = this.aoaDeg > 38.0 && (apparentWindMag < 7.2 || pullFlare);
    const isSlackStalled = this.slackAmount > 0.36 && !inCleanManeuver;
    const isZenithParked =
      elevDeg >= 74 &&
      Math.cos(this.headingPsi) > 0.55 &&
      !isInsufficientWind &&
      !isSlackStalled &&
      !isHighAoaStall &&
      !inCleanManeuver &&
      Math.abs(this.smoothedSteer) < 0.2;

    const stalled =
      this.relaunchGraceTimer <= 0 &&
      !inCleanManeuver &&
      (isInsufficientWind || isHighAoaStall || isSlackStalled);

    if (this.snapStallHoldTimer > 0) {
      this.snapStallHoldTimer = Math.max(0, this.snapStallHoldTimer - clampedDt);
      this.kiteStatus = 'stalled';
      this.statusReason = 'Snap Stall — nose up, tips level. Walk forward to hold, pull to fly out.';
      this.airspeed = THREE.MathUtils.lerp(this.airspeed, 1.2, Math.min(1, clampedDt * 6.0));
      this.slackAmount = Math.max(this.slackAmount, 0.38);
      this.pitchTipVel = THREE.MathUtils.lerp(this.pitchTipVel, -this.pitchTipRad * 9.0, 1 - Math.exp(-10.0 * clampedDt));
      this.flatSpinVel *= Math.exp(-10.0 * clampedDt);
    } else if (this.axelState === 'spinning') {
      this.kiteStatus = 'flying';
      this.statusReason = 'Axel — flat spin under slack!';
      this.airspeed = THREE.MathUtils.lerp(this.airspeed, 1.6, Math.min(1, clampedDt * 5.0));
    } else if (this.axelState === 'recovering') {
      this.kiteStatus = 'flying';
      this.statusReason = 'Axel clean fly-out!';
      this.airspeed = Math.max(this.airspeed, 8.6);
    } else if (this.lazySusanActive) {
      this.kiteStatus = 'flying';
      this.statusReason = 'Lazy Susan — Turtle 360°!';
      this.airspeed = THREE.MathUtils.lerp(this.airspeed, 2.2, Math.min(1, clampedDt * 4.0));
    } else if (this.turtleState === 'recovering') {
      this.kiteStatus = 'flying';
      this.statusReason = 'Turtle pull-out — back in clean flight!';
      this.airspeed = Math.max(this.airspeed, 8.4);
    } else if (this.fadeAssistTimer > 0) {
      this.kiteStatus = 'flying';
      this.statusReason = 'Fade — belly up, nose toward you. Pull Back or Space to recover.';
      this.airspeed = THREE.MathUtils.lerp(this.airspeed, 1.8, Math.min(1, clampedDt * 3.5));
    } else if (this.turtleState === 'active') {
      const isSym = this.settings.controlScheme === 'symmetric';
      const isMouse = this.settings.controlScheme === 'mouse';
      const isDual = this.settings.controlScheme === 'dualsense';
      this.kiteStatus = 'flying';
      this.statusReason = isMouse
        ? 'Turtle Float-Down — [S/↓], [Wheel ↑] or [Space] to Recover'
        : isSym
          ? 'Turtle Float-Down — [X/./↓], [Space] or [F] to Recover'
          : isDual
            ? 'Turtle Float-Down — [L-Stick ↓], [R1/✕] or [△] to Recover'
            : 'Turtle Float-Down — [S], [Space] or [F] to Recover';
      this.airspeed = THREE.MathUtils.lerp(this.airspeed, 1.8, Math.min(1, clampedDt * 4.5));
    } else if (stalled) {
      const isSym = this.settings.controlScheme === 'symmetric';
      const isMouse = this.settings.controlScheme === 'mouse';
      const backKey = isSym ? '[X / . / ↓]' : isMouse ? '[S / ↓]' : '[S]';
      this.kiteStatus = 'stalled';
      this.statusReason = isSlackStalled
        ? isMouse
          ? 'Slack Stall — Left-Click for Axel, or Walk Back [S / ↓] to recover'
          : isSym
            ? 'Slack Stall (Give Ground) — tap [Q] for Axel, or Walk Back [X / . / ↓] to recover'
            : 'Slack Stall (Give Ground) — tap [F]+[A or D] for Axel, or Walk Back [S] to recover'
        : isHighAoaStall
          ? `Flare Stall (${Math.round(this.aoaDeg)}°) — release ${isMouse ? '[Right-Click / Space]' : '[Space]'} or Gain Ground ${backKey}`
          : relDownwindSpeed <= 0.35
            ? `Outran Wind! Walk Back ${backKey} (Gain Ground) to rebuild apparent wind`
            : this.windowAngleDeg > 72
              ? `Low Wind at Window Edge — Steer to Center or Walk Back ${backKey} (Gain Ground)!`
              : `Light Wind Stall — Walk Back ${backKey} (Gain Ground) for apparent wind!`;
      this.airspeed = Math.max(0.8, this.airspeed - 3.6 * clampedDt);
    } else {
      const steerKey =
        this.settings.controlScheme === 'symmetric'
          ? '[S or ;]'
          : this.settings.controlScheme === 'mouse'
            ? '[Move Mouse]'
            : '[A or D]';
      this.kiteStatus = 'flying';
      this.statusReason = activeTunnel
        ? `Riding ${activeTunnel}`
        : isZenithParked
          ? `Zenith Park (12 o'clock) — Steer ${steerKey} to dive into the window`
          : this.input.backSprintBurst && gainGroundSpeed > 1.0
            ? `Power Sprint Back (+${(gainGroundSpeed * MS_TO_MPH).toFixed(1)} mph boost!)`
            : gainGroundSpeed > 0.45
              ? `Gaining Ground (+${(gainGroundSpeed * MS_TO_MPH).toFixed(1)} mph apparent wind)`
              : `${this.windZone} • Clean airflow`;

      const targetAirspeed = isZenithParked
        ? Math.max(1.2, aeroDrive * 0.45)
        : Math.max(2.6, aeroDrive * 1.35);
      const gravTerm = isZenithParked ? 0 : gravityAlongF * 0.38;
      const targetAccel = (targetAirspeed - this.airspeed) * 1.9 + gravTerm - lineDrag * 0.45 - flareBrake;
      this.airspeed = THREE.MathUtils.clamp(this.airspeed + targetAccel * clampedDt, isZenithParked ? 0.6 : 2.2, 24.5);
    }

    // 7. Integrate Kite Position on / inside Fixed-Length Tether Sphere anchored to live `this.hands`
    this.kiteVelocity.copy(fHat).multiplyScalar(this.airspeed);

    const isInvertedFloat = Math.abs(this.pitchTipRad) > 1.8;
    let liftBalance: number;
    if (this.axelState === 'spinning' || this.lazySusanActive) {
      // Gentle buoyancy during flat spin so the kite hovers cleanly instead of plummeting mid-Axel
      liftBalance = 0.25;
      this.kiteVelocity.multiplyScalar(0.35);
    } else if (this.axelState === 'recovering' || this.turtleState === 'recovering') {
      liftBalance = 1.6;
    } else if (this.turtleState === 'active') {
      // Realistic Turtle float-down: kite lies on its back, loses forward flight drive, and settles gently downward in the wind
      const windCushion = THREE.MathUtils.clamp(apparentWindMag * 0.14, 0.25, 1.05);
      const gentleSink = -(2.30 - windCushion); // ~ -1.25 to -2.05 m/s smooth descent
      const leafSway = Math.sin(this.simTime * 2.3) * 0.52;
      this.kiteVelocity.set(
        eRight.x * leafSway + windowAxis.x * 0.55,
        gentleSink,
        eRight.z * leafSway + windowAxis.z * 0.55
      );
      liftBalance = 0;
    } else if (this.fadeAssistTimer > 0) {
      // Inverted Fade glides gently downward with soft breeze cushion
      const windCushion = THREE.MathUtils.clamp(apparentWindMag * 0.12, 0.2, 0.85);
      this.kiteVelocity.set(
        eRight.x * Math.sin(this.simTime * 1.9) * 0.35 + windowAxis.x * 0.4,
        -(1.45 - windCushion),
        eRight.z * Math.sin(this.simTime * 1.9) * 0.35 + windowAxis.z * 0.4
      );
      liftBalance = 0;
    } else if (this.relaunchGraceTimer > 0) {
      liftBalance = 3.0;
    } else if (stalled) {
      const windDeficit = Math.max(0, minFlyWind - effectiveWindowWind);
      liftBalance = isInvertedFloat
        ? -0.85
        : -(1.45 + this.slackAmount * 0.85 + windDeficit * 0.65);
    } else if (isZenithParked) {
      const targetElev = 82.0;
      liftBalance = THREE.MathUtils.clamp((targetElev - elevDeg) * 0.18, -0.6, 0.8);
    } else {
      const rawLift = Math.sin(aoaRad) * stallDrop * effectiveWindowWind * 0.82 * lightWindFactor * tearPenalty;
      const weightSink = this.lineWeightSag * 1.15;
      liftBalance = rawLift - 0.82 - weightSink;
      if (liftBalance > 0) {
        // Taper upward buoyancy when nose is pointed sideways/downward so dives track cleanly without fighting lift
        const diveLiftScale = THREE.MathUtils.clamp((fHat.y + 0.55) / 0.85, 0.12, 1.0);
        liftBalance *= diveLiftScale;
      }
      if (elevDeg > 78 && liftBalance > 0) {
        liftBalance *= THREE.MathUtils.clamp((86.5 - elevDeg) / 8.5, 0, 1);
      }
    }
    this.kiteVelocity.y += THREE.MathUtils.clamp(liftBalance, -3.8, 3.8);

    // Downwind drift into the wind pocket when lines have slack (wind pushes sail downwind to re-tension!)
    if (this.slackAmount > 0.12 && relDownwindSpeed > 0.2) {
      this.kiteVelocity.addScaledVector(windowAxis, this.slackAmount * Math.min(2.2, relDownwindSpeed * 0.45));
    }

    if (tunnelTurbulence > 0) {
      this.kiteVelocity.x += Math.sin(this.simTime * 11.3) * tunnelTurbulence * 0.65;
      this.kiteVelocity.y += Math.cos(this.simTime * 9.7) * tunnelTurbulence * 0.42;
    }

    this.kitePos.addScaledVector(this.kiteVelocity, clampedDt);

    // Enforce active 3D snag pivot tether constraints first (shortened swinging radius around tree/rock!)
    let snagClamped = false;
    const activeSnags: LineSnagState[] = [];
    if (this.leftSnag.active) activeSnags.push(this.leftSnag);
    if (this.rightSnag.active) activeSnags.push(this.rightSnag);

    for (const snag of activeSnags) {
      const pVec = new THREE.Vector3().subVectors(this.kitePos, snag.pivot);
      const pDist = pVec.length();
      if (pDist > 0.01 && pDist > snag.freeLength) {
        pVec.multiplyScalar(snag.freeLength / pDist);
        this.kitePos.copy(snag.pivot).add(pVec);
        const pHat = pVec.clone().normalize();
        const radVel = this.kiteVelocity.dot(pHat);
        if (radVel > 0) {
          this.kiteVelocity.addScaledVector(pHat, -radVel);
        }
        this.slackAmount = Math.max(0, this.slackAmount - clampedDt * 3.8);
        snagClamped = true;
      }
    }

    // Also enforce fixed `lineLengthM` tether anchored to the pilot's live 3D `this.hands`
    const newRVec = new THREE.Vector3().subVectors(this.kitePos, this.hands);
    const newDist = newRVec.length();
    if (newDist > 0.01) {
      if (newDist > this.lineLengthM) {
        newRVec.multiplyScalar(this.lineLengthM / newDist);
        this.kitePos.copy(this.hands).add(newRVec);
        const rN = newRVec.clone().normalize();
        const radVel = this.kiteVelocity.dot(rN);
        if (radVel > 0) {
          this.kiteVelocity.addScaledVector(rN, -radVel);
        }
        this.slackAmount = Math.max(0, this.slackAmount - clampedDt * 3.2);
      } else if (
        !snagClamped &&
        !stalled &&
        this.slackAmount < 0.18 &&
        giveGroundSpeed < 0.25 &&
        apparentWindMag >= minFlyWind
      ) {
        // Steady wind inflates the kite out to the active effective tether radius (hands or snag pivot)
        const effVec = new THREE.Vector3().subVectors(this.kitePos, effectiveAnchor);
        const effDist = effVec.length();
        if (effDist > 0.2 && effDist < effectiveRadius) {
          const targetDist = THREE.MathUtils.lerp(effDist, effectiveRadius, Math.min(1, clampedDt * 5.5));
          effVec.normalize().multiplyScalar(targetDist);
          this.kitePos.copy(effectiveAnchor).add(effVec);
        }
      }
    }

    // Soft Wind-Window Edge Plane: kite cannot fly upwind past the ~89° edge of the wind window
    const postR = new THREE.Vector3().subVectors(this.kitePos, this.hands);
    const windProj = postR.dot(windowAxis);
    const minWindProj = Math.max(0.35, this.lineLengthM * 0.018); // ~89.0° max edge
    if (windProj < minWindProj) {
      postR.addScaledVector(windowAxis, minWindProj - windProj);
      if (postR.length() > this.lineLengthM) {
        postR.normalize().multiplyScalar(this.lineLengthM);
      }
      this.kitePos.copy(this.hands).add(postR);
    }

    this.actualDistM = this.kitePos.distanceTo(this.hands);
    this.sinkRateMs = Math.max(0, -this.kiteVelocity.y);

    // 8. Compute Line Tension (Newtons) — reflects Apparent Wind, Window Zone, Airspeed, Wraps & Snag Pivot!
    const relSpeed = effectiveWindowWind + this.airspeed * 0.42;
    const aeroPull =
      0.34 *
      relSpeed *
      relSpeed *
      (0.38 + Math.sin(aoaRad) * 0.96 * stallDrop) *
      (0.32 + 0.68 * windowPower) *
      (1.0 - (this.leftTear + this.rightTear) * 0.12);
    const centrifugalPull = (0.42 * this.airspeed * this.airspeed) / Math.max(4, effectiveRadius);
    const flarePull = pullFlare ? 11.0 : 0;
    const pilotPullN = gainGroundSpeed * (this.input.backSprintBurst ? 7.8 : 5.2);
    const wrapTensionN = absWraps * 5.2 + Math.pow(Math.max(0, absWraps - 3.5), 1.55) * 7.2;
    let snagTensionN = 0;
    if (this.leftSnag.active) {
      snagTensionN += this.leftSnag.severity === 'deep' ? 16.0 + Math.abs(this.leftSnag.wrapAngleRad) * 6.5 : 10.5;
      if (this.leftSnag.freeLength <= 1.35) snagTensionN += 28.0; // pulling hard against tree!
    }
    if (this.rightSnag.active) {
      snagTensionN += this.rightSnag.severity === 'deep' ? 16.0 + Math.abs(this.rightSnag.wrapAngleRad) * 6.5 : 10.5;
      if (this.rightSnag.freeLength <= 1.35) snagTensionN += 28.0;
    }
    const slackScale = 1.0 - this.slackAmount * 0.88;
    const rawTension =
      (stalled ? Math.max(1.2, 2.5 + effectiveWindowWind * 1.4) : aeroPull + centrifugalPull + flarePull + pilotPullN) *
        slackScale +
      wrapTensionN +
      snagTensionN;

    this.tensionN = THREE.MathUtils.lerp(this.tensionN, rawTension, 1 - Math.exp(-8.0 * clampedDt));
    const snagShareBias =
      (this.rightSnag.active ? (this.rightSnag.severity === 'deep' ? 0.24 : 0.15) : 0) -
      (this.leftSnag.active ? (this.leftSnag.severity === 'deep' ? 0.24 : 0.15) : 0);
    const targetRightShare = THREE.MathUtils.clamp(
      0.5 + this.smoothedSteer * 0.28 + (this.rightTear - this.leftTear) * 0.12 + snagShareBias,
      0.10,
      0.90
    );
    this.smoothedRightShare = THREE.MathUtils.lerp(
      this.smoothedRightShare,
      targetRightShare,
      1 - Math.exp(-12.0 * clampedDt)
    );
    this.rightTensionN = this.tensionN * this.smoothedRightShare;
    this.leftTensionN = this.tensionN * (1.0 - this.smoothedRightShare);

    // Real-world line wear & fatigue: weakened lines snap at lower tension!
    const minLineHealth = Math.min(this.leftLineHealth, this.rightLineHealth);
    this.effectiveMaxTensionN = spec.maxTensionN * (0.35 + 0.65 * minLineHealth);
    this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);

    // Gradual line abrasion from excessive wraps under load
    if (absWraps >= 3.0 && this.tensionN > 14.0) {
      const wrapWear = (absWraps - 2.2) * 0.009 * Math.min(1.5, this.tensionRatio) * clampedDt;
      this.inflictLineWear('both', wrapWear);
    }
    // High-load gust fatigue above 82% of rated strength
    if (this.flightTimeSec > 1.2 && this.tensionRatio > 0.82) {
      const loadWear = (this.tensionRatio - 0.82) * 0.065 * clampedDt;
      this.inflictLineWear('both', loadWear);
    }

    // Critically frayed line snaps under even moderate load
    if (this.flightTimeSec > 1.2 && minLineHealth <= 0.05 && this.tensionN > 16.0) {
      this.snapLine(`${spec.name} frayed through from repeated abrasion & wear!`);
      return;
    }

    // Over-tension snap & tear checks (against weakened effectiveMaxTensionN!)
    if (this.flightTimeSec > 1.2 && this.tensionRatio > 1.0) {
      this.overTensionTimer += clampedDt;
      if (this.overTensionTimer > 0.34 || this.tensionRatio > 1.32) {
        const wearNote = minLineHealth < 0.85 ? ` — frayed to ${Math.round(minLineHealth * 100)}%` : '';
        this.snapLine(
          `${spec.name} snapped at ${Math.round(this.tensionN)} N (Limit ${Math.round(this.effectiveMaxTensionN)} N${wearNote})!`
        );
        return;
      }
    } else {
      this.overTensionTimer = Math.max(0, this.overTensionTimer - clampedDt * 1.5);
    }

    if (this.flightTimeSec > 1.5 && this.tensionRatio > 0.92) {
      this.highStressTearTimer += clampedDt;
      if (this.highStressTearTimer > 1.2) {
        this.highStressTearTimer = 0;
        this.inflictTear(Math.random() < 0.5 ? 'left' : 'right', 0.22);
        this.inflictSparDamage(0.06);
      }
    } else {
      this.highStressTearTimer = 0;
    }

    this.updateKiteQuaternion(clampedDt);

    // 9. Clean Landing Envelope Check (shared criteria with touchdown resolution)
    const groundYHere = getTerrainHeight(this.kitePos.x, this.kitePos.z);
    const altitudeAboveGround = Math.max(0, this.kitePos.y - groundYHere);
    this.landingReady = altitudeAboveGround < 3.8 && this.evaluateLandingEnvelope(this.sinkRateMs);

    // 10. Multi-Point 3D Collisions (Mountains/Cliffs, Pine Trees, Terrain/Landing)
    if (this.resolveWorldCollisions(clampedDt)) {
      return;
    }

    // 11. Bird / Coastal Seagull Collision Check (Mountain Pass & Exotic Beach)
    if ((this.levelId === 'pass' || this.levelId === 'beach') && this.birdCooldown <= 0) {
      for (const bird of this.birds) {
        if (bird.position.distanceToSquared(this.kitePos) < 1.55 * 1.55) {
          this.birdCooldown = 3.5;
          this.tensionN += 22.0;
          this.airspeed = Math.max(3.5, this.airspeed * 0.65);
          this.headingPsi += (Math.random() < 0.5 ? -1 : 1) * 0.75;
          this.inflictTear(Math.random() < 0.5 ? 'left' : 'right', 0.28);
          this.inflictSparDamage(0.08);
          this.callbacks.onBirdHit?.();
          this.callbacks.onToast?.(
            this.levelId === 'beach' ? 'Seagull Strike! Sail panel torn' : 'Bird Strike! Sail panel torn',
            'warn'
          );
          break;
        }
      }
    }

    // 11B. Golden Point Bird Collision Check (KITE ONLY — hitting with lines does NOT count!)
    if (this.kiteStatus === 'flying' || this.kiteStatus === 'stalled') {
      const kSegDx = this.kitePos.x - this.prevKitePos.x;
      const kSegDy = this.kitePos.y - this.prevKitePos.y;
      const kSegDz = this.kitePos.z - this.prevKitePos.z;
      const kSegLenSq = kSegDx * kSegDx + kSegDy * kSegDy + kSegDz * kSegDz;

      for (const gb of this.goldenBirds) {
        if (!gb.active) continue;
        let tHit = 1.0;
        if (kSegLenSq > 1e-6) {
          tHit = THREE.MathUtils.clamp(
            ((gb.position.x - this.prevKitePos.x) * kSegDx +
              (gb.position.y - this.prevKitePos.y) * kSegDy +
              (gb.position.z - this.prevKitePos.z) * kSegDz) /
              kSegLenSq,
            0,
            1
          );
        }
        const dx = this.prevKitePos.x + kSegDx * tHit - gb.position.x;
        const dy = this.prevKitePos.y + kSegDy * tHit - gb.position.y;
        const dz = this.prevKitePos.z + kSegDz * tHit - gb.position.z;
        // True 3D kite-body radius + bird size (depth matters: must match kite's 3D position, not lines!)
        const hitRadius = 1.10 * gb.sizeScale + 0.65;
        if (dx * dx + dy * dy + dz * dz <= hitRadius * hitRadius) {
          gb.active = false;
          this.goldenBirdsHit += 1;

          if (this.comboTimer > 0) {
            this.comboCount += 1;
          } else {
            this.comboCount = 1;
          }
          this.comboTimer = 5.4;
          this.comboMultiplier = Math.min(2.5, 1.0 + (this.comboCount - 1) * 0.25);
          if (this.comboCount > this.bestCombo) this.bestCombo = this.comboCount;
          if (this.comboMultiplier > this.bestComboMultiplier) this.bestComboMultiplier = this.comboMultiplier;

          const pts = Math.round(gb.points * this.comboMultiplier);
          this.score += pts;

          this.callbacks.onGoldenBirdHit?.({
            points: pts,
            position: gb.position.clone(),
            sizeScale: gb.sizeScale,
            depthM: gb.depthM,
          });
          const sizeTag = gb.sizeScale <= 0.8 ? 'Small ' : gb.sizeScale >= 1.25 ? 'Large ' : '';
          const comboStr = this.comboMultiplier > 1 ? ` ${this.comboMultiplier.toFixed(1)}x` : '';
          this.callbacks.onToast?.(`${sizeTag}Golden Bird! +${pts}${comboStr}`, 'info');
        }
      }
    }

    // 12. Precision Wind Ring Check (swept-segment + tether-sphere angular cone, chains with combo & pattern sequence)
    if (this.kiteStatus === 'flying' || this.kiteStatus === 'stalled') {
      const segDx = this.kitePos.x - this.prevKitePos.x;
      const segDy = this.kitePos.y - this.prevKitePos.y;
      const segDz = this.kitePos.z - this.prevKitePos.z;
      const segLenSq = segDx * segDx + segDy * segDy + segDz * segDz;

      const kiteRelX = this.kitePos.x - this.hands.x;
      const kiteRelY = this.kitePos.y - this.hands.y;
      const kiteRelZ = this.kitePos.z - this.hands.z;
      const kiteDist = Math.hypot(kiteRelX, kiteRelY, kiteRelZ);
      const radialTolerance = Math.max(3.6, this.lineLengthM * 0.18);

      for (const gate of this.gates) {
        if (gate.passed) continue;

        const gcx = gate.position[0];
        const gcy = gate.position[1];
        const gcz = gate.position[2];

        // A) Closest point on swept segment [prevKitePos, kitePos] to gate center
        let tSeg = 1.0;
        if (segLenSq > 1e-6) {
          tSeg = THREE.MathUtils.clamp(
            ((gcx - this.prevKitePos.x) * segDx +
              (gcy - this.prevKitePos.y) * segDy +
              (gcz - this.prevKitePos.z) * segDz) /
              segLenSq,
            0,
            1
          );
        }
        const nearX = this.prevKitePos.x + segDx * tSeg - gcx;
        const nearY = this.prevKitePos.y + segDy * tSeg - gcy;
        const nearZ = this.prevKitePos.z + segDz * tSeg - gcz;
        const hitRadius3D = gate.radius * 1.05;
        let cleared = nearX * nearX + nearY * nearY + nearZ * nearZ <= hitRadius3D * hitRadius3D;

        // B) Angular ray-cylinder check from pilot's hands through the ring (tightened for true precision)
        if (!cleared && kiteDist > 1.0) {
          const gateRelX = gcx - this.hands.x;
          const gateRelY = gcy - this.hands.y;
          const gateRelZ = gcz - this.hands.z;
          const gateDist = Math.hypot(gateRelX, gateRelY, gateRelZ);
          if (gateDist > 1.0 && Math.abs(kiteDist - gateDist) <= radialTolerance) {
            const invGateDist = 1.0 / gateDist;
            const dirX = gateRelX * invGateDist;
            const dirY = gateRelY * invGateDist;
            const dirZ = gateRelZ * invGateDist;
            const proj = kiteRelX * dirX + kiteRelY * dirY + kiteRelZ * dirZ;
            if (proj > 0) {
              const perpX = kiteRelX - dirX * proj;
              const perpY = kiteRelY - dirY * proj;
              const perpZ = kiteRelZ - dirZ * proj;
              const coneRadius = gate.radius * 1.02 * (proj / gateDist);
              if (perpX * perpX + perpY * perpY + perpZ * perpZ <= coneRadius * coneRadius) {
                cleared = true;
              }
            }
          }
        }

        if (cleared) {
          gate.passed = true;
          gate.clearedAt = this.simTime;
          this.gatesCleared += 1;
          this.patternIdleTimer = 0;

          const inOrder = gate.orderIndex === this.nextExpectedGateOrder;
          if (!inOrder) {
            this.patternAllInOrder = false;
          }

          // Advance next expected ring to the lowest uncleared orderIndex
          let nextOrder = this.gates.length;
          let clearedInPattern = 0;
          for (const g of this.gates) {
            if (g.passed) {
              clearedInPattern += 1;
            } else if (g.orderIndex < nextOrder) {
              nextOrder = g.orderIndex;
            }
          }
          this.nextExpectedGateOrder = nextOrder;

          // Update combo multiplier (tightened ramp & window)
          if (this.comboTimer > 0) {
            this.comboCount += 1;
          } else {
            this.comboCount = 1;
          }
          this.comboTimer = 5.4;
          this.comboMultiplier = Math.min(2.5, 1.0 + (this.comboCount - 1) * 0.25);
          if (this.comboCount > this.bestCombo) this.bestCombo = this.comboCount;
          if (this.comboMultiplier > this.bestComboMultiplier) this.bestComboMultiplier = this.comboMultiplier;

          const patternComplete = clearedInPattern >= this.gates.length;
          const sequenceBonus = inOrder ? 65 : 0;
          const tunnelBonus = activeTunnel ? 75 : 0;
          const patternBonus = patternComplete ? (this.patternAllInOrder ? 480 : 300) : 0;
          const basePts = gate.points + sequenceBonus + tunnelBonus + patternBonus;
          const pts = Math.round(basePts * this.comboMultiplier);
          this.score += pts;

          this.callbacks.onGateCleared?.({
            points: pts,
            position: new THREE.Vector3(gcx, gcy, gcz),
            sequenceIndex: clearedInPattern - 1,
            inOrder,
            patternComplete,
            patternName: this.activePatternName,
            hue: gate.hue,
          });

          const comboStr = this.comboMultiplier > 1 ? ` ${this.comboMultiplier.toFixed(1)}x` : '';
          if (patternComplete) {
            const perfLabel = this.patternAllInOrder ? 'Perfect ' : '';
            this.callbacks.onToast?.(
              `${perfLabel}${this.activePatternName}! +${pts}${comboStr}`,
              'info'
            );
            this.patternRespawnTimer = 0.85;
          } else {
            const seqTag = inOrder ? ' ★' : '';
            this.callbacks.onToast?.(
              `Ring ${clearedInPattern}/${this.gates.length}${seqTag} +${pts}${comboStr}`,
              'info'
            );
          }
        }
      }
    }

    // 13. Dual-Line Trick Detection across Precision, Freestyle & Power Disciplines
    this.detectTricks(clampedDt, dPsi, dFlatSpin, windAlignment, altitudeAboveGround);

    // Continuous soaring score (tightened so active precision & tricks drive stage progress)
    const scoreRate = (activeTunnel ? 14 : 5) * (0.45 + this.tensionRatio * 0.55);
    this.score += scoreRate * clampedDt;

    if (this.score > this.bestScore) this.bestScore = Math.floor(this.score);
    if (this.flightTimeSec > this.bestTimeSec) this.bestTimeSec = this.flightTimeSec;

    // Progressive Play stage timer & target score evaluation
    if (this.gameMode === 'progressive' && this.progressiveStatus === 'active') {
      const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
      this.stageTimeRemainingSec = Math.max(0, this.stageTimeRemainingSec - clampedDt);
      if (Math.floor(this.score) >= stage.targetScore) {
        this.completeProgressiveStage();
        return;
      }
      if (this.stageTimeRemainingSec <= 0) {
        this.failProgressiveStage(
          `Time expired at ${Math.floor(this.score).toLocaleString()} / ${stage.targetScore.toLocaleString()} pts!`
        );
        return;
      }
    }
  }

  private evaluateLandingEnvelope(sinkRate: number): boolean {
    const absHeading = Math.abs(this.headingPsi);
    const isUprightTwoPoint = absHeading < 0.62 && Math.abs(this.pitchTipRad) < 0.60;
    const isControlledPancake = this.pitchTipRad > 0.72 && absHeading < 0.80 && sinkRate < 2.1;
    const isLowSpeed = this.airspeed < 5.4 && sinkRate < 2.5;
    const isLowPower =
      this.windowAngleDeg > 70 ||
      this.kiteStatus === 'stalled' ||
      this.slackAmount > 0.26 ||
      (this.input.pullFlare && this.airspeed < 4.6);
    return isLowSpeed && isLowPower && (isUprightTwoPoint || isControlledPancake);
  }

  private getEffectiveTetherAnchor(): THREE.Vector3 {
    const lAct = this.leftSnag.active;
    const rAct = this.rightSnag.active;
    if (lAct && rAct) {
      return new THREE.Vector3().addVectors(this.leftSnag.pivot, this.rightSnag.pivot).multiplyScalar(0.5);
    }
    if (lAct || rAct) {
      const snag = lAct ? this.leftSnag : this.rightSnag;
      const distToPivot = this.kitePos.distanceTo(snag.pivot);
      const tautWeight = THREE.MathUtils.clamp((distToPivot - (snag.freeLength - 2.6)) / 2.6, 0.35, 1.0);
      const blend = snag.severity === 'deep' ? Math.max(0.55, tautWeight) : tautWeight * 0.65;
      return new THREE.Vector3().lerpVectors(this.hands, snag.pivot, blend);
    }
    return this.hands.clone();
  }

  private getEffectiveTetherRadius(): number {
    const lAct = this.leftSnag.active;
    const rAct = this.rightSnag.active;
    if (lAct && rAct) {
      return Math.min(this.leftSnag.freeLength, this.rightSnag.freeLength);
    }
    if (lAct) return this.leftSnag.freeLength;
    if (rAct) return this.rightSnag.freeLength;
    return this.lineLengthM;
  }

  private enforceAllTetherConstraints(): void {
    if (this.leftSnag.active) {
      const v = new THREE.Vector3().subVectors(this.kitePos, this.leftSnag.pivot);
      if (v.length() > this.leftSnag.freeLength) {
        v.normalize().multiplyScalar(this.leftSnag.freeLength);
        this.kitePos.copy(this.leftSnag.pivot).add(v);
      }
    }
    if (this.rightSnag.active) {
      const v = new THREE.Vector3().subVectors(this.kitePos, this.rightSnag.pivot);
      if (v.length() > this.rightSnag.freeLength) {
        v.normalize().multiplyScalar(this.rightSnag.freeLength);
        this.kitePos.copy(this.rightSnag.pivot).add(v);
      }
    }
    const rCheck = new THREE.Vector3().subVectors(this.kitePos, this.hands);
    if (rCheck.length() > this.lineLengthM) {
      rCheck.normalize().multiplyScalar(this.lineLengthM);
      this.kitePos.copy(this.hands).add(rCheck);
    }
  }

  private deflectHeadingFromVelocity(): void {
    const anchor = this.getEffectiveTetherAnchor();
    const rHat = new THREE.Vector3().subVectors(this.kitePos, anchor);
    if (rHat.lengthSq() < 1e-4) return;
    rHat.normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    let eRight = new THREE.Vector3().crossVectors(rHat, worldUp);
    if (eRight.lengthSq() < 1e-4) eRight.set(1, 0, 0);
    else eRight.normalize();
    const eUp = new THREE.Vector3().crossVectors(eRight, rHat).normalize();

    const vRight = this.kiteVelocity.dot(eRight);
    const vUp = this.kiteVelocity.dot(eUp);
    if (Math.hypot(vRight, vUp) > 0.25) {
      this.headingPsi = Math.atan2(vRight, vUp);
    }
  }

  private getObstacleLabel(kind: ObstacleKind | 'none', hitPart: 'trunk' | 'canopy' | 'rock' | 'person' | 'none'): string {
    if (kind === 'tree') return hitPart === 'trunk' ? 'Pine Trunk' : 'Pine Tree';
    if (kind === 'palm') return hitPart === 'trunk' ? 'Palm Trunk' : 'Palm Fronds';
    if (kind === 'umbrella') return 'Beach Umbrella';
    if (kind === 'tower') return 'Lifeguard Tower';
    if (kind === 'signpost') return 'Trail Signpost';
    if (kind === 'pillar') return 'Rock Pillar';
    if (kind === 'log') return this.levelId === 'beach' ? 'Driftwood Log' : 'Fallen Log';
    if (kind === 'beachgoer') return 'Beachgoer';
    if (kind === 'boulder') return this.levelId === 'beach' ? 'Coastal Rock' : 'Alpine Boulder';
    if (kind === 'cliff') return 'Cliff Face';
    return 'Obstacle';
  }

  private isSegmentClearOfObstacle(
    start: THREE.Vector3,
    end: THREE.Vector3,
    kind: ObstacleKind,
    id: number,
    sagDrop: number
  ): boolean {
    const segLen = start.distanceTo(end);
    if (segLen < 0.75) return true;
    const steps = Math.max(16, Math.ceil(segLen / 0.40));
    const minT = Math.min(0.15, 0.35 / segLen);
    const maxT = 1.0 - minT;
    const pt = new THREE.Vector3();
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (t < minT || t > maxT) continue;
      pt.lerpVectors(start, end, t);
      pt.y -= Math.sin(t * Math.PI) * sagDrop;
      const hit = sampleSingleObstacleCollision(kind, id, pt, 0.06);
      if (hit.hit) return false;
    }
    return true;
  }

  private updateSingleLineSnag(
    side: 'left' | 'right',
    snag: LineSnagState,
    hand: THREE.Vector3,
    bridle: THREE.Vector3,
    prevHand: THREE.Vector3,
    prevBridle: THREE.Vector3,
    sagDrop: number,
    dt: number
  ): boolean {
    if (snag.cooldown > 0) {
      snag.cooldown = Math.max(0, snag.cooldown - dt);
    }

    const sideLabel = side === 'left' ? 'Left' : 'Right';
    const sideTension = side === 'left' ? this.leftTensionN : this.rightTensionN;

    if (snag.active && snag.obstacleKind !== 'none') {
      snag.snagDuration += dt;
      snag.tautLengthFromPilot = hand.distanceTo(snag.pivot);

      // Accumulate signed wrap angle around obstacle axis
      const currAngle = Math.atan2(
        bridle.z - snag.obstacleCenter.z,
        bridle.x - snag.obstacleCenter.x
      );
      let dAngle = currAngle - snag.lastKiteAngle;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      snag.wrapAngleRad += dAngle;
      snag.lastKiteAngle = currAngle;

      const wrapRadius = getObstacleWrapRadius(snag.obstacleKind, snag.obstacleId, snag.pivot.y);
      const wrapArcLen = Math.abs(snag.wrapAngleRad) * wrapRadius;
      snag.freeLength = Math.max(1.2, this.lineLengthM - snag.tautLengthFromPilot - wrapArcLen);

      // If pilot walks backward past fixed lineLengthM while deeply snagged, line goes rock-taut & spikes tension
      if (snag.severity === 'deep' && snag.tautLengthFromPilot > this.lineLengthM - 1.2) {
        const overStretch = snag.tautLengthFromPilot - (this.lineLengthM - 1.2);
        this.tensionN += overStretch * 36.0 * dt;
        this.inflictLineWear(side, 0.08 * dt);
      }

      // Abrasion on the specifically snagged line
      const isFoliageTree = snag.obstacleKind === 'tree' || snag.obstacleKind === 'palm';
      const wearRate =
        snag.obstacleKind === 'beachgoer'
          ? 0.004
          : isFoliageTree
            ? snag.severity === 'deep'
              ? 0.052
              : 0.018
            : snag.obstacleKind === 'umbrella'
              ? 0.045
              : 0.095;
      this.inflictLineWear(side, wearRate * dt);

      // Check bend direction at pivot: when bendVec dots positive with outward normal, line is pulling AWAY from obstacle
      const toHand = new THREE.Vector3().subVectors(hand, snag.pivot).normalize();
      const toBridle = new THREE.Vector3().subVectors(bridle, snag.pivot).normalize();
      const bendVec = new THREE.Vector3().addVectors(toHand, toBridle);
      const pullingAway = bendVec.dot(snag.normal) > -0.02;

      if (snag.severity === 'foliage' && (isFoliageTree || snag.obstacleKind === 'beachgoer')) {
        // Check if the player swooped DEEPER into the pine or palm -> escalate light foliage brush to deep branch/trunk snag!
        let escalated = isFoliageTree && Math.abs(snag.wrapAngleRad) > 0.85;
        if (!escalated && isFoliageTree) {
          const obsScale =
            snag.obstacleKind === 'palm'
              ? PALM_SPECS[snag.obstacleId]?.scale ?? 1.0
              : getActiveTrees()[snag.obstacleId]?.scale ?? 1.0;
          const midPt = new THREE.Vector3();
          for (const frac of [0.35, 0.55, 0.75]) {
            midPt.lerpVectors(hand, bridle, frac);
            const deepCheck = sampleSingleObstacleCollision(snag.obstacleKind, snag.obstacleId, midPt, 0.08);
            if (deepCheck.hit && (deepCheck.hitPart === 'trunk' || deepCheck.penetration > 0.38 * obsScale)) {
              escalated = true;
              snag.hitPart = deepCheck.hitPart;
              snag.pivot.copy(midPt).addScaledVector(deepCheck.normal, deepCheck.penetration + 0.06);
              snag.normal.copy(deepCheck.normal);
              getObstacleCenter(snag.obstacleKind, snag.obstacleId, snag.pivot.y, snag.obstacleCenter);
              break;
            }
          }
        }
        if (escalated) {
          snag.severity = 'deep';
          this.callbacks.onLineSnag?.(side, 'deep', snag.pivot.clone());
          const treeWord = snag.obstacleKind === 'palm' ? 'palm tree' : 'pine';
          this.callbacks.onToast?.(
            `${sideLabel} line snagged deep in ${treeWord}! Fly back around or press [T] Drone`,
            'warn'
          );
          return false;
        }

        // Outer foliage / palm frond / beachgoer brush pulls loose naturally as tension builds or flight clears it!
        const chordClear = this.isSegmentClearOfObstacle(hand, bridle, snag.obstacleKind, snag.obstacleId, sagDrop);
        const tensionPullLoose = snag.snagDuration >= 0.16 && sideTension >= snag.foliageBreakTensionN;
        const durationPullLoose = snag.snagDuration >= (snag.obstacleKind === 'beachgoer' ? 0.32 : 0.55);
        if (tensionPullLoose || durationPullLoose || (pullingAway && chordClear && snag.snagDuration >= 0.12)) {
          const oldPivot = snag.pivot.clone();
          const wasPalm = snag.obstacleKind === 'palm';
          const wasPerson = snag.obstacleKind === 'beachgoer';
          // Brief snap-free tug toward the snagged side as the outer branch/frond releases
          this.headingPsi += side === 'left' ? -0.14 : 0.14;
          if (!wasPerson) this.inflictLineWear(side, 0.012);
          snag.active = false;
          snag.severity = 'none';
          snag.obstacleKind = 'none';
          snag.obstacleId = -1;
          snag.hitPart = 'none';
          snag.wrapAngleRad = 0;
          snag.snagDuration = 0;
          snag.freeLength = this.lineLengthM;
          snag.cooldown = 0.45;
          this.callbacks.onLineUnsnag?.(side, true, oldPivot);
          if (this.lineSnagWarnCooldown <= 0) {
            this.lineSnagWarnCooldown = 1.6;
            const freeMsg = wasPerson
              ? `${sideLabel} line cleared beachgoer!`
              : wasPalm
                ? `${sideLabel} line pulled free from palm fronds!`
                : `${sideLabel} line pulled free from outer branches!`;
            this.callbacks.onToast?.(freeMsg, 'info');
          }
        }
        return false;
      }

      // DEEP SNAG (pine/palm trunk or inner crown, umbrella, boulder, or cliff buttress):
      // 1. Check clean geometric unwrap/unsnag when player flies/walks back around the obstacle
      const chordClear =
        Math.abs(snag.wrapAngleRad) < 0.42 &&
        this.isSegmentClearOfObstacle(hand, bridle, snag.obstacleKind, snag.obstacleId, sagDrop);
      if (chordClear && (pullingAway || Math.abs(snag.wrapAngleRad) < 0.20)) {
        const oldPivot = snag.pivot.clone();
        const label = this.getObstacleLabel(snag.obstacleKind, snag.hitPart);
        snag.active = false;
        snag.severity = 'none';
        snag.obstacleKind = 'none';
        snag.obstacleId = -1;
        snag.hitPart = 'none';
        snag.wrapAngleRad = 0;
        snag.snagDuration = 0;
        snag.freeLength = this.lineLengthM;
        snag.cooldown = 0.35;
        this.callbacks.onLineUnsnag?.(side, false, oldPivot);
        this.callbacks.onToast?.(`${sideLabel} line unwrapped from ${label}!`, 'info');
        return false;
      }

      // 2. Check excessive wrap / deep branch tangle -> requires Rescue Drone [T]
      if (
        isFoliageTree &&
        (Math.abs(snag.wrapAngleRad) >= Math.PI * 1.45 ||
          (snag.hitPart === 'canopy' && snag.snagDuration > 3.8 && Math.abs(snag.wrapAngleRad) > 0.95))
      ) {
        this.inflictLineWear(side, 0.08);
        this.inflictSparDamage(0.08);
        this.kiteStatus = 'tangled';
        const treeLabel = snag.obstacleKind === 'palm' ? 'palm fronds' : 'pine';
        this.statusReason = `${sideLabel} line wrapped deep in ${treeLabel}! Press [T] for Rescue Drone`;
        this.rescueTargetPos.copy(snag.pivot);
        this.callbacks.onTangle?.(snag.obstacleId);
        this.callbacks.onToast?.(
          `${sideLabel} Line Tangled in ${snag.obstacleKind === 'palm' ? 'Palm Tree' : 'Pine'}! Press [T] for Rescue Drone`,
          'warn'
        );
        this.updateKiteQuaternion(dt);
        return true;
      }

      return false;
    }

    // Not currently snagged — run swept 3D segment collision detection so fast swoops NEVER tunnel through trunks/fronds!
    if (snag.cooldown > 0) return false;

    const sweepSteps = this.hasPrevLinePts ? 3 : 1;
    const sStart = new THREE.Vector3();
    const sEnd = new THREE.Vector3();
    const samplePt = new THREE.Vector3();

    for (let sw = 1; sw <= sweepSteps; sw++) {
      const alpha = sw / sweepSteps;
      if (this.hasPrevLinePts) {
        sStart.lerpVectors(prevHand, hand, alpha);
        sEnd.lerpVectors(prevBridle, bridle, alpha);
      } else {
        sStart.copy(hand);
        sEnd.copy(bridle);
      }

      const segLen = sStart.distanceTo(sEnd);
      if (segLen < 0.75) continue;
      const samples = Math.max(20, Math.ceil(segLen / 0.38));
      const minT = Math.min(0.14, 0.35 / segLen);
      const maxT = 1.0 - minT;

      for (let i = 1; i < samples; i++) {
        const t = i / samples;
        if (t < minT || t > maxT) continue;
        samplePt.lerpVectors(sStart, sEnd, t);
        samplePt.y -= Math.sin(t * Math.PI) * sagDrop;

        const hit = sampleAnyObstacleCollision(samplePt, 0.10);
        if (hit.hit && hit.kind !== 'none') {
          // Differentiate outer foliage / palm frond / beachgoer brush vs deep inner crown/trunk/umbrella/rock pivot snag!
          let severity: 'foliage' | 'deep' = 'deep';
          if (hit.kind === 'tree') {
            const tree = getActiveTrees()[hit.id];
            if (tree && hit.hitPart === 'canopy') {
              const horizDist = Math.hypot(samplePt.x - tree.position[0], samplePt.z - tree.position[2]);
              const outerR = getObstacleWrapRadius('tree', hit.id, samplePt.y);
              const isOuterCanopy = hit.penetration <= 0.35 * tree.scale && horizDist >= outerR * 0.58;
              severity = isOuterCanopy ? 'foliage' : 'deep';
            }
          } else if (hit.kind === 'palm') {
            const palm = PALM_SPECS[hit.id];
            if (palm && hit.hitPart === 'canopy') {
              const horizDist = Math.hypot(samplePt.x - palm.crownCenter[0], samplePt.z - palm.crownCenter[2]);
              const isOuterFronds = hit.penetration <= 0.45 * palm.scale && horizDist >= 1.35 * palm.scale;
              severity = isOuterFronds ? 'foliage' : 'deep';
            }
          } else if (hit.kind === 'beachgoer') {
            severity = 'foliage';
          }

          snag.active = true;
          snag.severity = severity;
          snag.obstacleKind = hit.kind;
          snag.obstacleId = hit.id;
          snag.hitPart = hit.hitPart;
          snag.pivot.copy(samplePt).addScaledVector(hit.normal, hit.penetration + 0.06);
          snag.normal.copy(hit.normal);
          getObstacleCenter(hit.kind, hit.id, snag.pivot.y, snag.obstacleCenter);
          snag.lastKiteAngle = Math.atan2(
            bridle.z - snag.obstacleCenter.z,
            bridle.x - snag.obstacleCenter.x
          );
          snag.wrapAngleRad = 0;
          snag.snagDuration = 0;
          snag.tautLengthFromPilot = hand.distanceTo(snag.pivot);
          snag.freeLength = Math.max(1.2, this.lineLengthM - snag.tautLengthFromPilot);
          snag.foliageBreakTensionN = hit.kind === 'beachgoer' ? 14.0 : 24.0 + Math.random() * 14.0;

          // Instant initial nick & immediate tug toward the snagged side
          const nickWear =
            hit.kind === 'beachgoer'
              ? 0.004
              : hit.kind === 'tree' || hit.kind === 'palm'
                ? severity === 'deep'
                  ? 0.032
                  : 0.012
                : 0.048;
          this.inflictLineWear(side, nickWear);
          this.headingPsi += (side === 'left' ? -1 : 1) * (severity === 'deep' ? 0.22 : 0.14);
          this.airspeed = Math.max(2.2, this.airspeed * (severity === 'deep' ? 0.78 : 0.88));

          this.callbacks.onLineSnag?.(side, severity, snag.pivot.clone());
          if (hit.kind === 'beachgoer' && this.lineSnagWarnCooldown <= 0) {
            this.lineSnagWarnCooldown = 2.0;
            this.callbacks.onToast?.(`Watch out! ${sideLabel} line brushed a beachgoer!`, 'warn');
          } else if (severity === 'deep' && this.lineSnagWarnCooldown <= 0) {
            this.lineSnagWarnCooldown = 2.0;
            const label = this.getObstacleLabel(hit.kind, hit.hitPart);
            this.callbacks.onToast?.(
              `${sideLabel} line snagged on ${label}! Reverse flight to unwrap or [T] Drone`,
              'warn'
            );
          }
          return false;
        }
      }
    }

    return false;
  }

  private resolveWorldCollisions(dt: number): boolean {
    const sampleOffsets = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.72, 0),
      new THREE.Vector3(-1.18, -0.1, 0),
      new THREE.Vector3(1.18, -0.1, 0),
      new THREE.Vector3(0, -0.48, 0),
    ];

    let minObsClearance = Infinity;
    let nearestObsKey = '';

    // A. Mountain Rock Cliff Buttresses
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
      const cliffHit = sampleCliffCollision(pt, 0.28);
      if (cliffHit.clearance < minObsClearance) {
        minObsClearance = cliffHit.clearance;
        nearestObsKey = `cliff_${cliffHit.buttressId}`;
      }
      if (cliffHit.hit) {
        this.kitePos.addScaledVector(cliffHit.normal, cliffHit.penetration + 0.14);
        this.enforceAllTetherConstraints();

        const impactSpeed = Math.max(0, -this.kiteVelocity.dot(cliffHit.normal));
        const vn = this.kiteVelocity.dot(cliffHit.normal);
        if (vn < 0) {
          this.kiteVelocity.addScaledVector(cliffHit.normal, -1.42 * vn);
        }
        this.airspeed = Math.max(2.5, this.airspeed * 0.55);
        this.deflectHeadingFromVelocity();

        if (this.impactCooldown <= 0) {
          this.impactCooldown = 0.85;
          this.callbacks.onImpact?.(impactSpeed);
          if (impactSpeed > 11.5) {
            this.snapLine('Crashed into canyon cliff face!');
            return true;
          }
          if (impactSpeed > 3.2) {
            this.inflictTear(pt.x < this.kitePos.x ? 'left' : 'right', Math.min(0.4, 0.14 + impactSpeed * 0.025));
            this.inflictSparDamage(Math.min(0.22, 0.06 + impactSpeed * 0.015));
            this.callbacks.onToast?.('Cliff Scrape! Sail & frame damaged', 'warn');
          } else {
            this.callbacks.onToast?.('Deflected off cliff wall!', 'warn');
          }
          if (this.leftTear + this.rightTear >= 1.5 || this.sparHealth <= 0.08) {
            this.snapLine('Sail & frame shredded from repeated cliff impacts!');
            return true;
          }
        }
        this.updateKiteQuaternion(dt);
        break;
      }
    }

    // A2. Grounded Alpine Boulders (3D kite collision)
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
      const bHit = sampleBoulderCollision(pt, 0.26);
      if (bHit.clearance < minObsClearance) {
        minObsClearance = bHit.clearance;
        nearestObsKey = `boulder_${bHit.boulderId}`;
      }
      if (bHit.hit) {
        this.kitePos.addScaledVector(bHit.normal, bHit.penetration + 0.14);
        this.enforceAllTetherConstraints();
        const vn = this.kiteVelocity.dot(bHit.normal);
        if (vn < 0) {
          this.kiteVelocity.addScaledVector(bHit.normal, -1.4 * vn);
        }
        const impactSpeed = Math.max(0, -vn);
        this.airspeed = Math.max(2.0, this.airspeed * 0.55);
        this.deflectHeadingFromVelocity();
        if (this.impactCooldown <= 0) {
          this.impactCooldown = 0.85;
          this.callbacks.onImpact?.(impactSpeed);
          if (impactSpeed > 11.0) {
            this.snapLine('Slammed into alpine boulder!');
            return true;
          }
          if (impactSpeed > 3.0) {
            this.inflictTear(pt.x < this.kitePos.x ? 'left' : 'right', 0.18);
            this.inflictSparDamage(Math.min(0.20, 0.06 + impactSpeed * 0.015));
            this.callbacks.onToast?.('Boulder Strike! Sail & spar damaged', 'warn');
          } else {
            this.callbacks.onToast?.('Clipped alpine boulder!', 'warn');
          }
        }
        this.updateKiteQuaternion(dt);
        break;
      }
    }

    // B. Pine Tree Trunks & Multi-Tier Canopies (Kite-to-Tree)
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
      const treeHit = sampleTreeCollision(pt, 0.28);
      if (treeHit.clearance < minObsClearance) {
        minObsClearance = treeHit.clearance;
        nearestObsKey = `tree_${treeHit.treeId}`;
      }
      if (treeHit.hit) {
        if (treeHit.hitPart === 'trunk') {
          this.kitePos.addScaledVector(treeHit.normal, treeHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const impactSpeed = Math.max(this.airspeed * 0.7, -this.kiteVelocity.dot(treeHit.normal));
          const vn = this.kiteVelocity.dot(treeHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(treeHit.normal, -1.45 * vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.5);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.9;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 11.5) {
              this.snapLine('Slammed into pine trunk!');
              return true;
            }
            this.inflictTear(pt.x < this.kitePos.x ? 'left' : 'right', 0.25);
            this.inflictSparDamage(0.14);
            this.callbacks.onToast?.('Tree Trunk Hit! Sail & frame damaged', 'warn');
          }
          this.updateKiteQuaternion(dt);
          break;
        } else {
          if (treeHit.penetration > 0.24 || this.airspeed >= 5.4) {
            this.kiteStatus = 'tangled';
            this.statusReason = 'Tangled in pine branches! Press [T] for Rescue Drone';
            this.rescueTargetPos.copy(this.kitePos);
            this.callbacks.onTangle?.(treeHit.treeId);
            this.callbacks.onToast?.('Tangled in Pine! Press [T] for Rescue Drone', 'warn');
            this.updateKiteQuaternion(dt);
            return true;
          } else {
            this.kitePos.addScaledVector(treeHit.normal, treeHit.penetration + 0.1);
            this.enforceAllTetherConstraints();
            const vn = this.kiteVelocity.dot(treeHit.normal);
            if (vn < 0) this.kiteVelocity.addScaledVector(treeHit.normal, -1.2 * vn);
            this.airspeed = Math.max(2.0, this.airspeed * 0.65);
            this.deflectHeadingFromVelocity();
            if (this.impactCooldown <= 0) {
              this.impactCooldown = 0.9;
              this.callbacks.onToast?.('Brushed pine needles!', 'warn');
            }
            this.updateKiteQuaternion(dt);
            break;
          }
        }
      }
    }

    // B1. Exotic Beach Obstacles: Palm Trees (Curved Trunk & Arching Fronds), Beach Umbrellas & Strolling Beachgoers
    if (this.levelId === 'beach') {
      for (const offset of sampleOffsets) {
        const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
        const palmHit = samplePalmCollision(pt, 0.28);
        if (palmHit.clearance < minObsClearance) {
          minObsClearance = palmHit.clearance;
          nearestObsKey = `palm_${palmHit.treeId}`;
        }
        if (palmHit.hit) {
          if (palmHit.hitPart === 'trunk') {
            this.kitePos.addScaledVector(palmHit.normal, palmHit.penetration + 0.14);
            this.enforceAllTetherConstraints();
            const impactSpeed = Math.max(this.airspeed * 0.7, -this.kiteVelocity.dot(palmHit.normal));
            const vn = this.kiteVelocity.dot(palmHit.normal);
            if (vn < 0) this.kiteVelocity.addScaledVector(palmHit.normal, -1.42 * vn);
            this.airspeed = Math.max(2.2, this.airspeed * 0.5);
            this.deflectHeadingFromVelocity();
            if (this.impactCooldown <= 0) {
              this.impactCooldown = 0.9;
              this.callbacks.onImpact?.(impactSpeed);
              if (impactSpeed > 11.5) {
                this.snapLine('Slammed into palm trunk!');
                return true;
              }
              this.inflictTear(pt.x < this.kitePos.x ? 'left' : 'right', 0.22);
              this.inflictSparDamage(0.12);
              this.callbacks.onToast?.('Palm Trunk Hit! Sail & frame damaged', 'warn');
            }
            this.updateKiteQuaternion(dt);
            break;
          } else {
            if (palmHit.penetration > 0.34 || this.airspeed >= 5.6) {
              this.kiteStatus = 'tangled';
              this.statusReason = 'Tangled in palm fronds! Press [T] for Rescue Drone';
              this.rescueTargetPos.copy(this.kitePos);
              this.callbacks.onTangle?.(palmHit.treeId);
              this.callbacks.onToast?.('Tangled in Palm Fronds! Press [T] for Rescue Drone', 'warn');
              this.updateKiteQuaternion(dt);
              return true;
            } else {
              this.kitePos.addScaledVector(palmHit.normal, palmHit.penetration + 0.12);
              this.enforceAllTetherConstraints();
              const vn = this.kiteVelocity.dot(palmHit.normal);
              if (vn < 0) this.kiteVelocity.addScaledVector(palmHit.normal, -1.2 * vn);
              this.airspeed = Math.max(2.0, this.airspeed * 0.68);
              this.deflectHeadingFromVelocity();
              if (this.impactCooldown <= 0) {
                this.impactCooldown = 0.9;
                this.callbacks.onToast?.('Brushed palm fronds!', 'warn');
              }
              this.updateKiteQuaternion(dt);
              break;
            }
          }
        }

        const umbHit = sampleUmbrellaCollision(pt, 0.26);
        if (umbHit.clearance < minObsClearance) {
          minObsClearance = umbHit.clearance;
          nearestObsKey = `umbrella_${umbHit.id}`;
        }
        if (umbHit.hit) {
          this.kitePos.addScaledVector(umbHit.normal, umbHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(umbHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(umbHit.normal, -1.35 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.58);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 4.2) {
              this.inflictTear(pt.x < this.kitePos.x ? 'left' : 'right', 0.12);
              this.inflictSparDamage(0.08);
            }
            this.callbacks.onToast?.('Bounced off beach umbrella!', 'warn');
          }
          this.updateKiteQuaternion(dt);
          break;
        }

        const bgHit = sampleBeachgoerCollision(pt, 0.28);
        if (bgHit.clearance < minObsClearance) {
          minObsClearance = bgHit.clearance;
          nearestObsKey = `beachgoer_${bgHit.id}`;
        }
        if (bgHit.hit) {
          this.kitePos.addScaledVector(bgHit.normal, bgHit.penetration + 0.18);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(bgHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(bgHit.normal, -1.35 * vn);
          this.airspeed = Math.max(2.4, this.airspeed * 0.62);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.95;
            this.callbacks.onImpact?.(3.2);
            this.callbacks.onToast?.('Watch out! Kite brushed a beachgoer!', 'warn');
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }
    }

    // A3. Jagged Rock Pillars (Mountain Pass), Fallen Logs / Driftwood (Pass & Beach), Trail Signposts (Summit), & Lifeguard Towers (Beach)
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);

      if (this.levelId === 'pass') {
        const pHit = sampleRockPillarCollision(pt, 0.28);
        if (pHit.clearance < minObsClearance) {
          minObsClearance = pHit.clearance;
          nearestObsKey = `pillar_${pHit.id}`;
        }
        if (pHit.hit) {
          this.kitePos.addScaledVector(pHit.normal, pHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(pHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(pHit.normal, -1.42 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.54);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 11.2) {
              this.snapLine('Slammed into jagged rock pillar!');
              return true;
            }
            if (impactSpeed > 3.0) {
              this.inflictTear(pt.x < this.kitePos.x ? 'left' : 'right', 0.20);
              this.inflictSparDamage(Math.min(0.22, 0.07 + impactSpeed * 0.015));
              this.callbacks.onToast?.('Rock Pillar Strike! Sail & spar damaged', 'warn');
            } else {
              this.callbacks.onToast?.('Deflected off rock pillar!', 'warn');
            }
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }

      if (this.levelId === 'pass' || this.levelId === 'beach') {
        const lHit = sampleFallenLogCollision(pt, 0.25);
        if (lHit.clearance < minObsClearance) {
          minObsClearance = lHit.clearance;
          nearestObsKey = `log_${lHit.id}`;
        }
        if (lHit.hit) {
          this.kitePos.addScaledVector(lHit.normal, lHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(lHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(lHit.normal, -1.36 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2.0, this.airspeed * 0.58);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            const logLabel = this.levelId === 'beach' ? 'driftwood log' : 'fallen log';
            if (impactSpeed > 11.5) {
              this.snapLine(`Crashed into ${logLabel}!`);
              return true;
            }
            if (impactSpeed > 3.2) {
              this.inflictTear(pt.x < this.kitePos.x ? 'left' : 'right', 0.15);
              this.inflictSparDamage(0.10);
              this.callbacks.onToast?.(`Clipped ${logLabel}! Sail & spar scuffed`, 'warn');
            } else {
              this.callbacks.onToast?.(`Bounced off ${logLabel}!`, 'warn');
            }
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }

      if (this.levelId === 'summit') {
        const spHit = sampleSignpostCollision(pt, 0.26);
        if (spHit.clearance < minObsClearance) {
          minObsClearance = spHit.clearance;
          nearestObsKey = `signpost_${spHit.id}`;
        }
        if (spHit.hit) {
          this.kitePos.addScaledVector(spHit.normal, spHit.penetration + 0.14);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(spHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(spHit.normal, -1.38 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.56);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 11.5) {
              this.snapLine('Slammed into trail signpost!');
              return true;
            }
            if (impactSpeed > 3.2) {
              this.inflictTear(pt.x < this.kitePos.x ? 'left' : 'right', 0.14);
              this.inflictSparDamage(0.10);
              this.callbacks.onToast?.('Hit Trail Signpost! Sail & spar scuffed', 'warn');
            } else {
              this.callbacks.onToast?.('Deflected off trail signpost!', 'warn');
            }
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }

      if (this.levelId === 'beach') {
        const twHit = sampleLifeguardTowerCollision(pt, 0.28);
        if (twHit.clearance < minObsClearance) {
          minObsClearance = twHit.clearance;
          nearestObsKey = `tower_${twHit.id}`;
        }
        if (twHit.hit) {
          this.kitePos.addScaledVector(twHit.normal, twHit.penetration + 0.16);
          this.enforceAllTetherConstraints();
          const vn = this.kiteVelocity.dot(twHit.normal);
          if (vn < 0) this.kiteVelocity.addScaledVector(twHit.normal, -1.42 * vn);
          const impactSpeed = Math.max(0, -vn);
          this.airspeed = Math.max(2.2, this.airspeed * 0.52);
          this.deflectHeadingFromVelocity();
          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.85;
            this.callbacks.onImpact?.(impactSpeed);
            if (impactSpeed > 11.2) {
              this.snapLine('Crashed into lifeguard tower!');
              return true;
            }
            if (impactSpeed > 3.0) {
              this.inflictTear(pt.x < this.kitePos.x ? 'left' : 'right', 0.18);
              this.inflictSparDamage(Math.min(0.20, 0.08 + impactSpeed * 0.014));
              this.callbacks.onToast?.('Lifeguard Tower Impact! Sail & spar damaged', 'warn');
            } else {
              this.callbacks.onToast?.('Bounced off lifeguard tower!', 'warn');
            }
          }
          this.updateKiteQuaternion(dt);
          break;
        }
      }
    }

    // B2. Per-Line 3D Swept-Segment Snagging (Light Foliage/Fronds vs Deep/Trunk Pivot), Wrapping & Ground Drag
    const handL = this.getHandleAnchorWorld('left');
    const handR = this.getHandleAnchorWorld('right');
    const bridleL = this.getBridleAnchorWorld('left');
    const bridleR = this.getBridleAnchorWorld('right');
    const sagDrop = this.slackAmount * 1.1 + this.lineWeightSag * 1.35;

    if (this.updateSingleLineSnag('left', this.leftSnag, handL, bridleL, this.prevHandL, this.prevBridleL, sagDrop, dt)) {
      this.prevHandL.copy(handL);
      this.prevHandR.copy(handR);
      this.prevBridleL.copy(bridleL);
      this.prevBridleR.copy(bridleR);
      this.hasPrevLinePts = true;
      return true;
    }
    if (this.updateSingleLineSnag('right', this.rightSnag, handR, bridleR, this.prevHandR, this.prevBridleR, sagDrop, dt)) {
      this.prevHandL.copy(handL);
      this.prevHandR.copy(handR);
      this.prevBridleL.copy(bridleL);
      this.prevBridleR.copy(bridleR);
      this.hasPrevLinePts = true;
      return true;
    }

    // Per-line ground drag abrasion check
    if (this.airspeed > 3.2) {
      const gPt = new THREE.Vector3();
      for (const [side, h, b] of [
        ['left', handL, bridleL],
        ['right', handR, bridleR],
      ] as const) {
        for (let i = 2; i <= 10; i += 2) {
          const t = i / 12;
          gPt.lerpVectors(h, b, t);
          gPt.y -= Math.sin(t * Math.PI) * sagDrop;
          if (gPt.y <= getTerrainHeight(gPt.x, gPt.z) + 0.08) {
            this.inflictLineWear(side, 0.016 * dt);
            break;
          }
        }
      }
    }

    this.lineSnagged = this.leftSnag.active || this.rightSnag.active;
    this.prevHandL.copy(handL);
    this.prevHandR.copy(handR);
    this.prevBridleL.copy(bridleL);
    this.prevBridleR.copy(bridleR);
    this.hasPrevLinePts = true;

    // Track Proximity Skim opportunity when close without hitting
    if (
      this.kiteStatus === 'flying' &&
      minObsClearance > 0.15 &&
      minObsClearance < 2.35 &&
      this.airspeed > 6.2 &&
      nearestObsKey
    ) {
      if (!this.skimCooldowns.has(nearestObsKey)) {
        this.skimTimer += dt;
        if (this.skimTimer >= 0.18) {
          this.skimTimer = 0;
          this.skimCooldowns.set(nearestObsKey, 4.0);
          this.awardTrick('Proximity Skim', 175, 'Power');
        }
      }
    } else {
      this.skimTimer = Math.max(0, this.skimTimer - dt * 2.0);
    }

    // C. Ocean Water / Terrain / Beach Ground
    if (this.relaunchGraceTimer > 0 && this.kiteVelocity.y > 0.4) {
      return false;
    }

    if (this.levelId === 'beach') {
      for (const offset of sampleOffsets) {
        const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
        if (isOverBeachWater(pt.x, pt.z) && pt.y <= BEACH_WATER_Y + 0.16) {
          const sinkRate = Math.max(0, -this.kiteVelocity.y);
          const impactSpeed = Math.max(sinkRate, this.airspeed * 0.85);
          this.executeWaterCrash(pt, impactSpeed);
          return true;
        }
      }
    }

    let minGroundPen = 0;
    let groundHitPt = this.kitePos;
    for (const offset of sampleOffsets) {
      const pt = offset.clone().applyQuaternion(this.kiteQuat).add(this.kitePos);
      const gy = getTerrainHeight(pt.x, pt.z) + 0.08;
      const pen = gy - pt.y;
      if (pen > minGroundPen) {
        minGroundPen = pen;
        groundHitPt = pt;
      }
    }

    if (minGroundPen > 0) {
      const sinkRate = Math.max(0, -this.kiteVelocity.y);
      const impactSpeed = Math.max(sinkRate, this.airspeed * 0.85);

      if (this.evaluateLandingEnvelope(sinkRate)) {
        this.executeCleanLanding(groundHitPt);
        return true;
      }

      this.executeGroundCrash(groundHitPt, sinkRate, impactSpeed);
      return true;
    }

    return false;
  }

  private executeWaterCrash(hitPt: THREE.Vector3, impactSpeed: number): void {
    this.comboCount = 0;
    this.comboMultiplier = 1.0;
    this.comboTimer = 0;
    this.crashesCount += 1;
    this.landingReady = false;

    this.kitePos.y = BEACH_WATER_Y + 0.16;
    this.kiteVelocity.set(0, 0, 0);
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.slackAmount = 0.78;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.axelState = 'none';
    this.turtleState = 'none';
    this.turtleAssistTimer = 0;
    this.turtleRecoverTimer = 0;
    this.turtleAge = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.lazySusanActive = false;
    this.pitchTipRad = 0.92;
    this.headingPsi = THREE.MathUtils.clamp(this.headingPsi, -1.2, 1.2);

    this.callbacks.onWaterSplash?.(new THREE.Vector3(hitPt.x, BEACH_WATER_Y + 0.1, hitPt.z));

    if (impactSpeed > 6.0) {
      this.inflictSparDamage(Math.min(0.16, (impactSpeed - 6.0) * 0.015));
    }

    this.kiteStatus = 'crashed';
    this.crashAttitude = 'tumbled';
    this.landedTime = 0;
    this.relaunchHoldTimer = 0;
    this.tensionN = 2.4;
    this.leftTensionN = 1.2;
    this.rightTensionN = 1.2;
    this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);

    const kts = (impactSpeed * MS_TO_KTS).toFixed(0);
    this.statusReason = `Splashed into Ocean (${kts} kt) — Hold [A or D] to right, [T] Drone, or [R] Reset`;
    this.updateKiteQuaternion(0);
    if (this.gameMode === 'progressive' && this.progressiveStatus === 'active') {
      this.failProgressiveStage(`Kite splashed into the ocean (${kts} kt)!`);
      return;
    }
    this.callbacks.onToast?.('Splashdown! Kite crashed into the ocean — [T] Drone or [R] Reset', 'warn');
  }

  private executeGroundCrash(hitPt: THREE.Vector3, sinkRate: number, impactSpeed: number): void {
    const groundY = getTerrainHeight(this.kitePos.x, this.kitePos.z);
    const absHeading = Math.abs(this.headingPsi);

    let crashType: CrashAttitude = 'tumbled';
    let crashLabel = 'Hard Power-Zone Impact';
    if (absHeading > 1.35) {
      crashType = 'nose-down';
      crashLabel = 'Nose-Dive Crash';
    } else if (absHeading >= 0.55) {
      crashType = 'wingtip';
      crashLabel = 'Wingtip Slam';
    } else if (this.windowAngleDeg <= 45) {
      crashType = 'tumbled';
      crashLabel = 'Power-Zone Crash';
    }

    this.comboCount = 0;
    this.comboMultiplier = 1.0;
    this.comboTimer = 0;
    this.crashesCount += 1;
    this.landingReady = false;

    this.kitePos.y = groundY + 0.34;
    this.kiteVelocity.set(0, 0, 0);
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.slackAmount = 0.72;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.axelState = 'none';
    this.turtleState = 'none';
    this.turtleAssistTimer = 0;
    this.turtleRecoverTimer = 0;
    this.turtleAge = 0;
    this.fadeAssistTimer = 0;
    this.fadeAge = 0;
    this.lazySusanActive = false;

    if (crashType === 'nose-down') {
      this.headingPsi = this.headingPsi >= 0 ? Math.PI * 0.92 : -Math.PI * 0.92;
      this.pitchTipRad = 0.78;
    } else if (crashType === 'wingtip') {
      this.headingPsi = Math.sign(this.headingPsi || 1) * 1.15;
      this.pitchTipRad = 0.42;
    } else {
      this.pitchTipRad = 0.95;
    }

    this.callbacks.onImpact?.(impactSpeed);

    if (impactSpeed > 4.2) {
      const tearAmt = Math.min(0.35, 0.10 + (impactSpeed - 4.2) * 0.03);
      this.inflictTear(hitPt.x < this.kitePos.x ? 'left' : 'right', tearAmt);
      this.inflictSparDamage(Math.min(0.28, 0.08 + (impactSpeed - 4.2) * 0.022));
    }

    if (impactSpeed > 15.5 || sinkRate > 12.5) {
      this.snapLine(`${crashLabel} at ${impactSpeed.toFixed(1)} m/s destroyed the carbon frame!`);
      return;
    }
    if (this.leftTear + this.rightTear >= 1.65 || this.sparHealth <= 0.08) {
      this.snapLine('Kite frame & sail shredded from repeated impacts!');
      return;
    }

    this.kiteStatus = 'crashed';
    this.crashAttitude = crashType;
    this.landedTime = 0;
    this.relaunchHoldTimer = 0;
    this.tensionN = 2.0;
    this.leftTensionN = 1.0;
    this.rightTensionN = 1.0;
    this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);

    const kts = (impactSpeed * MS_TO_KTS).toFixed(0);
    this.statusReason = `${crashLabel} (${impactSpeed.toFixed(1)} m/s / ${kts} kt) — Hold [A or D] to roll upright, [T] Drone, or [R] Reset`;
    this.updateKiteQuaternion(0);
    if (this.gameMode === 'progressive' && this.progressiveStatus === 'active') {
      this.failProgressiveStage(`${crashLabel} (${impactSpeed.toFixed(1)} m/s)! Keep the kite clean to clear the stage.`);
      return;
    }
    this.callbacks.onToast?.(`${crashLabel}! Roll [A or D], [T] Drone, or [R] Reset`, 'warn');
  }

  private enforceGroundedTetherDrag(minHeightAboveGround: number): void {
    const rVec = new THREE.Vector3().subVectors(this.kitePos, this.hands);
    const dist = rVec.length();
    if (dist > this.lineLengthM && dist > 0.1) {
      rVec.multiplyScalar(this.lineLengthM / dist);
      this.kitePos.copy(this.hands).add(rVec);
      const obsHit = sampleAnyObstacleCollision(this.kitePos, 0.55);
      if (obsHit.hit) {
        this.kitePos.addScaledVector(obsHit.normal, obsHit.penetration + 0.08);
      }
      const gy = getTerrainHeight(this.kitePos.x, this.kitePos.z);
      this.kitePos.y = Math.max(gy + minHeightAboveGround, Math.min(this.kitePos.y, gy + 1.2));
    }
  }

  private stepCrashedState(dt: number): void {
    this.landedTime += dt;
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.tensionN = THREE.MathUtils.lerp(this.tensionN, 2.2, Math.min(1, dt * 6));
    this.leftTensionN = this.tensionN * 0.5;
    this.rightTensionN = this.tensionN * 0.5;
    this.tensionRatio = this.tensionN / Math.max(12, this.effectiveMaxTensionN);

    this.enforceGroundedTetherDrag(0.34);
    this.actualDistM = this.kitePos.distanceTo(this.hands);

    const groundY = Math.max(
      getTerrainHeight(this.kitePos.x, this.kitePos.z),
      this.levelId === 'beach' ? BEACH_WATER_Y - 0.16 : -999
    );
    this.kitePos.y = Math.max(this.kitePos.y, groundY + 0.34);

    // Real dual-line relaunch technique: pull one handle to drag a wingtip & roll upright!
    const rawSteer = this.applyDeadzone(this.input.steer) * this.settings.steerSensitivity;
    if (Math.abs(rawSteer) > 0.22) {
      const rollStep = Math.abs(rawSteer) * 2.15 * dt;
      if (Math.abs(this.headingPsi) <= rollStep) {
        this.headingPsi = 0;
      } else {
        this.headingPsi -= Math.sign(this.headingPsi) * rollStep;
      }
      this.pitchTipRad = THREE.MathUtils.lerp(this.pitchTipRad, -0.10, Math.min(1, dt * 3.8));
      this.tensionN = THREE.MathUtils.lerp(this.tensionN, 9.5, Math.min(1, dt * 8));
      const rightShare = rawSteer > 0 ? 0.78 : 0.22;
      this.rightTensionN = this.tensionN * rightShare;
      this.leftTensionN = this.tensionN * (1 - rightShare);
      const rollHint =
        this.settings.controlScheme === 'dualsense'
          ? '[L2 / R2]'
          : this.settings.controlScheme === 'symmetric'
            ? '[S or ;]'
            : this.settings.controlScheme === 'mouse'
              ? '[Move Mouse L/R]'
              : '[A or D]';
      this.statusReason = `Rolling onto wingtip... keep pulling ${rollHint} to right kite`;

      if (Math.abs(this.headingPsi) < 0.42 && Math.abs(this.pitchTipRad) < 0.42) {
        this.kiteStatus = 'landed';
        this.crashAttitude = 'none';
        this.headingPsi = 0;
        this.pitchTipRad = -0.10;
        this.landedTime = 0.36;
        this.relaunchHoldTimer = 0;
        this.kitePos.y = groundY + 0.48;
        const backKey =
          this.settings.controlScheme === 'dualsense'
            ? '[L-Stick ↓] or [✕ / R1]'
            : this.settings.controlScheme === 'symmetric'
              ? '[X / . / ↓] or [Space]'
              : this.settings.controlScheme === 'mouse'
                ? '[S / ↓] or [Wheel ↑ / Left-Click]'
                : '[S] or [Space]';
        this.statusReason = `Righted on Wingtips — Walk Back ${backKey} to launch`;
        this.callbacks.onToast?.(`Kite Righted! Walk Back ${backKey} to launch`, 'info');
      }
    }

    this.updateKiteQuaternion(dt);
  }

  private executeCleanLanding(hitPt: THREE.Vector3): void {
    const groundY = getTerrainHeight(this.kitePos.x, this.kitePos.z);
    const isEdge = this.windowAngleDeg > 74;
    const isPancake = this.pitchTipRad > 0.75;
    const isTwoPoint = Math.abs(this.headingPsi) < 0.55 && Math.abs(this.pitchTipRad) < 0.55;

    let style = 'Stall Landing';
    let bonus = 300;
    if (isTwoPoint && isEdge) {
      style = 'Edge Two-Point Landing';
      bonus = 450;
    } else if (isEdge) {
      style = 'Edge-Window Landing';
      bonus = 380;
    } else if (isPancake) {
      style = 'Pancake Landing';
      bonus = 360;
    } else if (isTwoPoint) {
      style = 'Two-Point Stall Landing';
      bonus = 400;
    }

    this.kiteStatus = 'landed';
    this.crashAttitude = 'none';
    this.landedTime = 0;
    this.landedFlat = isPancake;
    this.relaunchHoldTimer = 0;
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.kiteVelocity.set(0, 0, 0);
    this.slackAmount = 0.65;
    this.tensionN = 2.5;
    this.leftTensionN = 1.25;
    this.rightTensionN = 1.25;
    this.tensionRatio = 2.5 / LINE_SPECS[this.lineWeight].maxTensionN;
    this.landingReady = false;
    this.landingsCount += 1;

    this.kitePos.y = groundY + (isPancake ? 0.22 : 0.48);
    if (isPancake) {
      this.pitchTipRad = 1.38;
    } else {
      this.pitchTipRad = -0.12;
      this.headingPsi = THREE.MathUtils.clamp(this.headingPsi, -0.35, 0.35);
    }
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;

    const backKey =
      this.settings.controlScheme === 'dualsense'
        ? '[L-Stick ↓] or [✕ / R1]'
        : this.settings.controlScheme === 'symmetric'
          ? '[X / . / ↓] or [Space]'
          : this.settings.controlScheme === 'mouse'
            ? '[S / ↓] or [Wheel ↑ / Left-Click]'
            : '[S] or [Space]';
    this.statusReason = `${style} — Walk Back ${backKey} to launch • [R / Options] Reset`;
    this.awardTrick(style, bonus, 'Precision');
    this.callbacks.onLanding?.(style, bonus);
    this.updateKiteQuaternion(0);
    void hitPt;
  }

  private executeGroundRelaunch(): void {
    const anyObs = sampleAnyObstacleCollision(this.kitePos, 1.45);
    if (anyObs.hit) {
      this.kitePos.addScaledVector(anyObs.normal, anyObs.penetration + 1.2);
    }
    const treeCheck = sampleTreeCollision(this.kitePos, 1.45);
    if (treeCheck.hit) {
      this.kitePos.addScaledVector(treeCheck.normal, treeCheck.penetration + 1.2);
    }
    const boulderCheck = sampleBoulderCollision(this.kitePos, 1.45);
    if (boulderCheck.hit) {
      this.kitePos.addScaledVector(boulderCheck.normal, boulderCheck.penetration + 1.1);
    }
    const cliffCheck = sampleCliffCollision(this.kitePos, 1.45);
    if (cliffCheck.hit) {
      this.kitePos.addScaledVector(cliffCheck.normal, cliffCheck.penetration + 1.2);
    }

    const groundY = Math.max(
      getTerrainHeight(this.kitePos.x, this.kitePos.z),
      this.levelId === 'beach' ? BEACH_WATER_Y : -999
    );
    const gNormal = getTerrainNormal(this.kitePos.x, this.kitePos.z);
    this.kitePos.y = Math.max(this.kitePos.y + 0.95, groundY + 1.15);
    this.kitePos.addScaledVector(gNormal, 0.35);

    const rVec = new THREE.Vector3().subVectors(this.kitePos, this.hands);
    const windDir = this.windVector.clone().normalize();
    if (rVec.length() > 0.1 && rVec.clone().normalize().dot(windDir) < 0.30) {
      this.kitePos.x *= 0.72;
      this.kitePos.z = Math.min(this.kitePos.z, this.hands.z - 5.5);
    }

    // Enforce fixed tether length on launch
    const rFinal = new THREE.Vector3().subVectors(this.kitePos, this.hands);
    if (rFinal.length() > this.lineLengthM) {
      rFinal.normalize().multiplyScalar(this.lineLengthM);
      this.kitePos.copy(this.hands).add(rFinal);
    }

    this.kiteStatus = 'flying';
    this.crashAttitude = 'none';
    this.statusReason = 'Launched cleanly into the breeze!';
    this.slackAmount = 0;
    this.pitchTipRad = 0;
    this.flatSpinRad = 0;
    this.flatSpinVel = 0;
    this.pitchTipVel = 0;
    this.headingPsi = 0;
    this.bridlePitchDeg = Math.min(this.bridlePitchDeg, 26.0);
    this.aoaDeg = this.bridlePitchDeg;
    this.airspeed = 9.2;
    this.sinkRateMs = 0;
    this.relaunchGraceTimer = 0.55;
    this.kiteVelocity.set(0, 5.8, -3.2);
    this.resetTrickTrackers();
    this.callbacks.onToast?.('Clean Launch!', 'info');
  }

  private stepLandedState(dt: number): void {
    this.landedTime += dt;
    this.airspeed = 0;
    this.sinkRateMs = 0;
    this.enforceGroundedTetherDrag(this.landedFlat ? 0.22 : 0.48);
    this.actualDistM = this.kitePos.distanceTo(this.hands);
    this.tensionN = THREE.MathUtils.lerp(this.tensionN, 3.2, Math.min(1, dt * 6));
    this.leftTensionN = this.tensionN * 0.5;
    this.rightTensionN = this.tensionN * 0.5;
    this.tensionRatio = this.tensionN / LINE_SPECS[this.lineWeight].maxTensionN;

    // Launch by walking backward (Gain Ground) OR Dual Pull (Space / Cross / R1)!
    const moveSign = this.settings.invertPitch ? -1 : 1;
    const rawFwd = this.applyDeadzone(this.input.moveForward) * moveSign;
    const gainingGround = rawFwd < -0.25 || this.pilotVel.z > 0.6;
    const wantsLaunch = gainingGround || this.input.pullFlare;

    if (this.landedTime > 0.25 && wantsLaunch) {
      this.relaunchHoldTimer += dt;
      if (this.relaunchHoldTimer >= 0.12) {
        this.executeGroundRelaunch();
      }
    } else {
      this.relaunchHoldTimer = 0;
    }
    this.updateKiteQuaternion(dt);
  }

  private detectTricks(
    dt: number,
    dPsi: number,
    dFlatSpin: number,
    windAlignment: number,
    altitude: number
  ): void {
    // 1. PRECISION — Snap Stall (fast flight abruptly checked via flare/slack)
    if (this.airspeed >= 8.2 && this.kiteStatus === 'flying') {
      this.recentHighAirspeed = this.airspeed;
      this.recentHighAirspeedTimer = 1.0;
    } else if (this.recentHighAirspeedTimer > 0) {
      this.recentHighAirspeedTimer -= dt;
      if (
        this.snapStallCooldown <= 0 &&
        this.snapStallHoldTimer <= 0 &&
        this.axelState === 'none' &&
        this.turtleState === 'none' &&
        this.fadeAssistTimer <= 0 &&
        !this.lazySusanActive &&
        this.airspeed <= 4.3 &&
        this.recentHighAirspeed >= 8.2 &&
        windAlignment > 0.34 &&
        altitude > 1.8 &&
        (this.input.pullFlare || this.slackAmount > 0.20 || this.kiteStatus === 'stalled')
      ) {
        // Real snap stall dumps the sail and parks the kite nose-up with tips level — not only a score ping.
        this.snapStallCooldown = 3.6;
        this.snapStallHoldTimer = 1.45;
        this.recentHighAirspeedTimer = 0;
        this.airspeed = Math.min(this.airspeed, 2.0);
        this.slackAmount = Math.max(this.slackAmount, 0.45);
        this.pitchTipRad = THREE.MathUtils.lerp(this.pitchTipRad, 0.05, 0.85);
        this.pitchTipVel = 0;
        this.flatSpinVel = 0;
        this.flatSpinRad *= 0.2;
        this.awardTrick('Snap Stall', 95, 'Precision');
      }
    }

    // 2. PRECISION — Edge-of-Window Stall (lateral 9/3 o'clock edge, not Zenith park)
    if (
      this.edgeStallCooldown <= 0 &&
      this.windZone === 'Window Edge' &&
      this.windowAngleDeg > 74 &&
      this.airspeed < 4.8 &&
      altitude > 1.8 &&
      Math.abs(this.headingPsi) < 0.7
    ) {
      this.edgeStallTimer += dt;
      if (this.edgeStallTimer >= 1.1) {
        this.edgeStallTimer = 0;
        this.edgeStallCooldown = 6.5;
        this.awardTrick('Edge Stall', 120, 'Precision');
      }
    } else {
      this.edgeStallTimer = Math.max(0, this.edgeStallTimer - dt * 1.5);
    }

    // 3. PRECISION — Low Ground Pass
    if (
      this.groundPassCooldown <= 0 &&
      altitude >= 0.7 &&
      altitude <= 2.9 &&
      this.airspeed > 6.5 &&
      Math.abs(Math.sin(this.headingPsi)) > 0.62
    ) {
      this.groundPassTimer += dt;
      if (this.groundPassTimer >= 0.85) {
        this.groundPassTimer = 0;
        this.groundPassCooldown = 5.5;
        this.awardTrick('Ground Pass', 165, 'Precision');
      }
    } else {
      this.groundPassTimer = Math.max(0, this.groundPassTimer - dt * 2.0);
    }

    // 4. FREESTYLE — Axel / Half-Axel & Lazy Susan are awarded 1:1 upon completion by the maneuver state machine
    void dFlatSpin;

    // 5. FREESTYLE — Turtle / Backflip & Fade
    const inTurtle = this.turtleState === 'active' && !this.lazySusanActive;
    if (inTurtle && altitude > 1.5) {
      this.turtleHoldTimer += dt;
      // Sportkite.org: Turtle must float ≥ 2 seconds, belly up, nose away, no sideways slide.
      if (this.turtleHoldTimer >= 2.0 && !this.turtleAwarded && this.turtleCooldown <= 0) {
        this.turtleAwarded = true;
        this.turtleCooldown = 2.4;
        this.awardTrick('Turtle', 140, 'Freestyle');
      }
    } else if (this.turtleState === 'none') {
      this.turtleHoldTimer = 0;
      this.turtleAwarded = false;
    }

    // Sportkite.org: Fade must float ≥ 2 seconds, belly up, nose toward the pilot (~ -π).
    if (this.fadeAssistTimer > 0 && this.pitchTipRad <= -2.4 && altitude > 1.5) {
      this.fadeHoldTimer += dt;
      if (this.fadeHoldTimer >= 2.0 && !this.fadeAwarded && this.fadeCooldown <= 0) {
        this.fadeAwarded = true;
        this.fadeCooldown = 2.4;
        this.awardTrick('Fade', 210, 'Freestyle');
      }
    } else if (this.fadeAssistTimer <= 0 && this.pitchTipRad > -1.9) {
      this.fadeHoldTimer = 0;
      this.fadeAwarded = false;
    }

    // 6. POWER — Power Zone Speed Dive
    if (
      this.powerDiveCooldown <= 0 &&
      this.windowAngleDeg < 46 &&
      this.airspeed > 13.0 &&
      this.tensionRatio > 0.50 &&
      Math.cos(this.headingPsi) < -0.2
    ) {
      this.powerDiveTimer += dt;
      if (this.powerDiveTimer >= 0.7) {
        this.powerDiveTimer = 0;
        this.powerDiveCooldown = 5.8;
        this.awardTrick('Power Dive', 185, 'Power');
      }
    } else {
      this.powerDiveTimer = Math.max(0, this.powerDiveTimer - dt * 1.5);
    }

    // 7. POWER / PRECISION — 360 Loop (counted in loopsCount, not tricksCount) & Figure-8
    if (
      this.axelState === 'none' &&
      this.turtleState === 'none' &&
      !this.lazySusanActive &&
      Math.abs(this.smoothedSteer) > 0.2
    ) {
      this.loopAccum += dPsi;
      if (Math.abs(this.loopAccum) >= Math.PI * 2) {
        const dir = Math.sign(this.loopAccum);
        this.loopAccum = 0;
        this.loopsCount += 1;
        this.score += 85;

        if (
          this.fig8Cooldown <= 0 &&
          this.fig8Dir !== 0 &&
          this.fig8Dir !== dir &&
          this.fig8Timer > 0 &&
          this.fig8CenterCrossed
        ) {
          this.fig8Cooldown = 3.0;
          this.awardTrick('Figure-8', 200, 'Precision');
          this.fig8Dir = dir;
          this.fig8TurnAccum = 0;
          this.fig8Timer = 4.5;
          this.fig8CenterCrossed = false;
        } else {
          this.fig8Dir = dir;
          this.fig8TurnAccum = 0;
          this.fig8Timer = 4.5;
          this.fig8CenterCrossed = false;
        }
      }

      if (this.fig8Timer > 0) {
        this.fig8TurnAccum += dPsi;
        if (Math.abs(this.kitePos.x - this.hands.x) < 4.5) {
          this.fig8CenterCrossed = true;
        }
        if (
          this.fig8Cooldown <= 0 &&
          this.fig8Dir !== 0 &&
          this.fig8CenterCrossed &&
          Math.sign(dPsi) === -this.fig8Dir &&
          Math.abs(this.fig8TurnAccum) > Math.PI * 1.15
        ) {
          this.fig8Cooldown = 3.0;
          this.awardTrick('Figure-8', 200, 'Precision');
          this.fig8Dir = -this.fig8Dir;
          this.fig8TurnAccum = 0;
          this.fig8CenterCrossed = false;
          this.fig8Timer = 4.2;
        }
      } else if (Math.abs(dPsi) > 0.005) {
        this.fig8TurnAccum += dPsi;
        if (Math.abs(this.fig8TurnAccum) > Math.PI * 0.9) {
          this.fig8Dir = Math.sign(this.fig8TurnAccum);
          this.fig8Timer = 4.5;
          this.fig8TurnAccum = 0;
          this.fig8CenterCrossed = false;
        }
      }
    } else {
      this.loopAccum *= Math.exp(-1.6 * dt);
    }

    if (this.fig8Timer > 0) {
      this.fig8Timer = Math.max(0, this.fig8Timer - dt);
      if (Math.abs(this.kitePos.x - this.hands.x) < 4.5) this.fig8CenterCrossed = true;
    }
  }

  private stepIdleDemo(dt: number): void {
    this.pilotPos.set(...getPilotStart());
    this.syncHandsFromPilot();
    const demoDist = LINE_LENGTH_SPECS[this.lineLengthId].meters;
    const az = Math.sin(this.simTime * 0.45) * 0.28;
    const el = 0.30 + Math.cos(this.simTime * 0.65) * 0.08;
    const pos = this.sphereToWorld(az, el, demoDist);
    this.kitePos.set(pos[0], pos[1], pos[2]);
    this.lineLengthM = demoDist;
    this.actualDistM = demoDist;
    this.headingPsi = Math.cos(this.simTime * 0.45) * 0.38;
    this.tensionN = 32 + Math.sin(this.simTime * 1.4) * 6;
    this.tensionRatio = this.tensionN / LINE_SPECS[this.lineWeight].maxTensionN;
    this.updateKiteQuaternion(dt);
  }

  private stepRescueDrone(dt: number): void {
    this.droneProgress += dt / 2.4;
    const start = new THREE.Vector3(this.hands.x + 1.4, this.hands.y + 0.5, this.hands.z - 1.5);
    const target = this.rescueTargetPos.clone().add(new THREE.Vector3(0, 1.3, 0.9));

    if (this.droneProgress < 0.42) {
      const t = this.droneProgress / 0.42;
      const smooth = t * t * (3 - 2 * t);
      this.dronePos.lerpVectors(start, target, smooth);
      this.dronePos.y += Math.sin(t * Math.PI) * 2.5;
      this.statusReason = 'Rescue drone flying to kite...';
    } else if (this.droneProgress < 0.82) {
      const t = (this.droneProgress - 0.42) / 0.40;
      const angle = t * Math.PI * 3.0;
      this.dronePos.set(
        target.x + Math.cos(angle) * 0.85,
        target.y + Math.sin(t * Math.PI * 4) * 0.25,
        target.z + Math.sin(angle) * 0.85
      );
      this.statusReason = 'Untangling bridle, patching sail & re-rigging lines...';
      if (t > 0.62 && !this.rescueSnipFired) {
        this.rescueSnipFired = true;
        this.callbacks.onRescueComplete?.();

        // Set up a guaranteed clean relaunch in open air at exact fixed lineLengthM (clear of terrain & obstacles)
        const relaunchPos = this.sphereToWorld(0.0, 0.32, this.lineLengthM);
        this.kitePos.set(relaunchPos[0], relaunchPos[1], relaunchPos[2]);
        for (let clrIter = 0; clrIter < 4; clrIter++) {
          const obsHit = sampleAnyObstacleCollision(this.kitePos, 1.5);
          if (obsHit.hit) {
            this.kitePos.addScaledVector(obsHit.normal, obsHit.penetration + 0.8);
          }
          const minGy = getTerrainHeight(this.kitePos.x, this.kitePos.z) + 2.8;
          if (this.kitePos.y < minGy) {
            this.kitePos.y = minGy;
          }
          const rCheck = new THREE.Vector3().subVectors(this.kitePos, this.hands);
          if (rCheck.length() > this.lineLengthM) {
            rCheck.normalize().multiplyScalar(this.lineLengthM);
            this.kitePos.copy(this.hands).add(rCheck);
          }
          if (!obsHit.hit) break;
        }
        this.actualDistM = this.kitePos.distanceTo(this.hands);
        this.kiteStatus = 'flying';
        this.crashAttitude = 'none';
        this.headingPsi = 0;
        this.pitchTipRad = 0;
        this.flatSpinRad = 0;
        this.flatSpinVel = 0;
        this.pitchTipVel = 0;
        this.axelState = 'none';
        this.turtleState = 'none';
        this.turtleAssistTimer = 0;
        this.turtleRecoverTimer = 0;
        this.turtleAge = 0;
        this.fadeAssistTimer = 0;
        this.fadeAge = 0;
        this.lazySusanActive = false;
        this.slackAmount = 0;
        this.cumulativeTwistRad = 0;
        this.lineTwistTurns = 0;
        this.wrapCount = 0;
        this.wrapWarnShown = 0;
        this.clearLineSnags();
        this.lineWearWarnShown = 0;
        this.overTensionTimer = 0;
        this.leftTear = 0;
        this.rightTear = 0;
        this.sparHealth = 1.0;
        this.leftLineHealth = 1.0;
        this.rightLineHealth = 1.0;
        this.effectiveMaxTensionN = LINE_SPECS[this.lineWeight].maxTensionN;
        this.airspeed = 9.0;
        this.relaunchGraceTimer = 0.75;
        this.kiteVelocity.set(0, 3.2, -1.5);
        this.statusReason = 'Drone Recovery Complete — Sail & Lines Restored!';
        this.callbacks.onToast?.('Drone Recovery Complete! Kite & lines restored', 'info');
      }
    } else if (this.droneProgress < 1.0) {
      const t = (this.droneProgress - 0.82) / 0.18;
      this.dronePos.lerpVectors(target, start, t);
    } else {
      this.droneActive = false;
      this.droneProgress = 0;
    }
  }

  private updateWindField(t: number): void {
    if (this.gameMode === 'progressive') {
      const stage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
      const minMs = stage.windMinMph / MS_TO_MPH;
      const maxMs = stage.windMaxMph / MS_TO_MPH;
      const midMs = (minMs + maxMs) * 0.5;
      const halfSpan = (maxMs - minMs) * 0.5;

      if (stage.stageNumber === 1) {
        // Stage 1 — Summit Practice: Light wind (~6–9 mph), smooth laminar summit air
        const wave = Math.sin(t * 0.24) * 0.65 + Math.sin(t * 0.52) * 0.35;
        this.windSpeed = THREE.MathUtils.clamp(midMs + wave * halfSpan, minMs, maxMs);
        this.windAzimuthDeg = Math.sin(t * 0.12) * 3.0;
        const azRad = THREE.MathUtils.degToRad(this.windAzimuthDeg);
        this.windVector.set(
          Math.sin(azRad) * this.windSpeed,
          0.38 + Math.sin(t * 0.38) * 0.08,
          -Math.cos(azRad) * this.windSpeed
        );
        this.windLabel = `Stage 1 • Light (${(this.windSpeed * MS_TO_MPH).toFixed(1)} mph)`;
        return;
      }

      if (stage.stageNumber === 2) {
        // Stage 2 — Mountain Pass: Moderate-to-brisk wind (~10–15 mph) with sharper canyon gusts
        const launchRamp = this.screen === 'playing' ? Math.min(1.0, this.flightTimeSec / 4.0) : 0.45;
        const baseWave = Math.sin(t * 0.21) * 0.48 + Math.sin(t * 0.53) * 0.24;
        const gustWave = Math.max(0, Math.sin(t * 0.37 + 0.4) * Math.sin(t * 0.19 + 0.9)) * 0.85 * launchRamp;
        this.windSpeed = THREE.MathUtils.clamp(midMs + (baseWave + gustWave * 0.72) * halfSpan, minMs, maxMs);
        this.windAzimuthDeg = Math.sin(t * 0.17) * 12.0 + Math.cos(t * 0.41) * 4.0;
        const azRad = THREE.MathUtils.degToRad(this.windAzimuthDeg);
        this.windVector.set(
          Math.sin(azRad) * this.windSpeed,
          0.34 + Math.sin(t * 0.52) * 0.16,
          -Math.cos(azRad) * this.windSpeed
        );
        this.windLabel = `Stage 2 • Gusty (${(this.windSpeed * MS_TO_MPH).toFixed(1)} mph)`;
        return;
      }

      // Stage 3 — Exotic Beach: Heavy coastal onshore wind (~15–22 mph) with punchy sea surges
      const launchRamp = this.screen === 'playing' ? Math.min(1.0, this.flightTimeSec / 3.5) : 0.45;
      const baseWave = Math.sin(t * 0.24) * 0.46 + Math.sin(t * 0.58) * 0.26;
      const surgeWave = Math.max(0, Math.sin(t * 0.39 + 0.7)) * 0.82 * launchRamp;
      this.windSpeed = THREE.MathUtils.clamp(midMs + (baseWave + surgeWave * 0.78) * halfSpan, minMs, maxMs);
      this.windAzimuthDeg = Math.sin(t * 0.16) * 9.5 + Math.cos(t * 0.38) * 3.5;
      const azRad = THREE.MathUtils.degToRad(this.windAzimuthDeg);
      this.windVector.set(
        Math.sin(azRad) * this.windSpeed,
        0.42 + Math.sin(t * 0.48) * 0.15,
        -Math.cos(azRad) * this.windSpeed
      );
      this.windLabel = `Stage 3 • Heavy (${(this.windSpeed * MS_TO_MPH).toFixed(1)} mph)`;
      return;
    }

    if (this.levelId === 'summit') {
      // Summit Practice: clean, laminar, steady ridge wind controlled by Settings (practiceWindMph)
      const targetMs = THREE.MathUtils.clamp(this.settings.practiceWindMph, 5, 25) / MS_TO_MPH;
      const shimmer = Math.sin(t * 0.28) * 0.18;
      this.windSpeed = Math.max(2.1, targetMs + shimmer);
      this.windAzimuthDeg = Math.sin(t * 0.12) * 2.5;
      const azRad = THREE.MathUtils.degToRad(this.windAzimuthDeg);
      this.windVector.set(
        Math.sin(azRad) * this.windSpeed,
        0.42 + Math.sin(t * 0.4) * 0.08,
        -Math.cos(azRad) * this.windSpeed
      );
      this.windLabel = `Clean Summit (${Math.round(this.settings.practiceWindMph)} mph)`;
      return;
    }

    if (this.levelId === 'beach') {
      // Exotic Beach: heavier coastal ocean breeze (~14–19 mph / 6.2–8.5 m/s) with rolling sea surges
      const base = 7.05 + Math.sin(t * 0.21) * 0.65 + Math.sin(t * 0.53) * 0.30;
      const seaGust = Math.max(0, Math.sin(t * 0.31 + 0.8)) * 0.85;
      this.windSpeed = THREE.MathUtils.clamp(base + seaGust, 6.2, 8.5);
      this.windAzimuthDeg = Math.sin(t * 0.13) * 6.5 + Math.cos(t * 0.32) * 2.2;

      const azRad = THREE.MathUtils.degToRad(this.windAzimuthDeg);
      this.windVector.set(
        Math.sin(azRad) * this.windSpeed,
        0.38 + Math.sin(t * 0.45) * 0.10,
        -Math.cos(azRad) * this.windSpeed
      );

      if (this.windSpeed > 7.8) {
        this.windLabel = 'Fresh Sea Breeze';
      } else if (this.windSpeed > 6.8) {
        this.windLabel = 'Steady Onshore Breeze';
      } else {
        this.windLabel = 'Warm Tropical Breeze';
      }
      return;
    }

    // Mountain Pass: moderate alpine sport-kite wind (~9–13 mph / 4.0–5.9 m/s) + Gust Tunnels
    const launchRamp = this.screen === 'playing' ? Math.min(1.0, this.flightTimeSec / 6.0) : 0.4;
    const base = 4.75 + Math.sin(t * 0.17) * 0.58 + Math.sin(t * 0.43) * 0.30;
    const gustWave = Math.max(0, Math.sin(t * 0.29 + 0.3)) * 0.85 * launchRamp;
    this.windSpeed = THREE.MathUtils.clamp(base + gustWave, 4.0, 5.95);
    this.windAzimuthDeg = Math.sin(t * 0.14) * 11.0 + Math.cos(t * 0.37) * 3.2;

    const azRad = THREE.MathUtils.degToRad(this.windAzimuthDeg);
    this.windVector.set(
      Math.sin(azRad) * this.windSpeed,
      0.32 + Math.sin(t * 0.5) * 0.14,
      -Math.cos(azRad) * this.windSpeed
    );

    if (this.windSpeed > 5.5) {
      this.windLabel = 'Brisk Pass Gusts';
    } else if (this.windSpeed > 4.6) {
      this.windLabel = 'Moderate Pass Wind';
    } else {
      this.windLabel = 'Light Pass Breeze';
    }
  }

  private updateBirds(dt: number): void {
    const yOffset = this.levelId === 'beach' ? -11.5 : 0;
    for (const b of this.birds) {
      b.phase += b.speed * dt;
      b.flapPhase += dt * (b.speed > 0 ? 7.5 : 6.8);
      const prev = b.position.clone();
      b.position.set(
        b.orbitCenter.x + Math.sin(b.phase) * b.rx,
        b.orbitCenter.y + yOffset + Math.sin(b.phase * 2.0) * b.ry,
        b.orbitCenter.z + Math.cos(b.phase) * b.rz
      );
      b.velocity.subVectors(b.position, prev).divideScalar(Math.max(0.001, dt));
    }
  }

  private spawnGoldenBird(forceNearKite = false): void {
    const slot = this.goldenBirds.find((g) => !g.active);
    if (!slot) return;

    this.goldenBirdIdCounter += 1;
    slot.id = this.goldenBirdIdCounter;
    slot.active = true;
    slot.progress = 0;

    // Varying sizes: small (0.68x, worth more), medium (1.0x), large (1.42x)
    const sizePresets = [0.68, 0.85, 1.05, 1.25, 1.42];
    slot.sizeScale = forceNearKite
      ? 1.05
      : sizePresets[this.goldenBirdIdCounter % sizePresets.length];

    // Varying 3D depths: some right at kite's line length, some closer (walk forward/slack), some farther (walk back/longer lines)
    const depthOffsets = [0.0, -3.2, 2.8, -1.5, 4.2, 0.5];
    const depthOffset = forceNearKite ? 0.0 : depthOffsets[this.goldenBirdIdCounter % depthOffsets.length];
    slot.depthM = THREE.MathUtils.clamp(this.lineLengthM + depthOffset, 12.5, 36.5);

    // Smaller, trickier birds award more points
    slot.points = Math.round(280 + (1.45 - slot.sizeScale) * 260);

    // Cross through the center of the wind window from left-to-right or right-to-left, then disappear
    const dir = this.goldenBirdIdCounter % 2 === 0 ? 1 : -1;
    const startAz = -dir * 0.72;
    const endAz = dir * 0.72;
    const elStart = forceNearKite ? 0.36 : 0.24 + ((this.goldenBirdIdCounter * 0.17) % 0.38);
    const elEnd = forceNearKite ? 0.42 : 0.24 + (((this.goldenBirdIdCounter + 2) * 0.19) % 0.38);

    const pStart = this.sphereToWorld(startAz, elStart, slot.depthM);
    const pEnd = this.sphereToWorld(endAz, elEnd, slot.depthM);
    const minStartY = getTerrainHeight(pStart[0], pStart[2]) + 3.2;
    const minEndY = getTerrainHeight(pEnd[0], pEnd[2]) + 3.2;

    slot.startPos.set(pStart[0], Math.max(pStart[1], minStartY), pStart[2]);
    slot.endPos.set(pEnd[0], Math.max(pEnd[1], minEndY), pEnd[2]);
    slot.position.copy(slot.startPos);

    // Nimble smaller birds fly slightly faster; larger birds glide slightly slower
    slot.duration = THREE.MathUtils.clamp(4.6 + slot.sizeScale * 2.0, 5.2, 8.2);
    slot.velocity.subVectors(slot.endPos, slot.startPos).divideScalar(slot.duration);
    slot.flapPhase = this.goldenBirdIdCounter * 1.1;
    slot.bobPhase = this.goldenBirdIdCounter * 1.5;
    slot.bobAmp = 0.65 + (1.5 - slot.sizeScale) * 0.45;
  }

  private updateGoldenBirds(dt: number): void {
    if (this.screen === 'playing' && (this.kiteStatus === 'flying' || this.kiteStatus === 'stalled')) {
      this.goldenBirdSpawnTimer -= dt;
      const activeCount = this.goldenBirds.filter((g) => g.active).length;
      if (this.goldenBirdSpawnTimer <= 0 && activeCount < 3) {
        this.spawnGoldenBird(false);
        this.goldenBirdSpawnTimer = this.gameMode === 'progressive' ? 3.2 + Math.random() * 1.6 : 3.8 + Math.random() * 2.0;
      }
    }

    const prev = new THREE.Vector3();
    for (const gb of this.goldenBirds) {
      if (!gb.active) continue;
      gb.progress += dt / Math.max(0.5, gb.duration);
      if (gb.progress >= 1.0) {
        // Flew cleanly through the window — disappear!
        gb.active = false;
        gb.position.set(0, -100, 0);
        continue;
      }
      prev.copy(gb.position);
      gb.position.lerpVectors(gb.startPos, gb.endPos, gb.progress);
      // Graceful natural swoop arc through the center of the window
      gb.bobPhase += dt * (2.2 + (1.5 - gb.sizeScale) * 0.8);
      gb.position.y += Math.sin(gb.progress * Math.PI) * 1.4 + Math.sin(gb.bobPhase) * gb.bobAmp * 0.45;
      const minY = getTerrainHeight(gb.position.x, gb.position.z) + 2.2;
      if (gb.position.y < minY) gb.position.y = minY;
      gb.velocity.subVectors(gb.position, prev).divideScalar(Math.max(0.001, dt));
      gb.flapPhase += dt * (9.2 + (1.4 - gb.sizeScale) * 3.0);
    }
  }

  private getKiteCondition(): number {
    const sailHealth = Math.max(0, 1.0 - (this.leftTear + this.rightTear) * 0.5);
    return THREE.MathUtils.clamp(sailHealth * 0.6 + this.sparHealth * 0.4, 0.05, 1.0);
  }

  private inflictLineWear(side: 'left' | 'right' | 'both', amount: number, customToast?: string): void {
    if (amount <= 0) return;
    if (side === 'left' || side === 'both') {
      this.leftLineHealth = Math.max(0.02, this.leftLineHealth - amount);
    }
    if (side === 'right' || side === 'both') {
      this.rightLineHealth = Math.max(0.02, this.rightLineHealth - amount);
    }
    const minH = Math.min(this.leftLineHealth, this.rightLineHealth);
    this.effectiveMaxTensionN = LINE_SPECS[this.lineWeight].maxTensionN * (0.35 + 0.65 * minH);
    if (customToast) {
      this.callbacks.onToast?.(customToast, 'warn');
    } else if (minH < 0.45 && this.lineWearWarnShown < 2) {
      this.lineWearWarnShown = 2;
      this.callbacks.onToast?.(`Lines critically frayed (${Math.round(minH * 100)}%)! Lower tension or Reset [R]`, 'warn');
    } else if (minH < 0.72 && this.lineWearWarnShown < 1) {
      this.lineWearWarnShown = 1;
      this.callbacks.onToast?.(`Line wear detected (${Math.round(minH * 100)}%) — snap limit lowered`, 'warn');
    }
  }

  private inflictSparDamage(amount: number): void {
    if (amount <= 0) return;
    this.sparHealth = Math.max(0.05, this.sparHealth - amount);
  }

  private inflictTear(side: 'left' | 'right', amount: number): void {
    if (side === 'left') {
      this.leftTear = Math.min(0.85, this.leftTear + amount);
    } else {
      this.rightTear = Math.min(0.85, this.rightTear + amount);
    }
    this.callbacks.onPanelTear?.(side);
  }

  private snapLine(reason: string): void {
    this.kiteStatus = 'snapped';
    this.statusReason = reason;
    this.tensionN = 0;
    this.leftTensionN = 0;
    this.rightTensionN = 0;
    this.tensionRatio = 0;
    this.screen = 'gameover';
    if (this.gameMode === 'progressive' && this.progressiveStatus === 'active') {
      this.failProgressiveStage(reason);
    }
    this.callbacks.onLineSnap?.(reason);
  }

  private updateKiteQuaternion(dt: number): void {
    const anchor = this.lineSnagged ? this.getEffectiveTetherAnchor() : this.hands;
    const rVec = new THREE.Vector3().subVectors(this.kitePos, anchor);
    if (rVec.lengthSq() < 1e-4) rVec.set(0, 0, -1);
    rVec.normalize();
    const bellyZ = rVec.clone().negate();

    const worldUp = new THREE.Vector3(0, 1, 0);
    let eRight = new THREE.Vector3().crossVectors(rVec, worldUp);
    if (eRight.lengthSq() < 0.0025) {
      eRight.copy(this.lastValidRightAxis);
    } else {
      eRight.normalize();
      this.lastValidRightAxis.copy(eRight);
    }
    const eUp = new THREE.Vector3().crossVectors(eRight, rVec).normalize();

    const noseY = new THREE.Vector3()
      .addScaledVector(eUp, Math.cos(this.headingPsi))
      .addScaledVector(eRight, Math.sin(this.headingPsi))
      .normalize();

    const pitchTilt = THREE.MathUtils.degToRad(this.bridlePitchDeg * 0.36);
    const tiltAxis = new THREE.Vector3().crossVectors(noseY, bellyZ);
    if (tiltAxis.lengthSq() < 1e-6) {
      tiltAxis.copy(eRight);
    } else {
      tiltAxis.normalize();
    }
    const pitchedBelly = bellyZ.clone().applyAxisAngle(tiltAxis, pitchTilt);
    const pitchedNose = new THREE.Vector3()
      .crossVectors(pitchedBelly, new THREE.Vector3().crossVectors(noseY, pitchedBelly).normalize())
      .normalize();
    const rightX = new THREE.Vector3().crossVectors(pitchedNose, pitchedBelly).normalize();

    const mat = new THREE.Matrix4().makeBasis(rightX, pitchedNose, pitchedBelly);
    const baseQuat = new THREE.Quaternion().setFromRotationMatrix(mat);

    if (Math.abs(this.pitchTipRad) > 0.001 || Math.abs(this.flatSpinRad) > 0.001) {
      const tipQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.pitchTipRad);
      const spinQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), this.flatSpinRad);
      baseQuat.multiply(tipQ).multiply(spinQ);
    }

    if (dt > 0) {
      // Smooth, framerate-independent exponential quaternion slerp
      const slerpRate = this.axelState === 'spinning' || this.lazySusanActive ? 20.0 : 14.0;
      this.kiteQuat.slerp(baseQuat, 1 - Math.exp(-slerpRate * dt));
    } else {
      this.kiteQuat.copy(baseQuat);
    }
    void this.landedFlat;
  }

  public getTelemetry(): TelemetryState {
    const spec = LINE_SPECS[this.lineWeight];
    const pilotSpd = Math.hypot(this.pilotVel.x, this.pilotVel.z);
    const snagSeverity: 'none' | 'foliage' | 'deep' =
      this.leftSnag.severity === 'deep' || this.rightSnag.severity === 'deep'
        ? 'deep'
        : this.leftSnag.severity === 'foliage' || this.rightSnag.severity === 'foliage'
          ? 'foliage'
          : 'none';
    const primarySnag =
      this.leftSnag.active && this.leftSnag.severity === 'deep'
        ? this.leftSnag
        : this.rightSnag.active && this.rightSnag.severity === 'deep'
          ? this.rightSnag
          : this.leftSnag.active
            ? this.leftSnag
            : this.rightSnag.active
              ? this.rightSnag
              : null;
    const snagObstacleLabel = primarySnag
      ? this.getObstacleLabel(primarySnag.obstacleKind, primarySnag.hitPart)
      : null;
    const snagFreeLengthM = primarySnag ? this.getEffectiveTetherRadius() : this.lineLengthM;
    const snagWrapDeg = primarySnag
      ? Math.round(
          THREE.MathUtils.radToDeg(
            Math.max(
              this.leftSnag.active ? Math.abs(this.leftSnag.wrapAngleRad) : 0,
              this.rightSnag.active ? Math.abs(this.rightSnag.wrapAngleRad) : 0
            )
          )
        )
      : 0;
    const activeStage = PROGRESSIVE_STAGES[this.progressiveStageIndex];
    return {
      screen: this.screen,
      gameMode: this.gameMode,
      levelId: this.levelId,
      controlScheme: this.settings.controlScheme,
      progressiveStageIndex: this.progressiveStageIndex,
      progressiveHighestUnlocked: this.progressiveHighestUnlocked,
      progressiveTourCompleted: this.progressiveTourCompleted,
      progressiveStatus: this.progressiveStatus,
      stageTargetScore: activeStage.targetScore,
      stageTimeLimitSec: activeStage.timeLimitSec,
      stageTimeRemainingSec: this.stageTimeRemainingSec,
      stageFailHint: this.stageFailHint,
      lineWeightSagFactor: this.lineWeightSag,
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      flightTimeSec: this.flightTimeSec,
      bestTimeSec: Math.max(this.bestTimeSec, this.flightTimeSec),
      windSpeed: this.windSpeed,
      windSpeedKts: this.windSpeed * MS_TO_KTS,
      windSpeedMph: this.windSpeed * MS_TO_MPH,
      apparentWindSpeed: this.apparentWindSpeed,
      apparentWindMph: this.apparentWindSpeed * MS_TO_MPH,
      windAzimuthDeg: this.windAzimuthDeg,
      windLabel: this.windLabel,
      windZone: this.windZone,
      windAlignment: this.windAlignment,
      windowAngleDeg: this.windowAngleDeg,
      tensionN: this.tensionN,
      leftTensionN: this.leftTensionN,
      rightTensionN: this.rightTensionN,
      maxTensionN: spec.maxTensionN,
      effectiveMaxTensionN: this.effectiveMaxTensionN,
      tensionRatio: this.tensionRatio,
      bridlePitchDeg: this.bridlePitchDeg,
      aoaDeg: this.aoaDeg,
      lineLengthId: this.lineLengthId,
      lineLengthM: this.lineLengthM,
      actualDistM: this.actualDistM,
      slackAmount: this.slackAmount,
      lineTwistTurns: this.lineTwistTurns,
      wrapCount: this.wrapCount,
      lineSnagged: this.lineSnagged,
      leftLineSnagged: this.leftSnag.active,
      rightLineSnagged: this.rightSnag.active,
      snagSeverity,
      snagObstacleLabel,
      snagFreeLengthM,
      snagWrapDeg,
      airspeed: this.airspeed,
      airspeedKts: this.airspeed * MS_TO_KTS,
      sinkRateMs: this.sinkRateMs,
      altitudeM: Math.max(0, this.kitePos.y - getTerrainHeight(this.kitePos.x, this.kitePos.z)),
      leftTear: this.leftTear,
      rightTear: this.rightTear,
      sparHealth: this.sparHealth,
      kiteCondition: this.getKiteCondition(),
      leftLineHealth: this.leftLineHealth,
      rightLineHealth: this.rightLineHealth,
      axelState: this.axelState,
      turtleState: this.turtleState,
      pitchTipRad: this.pitchTipRad,
      flatSpinVel: this.flatSpinVel,
      kiteStatus: this.kiteStatus,
      crashAttitude: this.crashAttitude,
      statusReason: this.statusReason,
      landingReady: this.landingReady,
      inGustTunnelName: this.inGustTunnelName,
      droneProgress: this.droneProgress,
      loopsCount: this.loopsCount,
      gatesCleared: this.gatesCleared,
      goldenBirdsHit: this.goldenBirdsHit,
      activePatternName: this.activePatternName,
      patternClearedCount: this.gates.filter((g) => g.passed).length,
      patternTotalCount: this.gates.length,
      tricksCount: this.tricksCount,
      landingsCount: this.landingsCount,
      crashesCount: this.crashesCount,
      comboCount: this.comboCount,
      bestCombo: this.bestCombo,
      comboMultiplier: this.comboMultiplier,
      bestComboMultiplier: this.bestComboMultiplier,
      comboTimer: this.comboTimer,
      recentTrick: this.recentTrick,
      lineWeight: this.lineWeight,
      kitePos: [this.kitePos.x, this.kitePos.y, this.kitePos.z],
      pilotPos: [this.pilotPos.x, this.pilotPos.y, this.pilotPos.z],
      pilotSpeed: pilotSpd,
      pilotSpeedMph: pilotSpd * MS_TO_MPH,
      pilotMotionLabel: this.pilotMotionLabel,
      gamepadConnected: this.gamepadConnected,
      gamepadName: this.gamepadName,
      muted: false,
    };
  }
}
