import * as THREE from 'three';
import type {
  BoulderSpec,
  ButtressSpec,
  FallenLogSpec,
  GustTunnel,
  LevelId,
  LifeguardTowerSpec,
  RockPillarSpec,
  SignpostSpec,
  TreeHazard,
  Vec3Tuple,
} from '../types';

export const HANDS_ORIGIN: Vec3Tuple = [0, 15.2, 23.4];
export const CAMERA_ORIGIN: Vec3Tuple = [0, 15.65, 24.1];

let activeLevel: LevelId = 'pass';

export function setActiveLevel(level: LevelId): void {
  activeLevel = level;
}

export function getActiveLevel(): LevelId {
  return activeLevel;
}

export function getPilotStart(): Vec3Tuple {
  return [0, getTerrainHeight(0, 23.4), 23.4];
}

export const BEACH_WATER_Y = 1.2;
export const BEACH_PILOT_MIN_Z = -9.6;

/**
 * Shared procedural heightmap used by terrain mesh generation,
 * tree/cliff/boulder/palm/umbrella/beachgoer placement, and 3D pilot/kite/line/bird collision checks.
 */
export function getTerrainHeight(x: number, z: number, levelOverride?: LevelId): number {
  const lvl = levelOverride ?? activeLevel;
  if (lvl === 'summit') {
    // Wide-open alpine summit meadow plateau with gentle panoramic drop-off far away (zero obstacles)
    const dx = x;
    const dz = z - 8.0;
    const dist = Math.hypot(dx, dz);
    let h = 16.5;
    // Subtle rolling summit turf
    h += Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.25;
    // Gentle drop-off well outside the 35m kite & pilot practice area
    if (dist > 44.0) {
      const t = (dist - 44.0) / 48.0;
      h -= Math.pow(t, 1.45) * 14.0;
    }
    return h;
  }

  if (lvl === 'beach') {
    // Exotic Beach: golden sand sloping smoothly down to turquoise surf at z ≈ -8.5 (y = BEACH_WATER_Y = 1.2)
    // Gentle coastline curve so shoreline feels organic
    const shoreZ = -8.5 + Math.sin(x * 0.045) * 1.6 + Math.cos(x * 0.022) * 0.9;
    const dFromShore = z - shoreZ;
    let h: number;
    if (dFromShore >= 0) {
      // Smooth golden beach rising toward upper boardwalk terrace (z ~ 28..40)
      const beachRise = Math.min(2.6, dFromShore * 0.058 + Math.pow(Math.min(1, dFromShore / 38), 1.35) * 0.75);
      const duneRipple =
        Math.sin(x * 0.11 + z * 0.07) * 0.11 * THREE.MathUtils.clamp((dFromShore - 6) / 14, 0, 1);
      h = BEACH_WATER_Y + beachRise + duneRipple;
      // Gentle upper sand berm behind the boardwalk (z > 32)
      if (z > 32) {
        h += Math.min(2.8, (z - 32) * 0.18);
      }
    } else {
      // Shallow wading shelf tapering into turquoise seabed
      const seaDist = -dFromShore;
      h = BEACH_WATER_Y - Math.min(5.2, seaDist * 0.14 + Math.pow(Math.min(1, seaDist / 32), 1.3) * 1.4);
    }
    return h;
  }

  // Mountain Pass: Scenic launch & landing meadow plateau around (0, 23.4) extending forward to z = 16
  const ridgeDistZ = Math.max(0, 16.5 - z);
  const valleyDrop = Math.min(1.0, ridgeDistZ / 20.0);

  // Base floor: 14.0m on launch overlook, dropping smoothly to ~0.5m in deep pass
  let h = 14.0 * (1.0 - valleyDrop) + 0.5 * valleyDrop;

  // Gentle meadow undulation (kept smooth near launch/landing plateau)
  const plateauFlatness = THREE.MathUtils.clamp((19.5 - z) / 5.0, 0.2, 1.0);
  h += Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.42 * (1.0 - valleyDrop * 0.5) * plateauFlatness;

  // V-shaped flanking canyon walls rising under sculpted rock buttresses
  const absX = Math.abs(x);
  const cliffStart = z > 10 ? 20.0 : 18.0;
  if (absX > cliffStart) {
    const t = (absX - cliffStart) / 42.0;
    const cliffRise = Math.pow(t, 1.25) * 18.0;
    const crags =
      Math.sin(z * 0.085 + x * 0.05) * 1.6 +
      Math.cos(z * 0.21 - x * 0.14) * 0.8;
    h += cliffRise + crags * Math.min(1.0, t * 2.0);
  }

  // Far horizon pass saddle rising gently beyond z < -75
  if (z < -75) {
    const backT = (-75 - z) / 55.0;
    h += Math.pow(backT, 1.3) * 22.0;
  }

  return h;
}

/**
 * Computes approximate terrain surface normal via central finite differences.
 */
export function getTerrainNormal(
  x: number,
  z: number,
  out = new THREE.Vector3(),
  levelOverride?: LevelId
): THREE.Vector3 {
  const eps = 0.25;
  const hL = getTerrainHeight(x - eps, z, levelOverride);
  const hR = getTerrainHeight(x + eps, z, levelOverride);
  const hD = getTerrainHeight(x, z - eps, levelOverride);
  const hU = getTerrainHeight(x, z + eps, levelOverride);
  return out.set(hL - hR, 2 * eps, hD - hU).normalize();
}

export const GUST_TUNNELS: GustTunnel[] = [
  {
    id: 0,
    name: 'Canyon Jet Stream',
    center: [0, 26.5, -1.5],
    radius: 5.2,
    length: 28,
    speedBoost: 5.1,
    turbulence: 1.15,
    colorHex: 0x2cb5c4,
  },
  {
    id: 1,
    name: 'West Core Draft',
    center: [-6.5, 22.0, 1.8],
    radius: 4.5,
    length: 24,
    speedBoost: 4.2,
    turbulence: 0.92,
    colorHex: 0x45bd82,
  },
  {
    id: 2,
    name: 'East Core Thermal',
    center: [6.5, 23.5, 1.2],
    radius: 4.6,
    length: 24,
    speedBoost: 4.5,
    turbulence: 0.88,
    colorHex: 0xefa93a,
  },
];

/**
 * Shared rock cliff buttress geometry specs used for both 3D rendering and solid collision.
 */
export const BUTTRESS_SPECS: ButtressSpec[] = [
  { id: 0, x: -24, z: 14, radius: 12, height: 26, rotY: 0.3 },
  { id: 1, x: -26, z: -4, radius: 14, height: 34, rotY: 1.1 },
  { id: 2, x: -25, z: -24, radius: 14, height: 38, rotY: 2.0 },
  { id: 3, x: -29, z: -45, radius: 17, height: 42, rotY: 0.7 },
  { id: 4, x: -25, z: -67, radius: 16, height: 40, rotY: 1.8 },
  { id: 5, x: 24, z: 12, radius: 12, height: 26, rotY: -0.4 },
  { id: 6, x: 26, z: -6, radius: 14, height: 35, rotY: -1.2 },
  { id: 7, x: 25, z: -26, radius: 14, height: 37, rotY: -2.1 },
  { id: 8, x: 29, z: -47, radius: 17, height: 44, rotY: -0.8 },
  { id: 9, x: 26, z: -69, radius: 16, height: 39, rotY: -1.7 },
];

/**
 * Grounded alpine boulders along the Mountain Pass meadow edges, overlook ridge, and corridor.
 * Shared identically between 3D mesh placement and 3D pilot/kite/line collision.
 */
export const BOULDER_SPECS: BoulderSpec[] = [
  { id: 0, x: -8.2, z: 22.8, radiusX: 1.65, radiusY: 1.15, radiusZ: 1.45, rotY: 0.4 },
  { id: 1, x: 8.6, z: 21.4, radiusX: 1.85, radiusY: 1.25, radiusZ: 1.55, rotY: -0.7 },
  { id: 2, x: -11.5, z: 14.2, radiusX: 2.1, radiusY: 1.4, radiusZ: 1.7, rotY: 1.2 },
  { id: 3, x: 11.2, z: 13.5, radiusX: 1.9, radiusY: 1.35, radiusZ: 1.6, rotY: -1.1 },
  { id: 4, x: -6.5, z: 30.5, radiusX: 2.2, radiusY: 1.5, radiusZ: 1.8, rotY: 0.8 },
  { id: 5, x: 7.4, z: 29.8, radiusX: 2.0, radiusY: 1.35, radiusZ: 1.65, rotY: -0.3 },
  // Additional pass corridor & flank boulders
  { id: 6, x: -13.5, z: 20.0, radiusX: 2.05, radiusY: 1.45, radiusZ: 1.75, rotY: 0.55 },
  { id: 7, x: 13.8, z: 19.5, radiusX: 1.95, radiusY: 1.38, radiusZ: 1.7, rotY: -0.9 },
  { id: 8, x: -7.4, z: 9.2, radiusX: 1.75, radiusY: 1.25, radiusZ: 1.5, rotY: 1.6 },
  { id: 9, x: 7.8, z: 8.6, radiusX: 1.8, radiusY: 1.3, radiusZ: 1.55, rotY: -1.45 },
  { id: 10, x: -14.2, z: -0.8, radiusX: 2.4, radiusY: 1.75, radiusZ: 2.0, rotY: 0.25 },
  { id: 11, x: 14.6, z: -1.4, radiusX: 2.35, radiusY: 1.7, radiusZ: 1.95, rotY: -0.6 },
  { id: 12, x: -6.2, z: -13.8, radiusX: 2.15, radiusY: 1.65, radiusZ: 1.85, rotY: 2.1 },
  { id: 13, x: 6.6, z: -14.5, radiusX: 2.25, radiusY: 1.7, radiusZ: 1.9, rotY: -1.9 },
];

/**
 * Summit Practice perimeter & mid-field alpine boulders and taller rock outcrops.
 * Keeps central launch/practice zone (x ∈ [-10, +10], z ∈ [4, 28]) clear for clean launches.
 */
export const SUMMIT_BOULDER_SPECS: BoulderSpec[] = [
  { id: 0, x: -13.2, z: 19.5, radiusX: 1.85, radiusY: 1.35, radiusZ: 1.55, rotY: 0.5 },
  { id: 1, x: 13.6, z: 19.0, radiusX: 1.9, radiusY: 1.4, radiusZ: 1.65, rotY: -0.8 },
  { id: 2, x: -16.8, z: -1.5, radiusX: 2.8, radiusY: 3.2, radiusZ: 2.2, rotY: 0.35 },
  { id: 3, x: 17.2, z: -1.0, radiusX: 2.9, radiusY: 3.4, radiusZ: 2.3, rotY: -0.55 },
  { id: 4, x: -24.5, z: 2.0, radiusX: 2.6, radiusY: 2.4, radiusZ: 2.1, rotY: 1.1 },
  { id: 5, x: 24.8, z: 1.5, radiusX: 2.5, radiusY: 2.3, radiusZ: 2.0, rotY: -1.2 },
  { id: 6, x: -8.5, z: -16.5, radiusX: 2.7, radiusY: 2.85, radiusZ: 2.15, rotY: 0.75 },
  { id: 7, x: 9.0, z: -16.0, radiusX: 2.6, radiusY: 2.7, radiusZ: 2.1, rotY: -0.95 },
  { id: 8, x: -20.5, z: 22.5, radiusX: 2.1, radiusY: 1.6, radiusZ: 1.8, rotY: 1.4 },
  { id: 9, x: 21.0, z: 22.0, radiusX: 2.2, radiusY: 1.65, radiusZ: 1.85, rotY: -1.5 },
];

