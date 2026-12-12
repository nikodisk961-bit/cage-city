import * as THREE from 'three';
import { VehicleCategory, VehicleKind } from '../types/game';

export interface VehicleModelResult {
  group: THREE.Group;
  chassisGroup: THREE.Group;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  headlightL: THREE.Mesh;
  headlightR: THREE.Mesh;
  taillightMat: THREE.MeshStandardMaterial;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  category: VehicleCategory;
  propeller?: THREE.Object3D;
  mainRotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  afterburner?: THREE.Mesh;
}

export interface CharacterModelResult {
  group: THREE.Group;
  hips: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  gunMesh: THREE.Group;
  muzzleFlash: THREE.Mesh;
  shirtMat: THREE.MeshStandardMaterial;
}

export interface VehicleProfile {
  name: string;
  category: VehicleCategory;
  length: number;
  width: number;
  bodyH: number;
  cabinLen: number;
  cabinH: number;
  wheelRadius: number;
  maxSpeed: number;
  accel: number;
  mass: number;
  drag: number;
  grip: number;
  takeoffSpeed?: number;
}

const VEHICLE_PROFILES: Record<VehicleKind, VehicleProfile> = {
  sedan: {
    name: 'Solis Accord',
    category: 'car',
    length: 4.62,
    width: 1.86,
    bodyH: 0.62,
    cabinLen: 2.26,
    cabinH: 0.54,
    wheelRadius: 0.35,
    maxSpeed: 36,
    accel: 20,
    mass: 1520,
    drag: 0.014,
    grip: 9.2,
  },
  suv: {
    name: 'Solis Trail SUV',
    category: 'car',
    length: 4.68,
    width: 1.94,
    bodyH: 0.74,
    cabinLen: 2.6,
    cabinH: 0.64,
    wheelRadius: 0.4,
    maxSpeed: 34,
    accel: 18.5,
    mass: 1880,
    drag: 0.018,
    grip: 8.4,
  },
  hatchback: {
    name: 'Solis Civic Hatch',
    category: 'car',
    length: 4.18,
    width: 1.82,
    bodyH: 0.6,
    cabinLen: 2.25,
    cabinH: 0.56,
    wheelRadius: 0.34,
    maxSpeed: 35,
    accel: 21,
    mass: 1340,
    drag: 0.015,
    grip: 9.8,
  },
  van: {
    name: 'Solis Cargo Van',
    category: 'car',
    length: 5.05,
    width: 1.98,
    bodyH: 0.84,
    cabinLen: 3.45,
    cabinH: 0.88,
    wheelRadius: 0.38,
    maxSpeed: 29,
    accel: 14,
    mass: 2480,
    drag: 0.024,
    grip: 7.4,
  },
  sports: {
    name: 'Cheetah GT',
    category: 'car',
    length: 4.55,
    width: 1.96,
    bodyH: 0.54,
    cabinLen: 1.95,
    cabinH: 0.46,
    wheelRadius: 0.36,
    maxSpeed: 47,
    accel: 27,
    mass: 1350,
    drag: 0.011,
    grip: 10.6,
  },
  muscle: {
    name: 'Sabre Turbo',
    category: 'car',
    length: 4.65,
    width: 1.96,
    bodyH: 0.62,
    cabinLen: 2.08,
    cabinH: 0.5,
    wheelRadius: 0.38,
    maxSpeed: 41,
    accel: 24,
    mass: 1680,
    drag: 0.014,
    grip: 8.2,
  },
  supercar: {
    name: 'Infernus V12',
    category: 'car',
    length: 4.58,
    width: 2.04,
    bodyH: 0.48,
    cabinLen: 1.86,
    cabinH: 0.42,
    wheelRadius: 0.36,
    maxSpeed: 56,
    accel: 34,
    mass: 1280,
    drag: 0.009,
    grip: 11.4,
  },
  taxi: {
    name: 'Kaufman Cab',
    category: 'car',
    length: 4.6,
    width: 1.88,
    bodyH: 0.64,
    cabinLen: 2.28,
    cabinH: 0.56,
    wheelRadius: 0.35,
    maxSpeed: 35,
    accel: 19,
    mass: 1550,
    drag: 0.015,
    grip: 8.8,
  },
  pickup: {
    name: 'Bobcat F-150',
    category: 'car',
    length: 4.95,
    width: 2.04,
    bodyH: 0.78,
    cabinLen: 1.75,
    cabinH: 0.64,
    wheelRadius: 0.42,
    maxSpeed: 34,
    accel: 18,
    mass: 2250,
    drag: 0.019,
    grip: 7.8,
  },
  police: {
    name: 'SSPD Interceptor',
    category: 'car',
    length: 4.66,
    width: 1.92,
    bodyH: 0.64,
    cabinLen: 2.3,
    cabinH: 0.56,
    wheelRadius: 0.37,
    maxSpeed: 44,
    accel: 26,
    mass: 1740,
    drag: 0.013,
    grip: 9.8,
  },
  ambulance: {
    name: 'Solis EMS Ambulance',
    category: 'car',
    length: 5.7,
    width: 2.18,
    bodyH: 0.85,
    cabinLen: 4.2,
    cabinH: 1.28,
    wheelRadius: 0.42,
    maxSpeed: 36,
    accel: 17,
    mass: 3200,
    drag: 0.025,
    grip: 7.2,
  },
  firetruck: {
    name: 'NCFD Fire Engine',
    category: 'car',
    length: 7.6,
    width: 2.42,
    bodyH: 1.1,
    cabinLen: 6.4,
    cabinH: 1.35,
    wheelRadius: 0.5,
    maxSpeed: 31,
    accel: 13.5,
    mass: 6800,
    drag: 0.03,
    grip: 6.4,
  },
  bus: {
    name: 'Metro Transit Coach',
    category: 'car',
    length: 9.2,
    width: 2.46,
    bodyH: 1.1,
    cabinLen: 8.6,
    cabinH: 1.65,
    wheelRadius: 0.48,
    maxSpeed: 28,
    accel: 11,
    mass: 8400,
    drag: 0.032,
    grip: 6.2,
  },
  truck: {
    name: 'Brute Hauler Rig',
    category: 'car',
    length: 7.4,
    width: 2.4,
    bodyH: 1.05,
    cabinLen: 2.3,
    cabinH: 1.55,
    wheelRadius: 0.5,
    maxSpeed: 30,
    accel: 12.5,
    mass: 6200,
    drag: 0.029,
    grip: 6.5,
  },
  moto: {
    name: 'PCJ-600 Sportbike',
    category: 'bike',
    length: 2.18,
    width: 0.78,
    bodyH: 0.46,
    cabinLen: 0.9,
    cabinH: 0.35,
    wheelRadius: 0.32,
    maxSpeed: 50,
    accel: 32,
    mass: 240,
    drag: 0.011,
    grip: 11.2,
  },
  prop_plane: {
    name: 'Dodo Cessna 172',
    category: 'plane',
    length: 8.2,
    width: 10.6,
    bodyH: 1.2,
    cabinLen: 3.1,
    cabinH: 1.1,
    wheelRadius: 0.28,
    maxSpeed: 74,
    accel: 24,
    mass: 1100,
    drag: 0.008,
    grip: 6.5,
    takeoffSpeed: 21,
  },
  jet_plane: {
    name: 'Hydra F-16 Fighter',
    category: 'plane',
    length: 11.6,
    width: 8.8,
    bodyH: 1.2,
    cabinLen: 3.4,
    cabinH: 0.85,
    wheelRadius: 0.32,
    maxSpeed: 118,
    accel: 46,
    mass: 3600,
    drag: 0.005,
    grip: 7.8,
    takeoffSpeed: 28,
  },
  airliner: {
    name: 'Shamal Executive Jet',
    category: 'plane',
    length: 14.2,
    width: 13.4,
    bodyH: 1.65,
    cabinLen: 8.4,
    cabinH: 1.55,
    wheelRadius: 0.42,
    maxSpeed: 96,
    accel: 28,
    mass: 8500,
    drag: 0.006,
    grip: 6.0,
    takeoffSpeed: 26,
  },
  helicopter: {
    name: 'Maverick Chopper',
    category: 'helicopter',
    length: 9.8,
    width: 3.2,
    bodyH: 1.45,
    cabinLen: 4.2,
    cabinH: 1.4,
    wheelRadius: 0.28,
    maxSpeed: 64,
    accel: 26,
    mass: 2200,
    drag: 0.015,
    grip: 7.5,
    takeoffSpeed: 0,
  },
};

