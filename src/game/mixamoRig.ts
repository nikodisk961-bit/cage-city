import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WeaponId } from '../types/game';

export const WEAPON_MUZZLE_LOCAL: Record<WeaponId, [number, number, number]> = {
  fist: [0, 0.04, 0.25],
  pistol: [0, 0.044, 0.26],
  smg: [0, 0.048, 0.48],
  shotgun: [0, 0.062, 0.72],
  rifle: [0, 0.056, 0.75],
  launcher: [0, 0.08, 0.88],
};

export interface MixamoBonesMap {
  hips: THREE.Bone | null;
  spine: THREE.Bone | null;
  spine1: THREE.Bone | null;
  head: THREE.Bone | null;
  rightArm: THREE.Bone | null;
  rightForeArm: THREE.Bone | null;
  rightHand: THREE.Bone | null;
  leftArm: THREE.Bone | null;
  leftForeArm: THREE.Bone | null;
  leftUpLeg?: THREE.Bone | null;
  leftLeg?: THREE.Bone | null;
  leftFoot?: THREE.Bone | null;
  rightUpLeg?: THREE.Bone | null;
  rightLeg?: THREE.Bone | null;
  rightFoot?: THREE.Bone | null;
}

export interface MixamoCharacterRig {
  root: THREE.Group;
  shadow: THREE.Mesh;
  mixer: THREE.AnimationMixer;
  actions: {
    idle: THREE.AnimationAction;
    walk: THREE.AnimationAction;
    run: THREE.AnimationAction;
    death: THREE.AnimationAction;
  };
  bones: {
    hips: THREE.Bone;
    spine: THREE.Bone;
    spine1: THREE.Bone;
    head: THREE.Bone;
    rightArm: THREE.Bone;
    rightForeArm: THREE.Bone;
    rightHand: THREE.Bone;
    leftArm: THREE.Bone;
    leftForeArm: THREE.Bone;
    leftUpLeg: THREE.Bone;
    leftLeg: THREE.Bone;
    leftFoot: THREE.Bone;
    rightUpLeg: THREE.Bone;
    rightLeg: THREE.Bone;
    rightFoot: THREE.Bone;
  };
  weaponMount: THREE.Group;
  weaponModels: Record<WeaponId, THREE.Group>;
  muzzleFlash: THREE.Mesh;
  dispose: () => void;
}

/**
 * Tags all vertices of a geometry with linear bone weights between boneIndexA (t=0)
 * and boneIndexB (t=1). Works for both ascending (valA < valB) and descending (valA > valB) axes.
 */
function tagGeometryWithBoneWeights(
  geo: THREE.BufferGeometry,
  boneIndexA: number,
  boneIndexB: number,
  blendAxis: 'y' | 'x',
  valAtA: number,
  valAtB: number
): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
  const pos = nonIndexed.attributes.position;
  const count = pos.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  const delta = valAtB - valAtA;
  const hasSpan = Math.abs(delta) > 0.0001;

  for (let i = 0; i < count; i++) {
    const val = blendAxis === 'y' ? pos.getY(i) : pos.getX(i);
    const t = hasSpan ? THREE.MathUtils.clamp((val - valAtA) / delta, 0, 1) : 0;
    skinIndices[i * 4] = boneIndexA;
    skinIndices[i * 4 + 1] = boneIndexB;
    skinWeights[i * 4] = 1 - t;
    skinWeights[i * 4 + 1] = t;
  }

  nonIndexed.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  nonIndexed.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  if (!nonIndexed.attributes.uv) {
    nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return nonIndexed;
}

function buildWeaponMeshes(includeHands = false): {
  mount: THREE.Group;
  models: Record<WeaponId, THREE.Group>;
  muzzleFlash: THREE.Mesh;
} {
  const mount = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.88, roughness: 0.22 });
  const darkGrip = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.72 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4f3a, roughness: 0.65, metalness: 0.2 });
  const tritiumMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const fiberRedMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
  const opticGlassMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 });

  const addRearNotch = (g: THREE.Group, y: number, z: number, gap = 0.011) => {
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.014), gunMetal);
    postL.position.set(-gap, y, z);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.014), gunMetal);
    postR.position.set(gap, y, z);
    const dotL = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.004, 0.003), tritiumMat);
    dotL.position.set(-gap, y + 0.001, z - 0.007);
    const dotR = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.004, 0.003), tritiumMat);
    dotR.position.set(gap, y + 0.001, z - 0.007);
    g.add(postL, postR, dotL, dotR);
  };

  const makePistol = () => {
    const g = new THREE.Group();
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.056, 0.26), gunMetal);
    slide.position.set(0, 0.042, 0.12);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.024, 0.22), darkGrip);
    frame.position.set(0, 0.008, 0.11);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.058), darkGrip);
    grip.position.set(0, -0.04, 0.025);
    grip.rotation.x = -0.22;
    addRearNotch(g, 0.076, 0.01, 0.01);
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.011, 0.012), gunMetal);
    frontPost.position.set(0, 0.076, 0.235);
    const frontDot = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.0045, 0.004), tritiumMat);
    frontDot.position.set(0, 0.078, 0.229);
    g.add(slide, frame, grip, frontPost, frontDot);
    if (includeHands) {
      const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.075, 0.072), gloveMat);
      rHand.position.set(0, -0.025, 0.02);
      g.add(rHand);
    }
    return g;
  };

  const makeSmg = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.088, 0.34), gunMetal);
    body.position.set(0, 0.042, 0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.048, 0.37);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.18, 0.048), darkGrip);
    mag.position.set(0, -0.07, 0.14);
    mag.rotation.x = 0.15;
    addRearNotch(g, 0.098, -0.005, 0.011);
    const frontHood = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.018, 0.014), gunMetal);
    frontHood.position.set(0, 0.096, 0.29);
    const frontPin = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.005, 0.004), tritiumMat);
    frontPin.position.set(0, 0.1, 0.283);
    g.add(body, barrel, mag, frontHood, frontPin);
    if (includeHands) {
      const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.07), gloveMat);
      rHand.position.set(0, -0.025, 0.02);
      const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.08), gloveMat);
      lHand.position.set(-0.015, 0.01, 0.23);
      g.add(rHand, lHand);
    }
    return g;
  };

  const makeShotgun = () => {
    const g = new THREE.Group();
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.084, 0.42), gunMetal);
    receiver.position.set(0, 0.04, 0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.062, 0.42);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.054, 0.2), darkGrip);
    pump.position.set(0, 0.022, 0.38);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.22), darkGrip);
    stock.position.set(0, 0.005, -0.14);
    addRearNotch(g, 0.092, -0.04, 0.012);
    const fiberBead = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 8), fiberRedMat);
    fiberBead.position.set(0, 0.092, 0.67);
    g.add(receiver, barrel, pump, stock, fiberBead);
    if (includeHands) {
      const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.075), gloveMat);
      rHand.position.set(0, -0.01, -0.02);
      const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.056, 0.09), gloveMat);
      lHand.position.set(-0.01, 0.012, 0.38);
      g.add(rHand, lHand);
    }
    return g;
  };

  const makeRifle = () => {
    const g = new THREE.Group();
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.094, 0.46), gunMetal);
    receiver.position.set(0, 0.045, 0.16);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.44, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.056, 0.52);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.19, 0.065), darkGrip);
    mag.position.set(0, -0.08, 0.19);
    mag.rotation.x = 0.22;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.105, 0.24), darkGrip);
    stock.position.set(0, 0.02, -0.15);

    // Hollow Red-Dot Reflex Optic housing + glass lens + glowing reticle center pip
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.014, 0.11), gunMetal);
    opticBase.position.set(0, 0.098, 0.12);
    const opticLeft = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.036, 0.095), gunMetal);
    opticLeft.position.set(-0.02, 0.123, 0.12);
    const opticRight = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.036, 0.095), gunMetal);
    opticRight.position.set(0.02, 0.123, 0.12);
    const opticTop = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.006, 0.095), gunMetal);
    opticTop.position.set(0, 0.144, 0.12);
    const opticLens = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.03), opticGlassMat);
    opticLens.position.set(0, 0.124, 0.12);
    const redDot = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 8), fiberRedMat);
    redDot.position.set(0, 0.124, 0.125);
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.016, 0.012), gunMetal);
    frontPost.position.set(0, 0.108, 0.37);

    g.add(
      receiver,
      barrel,
      mag,
      stock,
      opticBase,
      opticLeft,
      opticRight,
      opticTop,
      opticLens,
      redDot,
      frontPost
    );
    if (includeHands) {
      const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.075), gloveMat);
      rHand.position.set(0, -0.015, 0.02);
      const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.055, 0.09), gloveMat);
      lHand.position.set(-0.012, 0.018, 0.28);
      g.add(rHand, lHand);
    }
    return g;
  };

  const makeLauncher = () => {
    const g = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.92, 12), oliveMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.08, 0.22);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 12), oliveMat);
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(0, 0.08, 0.76);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.07), darkGrip);
    grip.position.set(0, -0.02, 0.12);
    // Folding RPG iron sight rail on top of tube
    addRearNotch(g, 0.16, 0.06, 0.013);
    const frontPin = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.016, 0.012), gunMetal);
    frontPin.position.set(0, 0.156, 0.48);
    const frontGlow = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.005, 0.004), tritiumMat);
    frontGlow.position.set(0, 0.162, 0.474);
    g.add(tube, warhead, grip, frontPin, frontGlow);
    if (includeHands) {
      const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.072, 0.075), gloveMat);
      rHand.position.set(0, -0.025, 0.12);
      g.add(rHand);
    }
    return g;
  };

  const models: Record<WeaponId, THREE.Group> = {
    fist: new THREE.Group(),
    pistol: makePistol(),
    smg: makeSmg(),
    shotgun: makeShotgun(),
    rifle: makeRifle(),
    launcher: makeLauncher(),
  };

  Object.values(models).forEach((m) => {
    m.visible = false;
    mount.add(m);
  });

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  muzzleFlash.scale.set(0.8, 0.8, 2.3);
  muzzleFlash.position.set(0, 0.05, 0.62);
  muzzleFlash.visible = false;
  mount.add(muzzleFlash);

  return { mount, models, muzzleFlash };
}