/**
 * Exotic Beach coastal basalt/sandstone rocks along the shoreline and upper dune flanks.
 */
export const BEACH_ROCK_SPECS: BoulderSpec[] = [
  { id: 0, x: -14.8, z: -5.2, radiusX: 2.2, radiusY: 1.55, radiusZ: 1.85, rotY: 0.4 },
  { id: 1, x: 15.4, z: -4.8, radiusX: 2.35, radiusY: 1.65, radiusZ: 1.9, rotY: -0.6 },
  { id: 2, x: -23.5, z: -3.5, radiusX: 2.8, radiusY: 2.2, radiusZ: 2.3, rotY: 1.1 },
  { id: 3, x: 24.2, z: -3.2, radiusX: 2.7, radiusY: 2.15, radiusZ: 2.25, rotY: -1.0 },
  { id: 4, x: -19.0, z: 17.8, radiusX: 1.95, radiusY: 1.25, radiusZ: 1.6, rotY: 0.85 },
  { id: 5, x: 19.6, z: 17.2, radiusX: 2.05, radiusY: 1.3, radiusZ: 1.65, rotY: -0.95 },
  { id: 6, x: -29.0, z: 6.5, radiusX: 2.6, radiusY: 2.05, radiusZ: 2.1, rotY: 0.3 },
  { id: 7, x: 29.5, z: 6.0, radiusX: 2.55, radiusY: 2.0, radiusZ: 2.15, rotY: -0.4 },
];

/**
 * Mountain Pass jagged rock pillars / alpine spires placed along the canyon corridor.
 */
export const ROCK_PILLAR_SPECS: RockPillarSpec[] = [
  { id: 0, x: -13.6, z: 7.8, baseRadius: 1.95, topRadius: 0.72, height: 7.4, rotY: 0.4 },
  { id: 1, x: 14.0, z: 7.2, baseRadius: 2.05, topRadius: 0.78, height: 7.8, rotY: -0.65 },
  { id: 2, x: -11.8, z: -7.2, baseRadius: 2.2, topRadius: 0.85, height: 9.2, rotY: 1.15 },
  { id: 3, x: 12.4, z: -8.0, baseRadius: 2.15, topRadius: 0.82, height: 8.8, rotY: -1.2 },
  { id: 4, x: -16.8, z: -18.5, baseRadius: 2.6, topRadius: 1.0, height: 11.4, rotY: 0.75 },
  { id: 5, x: 17.2, z: -19.2, baseRadius: 2.55, topRadius: 0.95, height: 11.0, rotY: -0.85 },
  { id: 6, x: -8.8, z: -26.5, baseRadius: 2.1, topRadius: 0.78, height: 9.6, rotY: 2.0 },
  { id: 7, x: 9.4, z: -27.2, baseRadius: 2.15, topRadius: 0.80, height: 9.9, rotY: -1.8 },
  // Center-corridor downwind alpine spires (clear of launch pad, framing the power zone)
  { id: 8, x: -5.4, z: -1.8, baseRadius: 1.55, topRadius: 0.58, height: 8.2, rotY: 0.9 },
  { id: 9, x: 5.8, z: -4.2, baseRadius: 1.60, topRadius: 0.62, height: 8.6, rotY: -1.1 },
];

/**
 * Mountain Pass fallen timber logs across meadow wings & pass floor.
 */
export const PASS_LOG_SPECS: FallenLogSpec[] = [
  { id: 0, x: -9.6, z: 17.5, length: 5.2, radius: 0.44, rotY: 0.42 },
  { id: 1, x: 10.0, z: 16.8, length: 5.0, radius: 0.42, rotY: -0.52 },
  { id: 2, x: -11.2, z: 2.2, length: 6.0, radius: 0.52, rotY: 1.05 },
  { id: 3, x: 11.6, z: 1.6, length: 5.8, radius: 0.50, rotY: -0.95 },
  { id: 4, x: -7.8, z: -16.5, length: 6.4, radius: 0.54, rotY: 0.35 },
  { id: 5, x: 8.2, z: -17.2, length: 6.2, radius: 0.52, rotY: -0.40 },
];

/**
 * Exotic Beach bleached driftwood logs resting along the tideline & sandy dunes.
 */
export const BEACH_DRIFTWOOD_SPECS: FallenLogSpec[] = [
  { id: 0, x: -10.8, z: -3.2, length: 4.8, radius: 0.38, rotY: 0.28, isDriftwood: true },
  { id: 1, x: 11.4, z: -3.6, length: 5.1, radius: 0.40, rotY: -0.35, isDriftwood: true },
  { id: 2, x: -18.5, z: 3.5, length: 5.4, radius: 0.42, rotY: 0.75, isDriftwood: true },
  { id: 3, x: 18.8, z: 3.0, length: 5.2, radius: 0.40, rotY: -0.68, isDriftwood: true },
  { id: 4, x: -5.4, z: -4.8, length: 4.2, radius: 0.34, rotY: 0.15, isDriftwood: true },
];

/**
 * Summit Practice wooden alpine trail signposts / markers around the mid-field perimeter.
 */
export const SIGNPOST_SPECS: SignpostSpec[] = [
  { id: 0, x: -11.8, z: 11.5, height: 3.25, rotY: 0.45 },
  { id: 1, x: 12.2, z: 11.0, height: 3.25, rotY: -0.55 },
  { id: 2, x: -14.8, z: 2.2, height: 3.4, rotY: 0.85 },
  { id: 3, x: 15.2, z: 1.8, height: 3.4, rotY: -0.9 },
  { id: 4, x: -9.8, z: -8.2, height: 3.3, rotY: 0.25 },
  { id: 5, x: 10.2, z: -7.8, height: 3.3, rotY: -0.3 },
];

/**
 * Exotic Beach wooden stilt lifeguard towers with deck & peaked roof.
 */
export const LIFEGUARD_TOWER_SPECS: LifeguardTowerSpec[] = [
  { id: 0, x: -15.6, z: 10.8, rotY: 0.28, scale: 1.0 },
  { id: 1, x: 16.2, z: 5.2, rotY: -0.34, scale: 1.04 },
];

export function getCliffCragScale(localX: number, localZ: number): number {
  return 1.0 + 0.16 * Math.sin(localX * 0.4 + localZ * 0.35);
}

export interface CliffHit {
  hit: boolean;
  penetration: number;
  clearance: number;
  normal: THREE.Vector3;
  buttressId: number;
}

export interface BoulderHit {
  hit: boolean;
  penetration: number;
  clearance: number;
  normal: THREE.Vector3;
  boulderId: number;
}

const _tmpNormal = new THREE.Vector3();

function sampleSingleCliff(b: ButtressSpec, point: THREE.Vector3, radius: number): CliffHit {
  const by = getTerrainHeight(b.x, b.z, 'pass') - 3.0;
  const dx = point.x - b.x;
  const dy = point.y - by;
  const dz = point.z - b.z;

  const maxExtent = b.radius * 1.25 + radius + 3.0;
  if (Math.abs(dx) > maxExtent || Math.abs(dz) > maxExtent) {
    return { hit: false, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0), buttressId: -1 };
  }

  // Inverse of Three.js Y-rotation (mesh.rotation.y = b.rotY): rotate by -b.rotY
  const cosR = Math.cos(b.rotY);
  const sinR = Math.sin(b.rotY);
  const lx = dx * cosR - dz * sinR;
  const lz = dx * sinR + dz * cosR;
  const ly = dy;

  const ry = b.height * 0.72;
  const nx = lx / b.radius;
  const ny = ly / ry;
  const nz = lz / b.radius;
  const normDist = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (normDist < 1e-4) {
    return {
      hit: true,
      penetration: b.radius,
      clearance: 0,
      normal: new THREE.Vector3(b.x < 0 ? 1 : -1, 0.3, 0).normalize(),
      buttressId: b.id,
    };
  }

  const sx = (nx / normDist) * b.radius;
  const sz = (nz / normDist) * b.radius;
  const surfScale = getCliffCragScale(sx, sz) * 0.94;
  const surfRadiusWorld = Math.sqrt(
    (sx * surfScale) ** 2 + ((ny / normDist) * ry) ** 2 + (sz * surfScale) ** 2
  );
  const pointDistWorld = Math.sqrt(lx * lx + ly * ly + lz * lz);
  const signedDist = pointDistWorld - surfRadiusWorld;
  const clearance = signedDist - radius;

  if (clearance < 0) {
    const gLx = lx / (b.radius * b.radius);
    const gLy = ly / (ry * ry);
    const gLz = lz / (b.radius * b.radius);
    // Forward Three.js Y-rotation (+b.rotY) back to world space
    const normal = new THREE.Vector3(gLx * cosR + gLz * sinR, gLy, -gLx * sinR + gLz * cosR).normalize();
    return {
      hit: true,
      penetration: -clearance,
      clearance,
      normal,
      buttressId: b.id,
    };
  }

  return { hit: false, penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0), buttressId: -1 };
}

/**
 * Tests a sphere (point, radius) against all rock cliff buttresses using their exact
 * rotated, crag-displaced ellipsoidal volume matching PassWorld.ts.
 */
export function sampleCliffCollision(point: THREE.Vector3, radius: number): CliffHit {
  if (activeLevel !== 'pass') {
    return { hit: false, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0), buttressId: -1 };
  }
  let bestHit = false;
  let maxPen = 0;
  let minClearance = Infinity;
  let bestId = -1;
  const bestNormal = new THREE.Vector3(0, 1, 0);

  for (const b of BUTTRESS_SPECS) {
    const res = sampleSingleCliff(b, point, radius);
    if (res.clearance < minClearance) minClearance = res.clearance;
    if (res.hit && res.penetration > maxPen) {
      maxPen = res.penetration;
      bestHit = true;
      bestId = res.buttressId;
      bestNormal.copy(res.normal);
    }
  }

  return {
    hit: bestHit,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
    buttressId: bestId,
  };
}

export function getActiveBoulders(levelOverride?: LevelId): BoulderSpec[] {
  const lvl = levelOverride ?? activeLevel;
  if (lvl === 'summit') return SUMMIT_BOULDER_SPECS;
  if (lvl === 'beach') return BEACH_ROCK_SPECS;
  return BOULDER_SPECS;
}

export function getActiveLogs(levelOverride?: LevelId): FallenLogSpec[] {
  const lvl = levelOverride ?? activeLevel;
  if (lvl === 'pass') return PASS_LOG_SPECS;
  if (lvl === 'beach') return BEACH_DRIFTWOOD_SPECS;
  return [];
}

