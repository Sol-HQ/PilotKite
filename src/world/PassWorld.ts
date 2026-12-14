import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LINE_SPECS, type LevelId } from '../types';
import type { KiteSimulation } from '../physics/kiteSim';
import {
  BEACHGOER_SPECS,
  BEACHGOER_STATES,
  BEACH_DRIFTWOOD_SPECS,
  BEACH_ROCK_SPECS,
  BEACH_WATER_Y,
  BOULDER_SPECS,
  BUTTRESS_SPECS,
  CAMERA_ORIGIN,
  GUST_TUNNELS,
  HANDS_ORIGIN,
  LIFEGUARD_TOWER_SPECS,
  PALM_SPECS,
  PASS_LOG_SPECS,
  ROCK_PILLAR_SPECS,
  SIGNPOST_SPECS,
  SUMMIT_BOULDER_SPECS,
  SUMMIT_TREE_HAZARDS,
  TREE_HAZARDS,
  UMBRELLA_SPECS,
  getBeachShoreZ,
  getCliffCragScale,
  getTerrainHeight,
  getTerrainNormal,
  sampleCliffCollision,
  sampleTreeCollision,
} from '../physics/terrain';

interface BirdRig {
  root: THREE.Object3D;
  leftWing: THREE.Object3D | null;
  rightWing: THREE.Object3D | null;
}

interface PalmRig {
  root: THREE.Object3D;
  crown: THREE.Object3D | null;
  fronds: THREE.Object3D[];
  baseRotY: number;
  phase: number;
}

interface BeachgoerRig {
  root: THREE.Object3D;
  leftLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
}

interface HawkRig {
  root: THREE.Object3D;
  leftWing: THREE.Object3D | null;
  rightWing: THREE.Object3D | null;
  tailGroup: THREE.Object3D | null;
  headGroup: THREE.Object3D | null;
  orbitAngle: number;
  flapTimer: number;
  flapBurstRemaining: number;
  flapPhase: number;
  bankAngle: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
}

interface DroneRig {
  root: THREE.Object3D;
  rotors: THREE.Object3D[];
}

interface WindStreak {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  speedMul: number;
  phase: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface GateVisual {
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  auraMat: THREE.MeshBasicMaterial;
}

interface GateShockwave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  baseRadius: number;
}

interface AmbientBirdRig {
  kind: 'swallow' | 'eagle' | 'seagull';
  root: THREE.Object3D;
  leftWing: THREE.Object3D | null;
  rightWing: THREE.Object3D | null;
  flockId: number;
  memberIdx: number;
  phase: number;
  speed: number;
  rx: number;
  rz: number;
  ry: number;
  altOffset: number;
  zOffset: number;
  xOffset: number;
  flapPhase: number;
  flapSpeed: number;
  glideTimer: number;
  gliding: boolean;
  bankAngle: number;
  position: THREE.Vector3;
  prevPos: THREE.Vector3;
}

interface LeafInstanceData {
  pos: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  speedMul: number;
  flutterPhase: number;
  flutterAmp: number;
  scale: number;
}

export class PassWorld {
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;

  private sim: KiteSimulation;
  private texLoader = new THREE.TextureLoader();
  private gltfLoader = new GLTFLoader();

  private kiteRoot = new THREE.Group();
  private readonly KITE_SCALE = 1.15;
  private sailLeftMesh: THREE.Mesh | null = null;
  private sailRightMesh: THREE.Mesh | null = null;
  private tailLeftObj: THREE.Object3D | null = null;
  private tailRightObj: THREE.Object3D | null = null;
  private sailLeftMat: THREE.MeshStandardMaterial | null = null;
  private sailRightMat: THREE.MeshStandardMaterial | null = null;

  private handlesRig = new THREE.Group();
  private leftHandlePivot = new THREE.Group();
  private rightHandlePivot = new THREE.Group();
  private leftEyeletAnchor = new THREE.Object3D();
  private rightEyeletAnchor = new THREE.Object3D();

  private leftLineSegments: THREE.Mesh[] = [];
  private rightLineSegments: THREE.Mesh[] = [];
  private leftLineMat: THREE.MeshBasicMaterial;
  private rightLineMat: THREE.MeshBasicMaterial;

  private landingRing!: THREE.Mesh;
  private landingRingMat!: THREE.MeshBasicMaterial;

  private birdRigs: BirdRig[] = [];
  private goldenBirdRigs: Array<BirdRig & { aura: THREE.Mesh }> = [];
  private seagullHazardRigs: BirdRig[] = [];
  private ambientBirds: AmbientBirdRig[] = [];
  private hawkRig: HawkRig | null = null;
  private droneRig: DroneRig | null = null;
  private palmRigs: PalmRig[] = [];
  private beachgoerRigs: BeachgoerRig[] = [];
  private gateVisuals: GateVisual[] = [];
  private gateGuideDots: THREE.Mesh[] = [];
  private gateShockwaves: GateShockwave[] = [];
  private shockwaveGeo = new THREE.TorusGeometry(1.0, 0.055, 8, 36);
  private windStreaks: WindStreak[] = [];
  private leafMesh: THREE.InstancedMesh | null = null;
  private leaves: LeafInstanceData[] = [];
  private seedMesh: THREE.InstancedMesh | null = null;
  private seeds: LeafInstanceData[] = [];
  private dummyObj = new THREE.Object3D();
  private tunnelSwirls: THREE.Group[] = [];
  private particles: Particle[] = [];
  private particleGeo = new THREE.SphereGeometry(0.11, 6, 6);

  private currentLookTarget = new THREE.Vector3(0, 20.0, 2.0);
  private lookOffsetYaw = 0;
  private lookOffsetPitch = 0;
  private timeAcc = 0;

  private readonly LINE_SEGS = 44;

  private skyMat!: THREE.MeshBasicMaterial;
  private groundMat!: THREE.MeshStandardMaterial;
  private cliffMat!: THREE.MeshStandardMaterial;
  private groundGeo!: THREE.PlaneGeometry;
  private alpineSkyTex: THREE.Texture | null = null;
  private beachSkyTex: THREE.Texture | null = null;
  private meadowTex: THREE.Texture | null = null;
  private sandTex: THREE.Texture | null = null;
  private oceanTex: THREE.Texture | null = null;
  private oceanGeo: THREE.PlaneGeometry | null = null;
  private oceanMat: THREE.MeshStandardMaterial | null = null;
  private oceanBasePos: Float32Array | null = null;
  private surfFoamBands: THREE.Mesh[] = [];
  private alpinePeaksGroup = new THREE.Group();
  private summitObstaclesGroup = new THREE.Group();
  private passObstaclesGroup = new THREE.Group();
  private beachGroup = new THREE.Group();
  private activeVisualLevel: LevelId = 'pass';

  constructor(canvas: HTMLCanvasElement, sim: KiteSimulation) {
    this.sim = sim;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bd2e6);
    this.scene.fog = new THREE.FogExp2(0xc4e2ee, 0.0044);