export interface AdsWeaponRig {
  group: THREE.Group;
  mount: THREE.Group;
  models: Record<WeaponId, THREE.Group>;
  muzzleFlash: THREE.Mesh;
  sightConfig: Record<WeaponId, { sightY: number; adsZ: number; fov: number }>;
}

/**
 * Builds the camera-mounted first-person Aim Down Sights (ADS) weapon viewmodel
 * with real 3D iron sights, holographic red-dot optic, and tactical gloved hands.
 */
export function buildAdsWeaponRig(): AdsWeaponRig {
  const group = new THREE.Group();
  const { mount, models, muzzleFlash } = buildWeaponMeshes(true);
  // Rotate +Z weapon forward to face camera -Z forward
  mount.rotation.y = Math.PI;
  group.add(mount);
  group.visible = false;

  const sightConfig: Record<WeaponId, { sightY: number; adsZ: number; fov: number }> = {
    fist: { sightY: 0.08, adsZ: -0.45, fov: 48 },
    pistol: { sightY: 0.078, adsZ: -0.34, fov: 44 },
    smg: { sightY: 0.10, adsZ: -0.36, fov: 40 },
    shotgun: { sightY: 0.092, adsZ: -0.38, fov: 44 },
    rifle: { sightY: 0.124, adsZ: -0.34, fov: 32 },
    launcher: { sightY: 0.162, adsZ: -0.42, fov: 34 },
  };

  return { group, mount, models, muzzleFlash, sightConfig };
}

function quatArr(rx: number, ry = 0, rz = 0): [number, number, number, number] {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  return [q.x, q.y, q.z, q.w];
}

function flatTrack(name: string, times: number[], rx = 0, ry = 0, rz = 0): THREE.QuaternionKeyframeTrack {
  const q = quatArr(rx, ry, rz);
  const values: number[] = [];
  for (let i = 0; i < times.length; i++) values.push(...q);
  return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
}

/**
 * Generates complete, full-body Mixamo locomotion clips (Idle, Walk, Run)
 * where every clip covers the same full set of Mixamo bones for clean cross-blending.
 */