export function getVehicleProfile(kind: VehicleKind): VehicleProfile {
  return VEHICLE_PROFILES[kind];
}

/**
 * Creates a cleanly faceted tapered 3D trapezoidal greenhouse prism with inward-angled
 * side windows, raked windshield, and angled rear window.
 */
function createTaperedCabinGeo(
  botW: number,
  topW: number,
  frontBotZ: number,
  frontTopZ: number,
  rearBotZ: number,
  rearTopZ: number,
  height: number
): THREE.BufferGeometry {
  const bW = botW * 0.5;
  const tW = topW * 0.5;
  const v = [
    [-bW, 0, frontBotZ],
    [bW, 0, frontBotZ],
    [bW, 0, rearBotZ],
    [-bW, 0, rearBotZ],
    [-tW, height, frontTopZ],
    [tW, height, frontTopZ],
    [tW, height, rearTopZ],
    [-tW, height, rearTopZ],
  ];
  const quads = [
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [2, 3, 7, 6],
    [3, 0, 4, 7],
    [1, 2, 6, 5],
    [3, 2, 1, 0],
  ];
  const positions: number[] = [];
  for (const [a, b, c, d] of quads) {
    positions.push(...v[a], ...v[b], ...v[c], ...v[a], ...v[c], ...v[d]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeAircraftWheel(radius: number, isSoftwareGl: boolean): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.3, metalness: 0.8 });
  const tireGeo = new THREE.CylinderGeometry(radius, radius, 0.16, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 0.17, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = !isSoftwareGl;
  const rim = new THREE.Mesh(rimGeo, rimMat);
  g.add(tire, rim);
  return g;
}

export function buildVehicleModel(
  kind: VehicleKind,
  paintHex: number,
  contactShadowTex: THREE.Texture,
  isSoftwareGl: boolean
): VehicleModelResult {
  const spec = VEHICLE_PROFILES[kind];
  const group = new THREE.Group();
  const chassisGroup = new THREE.Group();
  group.add(chassisGroup);

  const shadowGeo = new THREE.PlaneGeometry(spec.width * 1.18, spec.length * 1.15);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowPlane = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: spec.category === 'plane' || spec.category === 'helicopter' ? 0.36 : 0.62,
      depthWrite: false,
    })
  );
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: 0.54,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.72,
    metalness: 0.18,
  });

  const wheelWellMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.92,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.14,
    metalness: 0.92,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1320,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.78 : 0.84,
  });

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.85,
    roughness: 0.05,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.05,
    roughness: 0.15,
  });

  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  // =========================================================================
  // SPECIALIZED: MOTORCYCLE ('moto')
  // =========================================================================
  if (kind === 'moto') {
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.88 });
    const rimGeo = new THREE.CylinderGeometry(spec.wheelRadius * 0.64, spec.wheelRadius * 0.64, 0.16, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const tireGeo = new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, 0.15, 20);
    tireGeo.rotateZ(Math.PI / 2);

    for (const [wz, isFront] of [
      [0.72, true],
      [-0.72, false],
    ] as Array<[number, boolean]>) {
      const steer = new THREE.Group();
      steer.position.set(0, spec.wheelRadius, wz);
      const spin = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = !isSoftwareGl;
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      spin.add(tire, rim);
      steer.add(spin);
      if (isFront) {
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.72, 8), chromeMat);
        fork.position.set(0, 0.28, -0.08);
        fork.rotation.x = -0.35;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.05), trimMat);
        bar.position.set(0, 0.62, -0.18);
        steer.add(fork, bar);
        frontSteerPivots.push(steer);
      }
      group.add(steer);
      wheels.push(spin);
    }

    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.62), trimMat);
    engineBlock.position.set(0, 0.44, 0);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.58), bodyMaterial);
    tank.position.set(0, 0.76, 0.16);
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.56), bodyMaterial);
    fairing.position.set(0, 0.72, 0.52);
    fairing.rotation.x = 0.28;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.04), glassMat);
    windshield.position.set(0, 0.96, 0.54);
    windshield.rotation.x = -0.58;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.58), trimMat);
    seat.position.set(0, 0.72, -0.32);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.48), bodyMaterial);
    tail.position.set(0, 0.76, -0.66);
    tail.rotation.x = -0.22;
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.68, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.2, 0.34, -0.45);
    const headlightL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.06), headMat);
    headlightL.position.set(0, 0.78, 0.78);
    const headlightR = headlightL.clone();
    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.05), taillightMat);
    taillight.position.set(0, 0.8, -0.92);

    chassisGroup.add(engineBlock, tank, fairing, windshield, seat, tail, exhaust, headlightL, taillight);
    return {
      group,
      chassisGroup,
      wheels,
      frontSteerPivots,
      headlightL,
      headlightR,
      taillightMat,
      bodyMaterial,
      category: 'bike',
    };
  }

  // =========================================================================
  // SPECIALIZED: AIRCRAFT ('prop_plane', 'jet_plane', 'airliner', 'helicopter')
  // =========================================================================
  if (spec.category === 'plane' || spec.category === 'helicopter') {
    const whiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      metalness: 0.28,
      roughness: 0.24,
      clearcoat: 0.9,
    });
    const wingMat = new THREE.MeshPhysicalMaterial({
      color: kind === 'jet_plane' ? paintHex : 0xe2e8f0,
      metalness: 0.42,
      roughness: 0.26,
      clearcoat: 0.8,
    });

    const headlightL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.16, 0.12), headMat);
    const headlightR = headlightL.clone();
    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.12), taillightMat);

    if (kind === 'helicopter') {
      // Landing skids
      const skidMat = trimMat;
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.4, 8), skidMat);
        rail.rotation.x = Math.PI / 2;
        rail.position.set(side * 1.12, 0.1, 0.1);
        const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8), skidMat);
        strutF.position.set(side * 0.9, 0.45, 1.0);
        strutF.rotation.z = side * 0.36;
        const strutR = strutF.clone();
        strutR.position.z = -1.0;
        chassisGroup.add(rail, strutF, strutR);
      }

      // Main cabin pod + canopy
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.55, 3.6), bodyMaterial);
      cabin.position.set(0, 1.38, 0.3);
      cabin.castShadow = !isSoftwareGl;
      const noseGlass = new THREE.Mesh(new THREE.SphereGeometry(1.06, 16, 12), glassMat);
      noseGlass.scale.set(0.95, 0.74, 1.28);
      noseGlass.position.set(0, 1.42, 1.65);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 3.4), whiteMat);
      stripe.position.set(0, 1.25, 0.3);

      // Tail boom + fin + stabilizer
      const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 5.2, 12), bodyMaterial);
      boom.rotation.x = Math.PI / 2;
      boom.position.set(0, 1.55, -3.5);
      boom.castShadow = !isSoftwareGl;

      const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.95), bodyMaterial);
      vFin.position.set(0, 2.05, -5.75);
      vFin.rotation.x = -0.25;
      const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.55), wingMat);
      hStab.position.set(0, 1.55, -4.8);

      // Turbine housing on roof
      const turbine = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 2.0), trimMat);
      turbine.position.set(0, 2.38, 0.1);

      // Main 4-blade rotor
      const mainRotor = new THREE.Group();
      mainRotor.position.set(0, 2.86, 0.15);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12), chromeMat);
      mainRotor.add(hub);
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.9), trimMat);
        blade.position.z = 2.45;
        const arm = new THREE.Group();
        arm.rotation.y = (b * Math.PI) / 2;
        arm.add(blade);
        mainRotor.add(arm);
      }

      // Tail 2-blade rotor
      const tailRotor = new THREE.Group();
      tailRotor.position.set(0.22, 2.08, -5.8);
      const tBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.45, 0.14), trimMat);
      const tBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 1.45), trimMat);
      tailRotor.add(tBlade1, tBlade2);

      headlightL.position.set(0, 0.72, 2.45);
      taillight.position.set(0, 2.68, -5.95);
      chassisGroup.add(
        cabin,
        noseGlass,
        stripe,
        boom,
        vFin,
        hStab,
        turbine,
        mainRotor,
        tailRotor,
        headlightL,
        taillight
      );

      return {
        group,
        chassisGroup,
        wheels,
        frontSteerPivots,
        headlightL,
        headlightR,
        taillightMat,
        bodyMaterial,
        category: 'helicopter',
        mainRotor,
        tailRotor,
      };
    }

    if (kind === 'prop_plane') {
      // Cessna-style high-wing prop plane
      const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.38, 4.4), whiteMat);
      fuselage.position.set(0, 1.42, 0.4);
      fuselage.castShadow = !isSoftwareGl;

      const trimStripe = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 4.3), bodyMaterial);
      trimStripe.position.set(0, 1.3, 0.4);

      const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.74, 1.45, 14), bodyMaterial);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 1.36, 3.22);

      const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.68, 1.9), glassMat);
      cockpit.position.set(0, 1.92, 0.8);

      const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.68, 3.4, 12), whiteMat);
      tailBoom.rotation.x = Math.PI / 2;
      tailBoom.position.set(0, 1.42, -3.1);

      // High straight main wing + struts
      const wing = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.16, 1.65), wingMat);
      wing.position.set(0, 2.28, 0.45);
      wing.castShadow = !isSoftwareGl;

      for (const side of [-1, 1]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8), trimMat);
        strut.position.set(side * 1.9, 1.55, 0.45);
        strut.rotation.z = side * 0.92;
        const wingTip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 1.66), bodyMaterial);
        wingTip.position.set(side * 5.05, 2.28, 0.45);
        chassisGroup.add(strut, wingTip);
      }

      const hTail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.82), wingMat);
      hTail.position.set(0, 1.5, -4.3);
      const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 1.15), bodyMaterial);
      vTail.position.set(0, 2.22, -4.15);
      vTail.rotation.x = -0.22;

      // Propeller + Spinner
      const propeller = new THREE.Group();
      propeller.position.set(0, 1.36, 4.02);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 12), chromeMat);
      spinner.rotation.x = Math.PI / 2;
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.16, 0.04), trimMat);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.05, 0.04), trimMat);
      propeller.add(spinner, blade1, blade2);

      // Tricycle gear
      const gearSpots: Array<[number, number, boolean]> = [
        [0, 2.7, true],
        [-1.1, -0.2, false],
        [1.1, -0.2, false],
      ];
      for (const [gx, gz, isFront] of gearSpots) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), chromeMat);
        strut.position.set(gx * 0.75, 0.56, gz);
        if (!isFront) strut.rotation.z = gx > 0 ? -0.35 : 0.35;
        chassisGroup.add(strut);
        const w = makeAircraftWheel(0.28, isSoftwareGl);
        w.position.set(gx, 0.28, gz);
        group.add(w);
        wheels.push(w);
        if (isFront) frontSteerPivots.push(w);
      }

      headlightL.position.set(-1.8, 2.2, 1.25);
      headlightR.position.set(1.8, 2.2, 1.25);
      taillight.position.set(0, 2.9, -4.5);
      chassisGroup.add(
        fuselage,
        trimStripe,
        nose,
        cockpit,
        tailBoom,
        wing,
        hTail,
        vTail,
        propeller,
        headlightL,
        headlightR,
        taillight
      );

      return {
        group,
        chassisGroup,
        wheels,
        frontSteerPivots,
        headlightL,
        headlightR,
        taillightMat,
        bodyMaterial,
        category: 'plane',
        propeller,
      };
    }

    if (kind === 'jet_plane') {
      // Fighter Jet (Hydra F-16)
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 6.8, 16), bodyMaterial);
      fuse.rotation.x = Math.PI / 2;
      fuse.position.set(0, 1.38, 0.2);
      fuse.castShadow = !isSoftwareGl;

      const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.76, 3.2, 16), trimMat);
      noseCone.rotation.x = Math.PI / 2;
      noseCone.position.set(0, 1.36, 5.15);

      const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), glassMat);
      canopy.scale.set(0.88, 0.76, 2.45);
      canopy.position.set(0, 1.98, 2.3);

      // Swept Delta Wings
      const deltaShape = new THREE.Shape();
      deltaShape.moveTo(0.6, 2.1);
      deltaShape.lineTo(4.35, -1.9);
      deltaShape.lineTo(4.35, -3.1);
      deltaShape.lineTo(0.6, -2.9);
      deltaShape.closePath();

      const wingGeo = new THREE.ExtrudeGeometry(deltaShape, { depth: 0.14, bevelEnabled: false });
      wingGeo.rotateX(-Math.PI / 2);
      const wingR = new THREE.Mesh(wingGeo, wingMat);
      wingR.position.set(0, 1.32, 0.2);
      wingR.castShadow = !isSoftwareGl;
      const wingL = wingR.clone();
      wingL.scale.x = -1;

      const hStab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 1.3), wingMat);
      hStab.position.set(0, 1.35, -3.9);
      const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 1.9), bodyMaterial);
      vFin.position.set(0, 2.55, -3.55);
      vFin.rotation.x = -0.35;

      // Side engine intakes & wingtip missiles
      for (const side of [-1, 1]) {
        const intake = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.56, 2.6), trimMat);
        intake.position.set(side * 0.92, 1.15, 1.35);
        const missile = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 8), whiteMat);
        missile.rotation.x = Math.PI / 2;
        missile.position.set(side * 4.35, 1.25, -2.1);
        chassisGroup.add(intake, missile);
      }

      // Afterburner Nozzle + Emissive Jet Flame Cone
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 0.9, 14), trimMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(0, 1.38, -3.65);

      const afterburner = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 2.6, 14),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
      );
      afterburner.rotation.x = -Math.PI / 2;
      afterburner.position.set(0, 1.38, -5.2);
      afterburner.scale.set(0.5, 0.5, 0.25);

      for (const [gx, gz, isFront] of [
        [0, 3.3, true],
        [-1.35, -1.2, false],
        [1.35, -1.2, false],
      ] as Array<[number, number, boolean]>) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8), chromeMat);
        strut.position.set(gx, 0.68, gz);
        chassisGroup.add(strut);
        const w = makeAircraftWheel(0.32, isSoftwareGl);
        w.position.set(gx, 0.32, gz);
        group.add(w);
        wheels.push(w);
        if (isFront) frontSteerPivots.push(w);
      }

      headlightL.position.set(0, 0.95, 3.6);
      taillight.position.set(0, 3.45, -4.1);
      chassisGroup.add(
        fuse,
        noseCone,
        canopy,
        wingR,
        wingL,
        hStab,
        vFin,
        nozzle,
        afterburner,
        headlightL,
        taillight
      );

      return {
        group,
        chassisGroup,
        wheels,
        frontSteerPivots,
        headlightL,
        headlightR,
        taillightMat,
        bodyMaterial,
        category: 'plane',
        afterburner,
      };
    }

    // Airliner / Executive Jet ('airliner')
    const cabinCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 8.6, 18), whiteMat);
    cabinCyl.rotation.x = Math.PI / 2;
    cabinCyl.position.set(0, 1.92, 0.2);
    cabinCyl.castShadow = !isSoftwareGl;

    const liveryBand = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.34, 8.4), bodyMaterial);
    liveryBand.position.set(0, 1.78, 0.2);

    const noseSphere = new THREE.Mesh(new THREE.SphereGeometry(1.12, 16, 12), whiteMat);
    noseSphere.scale.set(1, 1, 2.2);
    noseSphere.position.set(0, 1.88, 4.45);

    const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 1.25), glassMat);
    cockpitGlass.position.set(0, 2.35, 4.55);
    cockpitGlass.rotation.x = 0.42;

    const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.12, 3.4, 16), whiteMat);
    tailCone.rotation.x = -Math.PI / 2;
    tailCone.position.set(0, 1.98, -5.8);

    // Swept main wings + twin turbofans
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.2, 2.4), wingMat);
      wing.position.set(side * 3.45, 1.52, -0.35);
      wing.rotation.y = side * 0.32;
      wing.castShadow = !isSoftwareGl;

      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 2.2, 14), bodyMaterial);
      engine.rotation.x = Math.PI / 2;
      engine.position.set(side * 2.65, 1.12, 0.35);
      const intakeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.22, 14), chromeMat);
      intakeRing.rotation.x = Math.PI / 2;
      intakeRing.position.set(side * 2.65, 1.12, 1.4);

      chassisGroup.add(wing, engine, intakeRing);
    }

    // T-Tail
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.7, 2.1), bodyMaterial);
    vTail.position.set(0, 3.45, -5.3);
    vTail.rotation.x = -0.35;
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 1.1), wingMat);
    hTail.position.set(0, 4.6, -5.85);

    const afterburner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.5, 12),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.75 })
    );
    afterburner.rotation.x = Math.PI / 2;
    afterburner.position.set(0, 1.95, -6.9);

    for (const [gx, gz, isFront] of [
      [0, 4.4, true],
      [-1.7, -0.6, false],
      [1.7, -0.6, false],
    ] as Array<[number, number, boolean]>) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 8), chromeMat);
      strut.position.set(gx, 0.92, gz);
      chassisGroup.add(strut);
      const w = makeAircraftWheel(0.42, isSoftwareGl);
      w.position.set(gx, 0.42, gz);
      group.add(w);
      wheels.push(w);
      if (isFront) frontSteerPivots.push(w);
    }

    headlightL.position.set(0, 0.92, 4.65);
    taillight.position.set(0, 4.65, -6.3);
    chassisGroup.add(
      cabinCyl,
      liveryBand,
      noseSphere,
      cockpitGlass,
      tailCone,
      vTail,
      hTail,
      afterburner,
      headlightL,
      taillight
    );

    return {
      group,
      chassisGroup,
      wheels,
      frontSteerPivots,
      headlightL,
      headlightR,
      taillightMat,
      bodyMaterial,
      category: 'plane',
      afterburner,
    };
  }

  // =========================================================================
  // GROUND 4-WHEEL VEHICLES (Cars, Supercar, Ambulance, Firetruck, Bus, Truck)
  // =========================================================================
  const halfL = spec.length * 0.5;
  const wheelZFront = halfL * 0.62;
  const wheelZRear = -halfL * 0.62;
  const archR = spec.wheelRadius + 0.095;
  const groundClearance = spec.wheelRadius * 0.42;
  const beltY = groundClearance + spec.bodyH;

  // 1. Lower Body Side Profile WITH Carved Semicircular Wheel-Well Arches
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-halfL + 0.08, groundClearance + 0.06);
  bodyShape.lineTo(wheelZRear - archR, groundClearance + 0.04);
  bodyShape.absarc(wheelZRear, spec.wheelRadius * 0.95, archR, Math.PI, 0, true);
  bodyShape.lineTo(wheelZFront - archR, groundClearance + 0.03);
  bodyShape.absarc(wheelZFront, spec.wheelRadius * 0.95, archR, Math.PI, 0, true);
  bodyShape.lineTo(halfL - 0.1, groundClearance + 0.05);
  bodyShape.lineTo(halfL, groundClearance + 0.18);
  bodyShape.lineTo(halfL - 0.04, beltY * 0.76);

  if (kind === 'van' || kind === 'ambulance') {
    bodyShape.lineTo(halfL * 0.68, beltY * 0.95);
    bodyShape.lineTo(halfL * 0.56, beltY);
    bodyShape.lineTo(-halfL + 0.04, beltY);
  } else if (kind === 'bus' || kind === 'firetruck') {
    bodyShape.lineTo(halfL - 0.04, beltY);
    bodyShape.lineTo(-halfL + 0.04, beltY);
  } else if (kind === 'truck') {
    bodyShape.lineTo(halfL * 0.75, beltY);
    bodyShape.lineTo(-halfL + 0.04, beltY);
  } else if (kind === 'suv' || kind === 'hatchback') {
    bodyShape.lineTo(halfL * 0.52, beltY * 0.96);
    bodyShape.lineTo(halfL * 0.34, beltY);
    bodyShape.lineTo(-halfL + 0.06, beltY * 0.98);
  } else if (kind === 'pickup') {
    bodyShape.lineTo(halfL * 0.5, beltY * 0.97);
    bodyShape.lineTo(halfL * 0.3, beltY);
    bodyShape.lineTo(-halfL + 0.04, beltY * 0.96);
  } else if (kind === 'supercar') {
    bodyShape.lineTo(halfL * 0.58, beltY * 0.88);
    bodyShape.lineTo(halfL * 0.28, beltY);
    bodyShape.lineTo(-halfL * 0.58, beltY);
    bodyShape.lineTo(-halfL + 0.06, beltY * 0.95);
  } else {
    bodyShape.lineTo(halfL * 0.5, beltY * 0.95);
    bodyShape.lineTo(halfL * 0.3, beltY);
    bodyShape.lineTo(-halfL * 0.56, beltY);
    bodyShape.lineTo(-halfL * 0.94, beltY * 0.94);
  }
  bodyShape.lineTo(-halfL, beltY * 0.8);
  bodyShape.lineTo(-halfL, groundClearance + 0.16);
  bodyShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: spec.width - 0.12,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  lowerGeo.translate(0, 0, -(spec.width - 0.12) * 0.5);
  lowerGeo.rotateY(-Math.PI / 2);

  const lowerBody = new THREE.Mesh(lowerGeo, bodyMaterial);
  lowerBody.castShadow = !isSoftwareGl;
  lowerBody.receiveShadow = true;
  chassisGroup.add(lowerBody);

  const archLinerGeo = new THREE.CylinderGeometry(archR * 0.96, archR * 0.96, spec.width * 0.9, 16, 1, false, 0, Math.PI);
  archLinerGeo.rotateZ(Math.PI / 2);
  for (const wz of [wheelZFront, wheelZRear]) {
    const liner = new THREE.Mesh(archLinerGeo, wheelWellMat);
    liner.position.set(0, spec.wheelRadius * 0.95, wz);
    chassisGroup.add(liner);
  }

  if (kind === 'suv' || kind === 'pickup' || kind === 'van' || kind === 'ambulance') {
    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.02, 0.11, wheelZFront - wheelZRear - archR * 2.02),
      trimMat
    );
    rocker.position.set(0, groundClearance + 0.06, 0);
    chassisGroup.add(rocker);
  }

  // 2. Sculpted Tapered Greenhouse / Cab / Coach
  let frontBotZ = halfL * 0.34;
  let frontTopZ = halfL * 0.06;
  let rearBotZ = -halfL * 0.64;
  let rearTopZ = -halfL * 0.42;

  if (kind === 'suv') {
    frontBotZ = halfL * 0.38;
    frontTopZ = halfL * 0.1;
    rearBotZ = -halfL * 0.88;
    rearTopZ = -halfL * 0.74;
  } else if (kind === 'hatchback') {
    frontBotZ = halfL * 0.36;
    frontTopZ = halfL * 0.08;
    rearBotZ = -halfL * 0.88;
    rearTopZ = -halfL * 0.68;
  } else if (kind === 'van' || kind === 'ambulance') {
    frontBotZ = halfL * 0.64;
    frontTopZ = halfL * 0.44;
    rearBotZ = -halfL * 0.96;
    rearTopZ = -halfL * 0.9;
  } else if (kind === 'bus') {
    frontBotZ = halfL * 0.96;
    frontTopZ = halfL * 0.88;
    rearBotZ = -halfL * 0.96;
    rearTopZ = -halfL * 0.92;
  } else if (kind === 'truck' || kind === 'firetruck') {
    frontBotZ = halfL * 0.92;
    frontTopZ = halfL * 0.76;
    rearBotZ = halfL * 0.25;
    rearTopZ = halfL * 0.28;
  } else if (kind === 'pickup') {
    frontBotZ = halfL * 0.34;
    frontTopZ = halfL * 0.12;
    rearBotZ = -halfL * 0.24;
    rearTopZ = -halfL * 0.2;
  } else if (kind === 'supercar') {
    frontBotZ = halfL * 0.38;
    frontTopZ = halfL * 0.02;
    rearBotZ = -halfL * 0.52;
    rearTopZ = -halfL * 0.32;
  }

  const botW = spec.width * 0.89;
  const topW =
    kind === 'van' || kind === 'bus' || kind === 'ambulance' || kind === 'truck' || kind === 'firetruck'
      ? spec.width * 0.86
      : spec.width * 0.73;
  const cabinBaseY = beltY - 0.02;

  const glassGeo = createTaperedCabinGeo(
    botW,
    topW,
    frontBotZ,
    frontTopZ,
    rearBotZ,
    rearTopZ,
    spec.cabinH
  );
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.position.y = cabinBaseY;
  chassisGroup.add(glassMesh);

  const roofLen = frontTopZ - rearTopZ + 0.06;
  const roofGeo = new THREE.BoxGeometry(topW + 0.03, 0.06, roofLen);
  const roofMesh = new THREE.Mesh(roofGeo, bodyMaterial);
  roofMesh.position.set(0, cabinBaseY + spec.cabinH + 0.015, (frontTopZ + rearTopZ) * 0.5);
  roofMesh.castShadow = !isSoftwareGl;
  chassisGroup.add(roofMesh);

  const pillarGeo = new THREE.BoxGeometry(0.065, spec.cabinH * 1.06, 0.075);
  const aTilt = Math.atan2(frontBotZ - frontTopZ, spec.cabinH);
  const cTilt = Math.atan2(rearTopZ - rearBotZ, spec.cabinH);
  const midBotX = (botW + topW) * 0.25;
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(pillarGeo, bodyMaterial);
    aPillar.position.set(side * (midBotX - 0.01), cabinBaseY + spec.cabinH * 0.5, (frontBotZ + frontTopZ) * 0.5);
    aPillar.rotation.x = -aTilt;
    aPillar.rotation.z = side * 0.14;

    const cPillar = new THREE.Mesh(pillarGeo, bodyMaterial);
    cPillar.position.set(side * (midBotX - 0.01), cabinBaseY + spec.cabinH * 0.5, (rearBotZ + rearTopZ) * 0.5);
    cPillar.rotation.x = cTilt;
    cPillar.rotation.z = side * 0.14;

    if (kind === 'sedan' || kind === 'suv' || kind === 'hatchback' || kind === 'taxi' || kind === 'police') {
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.04, spec.cabinH * 0.96, 0.085), trimMat);
      bPillar.position.set(side * (midBotX + 0.01), cabinBaseY + spec.cabinH * 0.48, (frontTopZ + rearTopZ) * 0.42);
      bPillar.rotation.z = side * 0.14;
      chassisGroup.add(bPillar);
    }

    chassisGroup.add(aPillar, cPillar);
  }

  // Specialized Heavy/Utility Upper Structures
  const redEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });

  if (kind === 'ambulance') {
    const emsBox = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.96, spec.cabinH * 1.06, spec.length * 0.62),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
    );
    emsBox.position.set(0, cabinBaseY + spec.cabinH * 0.52, -halfL * 0.34);
    emsBox.castShadow = !isSoftwareGl;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.98, 0.24, spec.length * 0.625),
      redEmissiveMat
    );
    stripe.position.set(0, beltY + 0.26, -halfL * 0.34);
    chassisGroup.add(emsBox, stripe);
  } else if (kind === 'firetruck') {
    const pumpBody = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.94, spec.cabinH * 0.92, spec.length * 0.62),
      bodyMaterial
    );
    pumpBody.position.set(0, cabinBaseY + spec.cabinH * 0.46, -halfL * 0.32);
    pumpBody.castShadow = !isSoftwareGl;
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.16, spec.length * 0.72), chromeMat);
    ladder.position.set(0, cabinBaseY + spec.cabinH + 0.08, -halfL * 0.24);
    const hosePanel = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.96, 0.55, 1.4), chromeMat);
    hosePanel.position.set(0, beltY + 0.2, 0.2);
    chassisGroup.add(pumpBody, ladder, hosePanel);
  } else if (kind === 'truck') {
    const cargoContainer = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.96, spec.cabinH * 1.18, spec.length * 0.64),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42 })
    );
    cargoContainer.position.set(0, cabinBaseY + spec.cabinH * 0.58, -halfL * 0.33);
    cargoContainer.castShadow = !isSoftwareGl;
    for (const side of [-1, 1]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8), chromeMat);
      stack.position.set(side * (spec.width * 0.46), beltY + 0.9, halfL * 0.28);
      chassisGroup.add(stack);
    }
    chassisGroup.add(cargoContainer);
  } else if (kind === 'bus') {
    for (const ax of [-2.4, 0, 2.4]) {
      const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 1.3), trimMat);
      acUnit.position.set(0, cabinBaseY + spec.cabinH + 0.14, ax);
      chassisGroup.add(acUnit);
    }
    const destBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.2, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.4 })
    );
    destBoard.position.set(0, cabinBaseY + spec.cabinH - 0.15, halfL * 0.91);
    chassisGroup.add(destBoard);
  }

  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.88 });
  const dash = new THREE.Mesh(new THREE.BoxGeometry(botW * 0.82, 0.2, 0.34), seatMat);
  dash.position.set(0, cabinBaseY + 0.1, frontBotZ - 0.2);
  chassisGroup.add(dash);

  if (kind === 'pickup') {
    const bedFloor = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.78, 0.14, halfL * 0.68),
      trimMat
    );
    bedFloor.position.set(0, beltY - 0.04, -halfL * 0.6);
    chassisGroup.add(bedFloor);
  }

  if (kind === 'suv') {
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, roofLen * 0.85), trimMat);
      rail.position.set(side * (topW * 0.42), cabinBaseY + spec.cabinH + 0.06, (frontTopZ + rearTopZ) * 0.5);
      chassisGroup.add(rail);
    }
  } else if (kind === 'hatchback') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(topW * 0.94, 0.045, 0.2), bodyMaterial);
    lip.position.set(0, cabinBaseY + spec.cabinH + 0.03, rearTopZ - 0.07);
    chassisGroup.add(lip);
  } else if (kind === 'van') {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 1.35), trimMat);
    track.position.set(spec.width * 0.5 + 0.01, beltY * 0.72, -0.35);
    chassisGroup.add(track);
  }

  if (kind === 'police') {
    const doorStripe = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.02, spec.bodyH * 0.74, (frontBotZ - rearBotZ) * 0.76),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.1 })
    );
    doorStripe.position.set(0, groundClearance + spec.bodyH * 0.54, (frontBotZ + rearBotZ) * 0.5);
    chassisGroup.add(doorStripe);

    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.38, 0.14), trimMat);
    pushBar.position.set(0, groundClearance + 0.28, halfL + 0.08);
    chassisGroup.add(pushBar);
  }

  if (kind === 'taxi') {
    const cabStrip = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.015, 0.065, wheelZFront - wheelZRear - archR * 1.4),
      trimMat
    );
    cabStrip.position.set(0, groundClearance + spec.bodyH * 0.56, 0);
    chassisGroup.add(cabStrip);
  }

  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.1, 0.14);
  const handleGeo = new THREE.BoxGeometry(0.035, 0.032, 0.14);
  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(mirrorGeo, kind === 'van' || kind === 'pickup' ? trimMat : bodyMaterial);
    mirror.position.set(side * (spec.width * 0.5 + 0.06), beltY + 0.07, frontBotZ - 0.18);
    chassisGroup.add(mirror);

    const hFront = new THREE.Mesh(handleGeo, kind === 'sedan' || kind === 'suv' ? chromeMat : trimMat);
    hFront.position.set(side * (spec.width * 0.5 + 0.005), beltY - 0.12, 0.14);
    chassisGroup.add(hFront);
  }

  const grilleW = kind === 'pickup' || kind === 'suv' || kind === 'truck' ? spec.width * 0.54 : spec.width * 0.48;
  const grilleH = kind === 'pickup' || kind === 'suv' || kind === 'truck' ? 0.28 : 0.18;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(grilleW, grilleH, 0.06), trimMat);
  grille.position.set(0, groundClearance + spec.bodyH * 0.48, halfL + 0.025);

  const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(grilleW + 0.02, 0.028, 0.07), chromeMat);
  grilleBar.position.set(0, groundClearance + spec.bodyH * 0.48, halfL + 0.03);

  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.98, 0.15, 0.14),
    kind === 'van' || kind === 'bus' ? trimMat : bodyMaterial
  );
  frontBumper.position.set(0, groundClearance + 0.14, halfL + 0.03);

  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.98, 0.16, 0.14),
    kind === 'van' || kind === 'bus' ? trimMat : bodyMaterial
  );
  rearBumper.position.set(0, groundClearance + 0.16, -halfL - 0.025);

  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const plateRear = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.02), plateMat);
  plateRear.position.set(0, groundClearance + 0.34, -halfL - 0.05);
  const plateFront = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.02), plateMat);
  plateFront.position.set(0, groundClearance + 0.16, halfL + 0.1);

  const exhaustGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.16, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exhaustGeo, chromeMat);
  exL.position.set(-0.48, groundClearance + 0.08, -halfL - 0.07);
  chassisGroup.add(grille, grilleBar, frontBumper, rearBumper, plateRear, plateFront, exL);
  if (kind === 'sports' || kind === 'muscle' || kind === 'supercar' || kind === 'suv' || kind === 'police') {
    const exR = exL.clone();
    exR.position.x = 0.48;
    chassisGroup.add(exR);
  }

  const amberSignalMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  const hlGeo = new THREE.BoxGeometry(0.34, 0.12, 0.07);
  const headlightL = new THREE.Mesh(hlGeo, headMat);
  headlightL.position.set(-spec.width * 0.35, groundClearance + spec.bodyH * 0.56, halfL + 0.025);
  const headlightR = new THREE.Mesh(hlGeo, headMat);
  headlightR.position.set(spec.width * 0.35, groundClearance + spec.bodyH * 0.56, halfL + 0.025);

  const sigGeo = new THREE.BoxGeometry(0.08, 0.1, 0.07);
  const sigL = new THREE.Mesh(sigGeo, amberSignalMat);
  sigL.position.set(-spec.width * 0.46, groundClearance + spec.bodyH * 0.56, halfL - 0.02);
  const sigR = sigL.clone();
  sigR.position.x = spec.width * 0.46;

  const tlGeo = new THREE.BoxGeometry(0.4, 0.12, 0.07);
  const taillightL = new THREE.Mesh(tlGeo, taillightMat);
  taillightL.position.set(-spec.width * 0.35, groundClearance + spec.bodyH * 0.64, -halfL - 0.03);
  const taillightR = new THREE.Mesh(tlGeo, taillightMat);
  taillightR.position.set(spec.width * 0.35, groundClearance + spec.bodyH * 0.64, -halfL - 0.03);
  chassisGroup.add(headlightL, headlightR, sigL, sigR, taillightL, taillightR);

  if (kind === 'sports' || kind === 'supercar') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.94, 0.055, 0.32), trimMat);
    wing.position.set(0, beltY + 0.26, -halfL + 0.24);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.16), trimMat);
    strutL.position.set(-0.56, beltY + 0.13, -halfL + 0.24);
    const strutR = strutL.clone();
    strutR.position.x = 0.56;
    chassisGroup.add(wing, strutL, strutR);
    if (kind === 'supercar') {
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.85, 0.14, 0.22), trimMat);
      diffuser.position.set(0, groundClearance + 0.1, -halfL - 0.04);
      chassisGroup.add(diffuser);
    }
  } else if (kind === 'muscle') {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.62), trimMat);
    scoop.position.set(0, beltY + 0.03, halfL * 0.55);
    chassisGroup.add(scoop);
  } else if (kind === 'taxi') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.18, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfbbf24,
        emissiveIntensity: 1.0,
      })
    );
    sign.position.set(0, cabinBaseY + spec.cabinH + 0.11, (frontTopZ + rearTopZ) * 0.5);
    chassisGroup.add(sign);
  }

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  if (kind === 'police' || kind === 'ambulance' || kind === 'firetruck') {
    const barY = cabinBaseY + spec.cabinH + 0.1;
    const barZ = (frontTopZ + rearTopZ) * 0.5;
    const barCenter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.24), trimMat);
    barCenter.position.set(0, barY, barZ);
    sirenRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.13, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: kind === 'police' ? 0.4 : 2.2,
      })
    );
    sirenRed.position.set(-0.36, barY, barZ);
    sirenBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.13, 0.24),
      new THREE.MeshStandardMaterial({
        color: kind === 'police' ? 0x3b82f6 : 0xf8fafc,
        emissive: kind === 'police' ? 0x3b82f6 : 0xfef2f2,
        emissiveIntensity: kind === 'police' ? 0.4 : 2.0,
      })
    );
    sirenBlue.position.set(0.36, barY, barZ);
    chassisGroup.add(barCenter, sirenRed, sirenBlue);
  }

  // 8. Detailed 4 Wheel Assemblies
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.88, metalness: 0.04 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.35, metalness: 0.85 });
  const wheelGeo = new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, 0.28, 22);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimBarrelGeo = new THREE.CylinderGeometry(
    spec.wheelRadius * 0.62,
    spec.wheelRadius * 0.62,
    0.29,
    16
  );
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.3, spec.wheelRadius * 1.15, 0.06);
  const discGeo = new THREE.CylinderGeometry(spec.wheelRadius * 0.46, spec.wheelRadius * 0.46, 0.12, 14);
  discGeo.rotateZ(Math.PI / 2);

  const wheelX = spec.width * 0.45;
  const wheelPositions: Array<[number, number, boolean]> = [
    [-wheelX, wheelZFront, true],
    [wheelX, wheelZFront, true],
    [-wheelX, wheelZRear, false],
    [wheelX, wheelZRear, false],
  ];

  for (const [wx, wz, isFront] of wheelPositions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, spec.wheelRadius, wz);

    const disc = new THREE.Mesh(discGeo, discMat);
    steerPivot.add(disc);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = !isSoftwareGl;
    const rim = new THREE.Mesh(rimBarrelGeo, trimMat);
    spinGroup.add(tire, rim);

    const spokeMat = kind === 'van' || kind === 'bus' || kind === 'truck' ? trimMat : chromeMat;
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(spokeGeo, spokeMat);
      spoke.rotation.x = (s * Math.PI) / 3;
      spinGroup.add(spoke);
    }

    steerPivot.add(spinGroup);
    group.add(steerPivot);
    wheels.push(spinGroup);
    if (isFront) frontSteerPivots.push(steerPivot);
  }

  return {
    group,
    chassisGroup,
    wheels,
    frontSteerPivots,
    headlightL,
    headlightR,
    taillightMat,
    sirenRed,
    sirenBlue,
    bodyMaterial,
    category: 'car',
  };
}