function sampleSingleBoulder(b: BoulderSpec, point: THREE.Vector3, radius: number, levelOverride?: LevelId): BoulderHit {
  const lvl = levelOverride ?? activeLevel;
  const by = getTerrainHeight(b.x, b.z, lvl) + b.radiusY * 0.35;
  const dx = point.x - b.x;
  const dy = point.y - by;
  const dz = point.z - b.z;
  const maxR = Math.max(b.radiusX, b.radiusY, b.radiusZ) + radius + 1.0;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || Math.abs(dy) > maxR) {
    return { hit: false, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0), boulderId: -1 };
  }

  // Inverse of Three.js Y-rotation (mesh.rotation.y = b.rotY): rotate by -b.rotY
  const cosR = Math.cos(b.rotY);
  const sinR = Math.sin(b.rotY);
  const lx = dx * cosR - dz * sinR;
  const lz = dx * sinR + dz * cosR;
  const ly = dy;

  const nx = lx / b.radiusX;
  const ny = ly / b.radiusY;
  const nz = lz / b.radiusZ;
  const normDist = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (normDist < 1e-4) {
    return { hit: true, penetration: b.radiusX, clearance: 0, normal: new THREE.Vector3(0, 1, 0), boulderId: b.id };
  }

  const surfX = (nx / normDist) * b.radiusX * 0.94;
  const surfY = (ny / normDist) * b.radiusY * 0.94;
  const surfZ = (nz / normDist) * b.radiusZ * 0.94;
  const surfDist = Math.sqrt(surfX * surfX + surfY * surfY + surfZ * surfZ);
  const ptDist = Math.sqrt(lx * lx + ly * ly + lz * lz);
  const clearance = ptDist - surfDist - radius;

  if (clearance < 0) {
    const gLx = lx / (b.radiusX * b.radiusX);
    const gLy = ly / (b.radiusY * b.radiusY);
    const gLz = lz / (b.radiusZ * b.radiusZ);
    // Forward Three.js Y-rotation (+b.rotY) back to world space
    const normal = new THREE.Vector3(gLx * cosR + gLz * sinR, gLy, -gLx * sinR + gLz * cosR).normalize();
    return {
      hit: true,
      penetration: -clearance,
      clearance,
      normal,
      boulderId: b.id,
    };
  }

  return { hit: false, penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0), boulderId: -1 };
}

/**
 * Tests a sphere (point, radius) against all grounded boulders / rock outcrops on the active level.
 */
export function sampleBoulderCollision(point: THREE.Vector3, radius: number): BoulderHit {
  const boulders = getActiveBoulders();
  let bestHit = false;
  let maxPen = 0;
  let minClearance = Infinity;
  let bestId = -1;
  const bestNormal = new THREE.Vector3(0, 1, 0);

  for (const b of boulders) {
    const res = sampleSingleBoulder(b, point, radius, activeLevel);
    if (res.clearance < minClearance) minClearance = res.clearance;
    if (res.hit && res.penetration > maxPen) {
      maxPen = res.penetration;
      bestHit = true;
      bestId = res.boulderId;
      bestNormal.copy(res.normal);
    }
  }

  return {
    hit: bestHit,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
    boulderId: bestId,
  };
}

function createTreeHazards(): TreeHazard[] {
  // Every pine tree in Mountain Pass — all have true 3D trunk + multi-tier canopy collision!
  const coords: Array<[number, number, number]> = [
    // Near overlook reference pines: closest canopy edge is ~6.0m–6.2m from HANDS_ORIGIN [0, 15.2, 23.4]
    [-5.6, 18.0, 0.68],
    [5.8, 18.0, 0.70],
    // Mid-range & pass-flank pine hazards
    [-16.5, 11.5, 1.05],
    [-19.5, 3.0, 1.18],
    [-15.5, -5.0, 1.0],
    [-21.0, -14.0, 1.25],
    [-14.5, -22.0, 0.95],
    [-24.0, 14.0, 1.1],
    [16.5, 10.5, 1.08],
    [20.0, 2.5, 1.22],
    [15.8, -6.5, 0.98],
    [21.5, -15.5, 1.2],
    [14.2, -23.5, 1.05],
    [24.5, 15.0, 1.15],
    [-10.5, -10.5, 0.92],
    [11.0, -11.5, 0.94],
    [-12.0, -28.0, 1.15],
    [12.5, -29.0, 1.12],
    [-26.0, -25.0, 1.3],
    [26.0, -24.0, 1.3],
    [-18.0, 21.0, 0.95],
    [18.5, 20.5, 0.98],
    // Additional pass-corridor & ledge pines for richer flight-corridor slalom
    [-9.8, 12.2, 0.86],
    [10.2, 11.6, 0.88],
    [-12.6, 4.2, 0.96],
    [13.0, 3.6, 0.95],
    [-8.6, -2.8, 0.88],
    [9.0, -3.4, 0.90],
    [-13.8, -14.8, 1.08],
    [14.0, -15.6, 1.05],
    [-7.6, -20.5, 0.94],
    [8.0, -21.5, 0.96],
    [-16.5, -32.0, 1.18],
    [16.8, -33.5, 1.15],
    [-22.2, 6.8, 1.14],
    [22.6, 6.2, 1.16],
    // Deep valley pines (all collidable in 3D!)
    [-6.0, -34.0, 1.1],
    [7.0, -38.0, 1.2],
    [-14.0, -44.0, 1.3],
    [15.0, -48.0, 1.25],
    [-4.0, -52.0, 1.15],
    [9.0, -58.0, 1.35],
    [-11.0, -64.0, 1.2],
    [3.0, -68.0, 1.4],
    [-18.0, -56.0, 1.3],
    [19.0, -59.0, 1.3],
  ];

  return coords.map(([x, z, scale], id) => {
    const y = getTerrainHeight(x, z, 'pass') - 0.15;
    const height = 7.8 * scale;
    const canopyRadius = 2.25 * scale;
    return {
      id,
      position: [x, y, z],
      canopyCenter: [x, y + height * 0.56, z],
      canopyRadius,
      height,
      scale,
    };
  });
}

function createSummitTreeHazards(): TreeHazard[] {
  // Stunted alpine mountain pines framing the Summit Practice perimeter & mid-field wings
  // Keeps central launch zone (x ∈ [-10, +10], z ∈ [4, 28]) wide open for clean launches
  const coords: Array<[number, number, number]> = [
    [-15.5, 15.8, 0.66],
    [16.0, 15.2, 0.68],
    [-21.2, 6.2, 0.78],
    [21.6, 5.6, 0.80],
    [-18.2, -5.2, 0.74],
    [18.8, -4.8, 0.76],
    [-12.2, -12.4, 0.70],
    [12.6, -11.8, 0.72],
    [-25.4, 14.2, 0.84],
    [25.6, 13.6, 0.86],
    [-23.2, -13.8, 0.82],
    [23.8, -13.4, 0.84],
  ];

  return coords.map(([x, z, scale], id) => {
    const y = getTerrainHeight(x, z, 'summit') - 0.14;
    const height = 7.8 * scale;
    const canopyRadius = 2.25 * scale;
    return {
      id,
      position: [x, y, z],
      canopyCenter: [x, y + height * 0.56, z],
      canopyRadius,
      height,
      scale,
    };
  });
}

export const TREE_HAZARDS: TreeHazard[] = createTreeHazards();
export const SUMMIT_TREE_HAZARDS: TreeHazard[] = createSummitTreeHazards();

export function getActiveTrees(levelOverride?: LevelId): TreeHazard[] {
  const lvl = levelOverride ?? activeLevel;
  if (lvl === 'summit') return SUMMIT_TREE_HAZARDS;
  if (lvl === 'pass') return TREE_HAZARDS;
  return [];
}

export interface TreeHit {
  hit: boolean;
  hitPart: 'trunk' | 'canopy' | 'none';
  treeId: number;
  penetration: number;
  clearance: number;
  normal: THREE.Vector3;
}

export type ObstacleKind =
  | 'tree'
  | 'boulder'
  | 'cliff'
  | 'pillar'
  | 'log'
  | 'signpost'
  | 'palm'
  | 'umbrella'
  | 'tower'
  | 'beachgoer';

export interface ObstacleHit {
  hit: boolean;
  kind: ObstacleKind | 'none';
  id: number;
  hitPart: 'trunk' | 'canopy' | 'rock' | 'person' | 'none';
  penetration: number;
  clearance: number;
  normal: THREE.Vector3;
}

// ============================================================================
// EXOTIC BEACH: Palm Trees, Beach Umbrellas, Walking Beachgoers & Shoreline
// ============================================================================

export interface PalmSpec {
  id: number;
  x: number;
  z: number;
  y: number;
  scale: number;
  rotY: number;
  crownCenter: Vec3Tuple;
  canopyRadius: number;
}

export interface UmbrellaSpec {
  id: number;
  x: number;
  z: number;
  y: number;
  scale: number;
  rotY: number;
  stripeColorHex: number;
  towelColorHex: number;
}

export interface BeachgoerSpec {
  id: number;
  startX: number;
  endX: number;
  baseZ: number;
  zWaveAmp: number;
  speed: number;
  initialPhase: number;
  shirtColorHex: number;
  shortsColorHex: number;
  scale: number;
}

export interface BeachgoerState {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facingYaw: number;
  walkPhase: number;
  dir: 1 | -1;
  radius: number;
  height: number;
  scale: number;
}

export function getBeachShoreZ(x: number): number {
  return -8.5 + Math.sin(x * 0.045) * 1.6 + Math.cos(x * 0.022) * 0.9;
}

export function isOverBeachWater(x: number, z: number): boolean {
  return activeLevel === 'beach' && getTerrainHeight(x, z, 'beach') <= BEACH_WATER_Y + 0.03;
}

function getPalmLocalTrunkCenter(t: number): [number, number, number] {
  // Matches build_palm_tree() exported with export_yup=True: (X, Z, -Y)
  const lx = Math.sin(t * Math.PI * 0.65) * 1.15;
  const ly = t * 7.2;
  const lz = -Math.sin(t * Math.PI * 0.35) * 0.25;
  return [lx, ly, lz];
}

function palmLocalToWorld(palm: { x: number; y: number; z: number; scale: number; rotY: number }, lx: number, ly: number, lz: number): Vec3Tuple {
  const cosR = Math.cos(palm.rotY);
  const sinR = Math.sin(palm.rotY);
  const wx = palm.x + (lx * cosR + lz * sinR) * palm.scale;
  const wy = palm.y + ly * palm.scale;
  const wz = palm.z + (-lx * sinR + lz * cosR) * palm.scale;
  return [wx, wy, wz];
}