    this.camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.05, 420);
    this.camera.position.set(...CAMERA_ORIGIN);
    this.scene.add(this.camera);

    this.leftLineMat = new THREE.MeshBasicMaterial({ color: 0x2b241d });
    this.rightLineMat = new THREE.MeshBasicMaterial({ color: 0x2b241d });
    this.scene.add(this.alpinePeaksGroup);
    this.summitObstaclesGroup.visible = false;
    this.scene.add(this.summitObstaclesGroup);
    this.scene.add(this.passObstaclesGroup);
    this.beachGroup.visible = false;
    this.scene.add(this.beachGroup);

    this.setupLights();
    this.buildSkyAndMountains();
    this.buildTerrainAndCliffs();
    this.buildBeachEnvironment();
    this.buildGustTunnels();
    this.buildWindStreaks();
    this.buildBlowingLeaves();
    this.buildWindGates();
    this.buildHandlesRig();
    this.buildKiteLines();
    this.buildLandingMarker();

    this.scene.add(this.kiteRoot);
    this.syncLevelVisuals(this.sim.levelId);

    this.handleResize();
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xbbe9ff, 0x7c6f52, 1.9);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d2, 2.5);
    sun.position.set(34, 62, 28);
    sun.target.position.set(0, 12, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 165;
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.scene.add(sun.target);

    const handleRim = new THREE.DirectionalLight(0xfff5e4, 0.9);
    handleRim.position.set(-12, 22, 32);
    this.scene.add(handleRim);
  }

  private async loadTextureAsync(url: string, repeatX = 1, repeatY = 1, isColor = true): Promise<THREE.Texture> {
    const tex = await this.texLoader.loadAsync(url);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  private buildSkyAndMountains(): void {
    const skyGeo = new THREE.SphereGeometry(240, 32, 20);
    this.skyMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    skyDome.rotation.y = Math.PI * 0.5;
    skyDome.position.set(0, 10, 0);
    this.scene.add(skyDome);

    const peakMatFar = new THREE.MeshStandardMaterial({
      color: 0x899ec2,
      roughness: 0.95,
      metalness: 0,
    });
    const peakMatMid = new THREE.MeshStandardMaterial({
      color: 0x6f8ea8,
      roughness: 0.92,
      metalness: 0,
    });

    const farPeaks: Array<[number, number, number, number, number]> = [
      [-95, 18, -145, 55, 62],
      [-38, 12, -155, 48, 56],
      [28, 15, -150, 52, 60],
      [92, 20, -140, 58, 66],
      [-65, 8, -118, 42, 46],
      [62, 10, -120, 44, 48],
    ];
    farPeaks.forEach(([x, y, z, r, h], idx) => {
      const geo = new THREE.ConeGeometry(r, h, 7);
      const mesh = new THREE.Mesh(geo, idx < 4 ? peakMatFar : peakMatMid);
      mesh.position.set(x, y, z);
      mesh.rotation.y = idx * 0.6;
      this.alpinePeaksGroup.add(mesh);
    });
  }

  private buildBeachEnvironment(): void {
    // 1. Animated Turquoise Tropical Ocean Surface
    const oceanGeo = new THREE.PlaneGeometry(290, 210, 64, 48);
    oceanGeo.rotateX(-Math.PI / 2);
    const pos = oceanGeo.attributes.position;
    this.oceanBasePos = new Float32Array(pos.array.length);
    this.oceanBasePos.set(pos.array as Float32Array);

    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x3ec5cc,
      roughness: 0.34,
      metalness: 0.08,
      transparent: true,
      opacity: 0.90,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(0, BEACH_WATER_Y, -110);
    oceanMesh.receiveShadow = true;
    this.beachGroup.add(oceanMesh);
    this.oceanGeo = oceanGeo;
    this.oceanMat = oceanMat;

    // 2. Curved Translucent Watercolor Shoreline Seafoam Ribbons
    for (let band = 0; band < 2; band++) {
      const foamGeo = new THREE.PlaneGeometry(150, 1.85 - band * 0.45, 64, 1);
      foamGeo.rotateX(-Math.PI / 2);
      const fPos = foamGeo.attributes.position;
      for (let i = 0; i < fPos.count; i++) {
        const fx = fPos.getX(i);
        const fz = fPos.getZ(i);
        const shoreZ = getBeachShoreZ(fx);
        const wz = shoreZ + fz + (band === 0 ? 0.55 : -1.55);
        const wy = Math.max(BEACH_WATER_Y + 0.035, getTerrainHeight(fx, wz, 'beach') + 0.045);
        fPos.setXYZ(i, fx, wy, wz);
      }
      foamGeo.computeVertexNormals();
      const foamMat = new THREE.MeshBasicMaterial({
        color: 0xf7ffff,
        transparent: true,
        opacity: band === 0 ? 0.68 : 0.44,
        depthWrite: false,
      });
      const foamMesh = new THREE.Mesh(foamGeo, foamMat);
      this.beachGroup.add(foamMesh);
      this.surfFoamBands.push(foamMesh);
    }

    // 3. Distant Hand-Painted Tropical Islands & Coastal Headlands
    const islandLushMat = new THREE.MeshStandardMaterial({
      color: 0x4f9c6d,
      roughness: 0.9,
      metalness: 0.0,
    });
    const islandFarMat = new THREE.MeshStandardMaterial({
      color: 0x6ea8a2,
      roughness: 0.94,
      metalness: 0.0,
    });
    const islandSandMat = new THREE.MeshStandardMaterial({
      color: 0xe8d19e,
      roughness: 0.92,
      metalness: 0.0,
    });

    const islands: Array<{ x: number; z: number; rx: number; h: number; rz: number; far: boolean }> = [
      { x: -82, z: -115, rx: 32, h: 20, rz: 22, far: false },
      { x: -34, z: -145, rx: 24, h: 15, rz: 16, far: true },
      { x: 48, z: -136, rx: 36, h: 24, rz: 24, far: true },
      { x: 108, z: -102, rx: 34, h: 21, rz: 22, far: false },
      { x: -115, z: -68, rx: 28, h: 14, rz: 20, far: false },
    ];
    islands.forEach((isl, idx) => {
      const group = new THREE.Group();
      group.position.set(isl.x, BEACH_WATER_Y - 0.3, isl.z);

      // Sandy beach base ring
      const baseGeo = new THREE.CylinderGeometry(isl.rx * 0.85, isl.rx * 1.05, 1.4, 14);
      const baseMesh = new THREE.Mesh(baseGeo, islandSandMat);
      baseMesh.scale.set(1, 1, isl.rz / isl.rx);
      baseMesh.position.y = 0.5;
      group.add(baseMesh);

      // Lush tropical headland hill
      const hillGeo = new THREE.ConeGeometry(isl.rx * 0.82, isl.h, 11);
      const hillMesh = new THREE.Mesh(hillGeo, isl.far ? islandFarMat : islandLushMat);
      hillMesh.scale.set(1, 1, isl.rz / isl.rx);
      hillMesh.position.y = isl.h * 0.45 + 0.4;
      hillMesh.rotation.y = idx * 0.8;
      group.add(hillMesh);

      // Secondary volcanic peak for natural silhouette
      const subGeo = new THREE.ConeGeometry(isl.rx * 0.52, isl.h * 0.72, 9);
      const subMesh = new THREE.Mesh(subGeo, isl.far ? islandFarMat : islandLushMat);
      subMesh.position.set(isl.rx * 0.32, isl.h * 0.32 + 0.4, isl.rz * 0.14);
      group.add(subMesh);

      this.beachGroup.add(group);
    });

    // 4. Warm Weathered-Wood Coastal Boardwalk along Upper Beach Promenade (z ≈ 28.8)
    const plankMat = new THREE.MeshStandardMaterial({
      color: 0xc29b6e,
      roughness: 0.9,
      metalness: 0.0,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x8c6844,
      roughness: 0.92,
      metalness: 0.0,
    });
    const boardwalkZ = 29.0;
    const deckY = getTerrainHeight(0, boardwalkZ, 'beach') + 0.08;
    const deckGeo = new THREE.BoxGeometry(66, 0.12, 3.2);
    const deckMesh = new THREE.Mesh(deckGeo, plankMat);
    deckMesh.position.set(0, deckY, boardwalkZ);
    deckMesh.receiveShadow = true;
    this.beachGroup.add(deckMesh);

    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.72, 7);
    for (let px = -30; px <= 30; px += 4.0) {
      const py = getTerrainHeight(px, boardwalkZ + 1.55, 'beach');
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, py + 0.35, boardwalkZ + 1.55);
      post.castShadow = true;
      this.beachGroup.add(post);
    }
  }

  private buildTerrainAndCliffs(): void {
    const width = 140;
    const depth = 165;
    const segX = 96;
    const segZ = 112;
    this.groundGeo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    this.groundGeo.rotateX(-Math.PI / 2);

    const pos = this.groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, pos.getZ(i) - 32);
    }
    const colors = new Float32Array(pos.count * 3);
    this.groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.updateTerrainGeometry();

    this.groundMat = new THREE.MeshStandardMaterial({
      color: 0xa4c978,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    const groundMesh = new THREE.Mesh(this.groundGeo, this.groundMat);
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    this.cliffMat = new THREE.MeshStandardMaterial({
      color: 0xd8c3a5,
      roughness: 0.9,
      metalness: 0.02,
    });

    BUTTRESS_SPECS.forEach((b) => {
      const cliffGeo = new THREE.DodecahedronGeometry(b.radius, 1);
      const cPos = cliffGeo.attributes.position;
      for (let i = 0; i < cPos.count; i++) {
        const vx = cPos.getX(i);
        const vy = cPos.getY(i);
        const vz = cPos.getZ(i);
        const crag = getCliffCragScale(vx, vz);
        cPos.setXYZ(i, vx * crag, vy * (b.height / b.radius) * 0.72, vz * crag);
      }
      cliffGeo.computeVertexNormals();
      const mesh = new THREE.Mesh(cliffGeo, this.cliffMat);
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z, 'pass') - 3.0, b.z);
      mesh.rotation.y = b.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.passObstaclesGroup.add(mesh);
    });

    // Grounded alpine boulders (matching BOULDER_SPECS 3D collision volumes)
    BOULDER_SPECS.forEach((b) => {
      const bGeo = new THREE.DodecahedronGeometry(1.0, 1);
      bGeo.scale(b.radiusX, b.radiusY, b.radiusZ);
      bGeo.computeVertexNormals();
      const mesh = new THREE.Mesh(bGeo, this.cliffMat);
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z, 'pass') + b.radiusY * 0.35, b.z);
      mesh.rotation.y = b.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.passObstaclesGroup.add(mesh);
    });

    // Mountain Pass Jagged Rock Pillars / Alpine Spires (matching ROCK_PILLAR_SPECS)
    ROCK_PILLAR_SPECS.forEach((p) => {
      const pGeo = new THREE.CylinderGeometry(p.topRadius, p.baseRadius, p.height, 8, 6);
      const pPos = pGeo.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        const vx = pPos.getX(i);
        const vy = pPos.getY(i);
        const vz = pPos.getZ(i);
        const frac = (vy + p.height * 0.5) / Math.max(0.1, p.height);
        const crag = 1.0 + 0.08 * Math.sin(frac * Math.PI * 3.0 + p.rotY) + 0.06 * Math.cos(vx * 1.4 - vz * 1.2);
        pPos.setXYZ(i, vx * crag, vy, vz * crag);
      }
      pGeo.computeVertexNormals();
      const mesh = new THREE.Mesh(pGeo, this.cliffMat);
      mesh.position.set(p.x, getTerrainHeight(p.x, p.z, 'pass') - 0.6 + p.height * 0.5, p.z);
      mesh.rotation.y = p.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.passObstaclesGroup.add(mesh);
    });

    // Shared wood & painted coastal materials for logs, signposts, driftwood, and lifeguard towers
    const fallenLogMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.94, metalness: 0.0 });
    const logEndMat = new THREE.MeshStandardMaterial({ color: 0xc29e74, roughness: 0.9, metalness: 0.0 });
    const driftwoodMat = new THREE.MeshStandardMaterial({ color: 0xc8bca6, roughness: 0.92, metalness: 0.0 });
    const signWoodMat = new THREE.MeshStandardMaterial({ color: 0x7d5837, roughness: 0.9, metalness: 0.0 });
    const signBoardMat = new THREE.MeshStandardMaterial({ color: 0xdcc79c, roughness: 0.86, metalness: 0.0 });
    const signAccentMat = new THREE.MeshStandardMaterial({ color: 0x3b6e5c, roughness: 0.85, metalness: 0.0 });

    const buildLogMesh = (
      log: { x: number; z: number; length: number; radius: number; rotY: number; isDriftwood?: boolean },
      level: LevelId,
      targetGroup: THREE.Group
    ): void => {
      const group = new THREE.Group();
      const cy = getTerrainHeight(log.x, log.z, level) + log.radius * 0.68;
      group.position.set(log.x, cy, log.z);
      group.rotation.y = log.rotY;

      const mat = log.isDriftwood ? driftwoodMat : fallenLogMat;
      const trunkGeo = new THREE.CylinderGeometry(log.radius * 0.92, log.radius * 1.06, log.length, 9, 3);
      trunkGeo.rotateZ(Math.PI / 2);
      const trunk = new THREE.Mesh(trunkGeo, [mat, logEndMat, logEndMat]);
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      // Broken branch stub for natural silhouette
      const stubGeo = new THREE.CylinderGeometry(log.radius * 0.24, log.radius * 0.36, log.radius * 2.2, 6);
      const stub = new THREE.Mesh(stubGeo, mat);
      stub.position.set(log.length * 0.16, log.radius * 0.85, log.radius * 0.25);
      stub.rotation.set(0.35, 0, -0.55);
      stub.castShadow = true;
      group.add(stub);

      targetGroup.add(group);
    };

    // Mountain Pass Fallen Timber Logs (matching PASS_LOG_SPECS)
    PASS_LOG_SPECS.forEach((log) => buildLogMesh(log, 'pass', this.passObstaclesGroup));

    // Summit Practice Perimeter Boulders & Rock Outcrops (matching SUMMIT_BOULDER_SPECS)
    SUMMIT_BOULDER_SPECS.forEach((b) => {
      const bGeo = new THREE.DodecahedronGeometry(1.0, 1);
      bGeo.scale(b.radiusX, b.radiusY, b.radiusZ);
      bGeo.computeVertexNormals();
      const mesh = new THREE.Mesh(bGeo, this.cliffMat);
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z, 'summit') + b.radiusY * 0.35, b.z);
      mesh.rotation.y = b.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.summitObstaclesGroup.add(mesh);
    });

    // Summit Practice Wooden Alpine Trail Signposts / Markers (matching SIGNPOST_SPECS)
    SIGNPOST_SPECS.forEach((sp) => {
      const group = new THREE.Group();
      const baseY = getTerrainHeight(sp.x, sp.z, 'summit') - 0.05;
      group.position.set(sp.x, baseY, sp.z);
      group.rotation.y = sp.rotY;

      // Stone cairn base
      const cairnGeo = new THREE.DodecahedronGeometry(0.56, 0);
      cairnGeo.scale(1.0, 0.62, 1.0);
      const cairn = new THREE.Mesh(cairnGeo, this.cliffMat);
      cairn.position.y = 0.24;
      cairn.castShadow = true;
      cairn.receiveShadow = true;
      group.add(cairn);

      // Vertical timber post
      const postGeo = new THREE.CylinderGeometry(0.11, 0.14, sp.height, 7);
      const post = new THREE.Mesh(postGeo, signWoodMat);
      post.position.y = sp.height * 0.5;
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      // Two directional alpine trail arrow boards near top
      const board1Geo = new THREE.BoxGeometry(1.55, 0.26, 0.08);
      const board1 = new THREE.Mesh(board1Geo, signBoardMat);
      board1.position.set(0.18, sp.height - 0.42, 0.08);
      board1.castShadow = true;
      group.add(board1);

      const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.09), signAccentMat);
      stripe1.position.set(0.16, sp.height - 0.42, 0.08);
      group.add(stripe1);

      const board2Geo = new THREE.BoxGeometry(1.38, 0.24, 0.08);
      const board2 = new THREE.Mesh(board2Geo, signBoardMat);
      board2.position.set(-0.16, sp.height - 0.74, -0.07);
      board2.rotation.y = 0.28;
      board2.castShadow = true;
      group.add(board2);

      this.summitObstaclesGroup.add(group);
    });

    // Exotic Beach Coastal Rocks (matching BEACH_ROCK_SPECS)
    BEACH_ROCK_SPECS.forEach((b) => {
      const bGeo = new THREE.DodecahedronGeometry(1.0, 1);
      bGeo.scale(b.radiusX, b.radiusY, b.radiusZ);
      bGeo.computeVertexNormals();
      const mesh = new THREE.Mesh(bGeo, this.cliffMat);
      mesh.position.set(b.x, getTerrainHeight(b.x, b.z, 'beach') + b.radiusY * 0.35, b.z);
      mesh.rotation.y = b.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.beachGroup.add(mesh);
    });

    // Exotic Beach Bleached Driftwood Logs (matching BEACH_DRIFTWOOD_SPECS)
    BEACH_DRIFTWOOD_SPECS.forEach((dw) => buildLogMesh(dw, 'beach', this.beachGroup));

    // Exotic Beach Iconic Stilt Lifeguard Towers (matching LIFEGUARD_TOWER_SPECS)
    const towerWoodMat = new THREE.MeshStandardMaterial({ color: 0xb68d60, roughness: 0.9, metalness: 0.0 });
    const towerWallMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e7, roughness: 0.82, metalness: 0.0 });
    const towerAccentMat = new THREE.MeshStandardMaterial({ color: 0xd94e3b, roughness: 0.78, metalness: 0.0 });
    const towerRoofMat = new THREE.MeshStandardMaterial({ color: 0x357d8a, roughness: 0.84, metalness: 0.0 });

    LIFEGUARD_TOWER_SPECS.forEach((t) => {
      const group = new THREE.Group();
      const baseY = getTerrainHeight(t.x, t.z, 'beach') - 0.1;
      group.position.set(t.x, baseY, t.z);
      group.rotation.y = t.rotY;
      group.scale.setScalar(t.scale);

      // 4 sturdy wooden stilts
      const stiltGeo = new THREE.BoxGeometry(0.22, 2.85, 0.22);
      const stiltOffsets: Array<[number, number]> = [
        [-1.25, -1.25],
        [1.25, -1.25],
        [-1.25, 1.25],
        [1.25, 1.25],
      ];
      for (const [sx, sz] of stiltOffsets) {
        const stilt = new THREE.Mesh(stiltGeo, towerWoodMat);
        stilt.position.set(sx, 1.4, sz);
        stilt.castShadow = true;
        stilt.receiveShadow = true;
        group.add(stilt);
      }

      // Cross-braces & access ladder on front
      const braceGeo = new THREE.BoxGeometry(2.6, 0.12, 0.12);
      for (const bz of [-1.25, 1.25]) {
        const brace = new THREE.Mesh(braceGeo, towerWoodMat);
        brace.position.set(0, 1.2, bz);
        brace.castShadow = true;
        group.add(brace);
      }
      const ladderRailGeo = new THREE.BoxGeometry(0.1, 3.0, 0.1);
      for (const lx of [-0.35, 0.35]) {
        const rail = new THREE.Mesh(ladderRailGeo, towerWoodMat);
        rail.position.set(lx, 1.45, 1.48);
        rail.rotation.x = -0.18;
        rail.castShadow = true;
        group.add(rail);
      }
      for (let r = 0; r < 6; r++) {
        const rung = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.07), towerWoodMat);
        rung.position.set(0, 0.45 + r * 0.44, 1.62 - r * 0.08);
        group.add(rung);
      }

      // Raised wooden deck & safety railing
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 3.2), towerWoodMat);
      deck.position.y = 2.82;
      deck.castShadow = true;
      deck.receiveShadow = true;
      group.add(deck);

      // Lifeguard cabin lower walls (white with coastal red stripe)
      const cabinBase = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.15, 2.55), towerWallMat);
      cabinBase.position.y = 3.5;
      cabinBase.castShadow = true;
      cabinBase.receiveShadow = true;
      group.add(cabinBase);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.28, 2.62), towerAccentMat);
      stripe.position.y = 3.55;
      group.add(stripe);

      // Corner window posts up to roofline
      const winPostGeo = new THREE.BoxGeometry(0.16, 1.1, 0.16);
      for (const [wx, wz] of [
        [-1.18, -1.18],
        [1.18, -1.18],
        [-1.18, 1.18],
        [1.18, 1.18],
      ] as Array<[number, number]>) {
        const wp = new THREE.Mesh(winPostGeo, towerWallMat);
        wp.position.set(wx, 4.55, wz);
        wp.castShadow = true;
        group.add(wp);
      }

      // Peaked coastal roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.45, 1.05, 4), towerRoofMat);
      roof.position.y = 5.52;
      roof.rotation.y = Math.PI * 0.25;
      roof.castShadow = true;
      roof.receiveShadow = true;
      group.add(roof);

      this.beachGroup.add(group);
    });
  }

  private updateTerrainGeometry(): void {
    const pos = this.groundGeo.attributes.position;
    const colorAttr = this.groundGeo.attributes.color as THREE.BufferAttribute;
    const cMeadow = new THREE.Color(0xffffff);
    const cSlope = new THREE.Color(0xcab59c);
    const cValley = new THREE.Color(0xd9ebd0);
    const cSummitEdge = new THREE.Color(0xd4e8c4);
    const cDrySand = new THREE.Color(0xfff5de);
    const cWetSand = new THREE.Color(0xd9b37c);
    const cSeabed = new THREE.Color(0x52b8bd);
    const tmpColor = new THREE.Color();
    const isSummit = this.sim.levelId === 'summit';
    const isBeach = this.sim.levelId === 'beach';

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      const wy = getTerrainHeight(wx, wz);
      pos.setY(i, wy);

      if (isBeach) {
        if (wy <= BEACH_WATER_Y) {
          const depthT = THREE.MathUtils.clamp((BEACH_WATER_Y - wy) / 2.2, 0, 1);
          tmpColor.copy(cWetSand).lerp(cSeabed, depthT);
        } else {
          const wetT = THREE.MathUtils.clamp((wy - BEACH_WATER_Y) / 0.55, 0, 1);
          tmpColor.copy(cWetSand).lerp(cDrySand, wetT);
        }
      } else if (isSummit) {
        const dist = Math.hypot(wx, wz - 8.0);
        const rimMix = THREE.MathUtils.clamp((dist - 36.0) / 30.0, 0, 1);
        tmpColor.copy(cMeadow).lerp(cSummitEdge, rimMix * 0.6);
      } else {
        const slopeMix = THREE.MathUtils.clamp((Math.abs(wx) - 16.5) / 14.0, 0, 1);
        const valleyMix = THREE.MathUtils.clamp((10 - wy) / 12.0, 0, 1);
        tmpColor.copy(cMeadow).lerp(cValley, valleyMix * 0.45).lerp(cSlope, slopeMix * 0.85);
      }
      colorAttr.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
    }
    pos.needsUpdate = true;
    colorAttr.needsUpdate = true;
    this.groundGeo.computeVertexNormals();
  }

  public syncLevelVisuals(level: LevelId): void {
    this.activeVisualLevel = level;
    const isSummit = level === 'summit';
    const isPass = level === 'pass';
    const isBeach = level === 'beach';
    this.summitObstaclesGroup.visible = isSummit;
    this.passObstaclesGroup.visible = isPass;
    this.alpinePeaksGroup.visible = !isBeach;
    this.beachGroup.visible = isBeach;

    for (const rig of this.birdRigs) {
      rig.root.visible = isPass;
    }
    for (const rig of this.seagullHazardRigs) {
      rig.root.visible = isBeach;
    }
    if (this.hawkRig) {
      this.hawkRig.root.visible = !isBeach;
    }
    for (const ab of this.ambientBirds) {
      ab.root.visible = ab.kind === 'seagull' ? isBeach : !isBeach;
    }

    this.scene.background = new THREE.Color(isBeach ? 0x89d6ee : 0x9bd2e6);
    this.scene.fog = new THREE.FogExp2(
      isBeach ? 0xd9f1f8 : isPass ? 0xc4e2ee : 0xcce8f6,
      isBeach ? 0.0024 : isPass ? 0.0044 : 0.0028
    );

    if (this.skyMat) {
      const targetSky = isBeach ? this.beachSkyTex : this.alpineSkyTex;
      if (targetSky) {
        this.skyMat.map = targetSky;
        this.skyMat.needsUpdate = true;
      }
    }
    if (this.groundMat) {
      const targetGround = isBeach ? this.sandTex : this.meadowTex;
      if (targetGround) {
        this.groundMat.map = targetGround;
        this.groundMat.color.setHex(0xffffff);
        this.groundMat.needsUpdate = true;
      } else {
        this.groundMat.color.setHex(isBeach ? 0xefd7a3 : 0xa4c978);
      }
    }

    if (this.leafMesh) {
      const palette = isBeach
        ? [
            new THREE.Color(0x4b9944), // palm frond green
            new THREE.Color(0x74b84d), // sunlit tropical leaf
            new THREE.Color(0xf2a541), // warm hibiscus gold
            new THREE.Color(0xe86b5e), // coral petal
            new THREE.Color(0xf7e3b2), // sunlit sand/shell flake
          ]
        : [
            new THREE.Color(0x7ba862), // alpine sage green
            new THREE.Color(0x9ec46a), // sunlit meadow leaf
            new THREE.Color(0xe6c15a), // golden aspen
            new THREE.Color(0xd98c45), // warm autumn amber
            new THREE.Color(0xc96846), // soft russet
            new THREE.Color(0xf7eed6), // alpine blossom petal
          ];
      for (let i = 0; i < this.leaves.length; i++) {
        this.leafMesh.setColorAt(i, palette[i % palette.length]);
      }
      if (this.leafMesh.instanceColor) this.leafMesh.instanceColor.needsUpdate = true;
    }

    if (this.groundGeo) {
      this.updateTerrainGeometry();
    }
  }

  private buildGustTunnels(): void {
    GUST_TUNNELS.forEach((tunnel) => {
      const group = new THREE.Group();
      group.position.set(...tunnel.center);

      for (let r = 0; r < 3; r++) {
        const pts: THREE.Vector3[] = [];
        const phase = (r / 3) * Math.PI * 2;
        const steps = 22;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const z = (0.5 - t) * tunnel.length;
          const ang = phase + t * Math.PI * 3.0;
          const rad = tunnel.radius * (0.68 + 0.16 * Math.sin(t * Math.PI * 2));
          pts.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.72, z));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.11, 5, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: tunnel.colorHex,
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(tubeGeo, tubeMat);
        group.add(mesh);
      }

      this.passObstaclesGroup.add(group);
      this.tunnelSwirls.push(group);
    });
  }

  private buildWindStreaks(): void {
    const streakGeo = new THREE.BoxGeometry(0.06, 0.06, 3.6);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xf7fbff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(streakGeo, streakMat);
      const basePos = new THREE.Vector3(
        (Math.random() - 0.5) * 38,
        16 + Math.random() * 20,
        18 - Math.random() * 52
      );
      mesh.position.copy(basePos);
      this.scene.add(mesh);
      this.windStreaks.push({
        mesh,
        basePos,
        speedMul: 0.8 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private buildBlowingLeaves(): void {
    // Stylized folded watercolor leaf blade geometry (catches sun as it tumbles in the wind)
    const leafGeo = new THREE.BufferGeometry();
    const positions = new Float32Array([
      // Left half of leaf blade (tip -> mid-left -> stem, with gentle camber)
      0.0, 0.0, 0.16,
      -0.075, 0.022, 0.02,
      0.0, 0.0, -0.14,
      // Right half of leaf blade (tip -> stem -> mid-right)
      0.0, 0.0, 0.16,
      0.0, 0.0, -0.14,
      0.075, 0.022, 0.02,
      // Slight curled wing tips for organic silhouette
      -0.075, 0.022, 0.02,
      -0.048, 0.032, -0.08,
      0.0, 0.0, -0.14,
      0.075, 0.022, 0.02,
      0.0, 0.0, -0.14,
      0.048, 0.032, -0.08,
    ]);
    leafGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    leafGeo.computeVertexNormals();

    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    const leafCount = 90;
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    leafMesh.frustumCulled = false;

    const palette = [
      new THREE.Color(0x7ba862), // alpine sage green
      new THREE.Color(0x9ec46a), // sunlit meadow leaf
      new THREE.Color(0xe6c15a), // golden aspen
      new THREE.Color(0xd98c45), // warm autumn amber
      new THREE.Color(0xc96846), // soft russet
      new THREE.Color(0xf7eed6), // alpine blossom petal
    ];

    const px = this.sim.pilotPos.x;
    const py = this.sim.pilotPos.y;
    const pz = this.sim.pilotPos.z;

    for (let i = 0; i < leafCount; i++) {
      const lx = px + (Math.random() - 0.5) * 64;
      const lz = pz + 12 - Math.random() * 58;
      const ly = Math.max(getTerrainHeight(lx, lz) + 0.6, py + 0.4 + Math.random() * 22);
      const data: LeafInstanceData = {
        pos: new THREE.Vector3(lx, ly, lz),
        rot: new THREE.Euler(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 5.2,
          (Math.random() - 0.5) * 4.4,
          (Math.random() - 0.5) * 5.8
        ),
        speedMul: 0.62 + Math.random() * 0.72,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterAmp: 0.45 + Math.random() * 0.9,
        scale: 0.75 + Math.random() * 0.85,
      };
      this.leaves.push(data);
      leafMesh.setColorAt(i, palette[i % palette.length]);
    }
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
    this.scene.add(leafMesh);
    this.leafMesh = leafMesh;

    // Delicate floating dandelion seeds / sunlit alpine pollen motes
    const seedGeo = new THREE.OctahedronGeometry(0.055, 0);
    const seedMat = new THREE.MeshBasicMaterial({
      color: 0xfff9e6,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const seedCount = 36;
    const seedMesh = new THREE.InstancedMesh(seedGeo, seedMat, seedCount);
    seedMesh.frustumCulled = false;

    for (let i = 0; i < seedCount; i++) {
      const sx = px + (Math.random() - 0.5) * 54;
      const sz = pz + 10 - Math.random() * 48;
      const sy = Math.max(getTerrainHeight(sx, sz) + 0.8, py + 0.6 + Math.random() * 18);
      this.seeds.push({
        pos: new THREE.Vector3(sx, sy, sz),
        rot: new THREE.Euler(0, 0, 0),
        rotSpeed: new THREE.Vector3(1.2, 1.8, 0.9),
        speedMul: 0.38 + Math.random() * 0.45,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterAmp: 0.65 + Math.random() * 0.8,
        scale: 0.7 + Math.random() * 0.8,
      });
    }
    this.scene.add(seedMesh);
    this.seedMesh = seedMesh;
  }

  private buildWindGates(): void {
    const maxSlots = 8;
    const outerGeo = new THREE.TorusGeometry(1.0, 0.048, 12, 42);
    const innerGeo = new THREE.TorusGeometry(0.84, 0.022, 8, 32);
    const auraGeo = new THREE.RingGeometry(0.76, 1.0, 36);

    for (let i = 0; i < maxSlots; i++) {
      const group = new THREE.Group();

      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x45d8e6,
        transparent: true,
        opacity: 0.85,
      });
      group.add(new THREE.Mesh(outerGeo, outerMat));

      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xfff8e6,
        transparent: true,
        opacity: 0.72,
      });
      group.add(new THREE.Mesh(innerGeo, innerMat));

      const auraMat = new THREE.MeshBasicMaterial({
        color: 0xfff6d4,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      group.add(new THREE.Mesh(auraGeo, auraMat));

      group.visible = false;
      this.scene.add(group);
      this.gateVisuals.push({ group, outerMat, innerMat, auraMat });
    }

    // Subtle glowing guide beads connecting consecutive rings in the sky pattern
    const dotGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xfff6d0,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    for (let i = 0; i < 24; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.visible = false;
      this.scene.add(dot);
      this.gateGuideDots.push(dot);
    }
  }

  private buildHandlesRig(): void {
    this.handlesRig.position.set(0, -0.34, -0.62);
    this.leftHandlePivot.position.set(-0.32, 0, 0);
    this.rightHandlePivot.position.set(0.32, 0, 0);

    this.leftEyeletAnchor.position.set(0.0362, 0.1423, -0.1453);
    this.rightEyeletAnchor.position.set(-0.0362, 0.1423, -0.1453);
    this.leftHandlePivot.add(this.leftEyeletAnchor);
    this.rightHandlePivot.add(this.rightEyeletAnchor);

    this.handlesRig.add(this.leftHandlePivot);
    this.handlesRig.add(this.rightHandlePivot);
    this.camera.add(this.handlesRig);
  }

  private buildKiteLines(): void {
    const segGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1);
    for (let i = 0; i < this.LINE_SEGS; i++) {
      const mL = new THREE.Mesh(segGeo, this.leftLineMat);
      const mR = new THREE.Mesh(segGeo, this.rightLineMat);
      mL.frustumCulled = false;
      mR.frustumCulled = false;
      this.scene.add(mL);
      this.scene.add(mR);
      this.leftLineSegments.push(mL);
      this.rightLineSegments.push(mR);
    }
  }

  private buildLandingMarker(): void {
    const ringGeo = new THREE.RingGeometry(0.75, 1.05, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.landingRingMat = new THREE.MeshBasicMaterial({
      color: 0xfff3cf,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.landingRing = new THREE.Mesh(ringGeo, this.landingRingMat);
    this.scene.add(this.landingRing);
  }

  public async loadModels(): Promise<void> {
    const [
      skyTex,
      beachSkyTex,
      meadowTex,
      sandTex,
      oceanTex,
      cliffTex,
      cliffNorm,
      cliffRough,
      kiteSailTex,
      hawkTex,
      pineTex,
      kiteGltf,
      handleLeftGltf,
      handleRightGltf,
      treeGltf,
      birdGltf,
      hawkGltf,
      droneGltf,
      palmGltf,
      umbrellaGltf,
      beachgoerGltf,
      seagullGltf,
    ] = await Promise.all([
      this.loadTextureAsync('assets/textures/sky_watercolor.png', 1, 1, true),
      this.loadTextureAsync('assets/textures/beach_sky_watercolor.png', 1, 1, true),
      this.loadTextureAsync('assets/textures/meadow_watercolor.png', 16, 18, true),
      this.loadTextureAsync('assets/textures/sand_watercolor.png', 16, 18, true),
      this.loadTextureAsync('assets/textures/ocean_watercolor.png', 14, 10, true),
      this.loadTextureAsync('assets/textures/cliff_watercolor.png', 4, 4, true),
      this.loadTextureAsync('assets/textures/cliff_normal.png', 4, 4, false),
      this.loadTextureAsync('assets/textures/cliff_roughness.png', 4, 4, false),
      this.loadTextureAsync('assets/textures/kite_sail.png', 1, 1, true),
      this.loadTextureAsync('assets/textures/red_tailed_hawk.png', 1, 1, true),
      this.loadTextureAsync('assets/textures/pine_watercolor.png', 2, 2, true),
      this.gltfLoader.loadAsync('assets/models/kite.glb'),
      this.gltfLoader.loadAsync('assets/models/handle_left.glb'),
      this.gltfLoader.loadAsync('assets/models/handle_right.glb'),
      this.gltfLoader.loadAsync('assets/models/pine_tree.glb'),
      this.gltfLoader.loadAsync('assets/models/bird.glb'),
      this.gltfLoader.loadAsync('assets/models/red_tailed_hawk.glb'),
      this.gltfLoader.loadAsync('assets/models/rescue_drone.glb'),
      this.gltfLoader.loadAsync('assets/models/palm_tree.glb'),
      this.gltfLoader.loadAsync('assets/models/beach_umbrella.glb'),
      this.gltfLoader.loadAsync('assets/models/beachgoer.glb'),
      this.gltfLoader.loadAsync('assets/models/seagull.glb'),
    ]);

    skyTex.wrapT = THREE.ClampToEdgeWrapping;
    beachSkyTex.wrapT = THREE.ClampToEdgeWrapping;
    this.alpineSkyTex = skyTex;
    this.beachSkyTex = beachSkyTex;
    this.meadowTex = meadowTex;
    this.sandTex = sandTex;
    this.oceanTex = oceanTex;

    this.skyMat.map = this.sim.levelId === 'beach' ? beachSkyTex : skyTex;
    this.skyMat.needsUpdate = true;

    this.groundMat.color.setHex(0xffffff);
    this.groundMat.map = this.sim.levelId === 'beach' ? sandTex : meadowTex;
    this.groundMat.needsUpdate = true;

    if (this.oceanMat) {
      this.oceanMat.color.setHex(0xffffff);
      this.oceanMat.map = oceanTex;
      this.oceanMat.needsUpdate = true;
    }

    this.cliffMat.color.setHex(0xffffff);
    this.cliffMat.map = cliffTex;
    this.cliffMat.normalMap = cliffNorm;
    this.cliffMat.roughnessMap = cliffRough;
    this.cliffMat.needsUpdate = true;

    // Clean, un-mirrored, zero-fringe custom kite sail texture matching glTF UV convention
    kiteSailTex.flipY = false;
    kiteSailTex.wrapS = THREE.ClampToEdgeWrapping;
    kiteSailTex.wrapT = THREE.ClampToEdgeWrapping;
    kiteSailTex.anisotropy = 8;
    kiteSailTex.needsUpdate = true;

    const kiteModel = kiteGltf.scene;
    kiteModel.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        if (mesh.name === 'SailLeft') {
          this.sailLeftMesh = mesh;
          this.sailLeftMat = new THREE.MeshStandardMaterial({
            map: kiteSailTex,
            emissive: new THREE.Color(0xffffff),
            emissiveMap: kiteSailTex,
            emissiveIntensity: 0.48,
            alphaTest: 0.45,
            roughness: 0.42,
            metalness: 0.0,
            side: THREE.DoubleSide,
          });
          mesh.material = this.sailLeftMat;
        } else if (mesh.name === 'SailRight') {
          this.sailRightMesh = mesh;
          this.sailRightMat = new THREE.MeshStandardMaterial({
            map: kiteSailTex,
            emissive: new THREE.Color(0xffffff),
            emissiveMap: kiteSailTex,
            emissiveIntensity: 0.48,
            alphaTest: 0.45,
            roughness: 0.42,
            metalness: 0.0,
            side: THREE.DoubleSide,
          });
          mesh.material = this.sailRightMat;
        }
      }
      if (obj.name === 'TailLeft') this.tailLeftObj = obj;
      if (obj.name === 'TailRight') this.tailRightObj = obj;
    });
    kiteModel.rotation.x = Math.PI / 2;
    this.kiteRoot.scale.setScalar(this.KITE_SCALE);
    this.kiteRoot.add(kiteModel);

    const hLeft = handleLeftGltf.scene;
    const hRight = handleRightGltf.scene;
    hLeft.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).castShadow = false;
        (obj as THREE.Mesh).receiveShadow = false;
      }
    });
    hRight.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).castShadow = false;
        (obj as THREE.Mesh).receiveShadow = false;
      }
    });
    this.leftHandlePivot.add(hLeft);
    this.rightHandlePivot.add(hRight);

    const pineFoliageMat = new THREE.MeshStandardMaterial({
      map: pineTex,
      roughness: 0.88,
      metalness: 0.0,
    });
    const pineTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3c28,
      roughness: 0.92,
    });
    treeGltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = mesh.name.startsWith('Foliage') ? pineFoliageMat : pineTrunkMat;
      }
    });
    TREE_HAZARDS.forEach((tree) => {
      const tMesh = treeGltf.scene.clone(true);
      tMesh.position.set(...tree.position);
      tMesh.scale.setScalar(tree.scale);
      tMesh.rotation.y = (tree.id * 1.37) % (Math.PI * 2);
      this.passObstaclesGroup.add(tMesh);
    });
    SUMMIT_TREE_HAZARDS.forEach((tree) => {
      const tMesh = treeGltf.scene.clone(true);
      tMesh.position.set(...tree.position);
      tMesh.scale.setScalar(tree.scale);
      tMesh.rotation.y = (tree.id * 1.91 + 0.5) % (Math.PI * 2);
      this.summitObstaclesGroup.add(tMesh);
    });

    this.sim.birds.forEach(() => {
      const bScene = birdGltf.scene.clone(true);
      bScene.scale.setScalar(1.35);
      bScene.visible = this.sim.levelId === 'pass';
      let leftWing: THREE.Object3D | null = null;
      let rightWing: THREE.Object3D | null = null;
      bScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) obj.castShadow = true;
        if (obj.name === 'LeftWing') leftWing = obj;
        if (obj.name === 'RightWing') rightWing = obj;
      });
      this.scene.add(bScene);
      this.birdRigs.push({ root: bScene, leftWing, rightWing });
    });

    // Radiant Golden Point Birds (varying sizes & 3D depths, kite-only bonus targets across all levels)
    const goldenBirdMat = new THREE.MeshStandardMaterial({
      color: 0xffd740,
      emissive: 0xffa000,
      emissiveIntensity: 0.68,
      metalness: 0.58,
      roughness: 0.24,
    });
    const goldenAuraGeo = new THREE.RingGeometry(0.68, 0.96, 24);
    this.sim.goldenBirds.forEach(() => {
      const gScene = birdGltf.scene.clone(true);
      gScene.visible = false;
      let lw: THREE.Object3D | null = null;
      let rw: THREE.Object3D | null = null;
      gScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = false;
          mesh.material = goldenBirdMat;
        }
        if (obj.name === 'LeftWing') lw = obj;
        if (obj.name === 'RightWing') rw = obj;
      });
      const auraMat = new THREE.MeshBasicMaterial({
        color: 0xffe866,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const aura = new THREE.Mesh(goldenAuraGeo, auraMat);
      gScene.add(aura);
      this.scene.add(gScene);
      this.goldenBirdRigs.push({ root: gScene, leftWing: lw, rightWing: rw, aura });
    });

    // Companion Red-Tailed Hawk (soars with the player in BOTH Mountain Pass and Summit Practice)
    hawkTex.flipY = false;
    hawkTex.wrapS = THREE.ClampToEdgeWrapping;
    hawkTex.wrapT = THREE.ClampToEdgeWrapping;
    hawkTex.anisotropy = 8;
    hawkTex.needsUpdate = true;

    const hawkMat = new THREE.MeshStandardMaterial({
      map: hawkTex,
      roughness: 0.68,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const hawkScene = hawkGltf.scene;
    hawkScene.scale.setScalar(1.22);
    let hawkLeftWing: THREE.Object3D | null = null;
    let hawkRightWing: THREE.Object3D | null = null;
    let hawkTailGroup: THREE.Object3D | null = null;
    let hawkHeadGroup: THREE.Object3D | null = null;
    hawkScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.material = hawkMat;
      }
      if (obj.name === 'LeftWing') hawkLeftWing = obj;
      if (obj.name === 'RightWing') hawkRightWing = obj;
      if (obj.name === 'TailGroup') hawkTailGroup = obj;
      if (obj.name === 'HeadGroup') hawkHeadGroup = obj;
    });
    const initHawkPos = new THREE.Vector3(
      this.sim.pilotPos.x + 6.5,
      this.sim.pilotPos.y + 8.5,
      this.sim.pilotPos.z - 14.5
    );
    hawkScene.position.copy(initHawkPos);
    this.scene.add(hawkScene);
    this.hawkRig = {
      root: hawkScene,
      leftWing: hawkLeftWing,
      rightWing: hawkRightWing,
      tailGroup: hawkTailGroup,
      headGroup: hawkHeadGroup,
      orbitAngle: 0.45,
      flapTimer: 2.8,
      flapBurstRemaining: 0,
      flapPhase: 0,
      bankAngle: 0,
      position: initHawkPos.clone(),
      velocity: new THREE.Vector3(-4.5, 0.2, -1.5),
    };

    // Ambient sky wildlife visible in BOTH Mountain Pass and Summit Practice (non-colliding):
    // 1) Two cohesive flocks of nimble mountain swallows / swifts (10 birds)
    const swallowTints = [0x3d4c63, 0x4b5c74, 0x5c4a3e, 0x364758, 0x615246];
    for (let flock = 0; flock < 2; flock++) {
      for (let m = 0; m < 5; m++) {
        const bScene = birdGltf.scene.clone(true);
        const sScale = 0.62 + (m % 3) * 0.1;
        bScene.scale.setScalar(sScale);
        const tint = new THREE.Color(swallowTints[(flock * 5 + m) % swallowTints.length]);
        let lw: THREE.Object3D | null = null;
        let rw: THREE.Object3D | null = null;
        bScene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = false;
            mesh.material = new THREE.MeshStandardMaterial({
              color: tint,
              roughness: 0.78,
              metalness: 0.0,
            });
          }
          if (obj.name === 'LeftWing') lw = obj;
          if (obj.name === 'RightWing') rw = obj;
        });
        const initPos = new THREE.Vector3(
          this.sim.pilotPos.x + (flock === 0 ? -14 : 16) + m * 1.4,
          this.sim.pilotPos.y + 9.5 + flock * 5.0,
          this.sim.pilotPos.z - 24 - m * 1.1
        );
        bScene.position.copy(initPos);
        this.scene.add(bScene);
        this.ambientBirds.push({
          kind: 'swallow',
          root: bScene,
          leftWing: lw,
          rightWing: rw,
          flockId: flock,
          memberIdx: m,
          phase: flock * 3.1 - m * 0.16,
          speed: flock === 0 ? 0.52 : -0.46,
          rx: flock === 0 ? 25 : 29,
          rz: flock === 0 ? 15 : 18,
          ry: 3.2,
          altOffset: flock === 0 ? 10.5 : 15.5,
          zOffset: flock === 0 ? -24 : -32,
          xOffset: flock === 0 ? -4 : 6,
          flapPhase: m * 1.1,
          flapSpeed: 12.2 + (m % 3) * 1.1,
          glideTimer: 1.5 + m * 0.4,
          gliding: false,
          bankAngle: 0,
          position: initPos.clone(),
          prevPos: initPos.clone(),
        });
      }
    }

    // 2) Four high-altitude soaring mountain eagles wheeling lazily on distant thermals
    const eagleConfigs = [
      { phase: 0.3, speed: 0.19, rx: 38, rz: 24, ry: 3.5, alt: 22, zOff: -42, xOff: -12, scale: 1.45 },
      { phase: 2.1, speed: -0.16, rx: 46, rz: 28, ry: 4.0, alt: 27, zOff: -54, xOff: 14, scale: 1.62 },
      { phase: 4.2, speed: 0.14, rx: 52, rz: 32, ry: 4.5, alt: 31, zOff: -64, xOff: -6, scale: 1.75 },
      { phase: 5.3, speed: -0.21, rx: 34, rz: 20, ry: 2.8, alt: 19, zOff: -36, xOff: 18, scale: 1.38 },
    ];
    eagleConfigs.forEach((cfg, idx) => {
      const eScene = hawkGltf.scene.clone(true);
      eScene.scale.setScalar(cfg.scale);
      let lw: THREE.Object3D | null = null;
      let rw: THREE.Object3D | null = null;
      eScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = false;
          mesh.material = hawkMat;
        }
        if (obj.name === 'LeftWing') lw = obj;
        if (obj.name === 'RightWing') rw = obj;
      });
      const initPos = new THREE.Vector3(
        this.sim.pilotPos.x + cfg.xOff,
        this.sim.pilotPos.y + cfg.alt,
        this.sim.pilotPos.z + cfg.zOff
      );
      eScene.position.copy(initPos);
      this.scene.add(eScene);
      this.ambientBirds.push({
        kind: 'eagle',
        root: eScene,
        leftWing: lw,
        rightWing: rw,
        flockId: 10 + idx,
        memberIdx: idx,
        phase: cfg.phase,
        speed: cfg.speed,
        rx: cfg.rx,
        rz: cfg.rz,
        ry: cfg.ry,
        altOffset: cfg.alt,
        zOffset: cfg.zOff,
        xOffset: cfg.xOff,
        flapPhase: idx * 1.4,
        flapSpeed: 7.5,
        glideTimer: 3.5 + idx * 1.2,
        gliding: true,
        bankAngle: 0,
        position: initPos.clone(),
        prevPos: initPos.clone(),
      });
    });

    const dScene = droneGltf.scene;
    dScene.scale.setScalar(1.65);
    const rotors: THREE.Object3D[] = [];
    dScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) obj.castShadow = true;
      if (obj.name === 'RotorFL' || obj.name === 'RotorFR' || obj.name === 'RotorBL' || obj.name === 'RotorBR') {
        rotors.push(obj);
      }
    });
    dScene.visible = false;
    this.scene.add(dScene);
    this.droneRig = { root: dScene, rotors };

    // =========================================================================
    // EXOTIC BEACH 3D ASSETS: Palm Trees, Beach Umbrellas, Beachgoers, Seagulls
    // =========================================================================
    // 1. Stylized Curved-Trunk Swaying Palm Trees
    palmGltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material && (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          (mesh.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
        }
      }
    });
    PALM_SPECS.forEach((palm) => {
      const pScene = palmGltf.scene.clone(true);
      pScene.position.set(palm.x, palm.y, palm.z);
      pScene.scale.setScalar(palm.scale);
      pScene.rotation.y = palm.rotY;
      let crown: THREE.Object3D | null = null;
      const fronds: THREE.Object3D[] = [];
      pScene.traverse((obj) => {
        if (obj.name === 'PalmCrown') crown = obj;
        if (obj.name.startsWith('Frond_')) fronds.push(obj);
      });
      this.beachGroup.add(pScene);
      this.palmRigs.push({
        root: pScene,
        crown,
        fronds,
        baseRotY: palm.rotY,
        phase: palm.id * 1.13,
      });
    });

    // 2. Colorful Beach Umbrellas & Towels
    UMBRELLA_SPECS.forEach((u) => {
      const uScene = umbrellaGltf.scene.clone(true);
      uScene.position.set(u.x, u.y, u.z);
      uScene.scale.setScalar(u.scale);
      uScene.rotation.y = u.rotY;
      uScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          if (mesh.name === 'UmbrellaCanopy' && mesh.material) {
            const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
            mat.color.setHex(u.stripeColorHex);
            mat.side = THREE.DoubleSide;
            mesh.material = mat;
          } else if (mesh.name === 'BeachTowel' && mesh.material) {
            const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
            mat.color.setHex(u.towelColorHex);
            mesh.material = mat;
          }
        }
      });
      this.beachGroup.add(uScene);
    });

    // 3. Articulated Strolling Beachgoers
    BEACHGOER_SPECS.forEach((spec, idx) => {
      const bgScene = beachgoerGltf.scene.clone(true);
      const st = BEACHGOER_STATES[idx];
      bgScene.position.set(st.x, st.y, st.z);
      bgScene.scale.setScalar(spec.scale);
      bgScene.rotation.y = st.facingYaw;

      let leftLeg: THREE.Object3D | null = null;
      let rightLeg: THREE.Object3D | null = null;
      let leftArm: THREE.Object3D | null = null;
      let rightArm: THREE.Object3D | null = null;

      bgScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          if (mesh.name === 'TorsoShirt' && mesh.material) {
            const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
            mat.color.setHex(spec.shirtColorHex);
            mesh.material = mat;
          } else if (mesh.name === 'Shorts' && mesh.material) {
            const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
            mat.color.setHex(spec.shortsColorHex);
            mesh.material = mat;
          }
        }
        if (obj.name === 'LeftLeg') leftLeg = obj;
        if (obj.name === 'RightLeg') rightLeg = obj;
        if (obj.name === 'LeftArm') leftArm = obj;
        if (obj.name === 'RightArm') rightArm = obj;
      });
      this.beachGroup.add(bgScene);
      this.beachgoerRigs.push({
        root: bgScene,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
      });
    });

    // 4. Coastal Seagulls (Hazard flock + Ambient soaring ocean gulls)
    this.sim.birds.forEach(() => {
      const gScene = seagullGltf.scene.clone(true);
      gScene.scale.setScalar(1.32);
      gScene.visible = this.sim.levelId === 'beach';
      let lw: THREE.Object3D | null = null;
      let rw: THREE.Object3D | null = null;
      gScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) obj.castShadow = true;
        if (obj.name === 'LeftWing') lw = obj;
        if (obj.name === 'RightWing') rw = obj;
      });
      this.scene.add(gScene);
      this.seagullHazardRigs.push({ root: gScene, leftWing: lw, rightWing: rw });
    });

    const gullConfigs = [
      { phase: 0.4, speed: 0.34, rx: 32, rz: 18, ry: 2.6, alt: 11.5, zOff: -28, xOff: -8, scale: 1.15 },
      { phase: 1.9, speed: -0.29, rx: 38, rz: 22, ry: 3.1, alt: 14.5, zOff: -36, xOff: 10, scale: 1.25 },
      { phase: 3.5, speed: 0.26, rx: 44, rz: 26, ry: 3.4, alt: 18.0, zOff: -46, xOff: -4, scale: 1.32 },
      { phase: 4.8, speed: -0.36, rx: 28, rz: 16, ry: 2.2, alt: 9.5, zOff: -22, xOff: 14, scale: 1.08 },
      { phase: 5.7, speed: 0.31, rx: 36, rz: 20, ry: 2.8, alt: 13.0, zOff: -34, xOff: -16, scale: 1.18 },
      { phase: 2.6, speed: -0.24, rx: 48, rz: 28, ry: 3.6, alt: 21.0, zOff: -55, xOff: 6, scale: 1.38 },
    ];
    gullConfigs.forEach((cfg, idx) => {
      const gScene = seagullGltf.scene.clone(true);
      gScene.scale.setScalar(cfg.scale);
      gScene.visible = this.sim.levelId === 'beach';
      let lw: THREE.Object3D | null = null;
      let rw: THREE.Object3D | null = null;
      gScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) obj.castShadow = false;
        if (obj.name === 'LeftWing') lw = obj;
        if (obj.name === 'RightWing') rw = obj;
      });
      const initPos = new THREE.Vector3(
        this.sim.pilotPos.x + cfg.xOff,
        this.sim.pilotPos.y + cfg.alt,
        this.sim.pilotPos.z + cfg.zOff
      );
      gScene.position.copy(initPos);
      this.scene.add(gScene);
      this.ambientBirds.push({
        kind: 'seagull',
        root: gScene,
        leftWing: lw,
        rightWing: rw,
        flockId: 20 + idx,
        memberIdx: idx,
        phase: cfg.phase,
        speed: cfg.speed,
        rx: cfg.rx,
        rz: cfg.rz,
        ry: cfg.ry,
        altOffset: cfg.alt,
        zOffset: cfg.zOff,
        xOffset: cfg.xOff,
        flapPhase: idx * 1.2,
        flapSpeed: 8.6,
        glideTimer: 2.4 + idx * 0.7,
        gliding: idx % 2 === 0,
        bankAngle: 0,
        position: initPos.clone(),
        prevPos: initPos.clone(),
      });
    });

    this.syncLevelVisuals(this.sim.levelId);
  }

  public spawnBurst(pos: THREE.Vector3, colorHex: number, count = 20): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 9.0,
        (Math.random() - 0.2) * 8.0,
        (Math.random() - 0.5) * 9.0
      );
      this.scene.add(mesh);
      this.particles.push({ mesh, vel, life: 0, maxLife: 0.7 + Math.random() * 0.4 });
    }
  }

  public spawnGateClearEffect(pos: THREE.Vector3, hue: number, patternComplete: boolean): void {
    const color = new THREE.Color().setHSL(hue / 360, 0.9, 0.68);
    const burstHex = patternComplete ? 0xffe875 : color.getHex();
    this.spawnBurst(pos, burstHex, patternComplete ? 36 : 22);
    this.spawnBurst(pos, 0xffffff, patternComplete ? 16 : 10);

    const mat = new THREE.MeshBasicMaterial({
      color: patternComplete ? 0xfff0a0 : color,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
    mesh.position.copy(pos);
    mesh.lookAt(this.sim.hands.x, this.sim.hands.y, this.sim.hands.z);
    const baseRadius = THREE.MathUtils.clamp(this.sim.lineLengthM * 0.16, 2.9, 5.2);
    mesh.scale.setScalar(baseRadius);
    this.scene.add(mesh);
    this.gateShockwaves.push({
      mesh,
      mat,
      life: 0,
      maxLife: patternComplete ? 0.65 : 0.48,
      baseRadius,
    });
  }

  public addLookDelta(dx: number, dy: number): void {
    this.lookOffsetYaw = THREE.MathUtils.clamp(this.lookOffsetYaw - dx * 0.0022, -0.5, 0.5);
    this.lookOffsetPitch = THREE.MathUtils.clamp(this.lookOffsetPitch - dy * 0.0018, -0.35, 0.4);
  }

  public update(dt: number): void {
    this.timeAcc += dt;

    if (this.activeVisualLevel !== this.sim.levelId) {
      this.syncLevelVisuals(this.sim.levelId);
    }

    // 1. Update Kite Transform & Sail Damage/Flutter
    this.kiteRoot.position.copy(this.sim.kitePos);
    this.kiteRoot.quaternion.copy(this.sim.kiteQuat);

    if (this.sailLeftMat) {
      this.sailLeftMat.color.setRGB(1 - this.sim.leftTear * 0.45, 1 - this.sim.leftTear * 0.55, 1 - this.sim.leftTear * 0.55);
    }
    if (this.sailRightMat) {
      this.sailRightMat.color.setRGB(1 - this.sim.rightTear * 0.45, 1 - this.sim.rightTear * 0.55, 1 - this.sim.rightTear * 0.55);
    }
    if (this.sailLeftMesh && this.sailRightMesh) {
      this.sailLeftMesh.rotation.set(0, 0, 0);
      this.sailRightMesh.rotation.set(0, 0, 0);
    }
    if (this.tailLeftObj && this.tailRightObj) {
      const wave = Math.sin(this.timeAcc * (6 + this.sim.airspeed * 0.5)) * 0.16;
      this.tailLeftObj.rotation.x = wave;
      this.tailRightObj.rotation.x = -wave;
    }

    // 2. Smooth First-Person Camera anchored to live 3D Pilot Position (with subtle footstep bob)
    const pilotSpeed = Math.hypot(this.sim.pilotVel.x, this.sim.pilotVel.z);
    const walkBobY = pilotSpeed > 0.35 ? Math.sin(this.timeAcc * (pilotSpeed > 5.0 ? 13.0 : 8.5)) * 0.055 : 0;
    const walkBobX = pilotSpeed > 0.35 ? Math.cos(this.timeAcc * (pilotSpeed > 5.0 ? 6.5 : 4.25)) * 0.03 : 0;

    const camBaseX = this.sim.pilotPos.x + walkBobX;
    const camBaseY = this.sim.pilotPos.y + 1.66 + walkBobY;
    const camBaseZ = this.sim.pilotPos.z + 0.15;

    const distScale = THREE.MathUtils.clamp(this.sim.actualDistM / 22.0, 0.35, 1.45);
    const isMousePlaying = this.sim.settings.controlScheme === 'mouse' && this.sim.screen === 'playing';
    const desiredTarget = new THREE.Vector3();
    if (isMousePlaying) {
      // Keep the camera framed smoothly across the wider wind window with balanced kite follow so the cursor
      // maps 1:1 to stable 3D sky positions even during deep lateral carves and high zenith climbs.
      const winFocusX = this.sim.pilotPos.x;
      const winFocusY = this.sim.pilotPos.y + 10.0;
      const winFocusZ = this.sim.pilotPos.z - 18.0;
      const closeBoost = this.sim.actualDistM < 10.0 ? 0.22 : 0;
      const weightXZ = 0.56 + closeBoost;
      const weightY = 0.58 + closeBoost;
      desiredTarget.set(
        THREE.MathUtils.lerp(winFocusX, this.sim.kitePos.x, weightXZ),
        THREE.MathUtils.lerp(winFocusY, this.sim.kitePos.y, weightY),
        THREE.MathUtils.lerp(winFocusZ, this.sim.kitePos.z, weightXZ)
      );
    } else {
      const kiteWeight = this.sim.actualDistM < 10.0 ? 0.92 : 0.84;
      const forwardFocus = new THREE.Vector3(
        this.sim.pilotPos.x,
        this.sim.pilotPos.y + 5.5,
        this.sim.pilotPos.z - 18.0
      );
      desiredTarget.copy(forwardFocus).lerp(this.sim.kitePos, kiteWeight);
    }
    desiredTarget.x += Math.sin(this.lookOffsetYaw) * 10 * distScale;
    desiredTarget.y += this.lookOffsetPitch * 9 * distScale;
    this.currentLookTarget.lerp(desiredTarget, Math.min(1, dt * 5.8));
    this.lookOffsetYaw *= Math.max(0, 1 - dt * 0.7);
    this.lookOffsetPitch *= Math.max(0, 1 - dt * 0.7);

    const camShake =
      this.sim.screen === 'playing' && this.sim.tensionRatio > 0.72
        ? (this.sim.tensionRatio - 0.72) * 0.09
        : 0;
    this.camera.position.set(
      camBaseX + (Math.random() - 0.5) * camShake,
      camBaseY + (Math.random() - 0.5) * camShake,
      camBaseZ
    );
    this.camera.lookAt(this.currentLookTarget);
    this.camera.updateMatrixWorld(true);

    // 3. Animate Foreground Dual-Line Handles (Push-Pull + Give/Gain Ground + Flare Pull + Tension Vib)
    const steer = this.sim.input.steer * this.sim.settings.steerSensitivity;
    const flarePull = this.sim.input.pullFlare ? 0.065 : 0;
    const gainPull = Math.max(0, this.sim.pilotVel.z) * 0.008; // walking back pulls handles slightly back
    const slackPush = this.sim.slackAmount * 0.075; // hands push forward toward kite when giving ground/slack
    const pitchNorm = (this.sim.bridlePitchDeg - 24) / 20;
    const vib =
      this.sim.tensionRatio > 0.65
        ? Math.sin(this.timeAcc * 58) * (this.sim.tensionRatio - 0.65) * 0.015
        : 0;

    // Push-pull dual-line action: pulling left moves left handle back (+Z) & right forward (-Z)
    const symPullL = this.sim.input.leftHandlePull * 0.08;
    const symPullR = this.sim.input.rightHandlePull * 0.08;
    const hasSymPull = symPullL > 0.005 || symPullR > 0.005;
    const pushPullL = hasSymPull ? symPullL - symPullR * 0.25 : -steer * 0.065;
    const pushPullR = hasSymPull ? symPullR - symPullL * 0.25 : steer * 0.065;
    const pullL = pushPullL + flarePull + gainPull - slackPush;
    const pullR = pushPullR + flarePull + gainPull - slackPush;

    this.leftHandlePivot.position.set(-0.32, vib - walkBobY * 0.35, pullL);
    this.leftHandlePivot.rotation.set(-0.22 - pitchNorm * 0.16 + pullL * 2.1, 0.12, -0.18 - pullL * 1.3);

    this.rightHandlePivot.position.set(0.32, -vib - walkBobY * 0.35, pullR);
    this.rightHandlePivot.rotation.set(-0.22 - pitchNorm * 0.16 + pullR * 2.1, -0.12, 0.18 + pullR * 1.3);
    this.handlesRig.updateMatrixWorld(true);

    // 4. Update Dynamic Helical/Braided Catenary Dual Kite Lines
    this.updateKiteLines();

    // 5. Update Ground Landing Shadow Ring
    this.updateLandingMarker();

    // 6. Update Birds (Pass hazard flock / Beach hazard seagulls), Golden Point Birds, Companion Hawk & Ambient Wildlife
    const activeHazardRigs = this.sim.levelId === 'beach' ? this.seagullHazardRigs : this.birdRigs;
    this.sim.birds.forEach((b, idx) => {
      const rig = activeHazardRigs[idx];
      if (!rig) return;
      rig.root.position.copy(b.position);
      const lookTarget = b.position.clone().add(b.velocity);
      rig.root.lookAt(lookTarget);
      const flap = Math.sin(b.flapPhase) * 0.56;
      if (rig.leftWing) rig.leftWing.rotation.z = flap;
      if (rig.rightWing) rig.rightWing.rotation.z = -flap;
    });

    this.sim.goldenBirds.forEach((gb, idx) => {
      const rig = this.goldenBirdRigs[idx];
      if (!rig) return;
      rig.root.visible = gb.active;
      if (!gb.active) return;

      // Smoothly scale in at entry and shrink out as it exits the window
      const edgeFade = Math.min(1, Math.min(gb.progress / 0.12, (1 - gb.progress) / 0.12));
      const visualScale = Math.max(0.05, gb.sizeScale * 1.45 * edgeFade);
      rig.root.position.copy(gb.position);
      rig.root.scale.setScalar(visualScale);
      if (gb.velocity.lengthSq() > 0.01) {
        rig.root.lookAt(gb.position.clone().add(gb.velocity));
      }
      const flap = Math.sin(gb.flapPhase) * 0.62;
      if (rig.leftWing) rig.leftWing.rotation.z = flap;
      if (rig.rightWing) rig.rightWing.rotation.z = -flap;

      rig.aura.lookAt(this.camera.position);
      const auraPulse = 1.0 + Math.sin(this.timeAcc * 6.5 + idx * 1.7) * 0.14;
      rig.aura.scale.setScalar(auraPulse);
      const auraMat = rig.aura.material as THREE.MeshBasicMaterial;
      auraMat.opacity = (0.38 + Math.sin(this.timeAcc * 5.0 + idx) * 0.14) * edgeFade;
    });
    this.updateCompanionHawk(dt);
    this.updateAmbientBirds(dt);
    if (this.sim.levelId === 'beach') {
      this.updateBeachVisuals(dt);
    }

    // 7. Update Rescue Drone
    if (this.droneRig) {
      this.droneRig.root.visible = this.sim.droneActive;
      if (this.sim.droneActive) {
        this.droneRig.root.position.copy(this.sim.dronePos);
        this.droneRig.root.rotation.y += dt * 1.8;
        this.droneRig.root.rotation.z = Math.sin(this.timeAcc * 8) * 0.08;
        for (const r of this.droneRig.rotors) {
          r.rotation.y += dt * 32.0;
        }
        if (this.sim.droneProgress > 0.45 && this.sim.droneProgress < 0.78 && Math.random() < dt * 12) {
          this.spawnBurst(this.sim.dronePos, 0x7df5e6, 2);
        }
      }
    }

    // 8. Update Dynamic Precision Wind Rings, Guide Trail & Clear Shockwaves
    this.updateWindGates(dt);

    // 9. Animate Gust Tunnels, Wind Streaks, Blowing Leaves & Dandelion Seeds
    this.tunnelSwirls.forEach((swirl, idx) => {
      swirl.rotation.z = this.timeAcc * (0.9 + idx * 0.25);
    });

    const windDir = this.sim.windVector.clone().normalize();
    const windSpd = this.sim.windSpeed;
    const px = this.sim.pilotPos.x;
    const py = this.sim.pilotPos.y;
    const pz = this.sim.pilotPos.z;
    for (const s of this.windStreaks) {
      s.mesh.position.addScaledVector(this.sim.windVector, dt * s.speedMul * 1.4);
      s.mesh.position.y += Math.sin(this.timeAcc * 2.2 + s.phase) * dt * 0.6;
      s.mesh.lookAt(s.mesh.position.clone().add(windDir));
      s.mesh.scale.z = 0.7 + windSpd * 0.08;
      if (s.mesh.position.z < pz - 58 || Math.abs(s.mesh.position.x - px) > 36) {
        s.mesh.position.z = pz + 4 - Math.random() * 12;
        s.mesh.position.x = px + (Math.random() - 0.5) * 40;
        s.mesh.position.y = Math.max(getTerrainHeight(s.mesh.position.x, s.mesh.position.z) + 2.5, py + 2 + Math.random() * 20);
      }
    }
    this.updateBlowingLeaves(dt);

    // 10. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 4.5 * dt;
      const scale = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, scale));
    }
  }

  private updateWindGates(dt: number): void {
    const gates = this.sim.gates;
    const nextOrder = this.sim.nextExpectedGateOrder;

    for (let i = 0; i < this.gateVisuals.length; i++) {
      const vis = this.gateVisuals[i];
      const gate = gates[i];
      if (!gate || gate.passed) {
        vis.group.visible = false;
        continue;
      }

      vis.group.visible = true;
      vis.group.position.set(gate.position[0], gate.position[1], gate.position[2]);
      vis.group.lookAt(this.sim.hands.x, this.sim.hands.y, this.sim.hands.z);
      vis.group.rotateZ(this.timeAcc * 0.75 + i * 0.8);

      const isNext = gate.orderIndex === nextOrder;
      const pulse = isNext
        ? 1.05 + Math.sin(this.timeAcc * 4.4) * 0.06
        : 0.96 + Math.sin(this.timeAcc * 2.4 + i) * 0.035;
      vis.group.scale.setScalar(gate.radius * pulse);

      if (isNext) {
        // Highlight the next precision ring in vivid warm gold-amber so it pops against the sky
        vis.outerMat.color.setHSL(42 / 360, 0.95, 0.56);
        vis.outerMat.opacity = 0.94;
        vis.innerMat.color.setHex(0xffffff);
        vis.innerMat.opacity = 0.9;
        vis.auraMat.color.setHex(0xffe680);
        vis.auraMat.opacity = 0.24 + Math.sin(this.timeAcc * 5.0) * 0.08;
      } else {
        vis.outerMat.color.setHSL(gate.hue / 360, 0.82, 0.54);
        vis.outerMat.opacity = 0.68;
        vis.innerMat.color.setHex(0xfff8e6);
        vis.innerMat.opacity = 0.52;
        vis.auraMat.color.setHSL(gate.hue / 360, 0.75, 0.72);
        vis.auraMat.opacity = 0.12;
      }
    }

    // Subtle dotted guide trail connecting consecutive uncleared rings along the sky pattern
    let dotIdx = 0;
    const uncleared = gates.filter((g) => !g.passed);
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    const pMid = new THREE.Vector3();
    const radius = this.sim.lineLengthM;
    for (let k = 0; k < uncleared.length - 1 && dotIdx < this.gateGuideDots.length; k++) {
      const a = uncleared[k];
      const b = uncleared[k + 1];
      pA.set(a.position[0], a.position[1], a.position[2]);
      pB.set(b.position[0], b.position[1], b.position[2]);
      const steps = 3;
      for (let s = 1; s <= steps && dotIdx < this.gateGuideDots.length; s++) {
        const frac = s / (steps + 1);
        pMid.lerpVectors(pA, pB, frac).sub(this.sim.hands);
        const len = pMid.length();
        if (len > 0.1) pMid.multiplyScalar(radius / len);
        pMid.add(this.sim.hands);
        const dot = this.gateGuideDots[dotIdx++];
        dot.visible = true;
        dot.position.copy(pMid);
        const dotPulse = 0.85 + Math.sin(this.timeAcc * 4.2 - k * 1.1 - s * 0.6) * 0.3;
        dot.scale.setScalar(dotPulse);
      }
    }
    for (; dotIdx < this.gateGuideDots.length; dotIdx++) {
      this.gateGuideDots[dotIdx].visible = false;
    }

    // Expanding shockwave rings on cleared wind gates
    for (let i = this.gateShockwaves.length - 1; i >= 0; i--) {
      const sw = this.gateShockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.scene.remove(sw.mesh);
        sw.mat.dispose();
        this.gateShockwaves.splice(i, 1);
        continue;
      }
      const t = sw.life / sw.maxLife;
      const easeOut = 1 - (1 - t) * (1 - t);
      sw.mesh.scale.setScalar(sw.baseRadius * (1.0 + easeOut * 0.85));
      sw.mat.opacity = Math.max(0, (1 - t) * 0.92);
    }
  }

  private updateBeachVisuals(dt: number): void {
    const t = this.timeAcc;
    const windFactor = THREE.MathUtils.clamp(this.sim.windSpeed / 6.0, 0.65, 1.65);

    // 1. Animate Turquoise Ocean Wave Swells & Flowing Water Texture
    if (this.oceanGeo && this.oceanBasePos) {
      const pos = this.oceanGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = this.oceanBasePos[i * 3];
        const bz = this.oceanBasePos[i * 3 + 2];
        const wave =
          Math.sin(bz * 0.14 + t * 1.65) * 0.14 +
          Math.cos(bx * 0.09 + bz * 0.08 - t * 1.15) * 0.09;
        pos.setY(i, wave);
      }
      pos.needsUpdate = true;
    }
    if (this.oceanTex) {
      this.oceanTex.offset.y = (t * 0.038) % 1;
      this.oceanTex.offset.x = Math.sin(t * 0.15) * 0.04;
    }

    // 2. Rhythmic Shoreline Seafoam Wash
    this.surfFoamBands.forEach((band, idx) => {
      const surge = Math.sin(t * 1.45 + idx * 2.1);
      band.position.z = surge * (idx === 0 ? 0.95 : 0.72);
      band.position.y = Math.max(0, surge) * 0.04;
      const mat = band.material as THREE.MeshBasicMaterial;
      mat.opacity = (idx === 0 ? 0.52 : 0.34) + Math.max(0, surge) * 0.24;
    });

    // 3. Swaying Tropical Palm Crowns & Arching Fronds in Coastal Breeze
    for (const palm of this.palmRigs) {
      const gust = Math.sin(t * (1.6 + 0.35 * windFactor) + palm.phase) * 0.055 * windFactor;
      const swayZ = Math.cos(t * 1.15 + palm.phase * 0.7) * 0.032 * windFactor;
      if (palm.crown) {
        palm.crown.rotation.x = gust;
        palm.crown.rotation.z = swayZ;
      }
      for (let f = 0; f < palm.fronds.length; f++) {
        const frond = palm.fronds[f];
        frond.rotation.y = Math.sin(t * (2.3 + 0.4 * windFactor) + palm.phase + f * 0.85) * 0.065 * windFactor;
      }
    }

    // 4. Articulated Strolling Beachgoers synced 1:1 with live 3D collision capsules
    for (let i = 0; i < this.beachgoerRigs.length; i++) {
      const rig = this.beachgoerRigs[i];
      const st = BEACHGOER_STATES[i];
      if (!rig || !st) continue;
      const strideBob = Math.abs(Math.sin(st.walkPhase)) * 0.045;
      rig.root.position.set(st.x, st.y + strideBob, st.z);
      rig.root.rotation.y = st.facingYaw;
      const swing = Math.sin(st.walkPhase) * 0.46;
      if (rig.leftLeg) rig.leftLeg.rotation.x = swing;
      if (rig.rightLeg) rig.rightLeg.rotation.x = -swing;
      if (rig.leftArm) rig.leftArm.rotation.x = -swing * 0.75;
      if (rig.rightArm) rig.rightArm.rotation.x = swing * 0.75;
    }

    void dt;
  }

  private updateAmbientBirds(dt: number): void {
    const pilot = this.sim.pilotPos;
    const windFactor = THREE.MathUtils.clamp(this.sim.windSpeed / 6.0, 0.7, 1.5);
    const vel = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const isBeach = this.sim.levelId === 'beach';

    for (const b of this.ambientBirds) {
      const shouldShow = b.kind === 'seagull' ? isBeach : !isBeach;
      b.root.visible = shouldShow;
      if (!shouldShow) continue;

      b.prevPos.copy(b.position);
      b.phase += dt * b.speed * (0.85 + 0.15 * windFactor);

      const a = b.phase;
      if (b.kind === 'swallow') {
        // Sweeping figure-8 / meandering flock path across the sky and meadow
        const spreadX = (b.memberIdx - 2) * 1.45;
        const spreadY = Math.sin(b.memberIdx * 1.7 + this.timeAcc * 1.4) * 0.7;
        const spreadZ = Math.abs(b.memberIdx - 2) * 1.1;
        const tx = pilot.x + b.xOffset + Math.sin(a) * b.rx + Math.cos(a * 0.5) * 4.5 + spreadX;
        const tz = pilot.z + b.zOffset + Math.cos(a * 0.85) * b.rz + spreadZ;
        const rawY = pilot.y + b.altOffset + Math.sin(a * 1.6 + b.memberIdx * 0.4) * b.ry + spreadY;
        const minY = getTerrainHeight(tx, tz) + 3.8;
        b.position.set(tx, Math.max(minY, rawY), tz);
      } else if (b.kind === 'seagull') {
        // Graceful coastal sea-breeze soaring ellipse over the turquoise surf and golden shoreline
        const tx = pilot.x + b.xOffset + Math.cos(a) * b.rx;
        const tz = pilot.z + b.zOffset + Math.sin(a) * b.rz;
        const rawY = BEACH_WATER_Y + b.altOffset + Math.sin(a * 1.2 + b.memberIdx) * b.ry;
        const minY = Math.max(BEACH_WATER_Y, getTerrainHeight(tx, tz)) + 5.0;
        b.position.set(tx, Math.max(minY, rawY), tz);
      } else {
        // High-altitude lazy thermal soaring ellipse for distant mountain eagles
        const tx = pilot.x + b.xOffset + Math.cos(a) * b.rx;
        const tz = pilot.z + b.zOffset + Math.sin(a) * b.rz;
        const rawY = pilot.y + b.altOffset + Math.sin(a * 0.9 + b.memberIdx) * b.ry;
        const minY = getTerrainHeight(tx, tz) + 12.0;
        b.position.set(tx, Math.max(minY, rawY), tz);
      }

      vel.subVectors(b.position, b.prevPos);
      if (vel.lengthSq() > 1e-6) {
        lookTarget.copy(b.position).add(vel);
        b.root.position.copy(b.position);
        b.root.up.set(0, 1, 0);
        b.root.lookAt(lookTarget);

        const desiredBank = THREE.MathUtils.clamp(-Math.cos(a) * (b.kind === 'swallow' ? 0.52 : 0.34), -0.6, 0.6);
        b.bankAngle = THREE.MathUtils.lerp(b.bankAngle, desiredBank, Math.min(1, dt * 4.0));
        b.root.rotateZ(b.bankAngle);
      }

      b.glideTimer -= dt;
      if (b.glideTimer <= 0) {
        b.gliding = !b.gliding;
        b.glideTimer =
          b.kind === 'swallow'
            ? b.gliding
              ? 0.55 + Math.random() * 0.65
              : 1.4 + Math.random() * 1.2
            : b.gliding
              ? 3.8 + Math.random() * 3.0
              : 1.1 + Math.random() * 0.9;
      }

      let wingAngle: number;
      if (b.gliding) {
        wingAngle = b.kind === 'eagle' ? 0.14 + Math.sin(this.timeAcc * 1.5 + b.memberIdx) * 0.03 : 0.08;
      } else {
        b.flapPhase += dt * b.flapSpeed;
        wingAngle = Math.sin(b.flapPhase) * (b.kind === 'swallow' ? 0.64 : 0.48);
      }

      if (b.kind === 'eagle') {
        if (b.leftWing) b.leftWing.rotation.z = -wingAngle;
        if (b.rightWing) b.rightWing.rotation.z = wingAngle;
      } else {
        if (b.leftWing) b.leftWing.rotation.z = wingAngle;
        if (b.rightWing) b.rightWing.rotation.z = -wingAngle;
      }
    }
  }

  private updateBlowingLeaves(dt: number): void {
    const px = this.sim.pilotPos.x;
    const py = this.sim.pilotPos.y;
    const pz = this.sim.pilotPos.z;
    const wx = this.sim.windVector.x;
    const wy = this.sim.windVector.y;
    const wz = this.sim.windVector.z;
    const windSpd = this.sim.windSpeed;
    const spinBoost = 0.7 + windSpd * 0.12;

    if (this.leafMesh) {
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        lf.flutterPhase += dt * (2.6 + windSpd * 0.25);

        lf.pos.x += (wx * lf.speedMul + Math.sin(lf.flutterPhase) * lf.flutterAmp * 1.6) * dt;
        lf.pos.y += (wy * lf.speedMul * 0.5 + Math.cos(lf.flutterPhase * 1.3) * lf.flutterAmp * 1.1 - 0.35) * dt;
        lf.pos.z += (wz * lf.speedMul + Math.cos(lf.flutterPhase * 0.7) * 0.45) * dt;

        lf.rot.x += lf.rotSpeed.x * spinBoost * dt;
        lf.rot.y += lf.rotSpeed.y * spinBoost * dt;
        lf.rot.z += lf.rotSpeed.z * spinBoost * dt;

        const floorY = getTerrainHeight(lf.pos.x, lf.pos.z) + 0.35;
        const outOfBounds =
          lf.pos.z < pz - 48 ||
          lf.pos.z > pz + 16 ||
          Math.abs(lf.pos.x - px) > 36 ||
          lf.pos.y < floorY ||
          lf.pos.y > py + 28;

        if (outOfBounds) {
          lf.pos.x = px + (Math.random() - 0.5) * 58;
          lf.pos.z = pz + 11 - Math.random() * 16;
          lf.pos.y = Math.max(getTerrainHeight(lf.pos.x, lf.pos.z) + 0.8, py + 0.6 + Math.random() * 20);
        }

        this.dummyObj.position.copy(lf.pos);
        this.dummyObj.rotation.copy(lf.rot);
        this.dummyObj.scale.setScalar(lf.scale);
        this.dummyObj.updateMatrix();
        this.leafMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.leafMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.seedMesh) {
      for (let i = 0; i < this.seeds.length; i++) {
        const sd = this.seeds[i];
        sd.flutterPhase += dt * (1.8 + windSpd * 0.14);

        sd.pos.x += (wx * sd.speedMul + Math.sin(sd.flutterPhase) * sd.flutterAmp) * dt;
        sd.pos.y += (0.28 + Math.sin(sd.flutterPhase * 1.5) * 0.55) * dt;
        sd.pos.z += wz * sd.speedMul * dt;

        const outOfBounds =
          sd.pos.z < pz - 44 ||
          sd.pos.z > pz + 14 ||
          Math.abs(sd.pos.x - px) > 30 ||
          sd.pos.y > py + 24;

        if (outOfBounds) {
          sd.pos.x = px + (Math.random() - 0.5) * 50;
          sd.pos.z = pz + 9 - Math.random() * 14;
          sd.pos.y = Math.max(getTerrainHeight(sd.pos.x, sd.pos.z) + 0.5, py + 0.4 + Math.random() * 12);
        }

        this.dummyObj.position.copy(sd.pos);
        this.dummyObj.rotation.set(0, sd.flutterPhase, 0);
        this.dummyObj.scale.setScalar(sd.scale);
        this.dummyObj.updateMatrix();
        this.seedMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.seedMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateCompanionHawk(dt: number): void {
    const hawk = this.hawkRig;
    if (!hawk) return;

    if (this.sim.levelId === 'beach') {
      hawk.root.visible = false;
      return;
    }

    hawk.root.visible = true;

    // Advance thermal soaring orbit, riding the live wind speed
    const windFactor = THREE.MathUtils.clamp(this.sim.windSpeed / 6.0, 0.65, 1.55);
    const angularSpeed = (0.34 + 0.08 * windFactor);
    hawk.orbitAngle += dt * angularSpeed;

    // Anchor soaring ellipse in the upper wind window ahead of the pilot, loosely accompanying the kite
    const pilot = this.sim.pilotPos;
    const kite = this.sim.kitePos;
    const centerX = pilot.x + THREE.MathUtils.clamp((kite.x - pilot.x) * 0.35, -5.0, 5.0);
    const baseY = Math.max(pilot.y + 8.5, Math.min(pilot.y + 15.5, kite.y + 2.6));
    const centerZ = pilot.z - 16.5;

    const rx = 10.5;
    const rz = 5.8;
    const a = hawk.orbitAngle;

    // Gentle figure-eight/thermal ellipse with slight vertical thermal undulation
    const targetPos = new THREE.Vector3(
      centerX + Math.cos(a) * rx + Math.sin(a * 0.5) * 1.6,
      baseY + Math.sin(a * 1.0 + 0.4) * 2.2 + Math.sin(this.timeAcc * 0.6) * 0.6,
      centerZ + Math.sin(a) * rz
    );

    // Keep comfortable separation from the kite so it never collides with or crowds the kite
    const toHawk = new THREE.Vector3().subVectors(targetPos, kite);
    const kiteDist = toHawk.length();
    const minKiteClearance = 5.4;
    if (kiteDist < minKiteClearance) {
      if (kiteDist < 0.01) toHawk.set(1, 0.5, 0).normalize();
      else toHawk.divideScalar(kiteDist);
      targetPos.addScaledVector(toHawk, minKiteClearance - kiteDist);
    }

    // Keep out of the direct camera-to-kite sightline cone
    const camToKite = new THREE.Vector3().subVectors(kite, this.camera.position);
    const camToKiteLen = camToKite.length();
    if (camToKiteLen > 1.0) {
      const rayDir = camToKite.clone().divideScalar(camToKiteLen);
      const camToHawk = new THREE.Vector3().subVectors(targetPos, this.camera.position);
      const proj = camToHawk.dot(rayDir);
      if (proj > 2.0 && proj < camToKiteLen + 1.5) {
        const closest = this.camera.position.clone().addScaledVector(rayDir, proj);
        const perp = new THREE.Vector3().subVectors(targetPos, closest);
        const perpDist = perp.length();
        const sightlineMargin = 3.2;
        if (perpDist < sightlineMargin) {
          if (perpDist < 0.01) perp.set(0, 1, 0);
          else perp.divideScalar(perpDist);
          targetPos.addScaledVector(perp, sightlineMargin - perpDist);
        }
      }
    }

    // Keep safely clear of cliffs, trees, and terrain wherever the pilot moves in 3D space
    const hawkCliff = sampleCliffCollision(targetPos, 2.2);
    if (hawkCliff.hit) {
      targetPos.addScaledVector(hawkCliff.normal, hawkCliff.penetration + 1.2);
    }
    const hawkTree = sampleTreeCollision(targetPos, 1.8);
    if (hawkTree.hit) {
      targetPos.addScaledVector(hawkTree.normal, hawkTree.penetration + 0.9);
    }
    const groundY = getTerrainHeight(targetPos.x, targetPos.z);
    if (targetPos.y < groundY + 5.0) {
      targetPos.y = groundY + 5.0;
    }

    // Smooth steering velocity toward targetPos + gentle wind-drift feel
    const desiredVel = new THREE.Vector3().subVectors(targetPos, hawk.position).multiplyScalar(1.85);
    const maxSpeed = 9.5;
    if (desiredVel.length() > maxSpeed) desiredVel.setLength(maxSpeed);
    const prevVel = hawk.velocity.clone();
    hawk.velocity.lerp(desiredVel, Math.min(1, dt * 3.2));
    if (hawk.velocity.lengthSq() < 0.25) {
      hawk.velocity.set(-Math.sin(a) * 5.0, 0.1, Math.cos(a) * 3.0);
    }
    hawk.position.addScaledVector(hawk.velocity, dt);

    // Compute aerodynamic bank angle from horizontal turn acceleration
    const accel = new THREE.Vector3().subVectors(hawk.velocity, prevVel).divideScalar(Math.max(0.001, dt));
    const fwd = hawk.velocity.clone().normalize();
    const rightAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), fwd);
    if (rightAxis.lengthSq() > 1e-4) rightAxis.normalize();
    const lateralAccel = accel.dot(rightAxis);
    const desiredBank = THREE.MathUtils.clamp(-lateralAccel * 0.085 - Math.cos(a) * 0.24, -0.68, 0.68);
    hawk.bankAngle = THREE.MathUtils.lerp(hawk.bankAngle, desiredBank, Math.min(1, dt * 3.5));

    // Apply transform (+Z forward in red_tailed_hawk.glb)
    hawk.root.position.copy(hawk.position);
    hawk.root.up.set(0, 1, 0);
    hawk.root.lookAt(hawk.position.clone().add(fwd));
    hawk.root.rotateZ(hawk.bankAngle);

    // Occasional deliberate raptor wingbeats interspersed with wide thermal gliding
    hawk.flapTimer -= dt;
    const isClimbing = hawk.velocity.y > 0.75;
    if (hawk.flapTimer <= 0 && hawk.flapBurstRemaining <= 0) {
      hawk.flapBurstRemaining = isClimbing ? 3 : 2;
      hawk.flapPhase = 0;
      hawk.flapTimer = 4.6 + Math.abs(Math.sin(this.timeAcc * 1.37)) * 3.0;
    }

    let wingAngle = 0.13 + Math.sin(this.timeAcc * 1.8) * 0.025; // Classic shallow dihedral thermal glide
    if (hawk.flapBurstRemaining > 0) {
      const prevCycles = Math.floor(hawk.flapPhase / (Math.PI * 2));
      hawk.flapPhase += dt * 11.5;
      const nowCycles = Math.floor(hawk.flapPhase / (Math.PI * 2));
      if (nowCycles > prevCycles) {
        hawk.flapBurstRemaining = Math.max(0, hawk.flapBurstRemaining - 1);
      }
      // Deep, powerful raptor downstroke and crisp upstroke
      wingAngle = 0.10 + Math.sin(hawk.flapPhase) * 0.52;
    }

    if (hawk.leftWing) hawk.leftWing.rotation.z = -wingAngle;
    if (hawk.rightWing) hawk.rightWing.rotation.z = wingAngle;

    // Broad rufous tail fans & tilts subtly to balance turns and gusts
    if (hawk.tailGroup) {
      hawk.tailGroup.rotation.z = -hawk.bankAngle * 0.45 + Math.sin(this.timeAcc * 2.1) * 0.04;
      hawk.tailGroup.rotation.x = THREE.MathUtils.clamp(-hawk.velocity.y * 0.08, -0.22, 0.22);
    }

    // Subtle raptor head scan toward the kite
    if (hawk.headGroup) {
      hawk.headGroup.rotation.y = Math.sin(this.timeAcc * 0.9) * 0.16;
    }
  }

  private updateLandingMarker(): void {
    if (this.sim.screen !== 'playing' || this.sim.kiteStatus === 'snapped') {
      this.landingRing.visible = false;
      return;
    }
    const kx = this.sim.kitePos.x;
    const kz = this.sim.kitePos.z;
    const gy = getTerrainHeight(kx, kz);
    const alt = this.sim.kitePos.y - gy;

    if (alt > 5.5 && this.sim.kiteStatus !== 'landed' && this.sim.kiteStatus !== 'crashed') {
      this.landingRing.visible = false;
      return;
    }

    this.landingRing.visible = true;
    this.landingRing.position.set(kx, gy + 0.06, kz);
    const normal = getTerrainNormal(kx, kz);
    this.landingRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);

    const proximity = 1.0 - THREE.MathUtils.clamp(alt / 5.5, 0, 1);
    this.landingRingMat.opacity =
      this.sim.kiteStatus === 'landed' || this.sim.kiteStatus === 'crashed'
        ? 0.58
        : 0.18 + proximity * 0.45;
    this.landingRingMat.color.setHex(
      this.sim.kiteStatus === 'crashed'
        ? 0xd6402a
        : this.sim.kiteStatus === 'landed' || this.sim.landingReady
          ? 0x26b884
          : 0xfff1c9
    );
    const ringScale = 0.8 + proximity * 0.45;
    this.landingRing.scale.setScalar(ringScale);
  }

  private updateKiteLines(): void {
    const snapped = this.sim.kiteStatus === 'snapped';
    const spec = LINE_SPECS[this.sim.lineWeight];

    const pickLineColor = (health: number, snagged: boolean, severity: 'none' | 'foliage' | 'deep'): number => {
      if (snagged && severity === 'deep') return 0xd45b1f;
      if (snagged && severity === 'foliage') return 0x8f7a24;
      if (health < 0.45) return 0xb83824;
      if (health < 0.72) return 0x9a5c1d;
      return spec.colorHex;
    };
    this.leftLineMat.color.setHex(
      pickLineColor(this.sim.leftLineHealth, this.sim.leftSnag.active, this.sim.leftSnag.severity)
    );
    this.rightLineMat.color.setHex(
      pickLineColor(this.sim.rightLineHealth, this.sim.rightSnag.active, this.sim.rightSnag.severity)
    );

    const startL = new THREE.Vector3();
    const startR = new THREE.Vector3();
    this.leftEyeletAnchor.getWorldPosition(startL);
    this.rightEyeletAnchor.getWorldPosition(startR);

    const kScale = this.KITE_SCALE;
    const endL = new THREE.Vector3(-0.32 * kScale, 0.06 * kScale, 0.28 * kScale)
      .applyQuaternion(this.sim.kiteQuat)
      .add(this.sim.kitePos);
    const endR = new THREE.Vector3(0.32 * kScale, 0.06 * kScale, 0.28 * kScale)
      .applyQuaternion(this.sim.kiteQuat)
      .add(this.sim.kitePos);

    // Increase visible catenary sag when slack is given, heavy line sags in light wind, or line is longer than actual distance
    const slackGap = Math.max(0, this.sim.lineLengthM - this.sim.actualDistM);
    const slackSag = this.sim.slackAmount * 1.45 + Math.min(2.2, slackGap * 0.35);
    const weightSagVisual = this.sim.lineWeightSag * 1.95;
    const sagAmount =
      spec.sagFactor * 1.35 * Math.max(0.03, 1.0 - Math.min(1.0, this.sim.tensionRatio * 1.15)) +
      slackSag +
      weightSagVisual;
    const vibAmp = this.sim.tensionRatio > 0.7 ? (this.sim.tensionRatio - 0.7) * 0.055 : 0;
    const weightScale = spec.thickness / 0.019;

    if (snapped) {
      for (let i = 0; i < this.LINE_SEGS; i++) {
        this.leftLineSegments[i].visible = false;
        this.rightLineSegments[i].visible = false;
      }
      return;
    }

    const leftSnagged = this.sim.leftSnag.active;
    const rightSnagged = this.sim.rightSnag.active;

    if (!leftSnagged && !rightSnagged) {
      this.layoutBraidedSegments(
        startL,
        startR,
        endL,
        endR,
        sagAmount,
        vibAmp,
        weightScale,
        this.sim.cumulativeTwistRad,
        true
      );
    } else {
      // Render each line independently so any snagged line bends crisply around its 3D obstacle pivot!
      this.layoutSingleLine(
        this.leftLineSegments,
        startL,
        leftSnagged ? this.sim.leftSnag.pivot : null,
        endL,
        leftSnagged ? sagAmount * 0.35 : sagAmount,
        vibAmp,
        weightScale,
        1
      );
      this.layoutSingleLine(
        this.rightLineSegments,
        startR,
        rightSnagged ? this.sim.rightSnag.pivot : null,
        endR,
        rightSnagged ? sagAmount * 0.35 : sagAmount,
        vibAmp,
        weightScale,
        -1
      );
    }
  }

  private layoutSingleLine(
    segments: THREE.Mesh[],
    start: THREE.Vector3,
    pivot: THREE.Vector3 | null,
    end: THREE.Vector3,
    sag: number,
    vib: number,
    weightScale: number,
    vibSign: number
  ): void {
    const n = this.LINE_SEGS;
    const up = new THREE.Vector3(0, 1, 0);
    const prev = new THREE.Vector3();
    const next = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const mid = new THREE.Vector3();

    const d1 = pivot ? Math.max(0.2, start.distanceTo(pivot)) : 0;
    const d2 = pivot ? Math.max(0.2, pivot.distanceTo(end)) : 1;
    const splitFrac = pivot ? THREE.MathUtils.clamp(d1 / (d1 + d2), 0.12, 0.88) : 0;
    const n1 = pivot ? Math.max(4, Math.min(n - 4, Math.round(n * splitFrac))) : 0;
    const n2 = n - n1;

    const evalPt = (idx: number, out: THREE.Vector3): void => {
      const globalT = idx / n;
      if (pivot) {
        if (idx <= n1) {
          const u = idx / n1;
          out.lerpVectors(start, pivot, u);
          out.y -= Math.sin(u * Math.PI) * sag * splitFrac;
        } else {
          const u = (idx - n1) / n2;
          out.lerpVectors(pivot, end, u);
          out.y -= Math.sin(u * Math.PI) * sag * (1 - splitFrac);
        }
      } else {
        out.lerpVectors(start, end, globalT);
        out.y -= Math.sin(globalT * Math.PI) * sag;
      }

      if (vib > 0 && idx > 0 && idx < n && (!pivot || idx !== n1)) {
        out.x += Math.sin(globalT * Math.PI * 3 + this.timeAcc * 45) * vib * vibSign;
      }

      if (idx > 1 && idx < n - 1) {
        const minY = getTerrainHeight(out.x, out.z) + 0.04;
        if (out.y < minY) out.y = minY;
      }
    };

    for (let i = 0; i < n; i++) {
      evalPt(i, prev);
      evalPt(i + 1, next);
      const tMid = (i + 0.5) / n;
      const radius = THREE.MathUtils.lerp(0.0026, 0.0085, tMid) * weightScale;

      const seg = segments[i];
      seg.visible = true;
      mid.addVectors(prev, next).multiplyScalar(0.5);
      dir.subVectors(next, prev);
      const len = Math.max(0.001, dir.length());
      dir.divideScalar(len);
      seg.position.copy(mid);
      seg.quaternion.setFromUnitVectors(up, dir);
      seg.scale.set(radius, len, radius);
    }
  }

  private layoutBraidedSegments(
    startL: THREE.Vector3,
    startR: THREE.Vector3,
    endL: THREE.Vector3,
    endR: THREE.Vector3,
    sag: number,
    vib: number,
    weightScale: number,
    twistRad: number,
    visible: boolean
  ): void {
    const n = this.LINE_SEGS;
    if (!visible) {
      for (let i = 0; i < n; i++) {
        this.leftLineSegments[i].visible = false;
        this.rightLineSegments[i].visible = false;
      }
      return;
    }

    const startMid = new THREE.Vector3().addVectors(startL, startR).multiplyScalar(0.5);
    const endMid = new THREE.Vector3().addVectors(endL, endR).multiplyScalar(0.5);
    const chord = new THREE.Vector3().subVectors(endMid, startMid);
    const chordLen = Math.max(0.1, chord.length());
    const chordDir = chord.clone().divideScalar(chordLen);

    // Build orthonormal plane (uAxis, vAxis) perpendicular to chordDir
    const startDiff = new THREE.Vector3().subVectors(startR, startL);
    const endDiff = new THREE.Vector3().subVectors(endR, endL);
    const halfSepStart = startDiff.length() * 0.5;
    const halfSepEnd = endDiff.length() * 0.5;

    let uAxis = startDiff.clone().addScaledVector(chordDir, -startDiff.dot(chordDir));
    if (uAxis.lengthSq() < 1e-5) uAxis.set(1, 0, 0);
    else uAxis.normalize();
    const vAxis = new THREE.Vector3().crossVectors(chordDir, uAxis).normalize();

    const absTurns = Math.abs(twistRad / (Math.PI * 2));
    // How tightly lines pinch into a braided spiral in the middle (0 = straight, 1 = tight braid)
    const braidFactor = THREE.MathUtils.clamp(absTurns / 0.5, 0, 1);
    const braidRadius = THREE.MathUtils.lerp(0.11, 0.036, THREE.MathUtils.clamp((absTurns - 1) / 5, 0, 1));

    const up = new THREE.Vector3(0, 1, 0);
    const prevL = new THREE.Vector3();
    const nextL = new THREE.Vector3();
    const prevR = new THREE.Vector3();
    const nextR = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const mid = new THREE.Vector3();

    const evalPointPair = (t: number, outL: THREE.Vector3, outR: THREE.Vector3): void => {
      const center = new THREE.Vector3().lerpVectors(startMid, endMid, t);
      center.y -= Math.sin(t * Math.PI) * sag;

      if (absTurns < 0.08) {
        // Untwisted clean interpolation from handle eyelets to kite bridle
        outL.lerpVectors(startL, endL, t);
        outR.lerpVectors(startR, endR, t);
        outL.y -= Math.sin(t * Math.PI) * sag;
        outR.y -= Math.sin(t * Math.PI) * sag;
      } else {
        // Smooth S-curve along t so twist begins gently past handles and opens cleanly at bridle
        const u = THREE.MathUtils.clamp((t - 0.14) / 0.78, 0, 1);
        const smoothU = u * u * (3 - 2 * u);
        const phi = twistRad * smoothU;

        // Smooth bell envelope so lines taper naturally from handle width into the braided middle
        const rampIn = THREE.MathUtils.smoothstep(t, 0.04, 0.36);
        const rampOut = THREE.MathUtils.smoothstep(1 - t, 0.02, 0.24);
        const pinchEnv = rampIn * rampOut;
        const linearSep = THREE.MathUtils.lerp(halfSepStart, halfSepEnd, t);
        const halfSep = THREE.MathUtils.lerp(linearSep, braidRadius, braidFactor * pinchEnv);

        const offsetVec = new THREE.Vector3()
          .addScaledVector(uAxis, Math.cos(phi) * halfSep)
          .addScaledVector(vAxis, Math.sin(phi) * halfSep);

        outL.copy(center).sub(offsetVec);
        outR.copy(center).add(offsetVec);
      }

      if (vib > 0) {
        const wave = Math.sin(t * Math.PI * 3 + this.timeAcc * 45) * vib;
        outL.x += wave;
        outR.x -= wave;
      }

      // Keep sagging lines from clipping below terrain surface
      if (t > 0.03 && t < 0.98) {
        const minYL = getTerrainHeight(outL.x, outL.z) + 0.04;
        const minYR = getTerrainHeight(outR.x, outR.z) + 0.04;
        if (outL.y < minYL) outL.y = minYL;
        if (outR.y < minYR) outR.y = minYR;
      }
    };

    for (let i = 0; i < n; i++) {
      const t0 = i / n;
      const t1 = (i + 1) / n;
      const tMid = (t0 + t1) * 0.5;
      evalPointPair(t0, prevL, prevR);
      evalPointPair(t1, nextL, nextR);

      const radius = THREE.MathUtils.lerp(0.0026, 0.0085, tMid) * weightScale;

      // Left segment
      const segL = this.leftLineSegments[i];
      segL.visible = true;
      mid.addVectors(prevL, nextL).multiplyScalar(0.5);
      dir.subVectors(nextL, prevL);
      const lenL = Math.max(0.001, dir.length());
      dir.divideScalar(lenL);
      segL.position.copy(mid);
      segL.quaternion.setFromUnitVectors(up, dir);
      segL.scale.set(radius, lenL, radius);

      // Right segment
      const segR = this.rightLineSegments[i];
      segR.visible = true;
      mid.addVectors(prevR, nextR).multiplyScalar(0.5);
      dir.subVectors(nextR, prevR);
      const lenR = Math.max(0.001, dir.length());
      dir.divideScalar(lenR);
      segR.position.copy(mid);
      segR.quaternion.setFromUnitVectors(up, dir);
      segR.scale.set(radius, lenR, radius);
    }
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public handleResize(): void {
    const parent = this.renderer.domElement.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  public dispose(): void {
    this.renderer.dispose();
  }
}
