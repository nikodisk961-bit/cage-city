import * as THREE from 'three';

function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

export function ridgedFbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, z * freq);
    const ridge = 1 - Math.abs(n * 2 - 1);
    value += amp * ridge * ridge;
    norm += amp;
    amp *= 0.5;
    freq *= 2.08;
  }
  return value / norm;
}

/**
 * Rolling East Beach dunes & gradual surf slope shared by both mesh vertex displacement
 * and player/vehicle ground physics (shifted cleanly to x >= 234 for the expanded city).
 */
export function sampleBeachHeight(x: number, z: number): number {
  const t = THREE.MathUtils.clamp((x - 234) / 38, 0, 1);
  // Gentle shoreline slope from promenade (+0.08m) down to shallow seabed (-1.45m)
  const baseSlope = 0.08 - Math.pow(t, 1.35) * 1.55;
  // Wind-sculpted sand dunes strongest mid-beach (x ~ 240..258), tapering at road & surf
  const duneMask = Math.sin(THREE.MathUtils.clamp((x - 235) / 28, 0, 1) * Math.PI);
  const dune =
    (fbm2D(x * 0.065 + 4.1, z * 0.048 - 2.3, 3) - 0.45) * 0.95 * duneMask +
    Math.sin(z * 0.085 + x * 0.04) * 0.14 * duneMask;
  const coveWave = Math.sin(z * 0.025) * 0.12 * t;
  return baseSlope + dune + coveWave;
}

/**
 * Gently mounded Central Plaza park lawn quadrants around the stone walkways & fountain.
 */
export function sampleParkHeight(x: number, z: number): number {
  const distCenter = Math.hypot(x, z);
  const pathClear = Math.min(Math.abs(x), Math.abs(z));
  const onWalkway = pathClear < 2.6 || distCenter < 9.2;
  const edgeFade = THREE.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z)), 18.5, 13.5);
  if (onWalkway) return 0.28;

  const pathBlend = THREE.MathUtils.smoothstep(pathClear, 2.4, 5.2);
  const centerBlend = THREE.MathUtils.smoothstep(distCenter, 9.0, 12.2);
  const mound =
    0.28 +
    (0.38 + (fbm2D(x * 0.12 + 1.7, z * 0.12 + 3.4, 2) - 0.5) * 0.16) *
      edgeFade *
      pathBlend *
      centerBlend;
  return mound;
}

/**
 * Shared ground elevation lookup for the expanded 49-block metropolis,
 * South International Airport tarmac/runway, Central Plaza mounds, and East Beach dunes.
 */
export function samplePlayableGroundHeight(
  x: number,
  z: number,
  roadCoords: number[],
  roadWidth: number
): number {
  if (x > 235 && z <= 236) {
    return sampleBeachHeight(x, z);
  }
  // Level paved airport apron & runway peninsula (z: 232..346, x: -235..235)
  if (z >= 232 && z <= 346 && Math.abs(x) <= 235) {
    return 0;
  }
  if (Math.abs(x) <= 20 && Math.abs(z) <= 20) {
    return sampleParkHeight(x, z);
  }
  const halfRoad = roadWidth * 0.5;
  for (const rc of roadCoords) {
    if (Math.abs(x - rc) <= halfRoad || Math.abs(z - rc) <= halfRoad) {
      return 0;
    }
  }
  if (Math.abs(x) < 232 && Math.abs(z) < 232) {
    return 0.24;
  }
  if (Math.abs(x) > 235 || z < -235 || z > 346) {
    return Math.max(-0.48, sampleCoastalPerimeterHeight(x, z));
  }
  return 0;
}

/**
 * Sculpted coastal cliffs, grassy bluffs, and rocky headlands wrapping the non-beach edges
 * of the expanded city island & south airport peninsula.
 */
export function sampleCoastalPerimeterHeight(x: number, z: number): number {
  // East side blends directly into East Beach dunes
  if (x >= 234 && z >= -245 && z <= 240) {
    return sampleBeachHeight(x, z);
  }

  const dxOut = Math.max(0, Math.abs(x) - 235);
  const dzNorthOut = Math.max(0, -235 - z);
  const dzSouthOut = Math.max(0, z - 346);
  const dzOut = Math.max(dzNorthOut, dzSouthOut);
  const distOut = Math.hypot(dxOut, dzOut);

  if (distOut <= 0.01) return -0.02;

  const coastalNoise = fbm2D(x * 0.028 + 11.3, z * 0.028 - 7.7, 4);
  const crag = ridgedFbm2D(x * 0.045 - 3.1, z * 0.045 + 5.2, 3);

  const bluffReach = 14 + coastalNoise * 22;
  if (distOut < bluffReach) {
    const t = distOut / bluffReach;
    const bluffSwell = Math.sin(t * Math.PI) * (1.8 + crag * 2.4);
    const drop = Math.pow(t, 2.2) * 1.6;
    return 0.08 + bluffSwell - drop;
  }

  const seaT = THREE.MathUtils.clamp((distOut - bluffReach) / 24, 0, 1);
  return 0.9 - seaT * 3.1 + (crag - 0.5) * 1.1 * (1 - seaT);
}