function createPalmSpecs(): PalmSpec[] {
  // Stylized tropical palms flanking the upper beach promenade, mid-beach dunes & shoreline wings
  // Keeps central launch corridor x ∈ [-8, +8], z ∈ [15, 26] clear for unobstructed ocean sightline
  const raw: Array<[number, number, number, number]> = [
    // Flanking foreground / mid-beach palms (within flying & line-snagging range!)
    [-11.8, 17.5, 0.96, 0.55],
    [12.2, 16.8, 1.02, 2.55],
    [-15.6, 8.2, 1.08, -0.35],
    [15.4, 7.6, 1.05, 3.45],
    [-19.8, 1.8, 1.12, 0.25],
    [19.5, 2.2, 1.10, 2.85],
    // Additional mid-beach & shoreline palms for wider coastal flight corridor
    [-9.8, 13.2, 0.90, 1.15],
    [10.2, 12.8, 0.94, 3.85],
    [-13.4, 2.6, 1.02, -0.75],
    [13.8, 2.0, 1.00, 2.15],
    [-17.8, 20.6, 1.06, 0.40],
    [18.2, 20.0, 1.08, 3.25],
    [-23.6, 5.4, 1.14, 1.55],
    [24.0, 4.8, 1.12, 4.25],
    [-31.8, 10.2, 1.20, -0.2],
    [32.2, 9.6, 1.18, 2.9],
    // Boardwalk / upper beach promenade grove
    [-21.5, 24.5, 1.15, 0.9],
    [-13.5, 27.2, 1.04, 1.35],
    [-6.8, 31.3, 0.98, -0.8],
    [7.2, 31.5, 1.02, 2.1],
    [14.2, 27.0, 1.08, 3.9],
    [22.0, 24.0, 1.16, 4.6],
    // Outer coastal flanks
    [-26.5, 13.5, 1.18, 0.1],
    [26.2, 13.0, 1.14, 3.1],
    [-25.0, -2.5, 1.06, -0.5],
    [25.5, -2.0, 1.08, 2.65],
    [-29.5, 20.5, 1.22, 1.7],
    [29.8, 20.0, 1.20, 4.9],
  ];

  return raw.map(([x, z, scale, rotY], id) => {
    const y = getTerrainHeight(x, z, 'beach') - 0.12;
    const crownCenter = palmLocalToWorld({ x, y, z, scale, rotY }, 1.0247, 7.08, -0.2228);
    return {
      id,
      x,
      z,
      y,
      scale,
      rotY,
      crownCenter,
      canopyRadius: 3.15 * scale,
    };
  });
}

export const PALM_SPECS: PalmSpec[] = createPalmSpecs();

function createUmbrellaSpecs(): UmbrellaSpec[] {
  const raw: Array<[number, number, number, number, number, number]> = [
    [-9.2, 11.8, 1.0, 0.35, 0xe0553e, 0x2ba8b5],
    [9.6, 11.2, 1.0, -0.55, 0x249aa8, 0xf2b84b],
    [-16.2, 15.8, 1.05, 0.85, 0xe89b2d, 0x3b9e78],
    [16.5, 15.2, 1.02, -0.95, 0xd64d64, 0x2a8fb8],
    [-13.0, 3.8, 0.96, 0.2, 0x2e9c7a, 0xe86c4a],
    [13.4, 3.4, 0.98, -0.3, 0xdf583c, 0x3da8b8],
    [-22.2, 7.5, 1.04, 0.65, 0xe6a132, 0x2c899e],
    // Additional shoreline & wider-wing umbrellas
    [-6.6, 6.2, 0.96, 0.45, 0x2a94b0, 0xef8f4a],
    [6.9, 5.8, 0.98, -0.4, 0xe3624c, 0x45b08c],
    [-11.4, -1.2, 0.95, 0.15, 0xeda634, 0x2e7fa3],
    [11.8, -1.6, 0.97, -0.25, 0xd94e76, 0xf0c24d],
    [-19.4, 11.6, 1.02, 0.72, 0x329c78, 0xe86a4c],
    [19.8, 11.0, 1.04, -0.68, 0xdf5a3d, 0x2ba4b3],
    [22.6, 7.2, 1.03, -0.5, 0x2996a8, 0xf2b84b],
    [-26.0, 16.5, 1.05, 0.9, 0xe89c2e, 0x3a947a],
  ];
  return raw.map(([x, z, scale, rotY, stripeColorHex, towelColorHex], id) => ({
    id,
    x,
    z,
    y: getTerrainHeight(x, z, 'beach') - 0.04,
    scale,
    rotY,
    stripeColorHex,
    towelColorHex,
  }));
}

export const UMBRELLA_SPECS: UmbrellaSpec[] = createUmbrellaSpecs();

export const BEACHGOER_SPECS: BeachgoerSpec[] = [
  // Shoreline strollers
  { id: 0, startX: -22, endX: 20, baseZ: -4.2, zWaveAmp: 0.7, speed: 1.35, initialPhase: 0.18, shirtColorHex: 0xef6c57, shortsColorHex: 0x2d5f7d, scale: 1.0 },
  { id: 1, startX: -18, endX: 24, baseZ: -2.6, zWaveAmp: 0.6, speed: 1.18, initialPhase: 0.64, shirtColorHex: 0x32a8b8, shortsColorHex: 0xd9a85c, scale: 0.96 },
  { id: 2, startX: -26, endX: 14, baseZ: -5.5, zWaveAmp: 0.5, speed: 1.48, initialPhase: 0.42, shirtColorHex: 0xf2c14e, shortsColorHex: 0x2c6e63, scale: 1.03 },
  { id: 3, startX: -12, endX: 26, baseZ: -1.2, zWaveAmp: 0.8, speed: 1.25, initialPhase: 0.82, shirtColorHex: 0xe67e96, shortsColorHex: 0x3a5a78, scale: 0.95 },
  // Mid-beach & boardwalk strollers
  { id: 4, startX: -24, endX: 24, baseZ: 28.4, zWaveAmp: 0.3, speed: 1.42, initialPhase: 0.12, shirtColorHex: 0x4db38a, shortsColorHex: 0x3b4d63, scale: 1.02 },
  { id: 5, startX: -20, endX: 22, baseZ: 29.5, zWaveAmp: 0.25, speed: 1.28, initialPhase: 0.58, shirtColorHex: 0xf08c4b, shortsColorHex: 0x2b5d70, scale: 0.98 },
  { id: 6, startX: -14, endX: -5.5, baseZ: 14.5, zWaveAmp: 0.9, speed: 1.05, initialPhase: 0.35, shirtColorHex: 0x628cd4, shortsColorHex: 0xe2c78a, scale: 0.97 },
  { id: 7, startX: 5.8, endX: 15.0, baseZ: 14.2, zWaveAmp: 0.85, speed: 1.12, initialPhase: 0.72, shirtColorHex: 0x9b6bc7, shortsColorHex: 0x385e73, scale: 1.01 },
  // Additional lively coastal walkers across wider shoreline & mid-sand
  { id: 8, startX: -28, endX: -8, baseZ: 1.2, zWaveAmp: 0.75, speed: 1.22, initialPhase: 0.28, shirtColorHex: 0xe87b4a, shortsColorHex: 0x305872, scale: 0.99 },
  { id: 9, startX: 8, endX: 28, baseZ: 1.6, zWaveAmp: 0.75, speed: 1.30, initialPhase: 0.70, shirtColorHex: 0x38b39c, shortsColorHex: 0xdba960, scale: 1.01 },
  { id: 10, startX: -24, endX: -11, baseZ: 8.8, zWaveAmp: 0.65, speed: 1.08, initialPhase: 0.50, shirtColorHex: 0xf2b544, shortsColorHex: 0x3d4e66, scale: 0.96 },
  { id: 11, startX: 11, endX: 25, baseZ: 8.4, zWaveAmp: 0.65, speed: 1.15, initialPhase: 0.24, shirtColorHex: 0xd96682, shortsColorHex: 0x2f6a64, scale: 1.02 },
  { id: 12, startX: -28, endX: 18, baseZ: -6.1, zWaveAmp: 0.45, speed: 1.38, initialPhase: 0.88, shirtColorHex: 0x5c9be0, shortsColorHex: 0xe0c184, scale: 1.00 },
  { id: 13, startX: -16, endX: 26, baseZ: 22.8, zWaveAmp: 0.5, speed: 1.20, initialPhase: 0.14, shirtColorHex: 0x86c462, shortsColorHex: 0x384d62, scale: 0.98 },
];

export const BEACHGOER_STATES: BeachgoerState[] = BEACHGOER_SPECS.map((spec) => {
  const x = THREE.MathUtils.lerp(spec.startX, spec.endX, spec.initialPhase);
  const z = spec.baseZ + Math.sin(x * 0.15 + spec.id) * spec.zWaveAmp;
  const dir: 1 | -1 = spec.id % 2 === 0 ? 1 : -1;
  return {
    id: spec.id,
    x,
    y: getTerrainHeight(x, z, 'beach'),
    z,
    vx: dir * spec.speed,
    vz: 0,
    facingYaw: dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
    walkPhase: spec.id * 1.4,
    dir,
    radius: 0.40 * spec.scale,
    height: 1.84 * spec.scale,
    scale: spec.scale,
  };
});

export function resetBeachgoers(): void {
  for (let i = 0; i < BEACHGOER_SPECS.length; i++) {
    const spec = BEACHGOER_SPECS[i];
    const st = BEACHGOER_STATES[i];
    const x = THREE.MathUtils.lerp(spec.startX, spec.endX, spec.initialPhase);
    const z = spec.baseZ + Math.sin(x * 0.15 + spec.id) * spec.zWaveAmp;
    st.x = x;
    st.z = z;
    st.y = getTerrainHeight(x, z, 'beach');
    st.dir = spec.id % 2 === 0 ? 1 : -1;
    st.vx = st.dir * spec.speed;
    st.vz = 0;
    st.facingYaw = st.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    st.walkPhase = spec.id * 1.4;
  }
}

export function updateBeachgoers(dt: number): void {
  if (activeLevel !== 'beach') return;
  for (let i = 0; i < BEACHGOER_SPECS.length; i++) {
    const spec = BEACHGOER_SPECS[i];
    const st = BEACHGOER_STATES[i];
    const prevX = st.x;
    const prevZ = st.z;

    st.x += st.dir * spec.speed * dt;
    if (st.x >= spec.endX) {
      st.x = spec.endX;
      st.dir = -1;
    } else if (st.x <= spec.startX) {
      st.x = spec.startX;
      st.dir = 1;
    }
    st.z = spec.baseZ + Math.sin(st.x * 0.15 + spec.id) * spec.zWaveAmp;
    st.y = getTerrainHeight(st.x, st.z, 'beach');

    const invDt = dt > 1e-4 ? 1 / dt : 60;
    st.vx = (st.x - prevX) * invDt;
    st.vz = (st.z - prevZ) * invDt;
    if (Math.hypot(st.vx, st.vz) > 0.05) {
      st.facingYaw = Math.atan2(st.vx, st.vz);
    }
    st.walkPhase += dt * spec.speed * 4.4;
  }
}