export function buildCharacterModel(
  shirtHex: number,
  pantsHex: number,
  skinHex: number,
  isPolice: boolean,
  contactShadowTex: THREE.Texture,
  isSoftwareGl: boolean
): CharacterModelResult {
  const group = new THREE.Group();

  // Contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.05, 1.05);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
  );
  shadow.position.y = 0.025;
  group.add(shadow);

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.72, metalness: 0.06 });
  const jacketTrimMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.84, metalness: 0.03 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.58, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x271c15, roughness: 0.85 });

  // Hips root (y = 0.86)
  const hips = new THREE.Group();
  hips.position.y = 0.86;
  group.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.18, 12), pantsMat);
  pelvis.scale.set(1.25, 1, 0.82);
  hips.add(pelvis);

  // Articulated 2-segment Legs (Thigh -> Knee -> Calf -> Sneaker)
  const makeLeg = (xOffset: number) => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOffset, -0.04, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 6, 10), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = !isSoftwareGl;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.41, 0);
    hipPivot.add(kneePivot);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.28, 6, 10), pantsMat);
    calf.position.y = -0.2;
    calf.castShadow = !isSoftwareGl;
    kneePivot.add(calf);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), shoeMat);
    shoe.position.set(0, -0.39, 0.05);
    kneePivot.add(shoe);

    hips.add(hipPivot);
    return { hipPivot, kneePivot };
  };

  const legL = makeLeg(-0.125);
  const legR = makeLeg(0.125);

  // Articulated Upper Torso + Shoulders + Neck + Sculpted Head
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.08;
  hips.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.34, 8, 12), shirtMat);
  chest.scale.set(1.25, 1.0, 0.72);
  chest.position.y = 0.27;
  chest.castShadow = !isSoftwareGl;
  torsoGroup.add(chest);

  // Jacket lapel / tactical vest detail
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.08, 12), jacketTrimMat);
  collar.position.y = 0.51;
  torsoGroup.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.12, 10), skinMat);
  neck.position.y = 0.56;
  torsoGroup.add(neck);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.71;
  torsoGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), skinMat);
  cranium.scale.set(0.92, 1.12, 0.98);
  cranium.castShadow = !isSoftwareGl;
  headGroup.add(cranium);

  // Nose bridge for facial depth
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.045), skinMat);
  nose.position.set(0, -0.01, 0.15);
  headGroup.add(nose);

  if (isPolice) {
    const capCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.145, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 })
    );
    capCrown.position.set(0, 0.13, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.14), shoeMat);
    visor.position.set(0, 0.09, 0.15);
    headGroup.add(capCrown, visor);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.scale.set(0.95, 1.08, 1.02);
    hair.position.y = 0.03;
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.055, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.8, roughness: 0.1 })
    );
    shades.position.set(0, 0.025, 0.14);
    headGroup.add(hair, shades);
  }

  // Articulated 2-segment Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const makeArm = (xOffset: number) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(xOffset, 0.45, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 6, 10), shirtMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = !isSoftwareGl;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.29, 0);
    shoulderPivot.add(elbowPivot);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.21, 6, 10), skinMat);
    forearm.position.y = -0.14;
    forearm.castShadow = !isSoftwareGl;
    elbowPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
    hand.position.y = -0.29;
    elbowPivot.add(hand);

    torsoGroup.add(shoulderPivot);
    return { shoulderPivot, elbowPivot };
  };

  const armL = makeArm(-0.31);
  const armR = makeArm(0.31);

  // Detailed Service Pistol oriented forward along extended forearm (+90deg X aligns +Z barrel to -Y forearm)
  const gunMesh = new THREE.Group();
  gunMesh.position.set(0, -0.295, 0.025);
  gunMesh.rotation.x = Math.PI / 2;
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.88, roughness: 0.22 });
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.056, 0.25), gunMat);
  slide.position.set(0, 0.036, 0.115);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 8), gunMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.036, 0.25);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.056), jacketTrimMat);
  grip.position.set(0, -0.04, 0.025);
  grip.rotation.x = -0.22;

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  muzzleFlash.scale.set(0.8, 0.8, 2.0);
  muzzleFlash.position.set(0, 0.036, 0.29);
  muzzleFlash.visible = false;

  gunMesh.add(slide, barrel, grip, muzzleFlash);
  gunMesh.visible = false;
  armR.elbowPivot.add(gunMesh);

  if (isPolice) {
    const holster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.09), jacketTrimMat);
    holster.position.set(0.24, -0.02, 0.02);
    hips.add(holster);
  }

  return {
    group,
    hips,
    torsoGroup,
    headGroup,
    leftLeg: legL.hipPivot,
    leftKnee: legL.kneePivot,
    rightLeg: legR.hipPivot,
    rightKnee: legR.kneePivot,
    leftArm: armL.shoulderPivot,
    leftElbow: armL.elbowPivot,
    rightArm: armR.shoulderPivot,
    rightElbow: armR.elbowPivot,
    gunMesh,
    muzzleFlash,
    shirtMat,
  };
}