function buildMixamoLocomotionClips(
  prefix = 'mixamorig',
  includeHipPosition = true
): {
  idle: THREE.AnimationClip;
  walk: THREE.AnimationClip;
  run: THREE.AnimationClip;
  death: THREE.AnimationClip;
} {
  const b = (part: string) => `${prefix}${part}`;

  // 1. Idle (2.4s relaxed breathing & weight shift)
  const idleTimes = [0, 1.2, 2.4];
  const idleTracks: THREE.KeyframeTrack[] = [
    new THREE.QuaternionKeyframeTrack(`${b('Hips')}.quaternion`, idleTimes, [
      ...quatArr(0, 0.02, 0),
      ...quatArr(0, -0.02, 0),
      ...quatArr(0, 0.02, 0),
    ]),
    flatTrack(b('Spine'), idleTimes, 0.02, 0, 0),
    new THREE.QuaternionKeyframeTrack(`${b('Spine1')}.quaternion`, idleTimes, [
      ...quatArr(0.02, 0, 0),
      ...quatArr(-0.02, 0, 0),
      ...quatArr(0.02, 0, 0),
    ]),
    flatTrack(b('Head'), idleTimes, 0, 0, 0),
    flatTrack(b('LeftArm'), idleTimes, 0.05, 0, 0.08),
    flatTrack(b('LeftForeArm'), idleTimes, -0.18, 0, 0),
    flatTrack(b('RightArm'), idleTimes, 0.05, 0, -0.08),
    flatTrack(b('RightForeArm'), idleTimes, -0.18, 0, 0),
    flatTrack(b('LeftUpLeg'), idleTimes, -0.02, 0, -0.02),
    flatTrack(b('LeftLeg'), idleTimes, 0.05, 0, 0),
    flatTrack(b('LeftFoot'), idleTimes, 0, 0, 0),
    flatTrack(b('RightUpLeg'), idleTimes, 0.02, 0, 0.02),
    flatTrack(b('RightLeg'), idleTimes, 0.05, 0, 0),
    flatTrack(b('RightFoot'), idleTimes, 0, 0, 0),
  ];
  if (includeHipPosition) {
    idleTracks.unshift(
      new THREE.VectorKeyframeTrack(`${b('Hips')}.position`, idleTimes, [
        0, 0.92, 0,
        0, 0.935, 0,
        0, 0.92, 0,
      ])
    );
  }
  const idle = new THREE.AnimationClip('Idle', 2.4, idleTracks);

  // 2. Walk Cycle (1.0s natural human stride)
  const walkTimes = [0, 0.25, 0.5, 0.75, 1.0];
  const walkTracks: THREE.KeyframeTrack[] = [
    new THREE.QuaternionKeyframeTrack(`${b('Hips')}.quaternion`, walkTimes, [
      ...quatArr(0.02, 0.07, 0.025),
      ...quatArr(0.02, 0, 0),
      ...quatArr(0.02, -0.07, -0.025),
      ...quatArr(0.02, 0, 0),
      ...quatArr(0.02, 0.07, 0.025),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('Spine')}.quaternion`, walkTimes, [
      ...quatArr(0.05, -0.04, 0),
      ...quatArr(0.04, 0, 0),
      ...quatArr(0.05, 0.04, 0),
      ...quatArr(0.04, 0, 0),
      ...quatArr(0.05, -0.04, 0),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('Spine1')}.quaternion`, walkTimes, [
      ...quatArr(0.02, -0.04, 0),
      ...quatArr(0.01, 0, 0),
      ...quatArr(0.02, 0.04, 0),
      ...quatArr(0.01, 0, 0),
      ...quatArr(0.02, -0.04, 0),
    ]),
    flatTrack(b('Head'), walkTimes, -0.04, 0, 0),
    // Legs: Rx(-) swings thigh FORWARD (+Z), Rx(+) swings thigh BACKWARD (-Z)
    new THREE.QuaternionKeyframeTrack(`${b('LeftUpLeg')}.quaternion`, walkTimes, [
      ...quatArr(-0.56),
      ...quatArr(0.02),
      ...quatArr(0.48),
      ...quatArr(-0.18),
      ...quatArr(-0.56),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightUpLeg')}.quaternion`, walkTimes, [
      ...quatArr(0.48),
      ...quatArr(-0.18),
      ...quatArr(-0.56),
      ...quatArr(0.02),
      ...quatArr(0.48),
    ]),
    // Knees: Rx(+) bends lower leg BACKWARD (-Z)
    new THREE.QuaternionKeyframeTrack(`${b('LeftLeg')}.quaternion`, walkTimes, [
      ...quatArr(0.14),
      ...quatArr(0.12),
      ...quatArr(0.26),
      ...quatArr(0.84),
      ...quatArr(0.14),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightLeg')}.quaternion`, walkTimes, [
      ...quatArr(0.26),
      ...quatArr(0.84),
      ...quatArr(0.14),
      ...quatArr(0.12),
      ...quatArr(0.26),
    ]),
    // Ankles / Feet roll
    new THREE.QuaternionKeyframeTrack(`${b('LeftFoot')}.quaternion`, walkTimes, [
      ...quatArr(-0.14),
      ...quatArr(0.04),
      ...quatArr(0.22),
      ...quatArr(-0.16),
      ...quatArr(-0.14),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightFoot')}.quaternion`, walkTimes, [
      ...quatArr(0.22),
      ...quatArr(-0.16),
      ...quatArr(-0.14),
      ...quatArr(0.04),
      ...quatArr(0.22),
    ]),
    // Opposite Arm Swing
    new THREE.QuaternionKeyframeTrack(`${b('LeftArm')}.quaternion`, walkTimes, [
      ...quatArr(0.42, 0, 0.08),
      ...quatArr(0, 0, 0.08),
      ...quatArr(-0.42, 0, 0.08),
      ...quatArr(0, 0, 0.08),
      ...quatArr(0.42, 0, 0.08),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightArm')}.quaternion`, walkTimes, [
      ...quatArr(-0.42, 0, -0.08),
      ...quatArr(0, 0, -0.08),
      ...quatArr(0.42, 0, -0.08),
      ...quatArr(0, 0, -0.08),
      ...quatArr(-0.42, 0, -0.08),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('LeftForeArm')}.quaternion`, walkTimes, [
      ...quatArr(-0.22),
      ...quatArr(-0.34),
      ...quatArr(-0.52),
      ...quatArr(-0.34),
      ...quatArr(-0.22),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightForeArm')}.quaternion`, walkTimes, [
      ...quatArr(-0.52),
      ...quatArr(-0.34),
      ...quatArr(-0.22),
      ...quatArr(-0.34),
      ...quatArr(-0.52),
    ]),
  ];
  if (includeHipPosition) {
    walkTracks.unshift(
      new THREE.VectorKeyframeTrack(`${b('Hips')}.position`, walkTimes, [
        0, 0.905, 0,
        0, 0.955, 0,
        0, 0.905, 0,
        0, 0.955, 0,
        0, 0.905, 0,
      ])
    );
  }
  const walk = new THREE.AnimationClip('Walk', 1.0, walkTracks);

  // 3. Sprint Cycle (0.64s athletic run)
  const runTimes = [0, 0.16, 0.32, 0.48, 0.64];
  const runTracks: THREE.KeyframeTrack[] = [
    new THREE.QuaternionKeyframeTrack(`${b('Hips')}.quaternion`, runTimes, [
      ...quatArr(0.06, 0.1, 0.03),
      ...quatArr(0.04, 0, 0),
      ...quatArr(0.06, -0.1, -0.03),
      ...quatArr(0.04, 0, 0),
      ...quatArr(0.06, 0.1, 0.03),
    ]),
    flatTrack(b('Spine'), runTimes, 0.18, 0, 0),
    new THREE.QuaternionKeyframeTrack(`${b('Spine1')}.quaternion`, runTimes, [
      ...quatArr(0.08, -0.07, 0),
      ...quatArr(0.06, 0, 0),
      ...quatArr(0.08, 0.07, 0),
      ...quatArr(0.06, 0, 0),
      ...quatArr(0.08, -0.07, 0),
    ]),
    flatTrack(b('Head'), runTimes, -0.18, 0, 0),
    new THREE.QuaternionKeyframeTrack(`${b('LeftUpLeg')}.quaternion`, runTimes, [
      ...quatArr(-0.88),
      ...quatArr(0.06),
      ...quatArr(0.76),
      ...quatArr(-0.24),
      ...quatArr(-0.88),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightUpLeg')}.quaternion`, runTimes, [
      ...quatArr(0.76),
      ...quatArr(-0.24),
      ...quatArr(-0.88),
      ...quatArr(0.06),
      ...quatArr(0.76),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('LeftLeg')}.quaternion`, runTimes, [
      ...quatArr(0.18),
      ...quatArr(0.95),
      ...quatArr(0.32),
      ...quatArr(1.12),
      ...quatArr(0.18),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightLeg')}.quaternion`, runTimes, [
      ...quatArr(0.32),
      ...quatArr(1.12),
      ...quatArr(0.18),
      ...quatArr(0.95),
      ...quatArr(0.32),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('LeftFoot')}.quaternion`, runTimes, [
      ...quatArr(-0.18),
      ...quatArr(0.08),
      ...quatArr(0.32),
      ...quatArr(-0.2),
      ...quatArr(-0.18),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightFoot')}.quaternion`, runTimes, [
      ...quatArr(0.32),
      ...quatArr(-0.2),
      ...quatArr(-0.18),
      ...quatArr(0.08),
      ...quatArr(0.32),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('LeftArm')}.quaternion`, runTimes, [
      ...quatArr(0.72, 0, 0.1),
      ...quatArr(0, 0, 0.1),
      ...quatArr(-0.76, 0, 0.1),
      ...quatArr(0, 0, 0.1),
      ...quatArr(0.72, 0, 0.1),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightArm')}.quaternion`, runTimes, [
      ...quatArr(-0.76, 0, -0.1),
      ...quatArr(0, 0, -0.1),
      ...quatArr(0.72, 0, -0.1),
      ...quatArr(0, 0, -0.1),
      ...quatArr(-0.76, 0, -0.1),
    ]),
    flatTrack(b('LeftForeArm'), runTimes, -0.98, 0, 0),
    flatTrack(b('RightForeArm'), runTimes, -0.98, 0, 0),
  ];
  if (includeHipPosition) {
    runTracks.unshift(
      new THREE.VectorKeyframeTrack(`${b('Hips')}.position`, runTimes, [
        0, 0.88, 0,
        0, 0.97, 0,
        0, 0.88, 0,
        0, 0.97, 0,
        0, 0.88, 0,
      ])
    );
  }
  const run = new THREE.AnimationClip('Run', 0.64, runTracks);

  // 4. Dramatic Collapse / Death (1.45s stagger -> knee buckle -> backward fall -> asphalt sprawl)
  const deathTimes = [0, 0.36, 0.88, 1.45];
  const deathTracks: THREE.KeyframeTrack[] = [
    new THREE.QuaternionKeyframeTrack(`${b('Hips')}.quaternion`, deathTimes, [
      ...quatArr(-0.08, 0.05, 0),
      ...quatArr(-0.26, 0.14, -0.06),
      ...quatArr(-1.24, 0.12, 0.08),
      ...quatArr(-1.52, 0.08, 0.06),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('Spine')}.quaternion`, deathTimes, [
      ...quatArr(-0.18, 0.06, 0),
      ...quatArr(-0.28, 0.12, 0.06),
      ...quatArr(0.14, 0.06, 0.04),
      ...quatArr(0.06, 0.04, 0.03),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('Spine1')}.quaternion`, deathTimes, [
      ...quatArr(-0.16, 0, 0),
      ...quatArr(-0.22, -0.08, 0),
      ...quatArr(0.12, -0.04, 0),
      ...quatArr(0.05, -0.02, 0),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('Head')}.quaternion`, deathTimes, [
      ...quatArr(-0.22, 0.1, 0),
      ...quatArr(-0.32, 0.18, -0.08),
      ...quatArr(-0.18, 0.24, 0.12),
      ...quatArr(-0.08, 0.3, 0.16),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('LeftUpLeg')}.quaternion`, deathTimes, [
      ...quatArr(-0.18, 0, -0.06),
      ...quatArr(-0.62, 0, -0.14),
      ...quatArr(0.18, 0.06, -0.22),
      ...quatArr(0.08, 0.12, -0.26),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightUpLeg')}.quaternion`, deathTimes, [
      ...quatArr(-0.12, 0, 0.06),
      ...quatArr(-0.44, 0, 0.12),
      ...quatArr(0.12, -0.06, 0.24),
      ...quatArr(0.06, -0.1, 0.28),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('LeftLeg')}.quaternion`, deathTimes, [
      ...quatArr(0.28),
      ...quatArr(1.12),
      ...quatArr(0.42),
      ...quatArr(0.18),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightLeg')}.quaternion`, deathTimes, [
      ...quatArr(0.22),
      ...quatArr(0.95),
      ...quatArr(0.26),
      ...quatArr(0.12),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('LeftFoot')}.quaternion`, deathTimes, [
      ...quatArr(0.05),
      ...quatArr(0.18),
      ...quatArr(0.35),
      ...quatArr(0.42),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightFoot')}.quaternion`, deathTimes, [
      ...quatArr(0.05),
      ...quatArr(0.16),
      ...quatArr(0.32),
      ...quatArr(0.38),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('LeftArm')}.quaternion`, deathTimes, [
      ...quatArr(-0.35, 0.1, -0.42),
      ...quatArr(-0.62, 0.2, -0.78),
      ...quatArr(-0.22, 0.24, -1.16),
      ...quatArr(-0.08, 0.28, -1.28),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightArm')}.quaternion`, deathTimes, [
      ...quatArr(-0.35, -0.1, 0.42),
      ...quatArr(-0.52, -0.18, 0.76),
      ...quatArr(-0.14, -0.22, 1.18),
      ...quatArr(-0.05, -0.24, 1.24),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('LeftForeArm')}.quaternion`, deathTimes, [
      ...quatArr(-0.42),
      ...quatArr(-0.58),
      ...quatArr(-0.28),
      ...quatArr(-0.18),
    ]),
    new THREE.QuaternionKeyframeTrack(`${b('RightForeArm')}.quaternion`, deathTimes, [
      ...quatArr(-0.42),
      ...quatArr(-0.52),
      ...quatArr(-0.24),
      ...quatArr(-0.15),
    ]),
  ];
  if (includeHipPosition) {
    deathTracks.unshift(
      new THREE.VectorKeyframeTrack(`${b('Hips')}.position`, deathTimes, [
        0, 0.9, -0.04,
        0, 0.58, -0.16,
        0, 0.18, -0.32,
        0, 0.14, -0.4,
      ])
    );
  }
  const death = new THREE.AnimationClip('Death', 1.45, deathTracks);

  return { idle, walk, run, death };
}

const _qCarry = new THREE.Quaternion();
const _qAim = new THREE.Quaternion();
const _qBlend = new THREE.Quaternion();
const _eulerTmp = new THREE.Euler();

/**
 * Applies realistic GTA-style upper-body weapon carry (low-ready when walking/sprinting)
 * and crisp firing/aiming poses via quaternion slerp AFTER AnimationMixer updates legs.
 */
export function applyUpperBodyAimLayer(
  bones: MixamoBonesMap,
  aimBlend: number,
  weapon: WeaponId,
  aimPitch: number,
  recoilKick: number,
  moveSpeed = 0,
  elapsed = 0
) {
  const slerpBone = (bone: THREE.Bone | null, rx: number, ry: number, rz: number, w: number) => {
    if (!bone || w <= 0.005) return;
    _eulerTmp.set(rx, ry, rz);
    _qAim.setFromEuler(_eulerTmp);
    bone.quaternion.slerp(_qAim, w);
  };

  const blendPoseBone = (
    bone: THREE.Bone | null,
    carry: [number, number, number],
    aim: [number, number, number],
    t: number,
    layerWeight: number
  ) => {
    if (!bone || layerWeight <= 0.005) return;
    _eulerTmp.set(carry[0], carry[1], carry[2]);
    _qCarry.setFromEuler(_eulerTmp);
    _eulerTmp.set(aim[0], aim[1], aim[2]);
    _qAim.setFromEuler(_eulerTmp);
    _qBlend.copy(_qCarry).slerp(_qAim, t);
    bone.quaternion.slerp(_qBlend, layerWeight);
  };

  if (weapon === 'fist') {
    if (aimBlend <= 0.01) return;
    slerpBone(bones.spine1, 0.04, 0.18, 0, aimBlend);
    slerpBone(bones.head, aimPitch * 0.3, -0.18, 0, aimBlend);
    slerpBone(bones.rightArm, -1.18 + aimPitch - recoilKick * 0.45, -0.25, 0, aimBlend);
    slerpBone(bones.rightForeArm, -1.15 + recoilKick * 0.35, 0, 0, aimBlend);
    slerpBone(bones.leftArm, -1.24 + aimPitch * 0.6, 0.35, 0.1, aimBlend);
    slerpBone(bones.leftForeArm, -1.2, 0, 0, aimBlend);
    return;
  }

  const t = THREE.MathUtils.clamp(aimBlend, 0, 1);
  const walkSway = Math.sin(elapsed * 8.2) * Math.min(1, moveSpeed / 6.2) * (1 - t);

  if (weapon === 'pistol') {
    slerpBone(bones.spine1, 0.03, 0.14, 0, t);
    slerpBone(bones.head, aimPitch * 0.4, -0.14, 0, t);
    blendPoseBone(
      bones.rightArm,
      [-0.36 + walkSway * 0.12, -0.06, -0.06],
      [-1.38 + aimPitch - recoilKick * 0.28, -0.26, 0],
      t,
      THREE.MathUtils.lerp(0.92, 1, t)
    );
    blendPoseBone(
      bones.rightForeArm,
      [-0.58 + walkSway * 0.06, 0, 0],
      [-0.18 - recoilKick * 0.14, 0, 0],
      t,
      THREE.MathUtils.lerp(0.92, 1, t)
    );
    slerpBone(bones.leftArm, -1.26 + aimPitch * 0.9, 0.56, 0.08, t);
    slerpBone(bones.leftForeArm, -0.42, 0.12, 0, t);
  } else if (weapon === 'launcher') {
    blendPoseBone(
      bones.spine1,
      [0.02, 0.08, 0],
      [0.04, 0.18, 0],
      t,
      THREE.MathUtils.lerp(0.55, 1, t)
    );
    slerpBone(bones.head, 0.02 + aimPitch * 0.4, -0.18, 0, t);
    blendPoseBone(
      bones.rightArm,
      [-0.85 + walkSway * 0.07, -0.08, -0.05],
      [-1.05 + aimPitch - recoilKick * 0.22, -0.14, 0],
      t,
      THREE.MathUtils.lerp(0.94, 1, t)
    );
    blendPoseBone(
      bones.rightForeArm,
      [-0.75, 0, 0],
      [-0.52 - recoilKick * 0.08, 0, 0],
      t,
      THREE.MathUtils.lerp(0.94, 1, t)
    );
    slerpBone(bones.leftArm, -0.95 + aimPitch * 0.7, 0.48, 0.12, t);
    slerpBone(bones.leftForeArm, -0.72, 0, 0, t);
  } else {
    // SMG, Pump Shotgun, Carbine Rifle: tactical low-ready across chest -> shouldered aim
    blendPoseBone(
      bones.spine1,
      [0.02, 0.12, 0],
      [0.04, 0.24, 0],
      t,
      THREE.MathUtils.lerp(0.65, 1, t)
    );
    slerpBone(bones.head, 0.03 + aimPitch * 0.4, -0.22, 0, t);
    blendPoseBone(
      bones.rightArm,
      [-0.62 + walkSway * 0.07, -0.32, -0.08],
      [-1.26 + aimPitch - recoilKick * 0.2, -0.34, 0],
      t,
      THREE.MathUtils.lerp(0.94, 1, t)
    );
    blendPoseBone(
      bones.rightForeArm,
      [-0.78, 0, 0],
      [-0.31 - recoilKick * 0.1, 0, 0],
      t,
      THREE.MathUtils.lerp(0.94, 1, t)
    );
    blendPoseBone(
      bones.leftArm,
      [-0.68 + walkSway * 0.07, 0.48, 0.08],
      [-1.12 + aimPitch * 0.9, 0.62, 0.12],
      t,
      THREE.MathUtils.lerp(0.94, 1, t)
    );
    blendPoseBone(
      bones.leftForeArm,
      [-0.82, 0, 0],
      [-0.56, 0.15, 0],
      t,
      THREE.MathUtils.lerp(0.94, 1, t)
    );
  }
}

/**
 * Poses a Mixamo character rig onto a sportbike saddle: seated straddling the tank,
 * bent knees onto footpegs, forward torso crouch scaling with speed, and hands
 * reaching the steering handlebars.
 */
export function applyMotoRiderPose(
  bones: MixamoBonesMap,
  steerAngle: number,
  speedRatio: number
) {
  const tuck = THREE.MathUtils.clamp(speedRatio, 0, 1);
  const steer = THREE.MathUtils.clamp(steerAngle, -0.5, 0.5);

  const setBone = (bone: THREE.Bone | null | undefined, rx: number, ry: number, rz: number) => {
    if (!bone) return;
    _eulerTmp.set(rx, ry, rz);
    bone.quaternion.setFromEuler(_eulerTmp);
  };

  setBone(bones.hips, 0.14 + tuck * 0.08, -steer * 0.12, 0);
  setBone(bones.spine, 0.28 + tuck * 0.2, -steer * 0.16, steer * 0.08);
  setBone(bones.spine1, 0.18 + tuck * 0.14, -steer * 0.12, 0);
  setBone(bones.head, -(0.5 + tuck * 0.28), steer * 0.42, -steer * 0.12);

  // Legs straddling the fuel tank onto mid-frame footpegs
  setBone(bones.leftUpLeg, -1.08, -0.18, -0.38);
  setBone(bones.leftLeg, 1.48, 0, 0.22);
  setBone(bones.leftFoot, 0.24, 0, 0);

  setBone(bones.rightUpLeg, -1.08, 0.18, 0.38);
  setBone(bones.rightLeg, 1.48, 0, -0.22);
  setBone(bones.rightFoot, 0.24, 0, 0);

  // Arms reaching forward and turning with the handlebar grips
  const armPitch = -(1.38 + tuck * 0.24);
  setBone(bones.leftArm, armPitch - steer * 0.26, 0.18, -0.14);
  setBone(bones.leftForeArm, -0.42 + tuck * 0.1, 0, 0.12);

  setBone(bones.rightArm, armPitch + steer * 0.26, -0.18, 0.14);
  setBone(bones.rightForeArm, -0.42 + tuck * 0.1, 0, -0.12);
}

/**
 * Creates a Mixamo-rigged SkinnedMesh humanoid (standard mixamorig bone tree)
 * driven by THREE.AnimationMixer so there are zero external network 404s.
 */
export function buildMixamoSkinnedPlayer(
  contactShadowTex: THREE.Texture,
  isSoftwareGl: boolean
): MixamoCharacterRig {
  const root = new THREE.Group();

  // Ground contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  shadow.position.y = 0.025;
  root.add(shadow);

  // Mixamo-standard bone hierarchy
  const hips = new THREE.Bone();
  hips.name = 'mixamorigHips';
  hips.position.set(0, 0.92, 0);

  const spine = new THREE.Bone();
  spine.name = 'mixamorigSpine';
  spine.position.set(0, 0.12, 0);
  hips.add(spine);

  const spine1 = new THREE.Bone();
  spine1.name = 'mixamorigSpine1';
  spine1.position.set(0, 0.22, 0);
  spine.add(spine1);

  const neck = new THREE.Bone();
  neck.name = 'mixamorigNeck';
  neck.position.set(0, 0.24, 0);
  spine1.add(neck);

  const head = new THREE.Bone();
  head.name = 'mixamorigHead';
  head.position.set(0, 0.12, 0);
  neck.add(head);

  // Left Arm (at -X in bind pose)
  const leftArm = new THREE.Bone();
  leftArm.name = 'mixamorigLeftArm';
  leftArm.position.set(-0.26, 0.19, 0);
  spine1.add(leftArm);

  const leftForeArm = new THREE.Bone();
  leftForeArm.name = 'mixamorigLeftForeArm';
  leftForeArm.position.set(0, -0.28, 0);
  leftArm.add(leftForeArm);

  const leftHand = new THREE.Bone();
  leftHand.name = 'mixamorigLeftHand';
  leftHand.position.set(0, -0.26, 0);
  leftForeArm.add(leftHand);

  // Right Arm (at +X in bind pose)
  const rightArm = new THREE.Bone();
  rightArm.name = 'mixamorigRightArm';
  rightArm.position.set(0.26, 0.19, 0);
  spine1.add(rightArm);

  const rightForeArm = new THREE.Bone();
  rightForeArm.name = 'mixamorigRightForeArm';
  rightForeArm.position.set(0, -0.28, 0);
  rightArm.add(rightForeArm);

  const rightHand = new THREE.Bone();
  rightHand.name = 'mixamorigRightHand';
  rightHand.position.set(0, -0.26, 0);
  rightForeArm.add(rightHand);

  // Left Leg (at x = -0.11, hip y = 0.88, knee y = 0.45, ankle y = 0.04)
  const leftUpLeg = new THREE.Bone();
  leftUpLeg.name = 'mixamorigLeftUpLeg';
  leftUpLeg.position.set(-0.11, -0.04, 0);
  hips.add(leftUpLeg);

  const leftLeg = new THREE.Bone();
  leftLeg.name = 'mixamorigLeftLeg';
  leftLeg.position.set(0, -0.43, 0);
  leftUpLeg.add(leftLeg);

  const leftFoot = new THREE.Bone();
  leftFoot.name = 'mixamorigLeftFoot';
  leftFoot.position.set(0, -0.41, 0);
  leftLeg.add(leftFoot);

  // Right Leg (at x = +0.11, hip y = 0.88, knee y = 0.45, ankle y = 0.04)
  const rightUpLeg = new THREE.Bone();
  rightUpLeg.name = 'mixamorigRightUpLeg';
  rightUpLeg.position.set(0.11, -0.04, 0);
  hips.add(rightUpLeg);

  const rightLeg = new THREE.Bone();
  rightLeg.name = 'mixamorigRightLeg';
  rightLeg.position.set(0, -0.43, 0);
  rightUpLeg.add(rightLeg);

  const rightFoot = new THREE.Bone();
  rightFoot.name = 'mixamorigRightFoot';
  rightFoot.position.set(0, -0.41, 0);
  rightLeg.add(rightFoot);

  const boneList = [
    hips, // 0
    spine, // 1
    spine1, // 2
    neck, // 3
    head, // 4
    leftArm, // 5
    leftForeArm, // 6
    leftHand, // 7
    rightArm, // 8
    rightForeArm, // 9
    rightHand, // 10
    leftUpLeg, // 11
    leftLeg, // 12
    leftFoot, // 13
    rightUpLeg, // 14
    rightLeg, // 15
    rightFoot, // 16
  ];

  // Build continuous skinned character parts in bind pose (relative to root y=0)
  const parts: THREE.BufferGeometry[] = [];

  // Pelvis (hips 0 -> spine 1)
  const pelvisG = new THREE.CapsuleGeometry(0.15, 0.14, 6, 12);
  pelvisG.scale(1.25, 1, 0.85);
  pelvisG.translate(0, 0.92, 0);
  parts.push(tagGeometryWithBoneWeights(pelvisG, 0, 1, 'y', 0.88, 1.04));

  // Torso / Leather Jacket (spine 1 -> spine1 2)
  const torsoG = new THREE.CapsuleGeometry(0.19, 0.34, 8, 14);
  torsoG.scale(1.26, 1, 0.72);
  torsoG.translate(0, 1.24, 0);
  parts.push(tagGeometryWithBoneWeights(torsoG, 1, 2, 'y', 1.06, 1.42));

  // Neck + Sculpted Head (neck 3 -> head 4)
  const neckG = new THREE.CylinderGeometry(0.062, 0.072, 0.13, 10);
  neckG.translate(0, 1.54, 0);
  parts.push(tagGeometryWithBoneWeights(neckG, 3, 4, 'y', 1.49, 1.61));

  const headG = new THREE.SphereGeometry(0.148, 16, 14);
  headG.scale(0.92, 1.12, 0.98);
  headG.translate(0, 1.71, 0);
  parts.push(tagGeometryWithBoneWeights(headG, 4, 4, 'y', 1.6, 1.85));

  // Arms (tight joint falloff around elbow y=1.17 & wrist y=0.91)
  const lUpperG = new THREE.CapsuleGeometry(0.065, 0.22, 6, 10);
  lUpperG.translate(-0.26, 1.31, 0);
  parts.push(tagGeometryWithBoneWeights(lUpperG, 5, 6, 'y', 1.24, 1.14));

  const lForeG = new THREE.CapsuleGeometry(0.054, 0.21, 6, 10);
  lForeG.translate(-0.26, 1.04, 0);
  parts.push(tagGeometryWithBoneWeights(lForeG, 6, 7, 'y', 0.95, 0.88));

  const lHandG = new THREE.SphereGeometry(0.052, 8, 8);
  lHandG.translate(-0.26, 0.9, 0);
  parts.push(tagGeometryWithBoneWeights(lHandG, 7, 7, 'y', 0.84, 0.96));

  const rUpperG = new THREE.CapsuleGeometry(0.065, 0.22, 6, 10);
  rUpperG.translate(0.26, 1.31, 0);
  parts.push(tagGeometryWithBoneWeights(rUpperG, 8, 9, 'y', 1.24, 1.14));

  const rForeG = new THREE.CapsuleGeometry(0.054, 0.21, 6, 10);
  rForeG.translate(0.26, 1.04, 0);
  parts.push(tagGeometryWithBoneWeights(rForeG, 9, 10, 'y', 0.95, 0.88));

  const rHandG = new THREE.SphereGeometry(0.052, 8, 8);
  rHandG.translate(0.26, 0.9, 0);
  parts.push(tagGeometryWithBoneWeights(rHandG, 10, 10, 'y', 0.84, 0.96));

  // Legs (tight joint falloff around knee y=0.45 & ankle y=0.04)
  const lThighG = new THREE.CapsuleGeometry(0.092, 0.3, 6, 10);
  lThighG.translate(-0.11, 0.67, 0);
  parts.push(tagGeometryWithBoneWeights(lThighG, 11, 12, 'y', 0.52, 0.42));

  const lCalfG = new THREE.CapsuleGeometry(0.075, 0.3, 6, 10);
  lCalfG.translate(-0.11, 0.26, 0);
  parts.push(tagGeometryWithBoneWeights(lCalfG, 12, 13, 'y', 0.13, 0.04));

  const lShoeG = new THREE.BoxGeometry(0.15, 0.09, 0.26);
  lShoeG.translate(-0.11, 0.045, 0.045);
  parts.push(tagGeometryWithBoneWeights(lShoeG, 13, 13, 'y', 0, 0.1));

  const rThighG = new THREE.CapsuleGeometry(0.092, 0.3, 6, 10);
  rThighG.translate(0.11, 0.67, 0);
  parts.push(tagGeometryWithBoneWeights(rThighG, 14, 15, 'y', 0.52, 0.42));

  const rCalfG = new THREE.CapsuleGeometry(0.075, 0.3, 6, 10);
  rCalfG.translate(0.11, 0.26, 0);
  parts.push(tagGeometryWithBoneWeights(rCalfG, 15, 16, 'y', 0.13, 0.04));

  const rShoeG = new THREE.BoxGeometry(0.15, 0.09, 0.26);
  rShoeG.translate(0.11, 0.045, 0.045);
  parts.push(tagGeometryWithBoneWeights(rShoeG, 16, 16, 'y', 0, 0.1));

  const mergedGeo = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());

  // Color regions via vertexColors for crisp leather jacket / denim / skin / sneakers
  const posAttr = mergedGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cJacket = new THREE.Color(0x0f172a);
  const cJeans = new THREE.Color(0x1e293b);
  const cSkin = new THREE.Color(0xe5b899);
  const cShoe = new THREE.Color(0xf4f4f5);
  const cCollar = new THREE.Color(0x0284c7);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    let col = cJacket;
    if (y < 0.1) col = cShoe;
    else if (y < 0.97) col = cJeans;
    else if (y > 1.48) col = cSkin;
    else if (Math.abs(x) > 0.2 && y < 1.17) col = cSkin;
    else if (y > 1.38 && Math.abs(x) < 0.12) col = cCollar;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  mergedGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  mergedGeo.computeBoundingBox();
  mergedGeo.computeBoundingSphere();

  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
    metalness: 0.08,
  });

  const skinnedMesh = new THREE.SkinnedMesh(mergedGeo, bodyMat);
  skinnedMesh.castShadow = !isSoftwareGl;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.frustumCulled = false;
  skinnedMesh.add(hips);
  root.add(skinnedMesh);

  // CRITICAL: Compute world matrices BEFORE creating Skeleton / binding so boneInverses match bind pose!
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(boneList);
  skinnedMesh.bind(skeleton);

  // Attach hair + sunglasses directly to mixamorigHead bone (head bone is at y=1.62)
  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x1c140f, roughness: 0.85 })
  );
  hairMesh.scale.set(0.95, 1.08, 1.02);
  hairMesh.position.set(0, 0.12, 0);
  const shades = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.05, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.85, roughness: 0.1 })
  );
  shades.position.set(0, 0.11, 0.14);
  head.add(hairMesh, shades);

  // Weapon mount attached to mixamorigRightHand (+90deg X aligns gun +Z barrel along forearm -Y forward)
  const { mount: weaponMount, models: weaponModels, muzzleFlash } = buildWeaponMeshes();
  weaponMount.rotation.x = Math.PI / 2;
  weaponMount.position.set(0, -0.045, 0.025);
  rightHand.add(weaponMount);

  // Build AnimationMixer & complete Mixamo Locomotion Clips
  const mixer = new THREE.AnimationMixer(skinnedMesh);
  const clips = buildMixamoLocomotionClips('mixamorig', true);
  const actions = {
    idle: mixer.clipAction(clips.idle),
    walk: mixer.clipAction(clips.walk),
    run: mixer.clipAction(clips.run),
    death: mixer.clipAction(clips.death),
  };

  actions.death.setLoop(THREE.LoopOnce, 1);
  actions.death.clampWhenFinished = true;

  actions.idle.play();
  actions.walk.play();
  actions.run.play();

  actions.idle.setEffectiveWeight(1);
  actions.walk.setEffectiveWeight(0);
  actions.run.setEffectiveWeight(0);
  actions.death.setEffectiveWeight(0);

  return {
    root,
    shadow,
    mixer,
    actions,
    bones: {
      hips,
      spine,
      spine1,
      head,
      rightArm,
      rightForeArm,
      rightHand,
      leftArm,
      leftForeArm,
      leftUpLeg,
      leftLeg,
      leftFoot,
      rightUpLeg,
      rightLeg,
      rightFoot,
    },
    weaponMount,
    weaponModels,
    muzzleFlash,
    dispose: () => {
      mergedGeo.dispose();
      bodyMat.dispose();
      skeleton.dispose();
    },
  };
}

export interface ImportedMixamoModel {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: {
    idle: THREE.AnimationAction | null;
    walk: THREE.AnimationAction | null;
    run: THREE.AnimationAction | null;
    death: THREE.AnimationAction | null;
    fallback: THREE.AnimationAction[];
  };
  bones: MixamoBonesMap;
  weaponMount: THREE.Group;
  weaponModels: Record<WeaponId, THREE.Group>;
  muzzleFlash: THREE.Mesh;
  dispose: () => void;
}

/**
 * Loads an arbitrary user-provided Mixamo .glb / .gltf / .fbx file locally
 * via ObjectURL (zero external 404s). Matches Mixamo bones & auto-applies
 * procedural Mixamo walk/run clips if the uploaded model came in T-Pose without animations.
 */
export async function loadMixamoFile(
  file: File,
  isSoftwareGl: boolean
): Promise<ImportedMixamoModel> {
  const url = URL.createObjectURL(file);
  const ext = file.name.toLowerCase().split('.').pop();

  try {
    let modelGroup: THREE.Group;
    let animations: THREE.AnimationClip[] = [];

    if (ext === 'fbx') {
      const loader = new FBXLoader();
      modelGroup = await loader.loadAsync(url);
      animations = modelGroup.animations || [];
    } else {
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(url);
      modelGroup = gltf.scene;
      animations = gltf.animations || [];
    }

    // Normalize height to 1.78m & ground at y=0
    const box = new THREE.Box3().setFromObject(modelGroup);
    const size = new THREE.Vector3();
    box.getSize(size);
    const height = Math.max(0.01, size.y);
    const scale = 1.78 / height;
    modelGroup.scale.multiplyScalar(scale);

    box.setFromObject(modelGroup);
    const center = new THREE.Vector3();
    box.getCenter(center);
    modelGroup.position.x -= center.x;
    modelGroup.position.z -= center.z;
    modelGroup.position.y -= box.min.y;

    let detectedPrefix = 'mixamorig';
    const bones: MixamoBonesMap = {
      hips: null,
      spine: null,
      spine1: null,
      head: null,
      rightArm: null,
      rightForeArm: null,
      rightHand: null,
      leftArm: null,
      leftForeArm: null,
      leftUpLeg: null,
      leftLeg: null,
      leftFoot: null,
      rightUpLeg: null,
      rightLeg: null,
      rightFoot: null,
    };

    modelGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = !isSoftwareGl;
        child.receiveShadow = true;
        child.frustumCulled = false;
      }
      if ((child as THREE.Bone).isBone) {
        const bone = child as THREE.Bone;
        const n = bone.name;
        if (n.startsWith('mixamorig:')) detectedPrefix = 'mixamorig:';
        else if (n.startsWith('mixamorig')) detectedPrefix = 'mixamorig';
        else if (/^Hips$/i.test(n)) detectedPrefix = '';

        if (!bones.hips && /Hips$/i.test(n)) bones.hips = bone;
        else if (!bones.spine && /Spine$/i.test(n)) bones.spine = bone;
        else if (!bones.spine1 && /Spine1$/i.test(n)) bones.spine1 = bone;
        else if (!bones.head && /Head$/i.test(n)) bones.head = bone;
        else if (!bones.rightArm && /RightArm$/i.test(n)) bones.rightArm = bone;
        else if (!bones.rightForeArm && /RightForeArm$/i.test(n)) bones.rightForeArm = bone;
        else if (!bones.rightHand && /RightHand$|hand_r$/i.test(n)) bones.rightHand = bone;
        else if (!bones.leftArm && /LeftArm$/i.test(n)) bones.leftArm = bone;
        else if (!bones.leftForeArm && /LeftForeArm$/i.test(n)) bones.leftForeArm = bone;
        else if (!bones.leftUpLeg && /LeftUpLeg$/i.test(n)) bones.leftUpLeg = bone;
        else if (!bones.leftLeg && /LeftLeg$/i.test(n)) bones.leftLeg = bone;
        else if (!bones.leftFoot && /LeftFoot$/i.test(n)) bones.leftFoot = bone;
        else if (!bones.rightUpLeg && /RightUpLeg$/i.test(n)) bones.rightUpLeg = bone;
        else if (!bones.rightLeg && /RightLeg$/i.test(n)) bones.rightLeg = bone;
        else if (!bones.rightFoot && /RightFoot$/i.test(n)) bones.rightFoot = bone;
      }
    });

    const { mount: weaponMount, models: weaponModels, muzzleFlash } = buildWeaponMeshes();
    if (bones.rightHand) {
      bones.rightHand.add(weaponMount);
      weaponMount.scale.setScalar(1 / scale);
      weaponMount.rotation.x = Math.PI / 2;
      weaponMount.position.set(0, -0.045 / scale, 0.025 / scale);
    } else {
      weaponMount.position.set(0.28, 1.15, 0.25);
      modelGroup.add(weaponMount);
    }

    const mixer = new THREE.AnimationMixer(modelGroup);

    let idleAction: THREE.AnimationAction | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    let runAction: THREE.AnimationAction | null = null;
    let deathAction: THREE.AnimationAction | null = null;
    const fallback: THREE.AnimationAction[] = [];

    if (animations.length === 0 && bones.hips) {
      // Uploaded character was exported in T-pose without animations: apply procedural Mixamo clips
      const proc = buildMixamoLocomotionClips(detectedPrefix, false);
      idleAction = mixer.clipAction(proc.idle);
      walkAction = mixer.clipAction(proc.walk);
      runAction = mixer.clipAction(proc.run);
      deathAction = mixer.clipAction(proc.death);
      deathAction.setLoop(THREE.LoopOnce, 1);
      deathAction.clampWhenFinished = true;
      idleAction.play();
      walkAction.play();
      runAction.play();
      idleAction.setEffectiveWeight(1);
      walkAction.setEffectiveWeight(0);
      runAction.setEffectiveWeight(0);
      deathAction.setEffectiveWeight(0);
    } else if (animations.length > 0) {
      for (const clip of animations) {
        const a = mixer.clipAction(clip);
        if (/death|die|dying|ko|fall/i.test(clip.name) && !deathAction) {
          deathAction = a;
          deathAction.setLoop(THREE.LoopOnce, 1);
          deathAction.clampWhenFinished = true;
          deathAction.setEffectiveWeight(0);
        } else if (/walk/i.test(clip.name) && !walkAction) {
          walkAction = a;
        } else if (/run|sprint/i.test(clip.name) && !runAction) {
          runAction = a;
        } else if (/idle|stand|breath/i.test(clip.name) && !idleAction) {
          idleAction = a;
        } else {
          fallback.push(a);
        }
      }

      if (!deathAction && bones.hips) {
        const proc = buildMixamoLocomotionClips(detectedPrefix, false);
        deathAction = mixer.clipAction(proc.death);
        deathAction.setLoop(THREE.LoopOnce, 1);
        deathAction.clampWhenFinished = true;
        deathAction.setEffectiveWeight(0);
      }

      if (idleAction || walkAction || runAction) {
        idleAction?.play();
        walkAction?.play();
        runAction?.play();
        idleAction?.setEffectiveWeight(1);
        walkAction?.setEffectiveWeight(0);
        runAction?.setEffectiveWeight(0);
      } else {
        // Only 1 generic clip (e.g., user exported "Walking.fbx" from Mixamo where clip is named "mixamo.com")
        const primary = fallback[0];
        if (primary) {
          primary.play();
          walkAction = primary;
          runAction = primary;
        }
      }
    }

    const root = new THREE.Group();
    root.add(modelGroup);

    return {
      root,
      mixer,
      actions: {
        idle: idleAction,
        walk: walkAction,
        run: runAction,
        death: deathAction,
        fallback,
      },
      bones,
      weaponMount,
      weaponModels,
      muzzleFlash,
      dispose: () => {
        mixer.stopAllAction();
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry?.dispose();
          }
        });
      },
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