function sampleSinglePalm(palm: PalmSpec, point: THREE.Vector3, radius: number): TreeHit {
  const s = palm.scale;
  const dx0 = point.x - palm.x;
  const dz0 = point.z - palm.z;
  const maxR = 4.6 * s + radius + 2.5;
  if (Math.abs(dx0) > maxR || Math.abs(dz0) > maxR || point.y < palm.y - radius || point.y > palm.y + 8.6 * s + radius) {
    return { hit: false, hitPart: 'none', treeId: -1, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }

  let bestHit = false;
  let hitPart: 'trunk' | 'canopy' | 'none' = 'none';
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);

  // 1. Curved palm trunk exact collision (sample t from height along curved spine)
  const trunkH = 7.2 * s;
  const tRaw = (point.y - palm.y) / Math.max(0.1, trunkH);
  const tClamped = THREE.MathUtils.clamp(tRaw, 0, 1);
  const [lx, ly, lz] = getPalmLocalTrunkCenter(tClamped);
  const [cx, cy, cz] = palmLocalToWorld(palm, lx, ly, lz);
  const dtx = point.x - cx;
  const dty = point.y - cy;
  const dtz = point.z - cz;
  const trunkDist = Math.sqrt(dtx * dtx + dty * dty + dtz * dtz);
  const trunkR = THREE.MathUtils.lerp(0.35, 0.16, tClamped) * s;
  const trunkClear = trunkDist - (trunkR + radius);
  if (trunkClear < minClearance) minClearance = trunkClear;
  if (trunkClear < 0 && -trunkClear > maxPen) {
    maxPen = -trunkClear;
    bestHit = true;
    hitPart = 'trunk';
    bestNormal.set(dtx, dty, dtz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(1, 0, 0);
    else bestNormal.normalize();
  }

  // 2. Crown & arching palm frond canopy (oblate ellipsoid around crownCenter)
  const ccx = palm.crownCenter[0];
  const ccy = palm.crownCenter[1] - 0.12 * s;
  const ccz = palm.crownCenter[2];
  const rx = 3.18 * s;
  const ry = 1.25 * s;
  const dcX = point.x - ccx;
  const dcY = point.y - ccy;
  const dcZ = point.z - ccz;
  const nx = dcX / rx;
  const ny = dcY / ry;
  const nz = dcZ / rx;
  const normDist = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (normDist > 1e-4) {
    const sx = (nx / normDist) * rx;
    const sy = (ny / normDist) * ry;
    const sz = (nz / normDist) * rx;
    const surfDist = Math.sqrt(sx * sx + sy * sy + sz * sz);
    const ptDist = Math.sqrt(dcX * dcX + dcY * dcY + dcZ * dcZ);
    const canopyClear = ptDist - surfDist - radius;
    if (canopyClear < minClearance) minClearance = canopyClear;
    if (canopyClear < 0 && -canopyClear > maxPen) {
      maxPen = -canopyClear;
      bestHit = true;
      hitPart = 'canopy';
      bestNormal.set(dcX / (rx * rx), dcY / (ry * ry), dcZ / (rx * rx));
      if (bestNormal.lengthSq() < 1e-5) bestNormal.set(0, 1, 0);
      else bestNormal.normalize();
    }
  } else {
    maxPen = ry + radius;
    bestHit = true;
    hitPart = 'canopy';
    minClearance = -maxPen;
    bestNormal.set(0, 1, 0);
  }

  return {
    hit: bestHit,
    hitPart,
    treeId: bestHit ? palm.id : -1,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
  };
}

export function samplePalmCollision(point: THREE.Vector3, radius: number): TreeHit {
  if (activeLevel !== 'beach') {
    return { hit: false, hitPart: 'none', treeId: -1, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let bestHit = false;
  let hitPart: 'trunk' | 'canopy' | 'none' = 'none';
  let bestId = -1;
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);

  for (const palm of PALM_SPECS) {
    const res = sampleSinglePalm(palm, point, radius);
    if (res.clearance < minClearance) minClearance = res.clearance;
    if (res.hit && res.penetration > maxPen) {
      maxPen = res.penetration;
      bestHit = true;
      hitPart = res.hitPart;
      bestId = res.treeId;
      bestNormal.copy(res.normal);
    }
  }

  return {
    hit: bestHit,
    hitPart,
    treeId: bestId,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
  };
}

function sampleSingleUmbrella(u: UmbrellaSpec, point: THREE.Vector3, radius: number): ObstacleHit {
  const s = u.scale;
  const dx = point.x - u.x;
  const dz = point.z - u.z;
  const maxR = 1.65 * s + radius + 1.5;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < u.y - radius || point.y > u.y + 2.65 * s + radius) {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }

  let bestHit = false;
  let hitPart: 'trunk' | 'canopy' | 'none' = 'none';
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  const horizDist = Math.hypot(dx, dz);

  // 1. Wooden pole (y = u.y .. u.y + 2.45*s, r = 0.08*s)
  const clampedY = THREE.MathUtils.clamp(point.y, u.y, u.y + 2.45 * s);
  const dyP = point.y - clampedY;
  const poleDist = Math.sqrt(dx * dx + dyP * dyP + dz * dz);
  const poleClear = poleDist - (0.09 * s + radius);
  if (poleClear < minClearance) minClearance = poleClear;
  if (poleClear < 0 && -poleClear > maxPen) {
    maxPen = -poleClear;
    bestHit = true;
    hitPart = 'trunk';
    bestNormal.set(dx, dyP, dz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(1, 0, 0);
    else bestNormal.normalize();
  }

  // 2. Scalloped dome canopy (y = u.y + 1.90*s .. u.y + 2.50*s, r = 1.48*s tapering toward apex)
  const botY = u.y + 1.88 * s;
  const topY = u.y + 2.50 * s;
  if (point.y >= botY - radius && point.y <= topY + radius) {
    const yIn = THREE.MathUtils.clamp(point.y, botY, topY);
    const frac = (yIn - botY) / Math.max(0.01, topY - botY);
    const coneR = 1.48 * s * (1.0 - frac * 0.82);
    const radialOver = horizDist - coneR;
    const vertOver = Math.max(botY - point.y, point.y - topY);
    const distToCanopy =
      radialOver > 0 && vertOver > 0
        ? Math.sqrt(radialOver * radialOver + vertOver * vertOver)
        : Math.max(radialOver, vertOver);
    const canClear = distToCanopy - radius;
    if (canClear < minClearance) minClearance = canClear;
    if (canClear < 0 && -canClear > maxPen) {
      maxPen = -canClear;
      bestHit = true;
      hitPart = 'canopy';
      if (horizDist > 1e-4) {
        bestNormal.set(dx / horizDist, 0.55, dz / horizDist).normalize();
      } else {
        bestNormal.set(0, 1, 0);
      }
    }
  }

  return {
    hit: bestHit,
    kind: bestHit ? 'umbrella' : 'none',
    id: bestHit ? u.id : -1,
    hitPart,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
  };
}

export function sampleUmbrellaCollision(point: THREE.Vector3, radius: number): ObstacleHit {
  if (activeLevel !== 'beach') {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best: ObstacleHit = { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const u of UMBRELLA_SPECS) {
    const res = sampleSingleUmbrella(u, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}

function sampleSingleBeachgoer(p: BeachgoerState, point: THREE.Vector3, radius: number): ObstacleHit {
  const dx = point.x - p.x;
  const dz = point.z - p.z;
  const maxR = p.radius + radius + 1.2;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < p.y - radius || point.y > p.y + p.height + radius) {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }

  // Vertical capsule from feet (y + radius) to head (y + height - radius)
  const capBot = p.y + p.radius;
  const capTop = p.y + p.height - p.radius;
  const clampedY = THREE.MathUtils.clamp(point.y, capBot, capTop);
  const dy = point.y - clampedY;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const clearance = dist - (p.radius + radius);
  if (clearance < 0) {
    const normal = new THREE.Vector3(dx, dy * 0.4, dz);
    if (normal.lengthSq() < 1e-5) normal.set(1, 0, 0);
    else normal.normalize();
    return {
      hit: true,
      kind: 'beachgoer',
      id: p.id,
      hitPart: 'person',
      penetration: -clearance,
      clearance,
      normal,
    };
  }
  return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0) };
}

export function sampleBeachgoerCollision(point: THREE.Vector3, radius: number): ObstacleHit {
  if (activeLevel !== 'beach') {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best: ObstacleHit = { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const p of BEACHGOER_STATES) {
    const res = sampleSingleBeachgoer(p, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}

// Foliage tier definitions matching pine_tree.glb (centerRelY, halfH, bottomR)
const PINE_TIERS: Array<[number, number, number]> = [
  [2.6, 1.45, 2.25],
  [4.1, 1.30, 1.85],
  [5.5, 1.15, 1.42],
  [6.8, 0.95, 0.92],
];

function sampleSingleTree(tree: TreeHazard, point: THREE.Vector3, radius: number): TreeHit {
  const tx = tree.position[0];
  const ty = tree.position[1];
  const tz = tree.position[2];
  const s = tree.scale;

  const dx = point.x - tx;
  const dz = point.z - tz;
  const horizDistSq = dx * dx + dz * dz;
  const maxR = 2.4 * s + radius + 3.0;
  if (horizDistSq > maxR * maxR || point.y < ty - radius || point.y > ty + 8.0 * s + radius) {
    return { hit: false, hitPart: 'none', treeId: -1, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }

  let bestHit = false;
  let hitPart: 'trunk' | 'canopy' | 'none' = 'none';
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);
  const horizDist = Math.sqrt(horizDistSq);

  // 1. Solid tapered trunk core (y = ty .. ty + 6.0 * s, r = 0.34*s at base tapering to 0.16*s)
  const trunkTop = ty + 6.0 * s;
  const clampedY = THREE.MathUtils.clamp(point.y, ty, trunkTop);
  const trunkFrac = (clampedY - ty) / Math.max(0.01, trunkTop - ty);
  const dyT = point.y - clampedY;
  const trunkDist = Math.sqrt(horizDistSq + dyT * dyT);
  const trunkR = THREE.MathUtils.lerp(0.34, 0.16, trunkFrac) * s;
  const trunkClearance = trunkDist - (trunkR + radius);
  if (trunkClearance < minClearance) minClearance = trunkClearance;
  if (trunkClearance < 0 && -trunkClearance > maxPen) {
    maxPen = -trunkClearance;
    bestHit = true;
    hitPart = 'trunk';
    bestNormal.set(dx, dyT, dz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(1, 0, 0);
    else bestNormal.normalize();
  }

  // 2. Foliage cone tiers with exact interior & exterior signed distance
  for (const [tierCenterRel, tierHalfHRel, tierBaseRRel] of PINE_TIERS) {
    const centerY = ty + tierCenterRel * s;
    const halfH = tierHalfHRel * s;
    const botY = centerY - halfH;
    const topY = centerY + halfH;
    if (point.y < botY - radius || point.y > topY + radius) continue;

    const yInCone = THREE.MathUtils.clamp(point.y, botY, topY);
    const frac = (yInCone - botY) / Math.max(0.01, topY - botY);
    const coneR = tierBaseRRel * s * (1.0 - frac * 0.88);
    const radialOver = horizDist - coneR;
    const vertOver = Math.max(botY - point.y, point.y - topY);
    const distToCone =
      radialOver > 0 && vertOver > 0
        ? Math.sqrt(radialOver * radialOver + vertOver * vertOver)
        : Math.max(radialOver, vertOver);

    const clearance = distToCone - radius;
    if (clearance < minClearance) minClearance = clearance;
    if (clearance < 0) {
      const pen = -clearance;
      if (pen > maxPen) {
        maxPen = pen;
        bestHit = true;
        hitPart = 'canopy';
        // Outward cone normal (sloped slightly upward along the cone slant)
        const slopeY = (tierBaseRRel * 0.88) / Math.max(0.1, 2 * tierHalfHRel);
        if (horizDist > 1e-4) {
          bestNormal.set(dx / horizDist, slopeY * 0.65, dz / horizDist).normalize();
        } else {
          bestNormal.set(0, 1, 0);
        }
      }
    }
  }

  return {
    hit: bestHit,
    hitPart,
    treeId: bestHit ? tree.id : -1,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
  };
}

/**
 * Tests a sphere (point, radius) against every tree's solid trunk capsule AND
 * 4 stacked conical foliage tiers matching pine_tree.glb (Mountain Pass & Summit Practice).
 */
export function sampleTreeCollision(point: THREE.Vector3, radius: number): TreeHit {
  const trees = getActiveTrees();
  if (trees.length === 0) {
    return { hit: false, hitPart: 'none', treeId: -1, penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let bestHit = false;
  let hitPart: 'trunk' | 'canopy' | 'none' = 'none';
  let bestTreeId = -1;
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);

  for (const tree of trees) {
    const res = sampleSingleTree(tree, point, radius);
    if (res.clearance < minClearance) minClearance = res.clearance;
    if (res.hit && res.penetration > maxPen) {
      maxPen = res.penetration;
      bestHit = true;
      hitPart = res.hitPart;
      bestTreeId = res.treeId;
      bestNormal.copy(res.normal);
    }
  }

  return {
    hit: bestHit,
    hitPart,
    treeId: bestTreeId,
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
  };
}

function sampleSinglePillar(p: RockPillarSpec, point: THREE.Vector3, radius: number): ObstacleHit {
  const baseY = getTerrainHeight(p.x, p.z, 'pass') - 0.6;
  const topY = baseY + p.height;
  const dx = point.x - p.x;
  const dz = point.z - p.z;
  const maxR = p.baseRadius * 1.18 + radius + 1.5;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < baseY - radius || point.y > topY + radius) {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }

  const clampedY = THREE.MathUtils.clamp(point.y, baseY, topY);
  const frac = (clampedY - baseY) / Math.max(0.1, p.height);
  const cragMul = 1.0 + 0.08 * Math.sin(frac * Math.PI * 3.0 + p.rotY);
  const coneR = THREE.MathUtils.lerp(p.baseRadius, p.topRadius, frac) * cragMul;
  const horizDist = Math.hypot(dx, dz);
  const radialOver = horizDist - coneR;
  const vertOver = Math.max(baseY - point.y, point.y - topY);
  const distToSpire =
    radialOver > 0 && vertOver > 0
      ? Math.sqrt(radialOver * radialOver + vertOver * vertOver)
      : Math.max(radialOver, vertOver);
  const clearance = distToSpire - radius;

  if (clearance < 0) {
    const normal = new THREE.Vector3(0, 1, 0);
    if (point.y > topY - 0.25 && horizDist < coneR * 0.9) {
      normal.set(0, 1, 0);
    } else if (horizDist > 1e-4) {
      const slopeY = (p.baseRadius - p.topRadius) / Math.max(0.5, p.height);
      normal.set(dx / horizDist, slopeY * 0.6, dz / horizDist).normalize();
    }
    return {
      hit: true,
      kind: 'pillar',
      id: p.id,
      hitPart: 'rock',
      penetration: -clearance,
      clearance,
      normal,
    };
  }
  return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0) };
}

export function sampleRockPillarCollision(point: THREE.Vector3, radius: number): ObstacleHit {
  if (activeLevel !== 'pass') {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best: ObstacleHit = { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const p of ROCK_PILLAR_SPECS) {
    const res = sampleSinglePillar(p, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}

function sampleSingleLog(log: FallenLogSpec, point: THREE.Vector3, radius: number, levelOverride?: LevelId): ObstacleHit {
  const lvl = levelOverride ?? activeLevel;
  const halfLen = log.length * 0.5;
  const maxExt = halfLen + log.radius + radius + 1.0;
  const dx = point.x - log.x;
  const dz = point.z - log.z;
  if (Math.abs(dx) > maxExt || Math.abs(dz) > maxExt) {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }

  // Log lies along local X axis rotated by rotY in world XZ plane
  const cosR = Math.cos(log.rotY);
  const sinR = Math.sin(log.rotY);
  const axX = cosR;
  const axZ = -sinR;
  const proj = THREE.MathUtils.clamp(dx * axX + dz * axZ, -halfLen, halfLen);
  const cx = log.x + axX * proj;
  const cz = log.z + axZ * proj;
  const cy = getTerrainHeight(cx, cz, lvl) + log.radius * 0.68;

  const rx = point.x - cx;
  const ry = point.y - cy;
  const rz = point.z - cz;
  const dist = Math.sqrt(rx * rx + ry * ry + rz * rz);
  const clearance = dist - (log.radius + radius);

  if (clearance < 0) {
    const normal = new THREE.Vector3(rx, ry, rz);
    if (normal.lengthSq() < 1e-5) normal.set(0, 1, 0);
    else normal.normalize();
    return {
      hit: true,
      kind: 'log',
      id: log.id,
      hitPart: 'trunk',
      penetration: -clearance,
      clearance,
      normal,
    };
  }
  return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance, normal: new THREE.Vector3(0, 1, 0) };
}

export function sampleFallenLogCollision(point: THREE.Vector3, radius: number): ObstacleHit {
  const logs = getActiveLogs();
  if (logs.length === 0) {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best: ObstacleHit = { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const log of logs) {
    const res = sampleSingleLog(log, point, radius, activeLevel);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}

function sampleSingleSignpost(sp: SignpostSpec, point: THREE.Vector3, radius: number): ObstacleHit {
  const baseY = getTerrainHeight(sp.x, sp.z, 'summit') - 0.05;
  const topY = baseY + sp.height;
  const dx = point.x - sp.x;
  const dz = point.z - sp.z;
  const maxR = 1.35 + radius + 1.0;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < baseY - radius || point.y > topY + 0.4 + radius) {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }

  let bestHit = false;
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormal = new THREE.Vector3(0, 1, 0);

  // 1. Stone cairn base (sphere/cylinder at base, r = 0.58, h = 0.55)
  const cairnY = baseY + 0.24;
  const dcY = point.y - cairnY;
  const cairnDist = Math.sqrt(dx * dx + dcY * dcY + dz * dz);
  const cairnClear = cairnDist - (0.56 + radius);
  if (cairnClear < minClearance) minClearance = cairnClear;
  if (cairnClear < 0 && -cairnClear > maxPen) {
    maxPen = -cairnClear;
    bestHit = true;
    bestNormal.set(dx, dcY, dz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(0, 1, 0);
    else bestNormal.normalize();
  }

  // 2. Solid vertical timber post (r = 0.14, y = baseY .. topY)
  const clampedY = THREE.MathUtils.clamp(point.y, baseY, topY);
  const dyP = point.y - clampedY;
  const postDist = Math.sqrt(dx * dx + dyP * dyP + dz * dz);
  const postClear = postDist - (0.14 + radius);
  if (postClear < minClearance) minClearance = postClear;
  if (postClear < 0 && -postClear > maxPen) {
    maxPen = -postClear;
    bestHit = true;
    bestNormal.set(dx, dyP, dz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(1, 0, 0);
    else bestNormal.normalize();
  }

  // 3. Directional wooden sign boards near top (oriented horizontal bar at y = topY - 0.52, halfLen = 0.82)
  const signY = topY - 0.52;
  const cosR = Math.cos(sp.rotY);
  const sinR = Math.sin(sp.rotY);
  const proj = THREE.MathUtils.clamp(dx * cosR - dz * sinR, -0.82, 0.82);
  const sx = sp.x + cosR * proj;
  const sz = sp.z - sinR * proj;
  const dsx = point.x - sx;
  const dsy = point.y - signY;
  const dsz = point.z - sz;
  const signDist = Math.sqrt(dsx * dsx + dsy * dsy + dsz * dsz);
  const signClear = signDist - (0.26 + radius);
  if (signClear < minClearance) minClearance = signClear;
  if (signClear < 0 && -signClear > maxPen) {
    maxPen = -signClear;
    bestHit = true;
    bestNormal.set(dsx, dsy, dsz);
    if (bestNormal.lengthSq() < 1e-5) bestNormal.set(0, 1, 0);
    else bestNormal.normalize();
  }

  return {
    hit: bestHit,
    kind: bestHit ? 'signpost' : 'none',
    id: bestHit ? sp.id : -1,
    hitPart: bestHit ? 'trunk' : 'none',
    penetration: maxPen,
    clearance: minClearance,
    normal: bestNormal,
  };
}

export function sampleSignpostCollision(point: THREE.Vector3, radius: number): ObstacleHit {
  if (activeLevel !== 'summit') {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best: ObstacleHit = { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const sp of SIGNPOST_SPECS) {
    const res = sampleSingleSignpost(sp, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}

function sampleSingleTower(t: LifeguardTowerSpec, point: THREE.Vector3, radius: number): ObstacleHit {
  const s = t.scale;
  const baseY = getTerrainHeight(t.x, t.z, 'beach') - 0.1;
  const dx = point.x - t.x;
  const dz = point.z - t.z;
  const maxR = 2.6 * s + radius + 1.5;
  if (Math.abs(dx) > maxR || Math.abs(dz) > maxR || point.y < baseY - radius || point.y > baseY + 6.2 * s + radius) {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }

  // Transform point into tower local space (inverse rotY)
  const cosR = Math.cos(t.rotY);
  const sinR = Math.sin(t.rotY);
  const lx = dx * cosR - dz * sinR;
  const lz = dx * sinR + dz * cosR;
  const ly = point.y - baseY;

  let bestHit = false;
  let maxPen = 0;
  let minClearance = Infinity;
  const bestNormalLocal = new THREE.Vector3(0, 1, 0);

  const testBox = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): void => {
    const qx = Math.abs(lx - cx) - hx;
    const qy = Math.abs(ly - cy) - hy;
    const qz = Math.abs(lz - cz) - hz;
    const outX = Math.max(qx, 0);
    const outY = Math.max(qy, 0);
    const outZ = Math.max(qz, 0);
    const dist =
      outX > 0 || outY > 0 || outZ > 0
        ? Math.sqrt(outX * outX + outY * outY + outZ * outZ)
        : Math.max(qx, qy, qz);
    const clearance = dist - radius;
    if (clearance < minClearance) minClearance = clearance;
    if (clearance < 0 && -clearance > maxPen) {
      maxPen = -clearance;
      bestHit = true;
      if (outX > 0 || outY > 0 || outZ > 0) {
        bestNormalLocal.set(
          Math.sign(lx - cx) * outX,
          Math.sign(ly - cy) * outY,
          Math.sign(lz - cz) * outZ
        ).normalize();
      } else {
        if (qx >= qy && qx >= qz) bestNormalLocal.set(Math.sign(lx - cx) || 1, 0, 0);
        else if (qy >= qx && qy >= qz) bestNormalLocal.set(0, Math.sign(ly - cy) || 1, 0);
        else bestNormalLocal.set(0, 0, Math.sign(lz - cz) || 1);
      }
    }
  };

  // 1. Stilt base footprint (0..2.7m) — solid 4-post support frame
  testBox(0, 1.35 * s, 0, 1.45 * s, 1.35 * s, 1.45 * s);
  // 2. Deck & lifeguard cabin (2.7..5.05m)
  testBox(0, 3.88 * s, 0, 1.65 * s, 1.18 * s, 1.65 * s);
  // 3. Peaked roof canopy (5.05..5.95m)
  testBox(0, 5.45 * s, 0, 1.85 * s, 0.48 * s, 1.85 * s);

  if (bestHit) {
    const normal = new THREE.Vector3(
      bestNormalLocal.x * cosR + bestNormalLocal.z * sinR,
      bestNormalLocal.y,
      -bestNormalLocal.x * sinR + bestNormalLocal.z * cosR
    ).normalize();
    return {
      hit: true,
      kind: 'tower',
      id: t.id,
      hitPart: 'trunk',
      penetration: maxPen,
      clearance: minClearance,
      normal,
    };
  }
  return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: minClearance, normal: new THREE.Vector3(0, 1, 0) };
}

export function sampleLifeguardTowerCollision(point: THREE.Vector3, radius: number): ObstacleHit {
  if (activeLevel !== 'beach') {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  let best: ObstacleHit = { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  for (const t of LIFEGUARD_TOWER_SPECS) {
    const res = sampleSingleTower(t, point, radius);
    if (res.clearance < best.clearance) best.clearance = res.clearance;
    if (res.hit && (!best.hit || res.penetration > best.penetration)) {
      best = res;
    }
  }
  return best;
}

export function getObstacleCenter(
  kind: ObstacleKind,
  id: number,
  atY: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  if (kind === 'tree') {
    const t = getActiveTrees()[id];
    if (t) return out.set(t.position[0], atY, t.position[2]);
  } else if (kind === 'boulder') {
    const b = getActiveBoulders()[id];
    if (b) return out.set(b.x, getTerrainHeight(b.x, b.z, activeLevel) + b.radiusY * 0.35, b.z);
  } else if (kind === 'cliff') {
    const c = BUTTRESS_SPECS[id];
    if (c) return out.set(c.x, atY, c.z);
  } else if (kind === 'pillar') {
    const p = ROCK_PILLAR_SPECS[id];
    if (p) return out.set(p.x, atY, p.z);
  } else if (kind === 'log') {
    const l = getActiveLogs()[id];
    if (l) return out.set(l.x, getTerrainHeight(l.x, l.z, activeLevel) + l.radius * 0.68, l.z);
  } else if (kind === 'signpost') {
    const sp = SIGNPOST_SPECS[id];
    if (sp) return out.set(sp.x, atY, sp.z);
  } else if (kind === 'tower') {
    const t = LIFEGUARD_TOWER_SPECS[id];
    if (t) return out.set(t.x, atY, t.z);
  } else if (kind === 'palm') {
    const p = PALM_SPECS[id];
    if (p) {
      const tClamped = THREE.MathUtils.clamp((atY - p.y) / Math.max(0.1, 7.2 * p.scale), 0, 1);
      const [lx, ly, lz] = getPalmLocalTrunkCenter(tClamped);
      const [wx, , wz] = palmLocalToWorld(p, lx, ly, lz);
      return out.set(wx, atY, wz);
    }
  } else if (kind === 'umbrella') {
    const u = UMBRELLA_SPECS[id];
    if (u) return out.set(u.x, atY, u.z);
  } else if (kind === 'beachgoer') {
    const bg = BEACHGOER_STATES[id];
    if (bg) return out.set(bg.x, atY, bg.z);
  }
  return out.set(0, atY, 0);
}

export function getObstacleWrapRadius(kind: ObstacleKind, id: number, atY: number): number {
  if (kind === 'tree') {
    const t = getActiveTrees()[id];
    if (!t) return 0.5;
    const relY = (atY - t.position[1]) / Math.max(0.1, t.scale);
    if (relY < 1.3) return 0.36 * t.scale;
    const frac = THREE.MathUtils.clamp((relY - 1.15) / 6.6, 0, 1);
    return THREE.MathUtils.lerp(1.45, 0.45, frac) * t.scale;
  }
  if (kind === 'palm') {
    const p = PALM_SPECS[id];
    if (!p) return 0.5;
    const relY = (atY - p.y) / Math.max(0.1, p.scale);
    return relY > 5.7 ? 2.15 * p.scale : 0.32 * p.scale;
  }
  if (kind === 'umbrella') {
    const u = UMBRELLA_SPECS[id];
    if (!u) return 0.4;
    const relY = (atY - u.y) / Math.max(0.1, u.scale);
    return relY > 1.8 ? 1.25 * u.scale : 0.14 * u.scale;
  }
  if (kind === 'signpost') {
    return 0.35;
  }
  if (kind === 'tower') {
    const t = LIFEGUARD_TOWER_SPECS[id];
    return t ? 1.75 * t.scale : 1.75;
  }
  if (kind === 'pillar') {
    const p = ROCK_PILLAR_SPECS[id];
    if (!p) return 1.5;
    const baseY = getTerrainHeight(p.x, p.z, 'pass') - 0.6;
    const frac = THREE.MathUtils.clamp((atY - baseY) / Math.max(0.1, p.height), 0, 1);
    return THREE.MathUtils.lerp(p.baseRadius, p.topRadius, frac);
  }
  if (kind === 'log') {
    const l = getActiveLogs()[id];
    return l ? l.radius * 1.2 : 0.5;
  }
  if (kind === 'beachgoer') {
    const bg = BEACHGOER_STATES[id];
    return bg ? bg.radius : 0.4;
  }
  if (kind === 'boulder') {
    const b = getActiveBoulders()[id];
    return b ? (b.radiusX + b.radiusZ) * 0.5 : 1.5;
  }
  const c = BUTTRESS_SPECS[id];
  return c ? c.radius * 0.85 : 8.0;
}

export function sampleSingleObstacleCollision(
  kind: ObstacleKind,
  id: number,
  point: THREE.Vector3,
  radius: number
): ObstacleHit {
  if (kind === 'tree') {
    const tree = getActiveTrees()[id];
    if (!tree) {
      return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    const r = sampleSingleTree(tree, point, radius);
    return {
      hit: r.hit,
      kind: r.hit ? 'tree' : 'none',
      id: r.treeId,
      hitPart: r.hitPart,
      penetration: r.penetration,
      clearance: r.clearance,
      normal: r.normal,
    };
  }
  if (kind === 'boulder') {
    const boulder = getActiveBoulders()[id];
    if (!boulder) {
      return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    const r = sampleSingleBoulder(boulder, point, radius, activeLevel);
    return {
      hit: r.hit,
      kind: r.hit ? 'boulder' : 'none',
      id: r.boulderId,
      hitPart: r.hit ? 'rock' : 'none',
      penetration: r.penetration,
      clearance: r.clearance,
      normal: r.normal,
    };
  }
  if (kind === 'log') {
    const log = getActiveLogs()[id];
    if (!log) {
      return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleLog(log, point, radius, activeLevel);
  }
  if (kind === 'signpost') {
    const sp = SIGNPOST_SPECS[id];
    if (!sp || activeLevel !== 'summit') {
      return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleSignpost(sp, point, radius);
  }
  if (kind === 'pillar') {
    const p = ROCK_PILLAR_SPECS[id];
    if (!p || activeLevel !== 'pass') {
      return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSinglePillar(p, point, radius);
  }
  if (kind === 'tower') {
    const t = LIFEGUARD_TOWER_SPECS[id];
    if (!t || activeLevel !== 'beach') {
      return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleTower(t, point, radius);
  }
  if (kind === 'palm') {
    const palm = PALM_SPECS[id];
    if (!palm || activeLevel !== 'beach') {
      return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    const r = sampleSinglePalm(palm, point, radius);
    return {
      hit: r.hit,
      kind: r.hit ? 'palm' : 'none',
      id: r.treeId,
      hitPart: r.hitPart,
      penetration: r.penetration,
      clearance: r.clearance,
      normal: r.normal,
    };
  }
  if (kind === 'umbrella') {
    const u = UMBRELLA_SPECS[id];
    if (!u || activeLevel !== 'beach') {
      return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleUmbrella(u, point, radius);
  }
  if (kind === 'beachgoer') {
    const bg = BEACHGOER_STATES[id];
    if (!bg || activeLevel !== 'beach') {
      return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
    }
    return sampleSingleBeachgoer(bg, point, radius);
  }
  if (activeLevel !== 'pass') {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  const cliff = BUTTRESS_SPECS[id];
  if (!cliff) {
    return { hit: false, kind: 'none', id: -1, hitPart: 'none', penetration: 0, clearance: Infinity, normal: new THREE.Vector3(0, 1, 0) };
  }
  const r = sampleSingleCliff(cliff, point, radius);
  return {
    hit: r.hit,
    kind: r.hit ? 'cliff' : 'none',
    id: r.buttressId,
    hitPart: r.hit ? 'rock' : 'none',
    penetration: r.penetration,
    clearance: r.clearance,
    normal: r.normal,
  };
}

function mergeObstacleHit(best: ObstacleHit, cand: ObstacleHit): ObstacleHit {
  if (cand.hit && (!best.hit || cand.penetration > best.penetration)) {
    return { ...cand, clearance: Math.min(best.clearance, cand.clearance) };
  }
  if (cand.clearance < best.clearance) {
    best.clearance = cand.clearance;
  }
  return best;
}

export function sampleAnyObstacleCollision(point: THREE.Vector3, radius: number): ObstacleHit {
  let best: ObstacleHit = {
    hit: false,
    kind: 'none',
    id: -1,
    hitPart: 'none',
    penetration: 0,
    clearance: Infinity,
    normal: new THREE.Vector3(0, 1, 0),
  };

  if (activeLevel === 'summit') {
    const th = sampleTreeCollision(point, radius);
    best = mergeObstacleHit(best, {
      hit: th.hit,
      kind: th.hit ? 'tree' : 'none',
      id: th.treeId,
      hitPart: th.hitPart,
      penetration: th.penetration,
      clearance: th.clearance,
      normal: th.normal,
    });
    const bh = sampleBoulderCollision(point, radius);
    best = mergeObstacleHit(best, {
      hit: bh.hit,
      kind: bh.hit ? 'boulder' : 'none',
      id: bh.boulderId,
      hitPart: bh.hit ? 'rock' : 'none',
      penetration: bh.penetration,
      clearance: bh.clearance,
      normal: bh.normal,
    });
    best = mergeObstacleHit(best, sampleSignpostCollision(point, radius));
    return best;
  }

  if (activeLevel === 'beach') {
    const ph = samplePalmCollision(point, radius);
    best = mergeObstacleHit(best, {
      hit: ph.hit,
      kind: ph.hit ? 'palm' : 'none',
      id: ph.treeId,
      hitPart: ph.hitPart,
      penetration: ph.penetration,
      clearance: ph.clearance,
      normal: ph.normal,
    });
    best = mergeObstacleHit(best, sampleUmbrellaCollision(point, radius));
    best = mergeObstacleHit(best, sampleLifeguardTowerCollision(point, radius));
    const rh = sampleBoulderCollision(point, radius);
    best = mergeObstacleHit(best, {
      hit: rh.hit,
      kind: rh.hit ? 'boulder' : 'none',
      id: rh.boulderId,
      hitPart: rh.hit ? 'rock' : 'none',
      penetration: rh.penetration,
      clearance: rh.clearance,
      normal: rh.normal,
    });
    best = mergeObstacleHit(best, sampleFallenLogCollision(point, radius));
    best = mergeObstacleHit(best, sampleBeachgoerCollision(point, radius));
    return best;
  }

  // Mountain Pass
  const th = sampleTreeCollision(point, radius);
  best = mergeObstacleHit(best, {
    hit: th.hit,
    kind: th.hit ? 'tree' : 'none',
    id: th.treeId,
    hitPart: th.hitPart,
    penetration: th.penetration,
    clearance: th.clearance,
    normal: th.normal,
  });
  const bh = sampleBoulderCollision(point, radius);
  best = mergeObstacleHit(best, {
    hit: bh.hit,
    kind: bh.hit ? 'boulder' : 'none',
    id: bh.boulderId,
    hitPart: bh.hit ? 'rock' : 'none',
    penetration: bh.penetration,
    clearance: bh.clearance,
    normal: bh.normal,
  });
  best = mergeObstacleHit(best, sampleRockPillarCollision(point, radius));
  best = mergeObstacleHit(best, sampleFallenLogCollision(point, radius));
  const ch = sampleCliffCollision(point, radius);
  best = mergeObstacleHit(best, {
    hit: ch.hit,
    kind: ch.hit ? 'cliff' : 'none',
    id: ch.buttressId,
    hitPart: ch.hit ? 'rock' : 'none',
    penetration: ch.penetration,
    clearance: ch.clearance,
    normal: ch.normal,
  });

  return best;
}

export const PILOT_START: Vec3Tuple = [0, getTerrainHeight(0, 23.4, 'pass'), 23.4];

export const PILOT_BOUNDS = {
  minX: -32.0,
  maxX: 32.0,
  minZ: -32.0,
  maxZ: 42.0,
};

const BEACH_PILOT_MAX_Z = 29.6;
const SUMMIT_PLATEAU_CENTER_Z = 8.0;
const SUMMIT_PLATEAU_MAX_R = 39.5;

/**
 * Resolves 3D pilot capsule (feet, torso, head) against level boundaries and all 3D obstacles
 * across Summit Practice, Mountain Pass, and Exotic Beach with smooth tangent sliding.
 */
export function resolvePilotCollision(
  pilotPos: THREE.Vector3,
  pilotVel: THREE.Vector3,
  radius = 0.65
): void {
  const maxZBound = activeLevel === 'beach' ? BEACH_PILOT_MAX_Z : PILOT_BOUNDS.maxZ;
  if (pilotPos.x < PILOT_BOUNDS.minX) {
    pilotPos.x = PILOT_BOUNDS.minX;
    if (pilotVel.x < 0) pilotVel.x = 0;
  } else if (pilotPos.x > PILOT_BOUNDS.maxX) {
    pilotPos.x = PILOT_BOUNDS.maxX;
    if (pilotVel.x > 0) pilotVel.x = 0;
  }
  const minZ = activeLevel === 'beach' ? Math.max(BEACH_PILOT_MIN_Z, getBeachShoreZ(pilotPos.x) - 1.45) : PILOT_BOUNDS.minZ;
  if (pilotPos.z < minZ) {
    pilotPos.z = minZ;
    if (pilotVel.z < 0) pilotVel.z = 0;
  } else if (pilotPos.z > maxZBound) {
    pilotPos.z = maxZBound;
    if (pilotVel.z > 0) pilotVel.z = 0;
  }

  if (activeLevel === 'summit') {
    const sdx = pilotPos.x;
    const sdz = pilotPos.z - SUMMIT_PLATEAU_CENTER_Z;
    const sDist = Math.hypot(sdx, sdz);
    if (sDist > SUMMIT_PLATEAU_MAX_R && sDist > 1e-4) {
      const ux = sdx / sDist;
      const uz = sdz / sDist;
      pilotPos.x = ux * SUMMIT_PLATEAU_MAX_R;
      pilotPos.z = SUMMIT_PLATEAU_CENTER_Z + uz * SUMMIT_PLATEAU_MAX_R;
      const vn = pilotVel.x * ux + pilotVel.z * uz;
      if (vn > 0) {
        pilotVel.x -= vn * ux;
        pilotVel.z -= vn * uz;
      }
    }
  }

  pilotPos.y = getTerrainHeight(pilotPos.x, pilotPos.z);

  const sampleHeights = [0.42, 1.0, 1.55];
  const samplePt = new THREE.Vector3();

  const pushOut = (nx: number, nz: number, amount: number): void => {
    const len = Math.hypot(nx, nz);
    if (len < 1e-4) return;
    const ux = nx / len;
    const uz = nz / len;
    pilotPos.x += ux * amount;
    pilotPos.z += uz * amount;
    const vn = pilotVel.x * ux + pilotVel.z * uz;
    if (vn < 0) {
      pilotVel.x -= vn * ux;
      pilotVel.z -= vn * uz;
    }
    pilotPos.y = getTerrainHeight(pilotPos.x, pilotPos.z);
  };

  for (let iter = 0; iter < 6; iter++) {
    let anyHit = false;

    if (activeLevel === 'summit') {
      for (const hOff of sampleHeights) {
        samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);

        for (const tree of SUMMIT_TREE_HAZARDS) {
          const treeHit = sampleSingleTree(tree, samplePt, radius);
          if (treeHit.hit) {
            pushOut(treeHit.normal.x, treeHit.normal.z, treeHit.penetration + 0.005);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const boulder of SUMMIT_BOULDER_SPECS) {
          const boulderHit = sampleSingleBoulder(boulder, samplePt, radius, 'summit');
          if (boulderHit.hit) {
            pushOut(boulderHit.normal.x, boulderHit.normal.z, boulderHit.penetration + 0.006);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const sp of SIGNPOST_SPECS) {
          const spHit = sampleSingleSignpost(sp, samplePt, radius);
          if (spHit.hit) {
            pushOut(spHit.normal.x, spHit.normal.z, spHit.penetration + 0.006);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
      }
    } else if (activeLevel === 'pass') {
      for (const hOff of sampleHeights) {
        samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);

        for (const tree of TREE_HAZARDS) {
          const treeHit = sampleSingleTree(tree, samplePt, radius);
          if (treeHit.hit) {
            pushOut(treeHit.normal.x, treeHit.normal.z, treeHit.penetration + 0.005);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const boulder of BOULDER_SPECS) {
          const boulderHit = sampleSingleBoulder(boulder, samplePt, radius, 'pass');
          if (boulderHit.hit) {
            pushOut(boulderHit.normal.x, boulderHit.normal.z, boulderHit.penetration + 0.006);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const pillar of ROCK_PILLAR_SPECS) {
          const pHit = sampleSinglePillar(pillar, samplePt, radius);
          if (pHit.hit) {
            pushOut(pHit.normal.x, pHit.normal.z, pHit.penetration + 0.006);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const log of PASS_LOG_SPECS) {
          const lHit = sampleSingleLog(log, samplePt, radius, 'pass');
          if (lHit.hit) {
            pushOut(lHit.normal.x, lHit.normal.z, lHit.penetration + 0.006);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const cliff of BUTTRESS_SPECS) {
          const cliffHit = sampleSingleCliff(cliff, samplePt, radius);
          if (cliffHit.hit) {
            pushOut(cliffHit.normal.x, cliffHit.normal.z, cliffHit.penetration + 0.008);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
      }
    } else if (activeLevel === 'beach') {
      for (const hOff of sampleHeights) {
        samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);

        for (const palm of PALM_SPECS) {
          const palmHit = sampleSinglePalm(palm, samplePt, radius);
          if (palmHit.hit) {
            pushOut(palmHit.normal.x, palmHit.normal.z, palmHit.penetration + 0.006);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const u of UMBRELLA_SPECS) {
          const uHit = sampleSingleUmbrella(u, samplePt, radius);
          if (uHit.hit) {
            pushOut(uHit.normal.x, uHit.normal.z, uHit.penetration + 0.006);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const tower of LIFEGUARD_TOWER_SPECS) {
          const tHit = sampleSingleTower(tower, samplePt, radius);
          if (tHit.hit) {
            pushOut(tHit.normal.x, tHit.normal.z, tHit.penetration + 0.008);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const rock of BEACH_ROCK_SPECS) {
          const rHit = sampleSingleBoulder(rock, samplePt, radius, 'beach');
          if (rHit.hit) {
            pushOut(rHit.normal.x, rHit.normal.z, rHit.penetration + 0.006);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const dw of BEACH_DRIFTWOOD_SPECS) {
          const dHit = sampleSingleLog(dw, samplePt, radius, 'beach');
          if (dHit.hit) {
            pushOut(dHit.normal.x, dHit.normal.z, dHit.penetration + 0.006);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }

        for (const bg of BEACHGOER_STATES) {
          const bgHit = sampleSingleBeachgoer(bg, samplePt, radius);
          if (bgHit.hit) {
            pushOut(bgHit.normal.x, bgHit.normal.z, bgHit.penetration + 0.008);
            samplePt.set(pilotPos.x, pilotPos.y + hOff, pilotPos.z);
            anyHit = true;
          }
        }
      }
    }

    // Prevent climbing sheer canyon walls (terrain slope steeper than ~48 deg) with smooth slide
    const tNorm = getTerrainNormal(pilotPos.x, pilotPos.z, _tmpNormal);
    if (tNorm.y < 0.66) {
      pushOut(tNorm.x, tNorm.z, (0.66 - tNorm.y) * 0.42);
      anyHit = true;
    }

    if (!anyHit) break;
  }

  pilotPos.x = THREE.MathUtils.clamp(pilotPos.x, PILOT_BOUNDS.minX, PILOT_BOUNDS.maxX);
  const finalMinZ = activeLevel === 'beach' ? Math.max(BEACH_PILOT_MIN_Z, getBeachShoreZ(pilotPos.x) - 1.45) : PILOT_BOUNDS.minZ;
  pilotPos.z = THREE.MathUtils.clamp(pilotPos.z, finalMinZ, maxZBound);
  if (activeLevel === 'summit') {
    const sdx = pilotPos.x;
    const sdz = pilotPos.z - SUMMIT_PLATEAU_CENTER_Z;
    const sDist = Math.hypot(sdx, sdz);
    if (sDist > SUMMIT_PLATEAU_MAX_R && sDist > 1e-4) {
      pilotPos.x = (sdx / sDist) * SUMMIT_PLATEAU_MAX_R;
      pilotPos.z = SUMMIT_PLATEAU_CENTER_Z + (sdz / sDist) * SUMMIT_PLATEAU_MAX_R;
    }
  }
  pilotPos.y = getTerrainHeight(pilotPos.x, pilotPos.z);
}


