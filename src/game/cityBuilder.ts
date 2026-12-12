import * as THREE from 'three';
import {
  BuildingCollider,
  CircleCollider,
  CityLayout,
  SafeHouseLocation,
  ShopLocation,
} from '../types/game';
import { ProceduralTextures } from './textures';
import {
  fbm2D,
  ridgedFbm2D,
  sampleBeachHeight,
  sampleCoastalPerimeterHeight,
  sampleParkHeight,
  samplePlayableGroundHeight,
} from './terrain';

export interface CityBuildResult {
  layout: CityLayout;
  streetLampBulbs: THREE.MeshStandardMaterial;
  buildingWindowLight: THREE.MeshStandardMaterial;
  skyDomeMat: THREE.ShaderMaterial;
  resprayPos: THREE.Vector3;
  oceanMesh: THREE.Mesh;
}

export function buildCityWorld(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  isSoftwareGl: boolean
): CityBuildResult {
  const roadCoords = [-210, -150, -90, -30, 30, 90, 150, 210];
  const roadWidth = 16;
  const worldHalfSize = 235;
  const colliders: BuildingCollider[] = [];
  const circleColliders: CircleCollider[] = [];

  // 0. Atmospheric Gradient Sky Dome (sized generously for high-altitude aircraft flight)
  const skyDomeGeo = new THREE.SphereGeometry(1250, 32, 20);
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1d4ed8) },
      horizonColor: { value: new THREE.Color(0xfdba74) },
      bottomColor: { value: new THREE.Color(0x7c2d12) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(horizonColor, bottomColor, clamp(-h * 3.0, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  scene.add(skyDome);

  // 1. Textured asphalt slab sized cleanly to the expanded 49-block city road grid (stops at x = 234.5 East Beach promenade)
  const groundGeo = new THREE.PlaneGeometry(470, 472);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.84,
    metalness: 0.06,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(-0.5, 0, 0);
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. Surrounding ocean water with wave normal map + sculpted East Beach dunes & surf
  const oceanGeo = new THREE.PlaneGeometry(2600, 2600);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    map: textures.water,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.16,
    metalness: 0.42,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -0.55;
  scene.add(oceanMesh);

  // Sculpted East Beach sand dunes & sloping seabed (x = 234..280, z = -248..248)
  const beachGeo = new THREE.PlaneGeometry(46, 496, 40, 140);
  beachGeo.rotateX(-Math.PI / 2);
  const beachPos = beachGeo.attributes.position;
  const beachColors = new Float32Array(beachPos.count * 3);
  const drySandCol = new THREE.Color(0xf4e3bb);
  const wetSandCol = new THREE.Color(0xb89660);
  const seabedCol = new THREE.Color(0x6d877f);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < beachPos.count; i++) {
    const wx = beachPos.getX(i) + 257;
    const wz = beachPos.getZ(i);
    const wy = sampleBeachHeight(wx, wz);
    beachPos.setY(i, wy);

    if (wy > -0.35) {
      const wetT = THREE.MathUtils.clamp((-wy) / 0.35, 0, 1);
      tmpCol.copy(drySandCol).lerp(wetSandCol, wetT * 0.45);
    } else {
      const seaT = THREE.MathUtils.clamp((-0.35 - wy) / 0.6, 0, 1);
      tmpCol.copy(wetSandCol).lerp(seabedCol, seaT);
    }
    beachColors[i * 3] = tmpCol.r;
    beachColors[i * 3 + 1] = tmpCol.g;
    beachColors[i * 3 + 2] = tmpCol.b;
  }
  beachGeo.setAttribute('color', new THREE.BufferAttribute(beachColors, 3));
  beachGeo.computeVertexNormals();
  beachGeo.computeTangents();

  const beachMat = new THREE.MeshStandardMaterial({
    map: textures.sand,
    normalMap: textures.sandNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  const beachMesh = new THREE.Mesh(beachGeo, beachMat);
  beachMesh.position.set(257, 0, 0);
  beachMesh.receiveShadow = true;
  scene.add(beachMesh);

  // Subtle shoreline surf foam ribbon hugging the East Beach waterline (y ~ -0.52)
  const surfGeo = new THREE.PlaneGeometry(5.2, 486, 4, 120);
  surfGeo.rotateX(-Math.PI / 2);
  const surfPos = surfGeo.attributes.position;
  for (let i = 0; i < surfPos.count; i++) {
    const lz = surfPos.getZ(i);
    const lx = surfPos.getX(i);
    const shoreWaveX = 262.8 + Math.sin(lz * 0.055) * 1.4 + Math.cos(lz * 0.024) * 0.9;
    surfPos.setX(i, shoreWaveX + lx);
    surfPos.setY(i, -0.51 + (lx < 0 ? 0.04 : -0.02));
  }
  surfGeo.computeVertexNormals();
  const surfMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.52,
    roughness: 0.35,
    depthWrite: false,
  });
  const surfMesh = new THREE.Mesh(surfGeo, surfMat);
  scene.add(surfMesh);

  // Coastal concrete/stone promenade curb along East Beach edge (x = 234.6)
  const promenadeCurb = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.36, 472),
    new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.88 })
  );
  promenadeCurb.position.set(234.6, 0.14, 0);
  promenadeCurb.receiveShadow = true;
  scene.add(promenadeCurb);

  // Sculpted Coastal Headlands, Grassy Bluffs & Granite Cliff Skirt around N/S/W island edges
  const buildCoastStrip = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    segX: number,
    segZ: number
  ) => {
    const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      const wy = sampleCoastalPerimeterHeight(wx, wz);
      pos.setY(i, wy);
    }
    geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    const bluffGrass = new THREE.Color(0x4b703d);
    const cliffGranite = new THREE.Color(0x6c655d);
    const tideBasalt = new THREE.Color(0x35322e);
    for (let i = 0; i < pos.count; i++) {
      const wy = pos.getY(i);
      const ny = norm.getY(i);
      if (wy < -0.15) {
        tmpCol.copy(tideBasalt).lerp(cliffGranite, THREE.MathUtils.clamp((wy + 1.2) / 1.1, 0, 1));
      } else if (ny > 0.8 && wy > 0.35) {
        const gBlend = THREE.MathUtils.smoothstep(ny, 0.8, 0.94);
        tmpCol.copy(cliffGranite).lerp(bluffGrass, gBlend);
      } else {
        tmpCol.copy(cliffGranite);
      }
      cols[i * 3] = tmpCol.r;
      cols[i * 3 + 1] = tmpCol.g;
      cols[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeTangents();
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        map: textures.rock,
        normalMap: textures.rockNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        vertexColors: true,
        roughness: 0.9,
        metalness: 0.04,
      })
    );
    mesh.position.set(cx, 0, cz);
    mesh.receiveShadow = true;
    scene.add(mesh);
  };

  // West, North, and South sculpted rocky bluffs wrapping the expanded city slab & airport
  buildCoastStrip(-265, 55, 62, 700, 28, 120);
  buildCoastStrip(0, -265, 540, 62, 110, 28);
  buildCoastStrip(0, 376, 540, 62, 110, 28);

  // Subtle solid stone embankment foundation beneath the city slab & south airport peninsula
  const islandBase = new THREE.Mesh(
    new THREE.BoxGeometry(472, 1.4, 472),
    new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 })
  );
  islandBase.position.y = -0.71;
  scene.add(islandBase);

  const airportBase = new THREE.Mesh(
    new THREE.BoxGeometry(472, 1.4, 116),
    new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 })
  );
  airportBase.position.set(0, -0.71, 290);
  scene.add(airportBase);

  // Sculpted Multi-Ridge Coastal Mountain Range (eroded FBM peaks, not toy cones)
  const mountainMat = new THREE.MeshStandardMaterial({
    map: textures.rock,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });
  const createMountainMassif = (
    mx: number,
    mz: number,
    size: number,
    peakH: number,
    seedOffset: number
  ) => {
    const segs = 44;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const half = size * 0.5;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const rNorm = Math.hypot(lx, lz) / half;
      const radialMask = Math.pow(THREE.MathUtils.clamp(1 - rNorm, 0, 1), 1.45);
      const ridge = ridgedFbm2D(lx * 0.013 + seedOffset, lz * 0.013 - seedOffset * 0.7, 4);
      const detail = fbm2D(lx * 0.028 - seedOffset, lz * 0.028 + seedOffset, 3);
      const h = -2.2 + radialMask * peakH * (0.45 + ridge * 0.75 + detail * 0.22);
      pos.setY(i, h);
    }
    geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    const footForest = new THREE.Color(0x2f4d2e);
    const chaparral = new THREE.Color(0x5a6140);
    const granite = new THREE.Color(0x6d675f);
    const crestRock = new THREE.Color(0xa69f96);

    for (let i = 0; i < pos.count; i++) {
      const wy = pos.getY(i);
      const ny = norm.getY(i);
      const altT = THREE.MathUtils.clamp(wy / peakH, 0, 1);
      if (altT < 0.28 && ny > 0.68) {
        tmpCol.copy(footForest).lerp(chaparral, altT / 0.28);
      } else if (altT < 0.65 || ny < 0.68) {
        tmpCol.copy(chaparral).lerp(granite, THREE.MathUtils.clamp((altT - 0.15) * 1.6, 0, 1));
      } else {
        tmpCol.copy(granite).lerp(crestRock, THREE.MathUtils.clamp((altT - 0.65) / 0.35, 0, 1));
      }
      cols[i * 3] = tmpCol.r;
      cols[i * 3 + 1] = tmpCol.g;
      cols[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeTangents();
    const massif = new THREE.Mesh(geo, mountainMat);
    massif.position.set(mx, 0, mz);
    scene.add(massif);
  };

  createMountainMassif(-450, -455, 380, 128, 1.4);
  createMountainMassif(-210, -490, 330, 102, 4.9);
  createMountainMassif(-495, -180, 340, 106, 8.2);
  createMountainMassif(150, -500, 310, 88, 12.1);
  createMountainMassif(-505, 160, 330, 94, 16.5);

  // 3. Road Markings: Double Yellow Centerlines + Zebra Crosswalks
  const dashGeo = new THREE.PlaneGeometry(0.24, 4.2);
  dashGeo.rotateX(-Math.PI / 2);
  const yellowLineMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const dashTransforms: Array<{ x: number; z: number; rotY: number }> = [];
  const crossTransforms: Array<{ x: number; z: number; rotY: number }> = [];

  for (const rc of roadCoords) {
    for (let d = -228; d <= 228; d += 7) {
      const nearCross = roadCoords.some((c) => Math.abs(d - c) < roadWidth * 0.65);
      if (!nearCross) {
        // Double centerline offset +/-0.24m
        dashTransforms.push({ x: rc - 0.24, z: d, rotY: 0 });
        dashTransforms.push({ x: rc + 0.24, z: d, rotY: 0 });
        dashTransforms.push({ x: d, z: rc - 0.24, rotY: Math.PI / 2 });
        dashTransforms.push({ x: d, z: rc + 0.24, rotY: Math.PI / 2 });
      }
    }
    // Crosswalks around intersections
    for (const rc2 of roadCoords) {
      for (let s = -6; s <= 6; s += 2) {
        crossTransforms.push({ x: rc + s, z: rc2 - 9.2, rotY: 0 });
        crossTransforms.push({ x: rc + s, z: rc2 + 9.2, rotY: 0 });
        crossTransforms.push({ x: rc - 9.2, z: rc2 + s, rotY: Math.PI / 2 });
        crossTransforms.push({ x: rc + 9.2, z: rc2 + s, rotY: Math.PI / 2 });
      }
    }
  }

  const dummy = new THREE.Object3D();
  const dashInst = new THREE.InstancedMesh(dashGeo, yellowLineMat, dashTransforms.length);
  dashTransforms.forEach((p, idx) => {
    dummy.position.set(p.x, 0.02, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.updateMatrix();
    dashInst.setMatrixAt(idx, dummy.matrix);
  });
  dashInst.instanceMatrix.needsUpdate = true;
  dashInst.computeBoundingSphere();
  scene.add(dashInst);

  const crossGeo = new THREE.PlaneGeometry(0.9, 2.8);
  crossGeo.rotateX(-Math.PI / 2);
  const whitePaintMat = new THREE.MeshBasicMaterial({
    color: 0xe4e4e7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const crossInst = new THREE.InstancedMesh(crossGeo, whitePaintMat, crossTransforms.length);
  crossTransforms.forEach((p, idx) => {
    dummy.position.set(p.x, 0.022, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.updateMatrix();
    crossInst.setMatrixAt(idx, dummy.matrix);
  });
  crossInst.instanceMatrix.needsUpdate = true;
  crossInst.computeBoundingSphere();
  scene.add(crossInst);

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    normalMap: textures.sidewalkNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.85,
    metalness: 0.04,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.9 });
  const buildingWindowLight = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const streetLampBulbs = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.5,
  });
  const storefrontGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
  });

  const lampPositions: Array<[number, number]> = [];
  const palmPositions: Array<[number, number]> = [];
  const trafficSignalPositions: Array<[number, number]> = [];

  const resprayBlockCenter = { x: -60, z: 0 };
  const resprayPos = new THREE.Vector3(-60, 0, -14);
  const policeStationPos = { x: 0, z: -45 };
  const shops: ShopLocation[] = [];
  let safeHouse: SafeHouseLocation = {
    id: 'ocean-view-safehouse',
    name: 'Ocean View Safe House',
    subtitle: 'Private Coastal Villa · Rest, Garage & Contract Board',
    x: 120,
    z: 0,
    entryX: 106.5,
    entryZ: 0,
    garageX: 118,
    garageZ: -14.5,
  };

  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let ix = 0; ix < roadCoords.length - 1; ix++) {
    for (let iz = 0; iz < roadCoords.length - 1; iz++) {
      const cx = (roadCoords[ix] + roadCoords[ix + 1]) / 2;
      const cz = (roadCoords[iz] + roadCoords[iz + 1]) / 2;
      const blockSize = roadCoords[ix + 1] - roadCoords[ix] - roadWidth;

      // Sidewalk pad + darker concrete curb lip
      const pad = new THREE.Mesh(new THREE.BoxGeometry(blockSize, 0.24, blockSize), sidewalkMat);
      pad.position.set(cx, 0.12, cz);
      pad.receiveShadow = true;
      scene.add(pad);

      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(blockSize + 0.35, 0.18, blockSize + 0.35),
        curbMat
      );
      curb.position.set(cx, 0.09, cz);
      scene.add(curb);

      const edge = blockSize / 2 - 1.4;
      lampPositions.push([cx - edge, cz - edge], [cx + edge, cz + edge]);
      palmPositions.push([cx + edge, cz - edge], [cx - edge, cz + edge]);
      if ((ix + iz) % 2 === 0) {
        trafficSignalPositions.push([cx - edge + 0.6, cz - edge + 0.6]);
      }

      // Pay 'n' Spray Garage
      if (Math.abs(cx - resprayBlockCenter.x) < 1 && Math.abs(cz - resprayBlockCenter.z) < 1) {
        const garageBody = new THREE.Mesh(
          new THREE.BoxGeometry(19, 7.6, 16),
          new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.72 })
        );
        garageBody.position.set(cx, 4.0, cz + 6);
        garageBody.castShadow = !isSoftwareGl;
        garageBody.receiveShadow = true;
        scene.add(garageBody);
        colliders.push({
          minX: cx - 9.5,
          maxX: cx + 9.5,
          minZ: cz + 6 - 8,
          maxZ: cz + 6 + 8,
          height: 7.6,
          color: '#52525b',
        });

        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(14, 3.2, 0.5),
          new THREE.MeshStandardMaterial({
            map: textures.respraySign,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.3,
          })
        );
        sign.position.set(cx, 8.9, cz - 2);
        scene.add(sign);

        const bayRing = new THREE.Mesh(
          new THREE.RingGeometry(3.2, 4.0, 28),
          new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
        );
        bayRing.rotation.x = -Math.PI / 2;
        bayRing.position.set(resprayPos.x, 0.27, resprayPos.z);
        scene.add(bayRing);
        continue;
      }

      // SSPD Police Precinct (0, -60)
      if (Math.abs(cx - 0) < 1 && Math.abs(cz + 60) < 1) {
        const stationBody = new THREE.Mesh(
          new THREE.BoxGeometry(26, 11.5, 17),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.18 })
        );
        stationBody.position.set(cx, 0.24 + 5.75, cz - 3);
        stationBody.castShadow = !isSoftwareGl;
        stationBody.receiveShadow = true;
        scene.add(stationBody);

        const blueTrim = new THREE.Mesh(
          new THREE.BoxGeometry(26.5, 0.9, 17.5),
          new THREE.MeshStandardMaterial({
            color: 0x2563eb,
            emissive: 0x1d4ed8,
            emissiveIntensity: 0.4,
            roughness: 0.3,
          })
        );
        blueTrim.position.set(cx, 0.24 + 11.2, cz - 3);
        scene.add(blueTrim);

        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(15, 3.2, 0.5),
          new THREE.MeshStandardMaterial({
            map: textures.policeSign,
            emissive: 0x3b82f6,
            emissiveIntensity: 0.35,
          })
        );
        sign.position.set(cx, 8.2, cz + 5.8);
        scene.add(sign);

        colliders.push({
          minX: cx - 13,
          maxX: cx + 13,
          minZ: cz - 11.5,
          maxZ: cz + 5.5,
          height: 11.5,
          color: '#1e3a8a',
        });
        continue;
      }

      // Ammu-Nation Tactical Gun Shops: (60, 0) & Northside (-120, -60)
      if (
        (Math.abs(cx - 60) < 1 && Math.abs(cz - 0) < 1) ||
        (Math.abs(cx + 120) < 1 && Math.abs(cz + 60) < 1)
      ) {
        const isNorth = cx < 0;
        const shopBody = new THREE.Mesh(
          new THREE.BoxGeometry(22, 7.2, 16),
          new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.68, metalness: 0.16 })
        );
        shopBody.position.set(cx, 0.24 + 3.6, cz + 4);
        shopBody.castShadow = !isSoftwareGl;
        shopBody.receiveShadow = true;
        scene.add(shopBody);

        const redAwning = new THREE.Mesh(
          new THREE.BoxGeometry(22.5, 0.8, 2.8),
          new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 })
        );
        redAwning.position.set(cx, 3.8, cz - 5.2);
        scene.add(redAwning);

        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(14.5, 3.0, 0.5),
          new THREE.MeshStandardMaterial({
            map: textures.ammuNationSign,
            emissive: 0xef4444,
            emissiveIntensity: 0.32,
          })
        );
        sign.position.set(cx, 6.2, cz - 4.2);
        scene.add(sign);

        const entryX = cx;
        const entryZ = cz - 13.5;
        const shopRing = new THREE.Mesh(
          new THREE.RingGeometry(1.4, 2.0, 28),
          new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
        );
        shopRing.rotation.x = -Math.PI / 2;
        shopRing.position.set(entryX, 0.28, entryZ);
        scene.add(shopRing);

        colliders.push({
          minX: cx - 11,
          maxX: cx + 11,
          minZ: cz - 4,
          maxZ: cz + 12,
          height: 7.44,
          color: '#7f1d1d',
        });
        shops.push({
          id: isNorth ? 'ammu-north' : 'ammu-downtown',
          kind: 'gunshop',
          name: isNorth ? 'Ammu-Nation Northside' : 'Ammu-Nation Tactical',
          subtitle: 'Firearms, Ammunition & Kevlar Body Armor',
          x: cx,
          z: cz,
          entryX,
          entryZ,
        });
        continue;
      }

      // 24/7 Diners & Convenience Markets: (0, 60), (60, -60), (-120, 120), (120, -120)
      if (
        (Math.abs(cx - 0) < 1 && Math.abs(cz - 60) < 1) ||
        (Math.abs(cx - 60) < 1 && Math.abs(cz + 60) < 1) ||
        (Math.abs(cx + 120) < 1 && Math.abs(cz - 120) < 1) ||
        (Math.abs(cx - 120) < 1 && Math.abs(cz + 120) < 1)
      ) {
        const martName =
          Math.abs(cx) < 1
            ? 'Solis 24/7 Diner'
            : cx === 60
              ? 'Harbor 24/7 Mart'
              : cx < 0
                ? 'Westside 24/7 Shop'
                : 'Uptown Corner Market';
        const martId =
          Math.abs(cx) < 1
            ? 'mart-plaza'
            : cx === 60
              ? 'mart-harbor'
              : cx < 0
                ? 'mart-westside'
                : 'mart-uptown';
        const storeBody = new THREE.Mesh(
          new THREE.BoxGeometry(18, 6.8, 22),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.12 })
        );
        storeBody.position.set(cx + 4, 0.24 + 3.4, cz);
        storeBody.castShadow = !isSoftwareGl;
        storeBody.receiveShadow = true;
        scene.add(storeBody);

        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.7, 22.4),
          new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45 })
        );
        canopy.position.set(cx - 6.2, 3.7, cz);
        scene.add(canopy);

        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 3.0, 14.5),
          new THREE.MeshStandardMaterial({
            map: textures.dinerSign,
            emissive: 0x10b981,
            emissiveIntensity: 0.32,
          })
        );
        sign.position.set(cx - 5.2, 5.9, cz);
        scene.add(sign);

        const entryX = cx - 13.5;
        const entryZ = cz;
        const shopRing = new THREE.Mesh(
          new THREE.RingGeometry(1.4, 2.0, 28),
          new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
        );
        shopRing.rotation.x = -Math.PI / 2;
        shopRing.position.set(entryX, 0.28, entryZ);
        scene.add(shopRing);

        colliders.push({
          minX: cx - 5,
          maxX: cx + 13,
          minZ: cz - 11,
          maxZ: cz + 11,
          height: 7.04,
          color: '#065f46',
        });
        shops.push({
          id: martId,
          kind: 'diner',
          name: martName,
          subtitle: 'Hot Meals, Energy Drinks & Trauma Medkits',
          x: cx,
          z: cz,
          entryX,
          entryZ,
        });
        continue;
      }

      // Sidewalk Espresso Cafes & Bistros with Outdoor Patio Seating: (-60, 60), (180, 60), (60, 120), (-60, 180)
      if (
        (Math.abs(cx + 60) < 1 && Math.abs(cz - 60) < 1) ||
        (Math.abs(cx - 180) < 1 && Math.abs(cz - 60) < 1) ||
        (Math.abs(cx - 60) < 1 && Math.abs(cz - 120) < 1) ||
        (Math.abs(cx + 60) < 1 && Math.abs(cz - 180) < 1)
      ) {
        const cafeName =
          cx === -60 && cz === 60
            ? 'Solis Roast Cafe'
            : cx === 180
              ? 'Boardwalk Espresso Cafe'
              : cx === 60
                ? 'Midtown Bistro & Cafe'
                : 'Runway Bean Cafe';
        const cafeId = `cafe-${cx}-${cz}`;

        const cafeBody = new THREE.Mesh(
          new THREE.BoxGeometry(20, 6.2, 16),
          new THREE.MeshStandardMaterial({ color: 0x573b2c, roughness: 0.72 })
        );
        cafeBody.position.set(cx, 0.24 + 3.1, cz + 4.5);
        cafeBody.castShadow = !isSoftwareGl;
        cafeBody.receiveShadow = true;
        scene.add(cafeBody);

        const cafeWindow = new THREE.Mesh(
          new THREE.BoxGeometry(16.5, 2.8, 0.35),
          new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.45,
            roughness: 0.2,
          })
        );
        cafeWindow.position.set(cx, 1.9, cz - 3.55);
        scene.add(cafeWindow);

        const cafeAwning = new THREE.Mesh(
          new THREE.BoxGeometry(20.6, 0.65, 3.6),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 })
        );
        cafeAwning.position.set(cx, 3.7, cz - 5.1);
        scene.add(cafeAwning);

        const cafeSign = new THREE.Mesh(
          new THREE.BoxGeometry(14.5, 2.8, 0.5),
          new THREE.MeshStandardMaterial({
            map: textures.cafeSign,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.34,
          })
        );
        cafeSign.position.set(cx, 5.6, cz - 3.75);
        scene.add(cafeSign);

        // Outdoor patio deck & umbrella tables
        const patioDeck = new THREE.Mesh(
          new THREE.BoxGeometry(21, 0.12, 8.5),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
        );
        patioDeck.position.set(cx, 0.27, cz - 7.8);
        patioDeck.receiveShadow = true;
        scene.add(patioDeck);

        const tableMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
        const poleMatCafe = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7 });
        const umbrellaMat = new THREE.MeshStandardMaterial({
          color: 0xb45309,
          roughness: 0.6,
          side: THREE.DoubleSide,
        });
        for (const txOff of [-5.5, 0, 5.5]) {
          const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 12), tableMat);
          tableTop.position.set(cx + txOff, 1.1, cz - 8.2);
          const tableStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.5, 8), poleMatCafe);
          tableStem.position.set(cx + txOff, 1.5, cz - 8.2);
          const parasol = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.65, 10), umbrellaMat);
          parasol.position.set(cx + txOff, 2.85, cz - 8.2);
          scene.add(tableTop, tableStem, parasol);
        }

        const entryX = cx;
        const entryZ = cz - 14.5;
        const shopRing = new THREE.Mesh(
          new THREE.RingGeometry(1.4, 2.0, 28),
          new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
        );
        shopRing.rotation.x = -Math.PI / 2;
        shopRing.position.set(entryX, 0.3, entryZ);
        scene.add(shopRing);

        colliders.push({
          minX: cx - 10,
          maxX: cx + 10,
          minZ: cz - 3.5,
          maxZ: cz + 12.5,
          height: 6.44,
          color: '#b45309',
        });
        shops.push({
          id: cafeId,
          kind: 'cafe',
          name: cafeName,
          subtitle: 'Artisan Espresso, Pastries & Energy Smoothies',
          x: cx,
          z: cz,
          entryX,
          entryZ,
        });
        continue;
      }

      // Ocean View Safe House Villa & Private Garage (cx=120, cz=0)
      if (Math.abs(cx - 120) < 1 && Math.abs(cz) < 1) {
        const stuccoMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.58 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.25 });
        const terracottaMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.48, metalness: 0.14 });
        const warmGlassMat = new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.52,
          roughness: 0.2,
          metalness: 0.35,
        });

        // Paved courtyard patio slab & private driveway apron
        const patio = new THREE.Mesh(
          new THREE.BoxGeometry(36, 0.12, 36),
          new THREE.MeshStandardMaterial({ map: textures.sidewalk, color: 0xcbd5e1, roughness: 0.78 })
        );
        patio.position.set(cx, 0.25, cz);
        patio.receiveShadow = true;
        scene.add(patio);

        // Main two-story coastal villa
        const villaLower = new THREE.Mesh(new THREE.BoxGeometry(17, 4.2, 18), stuccoMat);
        villaLower.position.set(cx + 4.5, 0.28 + 2.1, cz + 2.5);
        villaLower.castShadow = !isSoftwareGl;
        villaLower.receiveShadow = true;
        scene.add(villaLower);

        const villaUpper = new THREE.Mesh(new THREE.BoxGeometry(14, 3.6, 15), stuccoMat);
        villaUpper.position.set(cx + 5.5, 0.28 + 4.2 + 1.8, cz + 3.0);
        villaUpper.castShadow = !isSoftwareGl;
        villaUpper.receiveShadow = true;
        scene.add(villaUpper);

        const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.55, 16.4), terracottaMat);
        roofSlab.position.set(cx + 5.5, 0.28 + 8.0, cz + 3.0);
        scene.add(roofSlab);

        // Front balcony overhang & warm lit floor-to-ceiling windows
        const balconyFloor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 14.5), trimMat);
        balconyFloor.position.set(cx - 2.6, 4.48, cz + 2.8);
        const frontWindow = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.7, 10.5), warmGlassMat);
        frontWindow.position.set(cx - 3.9, 2.25, cz + 2.5);
        const upperWindow = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.3, 10.0), warmGlassMat);
        upperWindow.position.set(cx - 1.5, 6.2, cz + 3.0);
        scene.add(balconyFloor, frontWindow, upperWindow);

        // Attached open garage carport on the north end of the lot (z = -15.5)
        const garageRoof = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.45, 7.6), trimMat);
        garageRoof.position.set(cx - 2.0, 3.65, cz - 14.8);
        garageRoof.castShadow = !isSoftwareGl;
        scene.add(garageRoof);
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.4, 0.6), stuccoMat);
        backWall.position.set(cx - 2.0, 1.95, cz - 18.3);
        scene.add(backWall);

        // Private infinity plunge pool beside villa terrace
        const poolRim = new THREE.Mesh(
          new THREE.BoxGeometry(7.2, 0.34, 9.6),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
        );
        poolRim.position.set(cx - 8.5, 0.36, cz + 11.5);
        const poolWater = new THREE.Mesh(
          new THREE.BoxGeometry(6.0, 0.38, 8.4),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.12, metalness: 0.45 })
        );
        poolWater.position.set(cx - 8.5, 0.37, cz + 11.5);
        scene.add(poolRim, poolWater);

        // Illuminated Safe House marquee & glowing cyan entry pad
        const shSign = new THREE.Mesh(
          new THREE.BoxGeometry(0.5, 2.8, 13.5),
          new THREE.MeshStandardMaterial({
            map: textures.safeHouseSign,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.42,
          })
        );
        shSign.position.set(cx - 4.4, 5.8, cz + 2.5);
        scene.add(shSign);

        const entryX = cx - 13.5;
        const entryZ = cz;
        const entryRing = new THREE.Mesh(
          new THREE.RingGeometry(1.5, 2.25, 28),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
        );
        entryRing.rotation.x = -Math.PI / 2;
        entryRing.position.set(entryX, 0.3, entryZ);
        scene.add(entryRing);

        colliders.push({
          minX: cx - 4.2,
          maxX: cx + 13.2,
          minZ: cz - 6.8,
          maxZ: cz + 11.8,
          height: 8.5,
          color: '#0284c7',
        });

        safeHouse = {
          id: 'ocean-view-safehouse',
          name: 'Ocean View Safe House',
          subtitle: 'Private Coastal Villa · Rest, Garage & Contract Board',
          x: cx,
          z: cz,
          entryX,
          entryZ,
          garageX: cx - 2.0,
          garageZ: cz - 14.5,
        };
        continue;
      }

      // Central Plaza Landscaped Park (rolling grass mounds, stone walkways, soil beds & fountain)
      if (Math.abs(cx) < 1 && Math.abs(cz) < 1) {
        const parkSpan = blockSize - 5;
        const grassGeo = new THREE.PlaneGeometry(parkSpan, parkSpan, 36, 36);
        grassGeo.rotateX(-Math.PI / 2);
        const gPos = grassGeo.attributes.position;
        for (let gi = 0; gi < gPos.count; gi++) {
          const wx = gPos.getX(gi) + cx;
          const wz = gPos.getZ(gi) + cz;
          gPos.setY(gi, sampleParkHeight(wx, wz));
        }
        grassGeo.computeVertexNormals();
        grassGeo.computeTangents();
        const grass = new THREE.Mesh(
          grassGeo,
          new THREE.MeshStandardMaterial({
            map: textures.grass,
            normalMap: textures.grassNormal,
            normalScale: new THREE.Vector2(0.5, 0.5),
            roughness: 0.9,
            metalness: 0.02,
          })
        );
        grass.position.set(cx, 0, cz);
        grass.receiveShadow = true;
        scene.add(grass);

        // Low granite border curbing around the 4 park lawn quadrants (with openings for walkways)
        const curbLen = parkSpan * 0.5 - 2.3;
        const curbOffset = parkSpan * 0.5;
        const curbCenter = 2.3 + curbLen * 0.5;
        const parkCurbMat = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.85 });
        const curbSegments: Array<[number, number, number, number]> = [
          [cx - curbCenter, cz - curbOffset, curbLen, 0.45],
          [cx + curbCenter, cz - curbOffset, curbLen, 0.45],
          [cx - curbCenter, cz + curbOffset, curbLen, 0.45],
          [cx + curbCenter, cz + curbOffset, curbLen, 0.45],
          [cx - curbOffset, cz - curbCenter, 0.45, curbLen],
          [cx - curbOffset, cz + curbCenter, 0.45, curbLen],
          [cx + curbOffset, cz - curbCenter, 0.45, curbLen],
          [cx + curbOffset, cz + curbCenter, 0.45, curbLen],
        ];
        for (const [bx, bz, bw, bd] of curbSegments) {
          const seg = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.22, bd), parkCurbMat);
          seg.position.set(bx, 0.26, bz);
          seg.receiveShadow = true;
          scene.add(seg);
        }

        // Paved stone cross walkways & central fountain apron
        const walkwayMat = new THREE.MeshStandardMaterial({
          map: textures.sidewalk,
          color: 0xd4d4d8,
          roughness: 0.82,
        });
        const walkNS = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, parkSpan + 0.4), walkwayMat);
        walkNS.position.set(cx, 0.27, cz);
        walkNS.receiveShadow = true;
        const walkEW = new THREE.Mesh(new THREE.BoxGeometry(parkSpan + 0.4, 0.08, 4.6), walkwayMat);
        walkEW.position.set(cx, 0.27, cz);
        walkEW.receiveShadow = true;
        const plazaRing = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 9.2, 0.09, 32), walkwayMat);
        plazaRing.position.set(cx, 0.275, cz);
        plazaRing.receiveShadow = true;
        scene.add(walkNS, walkEW, plazaRing);

        const basin = new THREE.Mesh(
          new THREE.CylinderGeometry(5.5, 6.2, 0.9, 24),
          new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.45 })
        );
        basin.position.set(cx, 0.65, cz);
        scene.add(basin);
        const waterDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(4.9, 4.9, 0.95, 24),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.45 })
        );
        waterDisc.position.set(cx, 0.67, cz);
        scene.add(waterDisc);
        circleColliders.push({ x: cx, z: cz, radius: 6.1 });
        continue;
      }

      // Multi-part Realistic Buildings
      const isDowntown = Math.abs(cx) <= 130 && Math.abs(cz) <= 130;
      const subLayouts: Array<[number, number, number, number]> =
        rand() > 0.45
          ? [
              [-9.5, -8.5, 16, 17],
              [9.5, -8.5, 16, 17],
              [0, 9.5, 34, 15],
            ]
          : [
              [-9.5, 0, 16, 33],
              [9.5, 0, 16, 33],
            ];

      for (const [ox, oz, bw, bd] of subLayouts) {
        const h = isDowntown ? 24 + Math.floor(rand() * 34) : 10 + Math.floor(rand() * 14);
        const facadeTex =
          textures.buildingFacades[Math.floor(rand() * textures.buildingFacades.length)];

        // Ground-floor retail lobby plinth
        const lobbyH = 3.6;
        const lobby = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.25, lobbyH, bd + 0.25),
          storefrontGlassMat
        );
        lobby.position.set(cx + ox, 0.24 + lobbyH / 2, cz + oz);
        scene.add(lobby);

        // Main tower shaft
        const towerH = h - lobbyH;
        const bMesh = new THREE.Mesh(
          new THREE.BoxGeometry(bw, towerH, bd),
          new THREE.MeshStandardMaterial({
            map: facadeTex,
            normalMap: textures.buildingNormal,
            normalScale: new THREE.Vector2(0.55, 0.55),
            roughness: 0.52,
            metalness: 0.22,
          })
        );
        bMesh.position.set(cx + ox, 0.24 + lobbyH + towerH / 2, cz + oz);
        bMesh.castShadow = !isSoftwareGl;
        bMesh.receiveShadow = true;
        scene.add(bMesh);

        // Cornice ledge + flat landable roof deck (small utility penthouse tucked off-center)
        const cornice = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.6, 0.6, bd + 0.6),
          curbMat
        );
        cornice.position.set(cx + ox, 0.24 + h + 0.3, cz + oz);
        scene.add(cornice);

        if (h > 22) {
          const roofCap = new THREE.Mesh(
            new THREE.BoxGeometry(bw * 0.28, 1.5, bd * 0.28),
            new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.72 })
          );
          roofCap.position.set(cx + ox - bw * 0.28, 0.24 + h + 1.3, cz + oz - bd * 0.28);
          scene.add(roofCap);
        }

        colliders.push({
          minX: cx + ox - (bw + 0.3) / 2,
          maxX: cx + ox + (bw + 0.3) / 2,
          minZ: cz + oz - (bd + 0.3) / 2,
          maxZ: cz + oz + (bd + 0.3) / 2,
          height: 0.24 + h + 0.6,
          color: isDowntown ? '#475569' : '#64748b',
        });
      }
    }
  }

  // 4b. Nicholas Cages International Airport (NCIA) South Peninsula (z: 235..346, x: -235..235)
  const airportBounds = {
    minX: -235,
    maxX: 235,
    minZ: 234,
    maxZ: 346,
    runwayZ: 306,
    helipadX: 20,
    helipadZ: 262,
  };

  const tarmacMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(470, 114),
    groundMat
  );
  tarmacMesh.rotation.x = -Math.PI / 2;
  tarmacMesh.position.set(0, 0.004, 290);
  tarmacMesh.receiveShadow = true;
  scene.add(tarmacMesh);

  // Main Runway 09L / 27R (396m x 28m)
  const runwayDeck = new THREE.Mesh(
    new THREE.PlaneGeometry(408, 28),
    new THREE.MeshStandardMaterial({
      color: 0x181b22,
      roughness: 0.78,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  runwayDeck.rotation.x = -Math.PI / 2;
  runwayDeck.position.set(0, 0.015, airportBounds.runwayZ);
  runwayDeck.receiveShadow = true;
  scene.add(runwayDeck);

  // Runway edge lines, centerline dashes & threshold piano keys
  const rwSideLineGeo = new THREE.PlaneGeometry(404, 0.45);
  rwSideLineGeo.rotateX(-Math.PI / 2);
  for (const rzOff of [-13.1, 13.1]) {
    const edgeLine = new THREE.Mesh(rwSideLineGeo, whitePaintMat);
    edgeLine.position.set(0, 0.025, airportBounds.runwayZ + rzOff);
    scene.add(edgeLine);
  }
  const rwDashGeo = new THREE.PlaneGeometry(9.5, 0.7);
  rwDashGeo.rotateX(-Math.PI / 2);
  for (let rx = -178; rx <= 178; rx += 18) {
    const dash = new THREE.Mesh(rwDashGeo, whitePaintMat);
    dash.position.set(rx, 0.026, airportBounds.runwayZ);
    scene.add(dash);
  }
  const pianoKeyGeo = new THREE.PlaneGeometry(11, 1.3);
  pianoKeyGeo.rotateX(-Math.PI / 2);
  for (const endX of [-195, 195]) {
    for (let kz = -10.5; kz <= 10.5; kz += 3.0) {
      const key = new THREE.Mesh(pianoKeyGeo, whitePaintMat);
      key.position.set(endX, 0.027, airportBounds.runwayZ + kz);
      scene.add(key);
    }
  }

  // Runway edge approach lights (InstancedMesh)
  const rwLightGeo = new THREE.SphereGeometry(0.24, 8, 6);
  const rwLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const rwLightXs: number[] = [];
  for (let rx = -196; rx <= 196; rx += 28) rwLightXs.push(rx);
  const rwLightInst = new THREE.InstancedMesh(rwLightGeo, rwLightMat, rwLightXs.length * 2);
  rwLightXs.forEach((rx, i) => {
    dummy.position.set(rx, 0.25, airportBounds.runwayZ - 14.2);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rwLightInst.setMatrixAt(i * 2, dummy.matrix);
    dummy.position.set(rx, 0.25, airportBounds.runwayZ + 14.2);
    dummy.updateMatrix();
    rwLightInst.setMatrixAt(i * 2 + 1, dummy.matrix);
  });
  rwLightInst.instanceMatrix.needsUpdate = true;
  rwLightInst.computeBoundingSphere();
  scene.add(rwLightInst);

  // Yellow Taxiway Centerlines linking Runway to Apron Hangars & Roads
  const taxiConnectors = [-150, -30, 90, 175];
  for (const tx of taxiConnectors) {
    const taxiLine = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 42), yellowLineMat);
    taxiLine.rotation.x = -Math.PI / 2;
    taxiLine.position.set(tx, 0.024, 270);
    scene.add(taxiLine);
  }

  // Marked Helipad ("H") at (20, 262)
  const helipadRing = new THREE.Mesh(
    new THREE.RingGeometry(6.8, 7.6, 32),
    yellowLineMat
  );
  helipadRing.rotation.x = -Math.PI / 2;
  helipadRing.position.set(airportBounds.helipadX, 0.026, airportBounds.helipadZ);
  scene.add(helipadRing);
  const hBarL = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 6.4), yellowLineMat);
  hBarL.rotation.x = -Math.PI / 2;
  hBarL.position.set(airportBounds.helipadX - 2.1, 0.026, airportBounds.helipadZ);
  const hBarR = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 6.4), yellowLineMat);
  hBarR.rotation.x = -Math.PI / 2;
  hBarR.position.set(airportBounds.helipadX + 2.1, 0.026, airportBounds.helipadZ);
  const hBarMid = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.1), yellowLineMat);
  hBarMid.rotation.x = -Math.PI / 2;
  hBarMid.position.set(airportBounds.helipadX, 0.026, airportBounds.helipadZ);
  scene.add(hBarL, hBarR, hBarMid);

  // Main Airport Passenger Terminal (-60, 248)
  const termMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48, metalness: 0.18 });
  const terminalBody = new THREE.Mesh(new THREE.BoxGeometry(52, 9.5, 16), termMat);
  terminalBody.position.set(-60, 4.75, 246);
  terminalBody.castShadow = !isSoftwareGl;
  terminalBody.receiveShadow = true;
  const terminalGlass = new THREE.Mesh(new THREE.BoxGeometry(52.4, 5.2, 14.5), storefrontGlassMat);
  terminalGlass.position.set(-60, 5.1, 246.2);
  const terminalRoof = new THREE.Mesh(
    new THREE.BoxGeometry(56, 1.1, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 })
  );
  terminalRoof.position.set(-60, 10.0, 246);
  const airportMarquee = new THREE.Mesh(
    new THREE.BoxGeometry(24, 3.4, 0.6),
    new THREE.MeshStandardMaterial({
      map: textures.airportSign,
      emissive: 0xfacc15,
      emissiveIntensity: 0.35,
    })
  );
  airportMarquee.position.set(-60, 11.8, 256.2);
  scene.add(terminalBody, terminalGlass, terminalRoof, airportMarquee);
  colliders.push({
    minX: -86,
    maxX: -34,
    minZ: 238,
    maxZ: 254,
    height: 10.5,
    color: '#334155',
  });

  // Air Traffic Control (ATC) Tower (-138, 248)
  const atcShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 4.2, 26, 12),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 })
  );
  atcShaft.position.set(-138, 13, 248);
  atcShaft.castShadow = !isSoftwareGl;
  const atcCab = new THREE.Mesh(
    new THREE.CylinderGeometry(6.2, 4.5, 4.8, 12),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.55,
    })
  );
  atcCab.position.set(-138, 27.6, 248);
  const atcRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 6.8, 0.8, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
  );
  atcRoof.position.set(-138, 30.4, 248);
  const atcSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.3, 6.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xef4444, emissiveIntensity: 0.8 })
  );
  atcSpire.position.set(-138, 34, 248);
  scene.add(atcShaft, atcCab, atcRoof, atcSpire);
  circleColliders.push({ x: -138, z: 248, radius: 4.5 });

  // Twin Open Aircraft Hangars (x = 76 & x = 148, z = 250)
  const hangarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.62, metalness: 0.32 });
  for (const hx of [76, 148]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(28, 1.2, 24), hangarMat);
    roof.position.set(hx, 10.6, 250);
    roof.castShadow = !isSoftwareGl;
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10.2, 24), hangarMat);
    wallL.position.set(hx - 13.3, 5.1, 250);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10.2, 24), hangarMat);
    wallR.position.set(hx + 13.3, 5.1, 250);
    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(28, 10.2, 1.4), hangarMat);
    wallBack.position.set(hx, 5.1, 238.7);
    scene.add(roof, wallL, wallR, wallBack);
    colliders.push(
      { minX: hx - 14, maxX: hx - 12.6, minZ: 238, maxZ: 262, height: 11, color: '#475569' },
      { minX: hx + 12.6, maxX: hx + 14, minZ: 238, maxZ: 262, height: 11, color: '#475569' },
      { minX: hx - 14, maxX: hx + 14, minZ: 238, maxZ: 239.4, height: 11, color: '#475569' }
    );
  }

  // 5. Realistic Streetlamps (Pole + Curved Arm + Lamp Housing + Bulb)
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 6.4, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.78, roughness: 0.3 });
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
  const armGeo = new THREE.BoxGeometry(1.4, 0.1, 0.1);
  const armInst = new THREE.InstancedMesh(armGeo, poleMat, lampPositions.length);
  const bulbGeo = new THREE.BoxGeometry(0.55, 0.12, 0.28);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, streetLampBulbs, lampPositions.length);

  lampPositions.forEach(([lx, lz], i) => {
    circleColliders.push({ x: lx, z: lz, radius: 0.28 });
    dummy.position.set(lx, 3.2, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + (lx > 0 ? -0.6 : 0.6), 6.35, lz);
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + (lx > 0 ? -1.1 : 1.1), 6.28, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  armInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  scene.add(poleInst, armInst, bulbInst);

  // 6. Traffic Signals at Intersections
  const sigPoleGeo = new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8);
  const sigBoxGeo = new THREE.BoxGeometry(0.38, 1.05, 0.38);
  const sigPoleInst = new THREE.InstancedMesh(sigPoleGeo, poleMat, trafficSignalPositions.length);
  const sigBoxInst = new THREE.InstancedMesh(sigBoxGeo, poleMat, trafficSignalPositions.length);
  const redDotGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const redDotMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const greenDotMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const redInst = new THREE.InstancedMesh(redDotGeo, redDotMat, trafficSignalPositions.length);
  const greenInst = new THREE.InstancedMesh(redDotGeo, greenDotMat, trafficSignalPositions.length);

  trafficSignalPositions.forEach(([sx, sz], i) => {
    circleColliders.push({ x: sx, z: sz, radius: 0.28 });
    dummy.position.set(sx, 2.6, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sigPoleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx, 5.1, sz);
    dummy.updateMatrix();
    sigBoxInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx, 5.35, sz + 0.19);
    dummy.updateMatrix();
    redInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx, 4.85, sz + 0.19);
    dummy.updateMatrix();
    greenInst.setMatrixAt(i, dummy.matrix);
  });
  [sigPoleInst, sigBoxInst, redInst, greenInst].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    scene.add(im);
  });

  // 7. Thick, Lush Vegetation: Multi-Frond Palms, Broad-Canopy Shade Trees, Ferns, Shrubs & Grass Tufts
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.32, 7.2, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.92 });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);

  // Sculpted arched palm frond blade
  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.45, 1.4, 0.18, 3.1);
  frondShape.lineTo(0, 3.4);
  frondShape.lineTo(-0.18, 3.1);
  frondShape.quadraticCurveTo(-0.45, 1.4, 0, 0);
  const frondGeo = new THREE.ExtrudeGeometry(frondShape, {
    depth: 0.04,
    bevelEnabled: false,
  });
  frondGeo.rotateX(Math.PI * 0.34);

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x2d7a31,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const frondsPerTree = 8;
  const frondInst = new THREE.InstancedMesh(
    frondGeo,
    frondMat,
    palmPositions.length * frondsPerTree
  );
  const tint = new THREE.Color();

  // Mulched soil planter beds under sidewalk palm trees so trunks sit in real earth pits
  const planterGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.14, 12);
  const planterMat = new THREE.MeshStandardMaterial({ map: textures.soil, roughness: 0.95 });
  const planterInst = new THREE.InstancedMesh(planterGeo, planterMat, palmPositions.length);

  palmPositions.forEach(([px, pz], i) => {
    const sc = 0.88 + (i % 4) * 0.08;
    circleColliders.push({ x: px, z: pz, radius: 0.44 * sc });
    const leanX = ((i % 3) - 1) * 0.06;
    const baseY = 0.24;
    dummy.position.set(px, baseY + 0.04, pz);
    dummy.rotation.set(0, i * 0.5, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    planterInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, baseY + 3.6 * sc, pz);
    dummy.rotation.set(leanX, i * 0.8, leanX * 0.5);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    const topX = px + Math.sin(leanX) * 2.2 * sc;
    const topY = baseY + 7.1 * sc;
    for (let f = 0; f < frondsPerTree; f++) {
      const idx = i * frondsPerTree + f;
      const yaw = (f / frondsPerTree) * Math.PI * 2 + i * 0.4;
      dummy.position.set(topX, topY, pz);
      dummy.rotation.set(0.16 + (f % 2) * 0.18, yaw, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      frondInst.setMatrixAt(idx, dummy.matrix);

      tint.setHSL(0.31 + (f % 3) * 0.02, 0.58, 0.31 + (i % 3) * 0.04);
      frondInst.setColorAt(idx, tint);
    }
  });
  planterInst.instanceMatrix.needsUpdate = true;
  trunkInst.instanceMatrix.needsUpdate = true;
  frondInst.instanceMatrix.needsUpdate = true;
  if (frondInst.instanceColor) frondInst.instanceColor.needsUpdate = true;
  planterInst.computeBoundingSphere();
  trunkInst.computeBoundingSphere();
  frondInst.computeBoundingSphere();
  scene.add(planterInst, trunkInst, frondInst);

  // 7b. Dense Broad-Canopy Shade Trees (Central Plaza + Beach Promenade + Coastal Foothills)
  const shadeTreeSpots: Array<[number, number, number]> = [
    [-14, -14, 1.1],
    [14, -14, 1.2],
    [-14, 14, 1.0],
    [14, 14, 1.15],
    [-16, 0, 0.95],
    [16, 0, 1.05],
    [0, -16, 1.1],
    [0, 16, 0.95],
  ];
  // Add coastal grove along the East Beach dunes (x = 240..246)
  for (let bz = -215; bz <= 215; bz += 20) {
    shadeTreeSpots.push([240 + ((Math.abs(bz) % 7) - 3) * 0.6, bz, 0.95 + (Math.abs(bz) % 3) * 0.14]);
  }
  // Add natural coastal bluff trees along West & North rocky terraces
  for (let bz = -210; bz <= 210; bz += 28) {
    shadeTreeSpots.push([-244 - (Math.abs(bz) % 9), bz, 1.1 + (Math.abs(bz) % 3) * 0.15]);
  }
  for (let bx = -210; bx <= 210; bx += 28) {
    shadeTreeSpots.push([bx, -244 - (Math.abs(bx) % 8), 1.05 + (Math.abs(bx) % 3) * 0.15]);
  }

  const shadeTrunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 4.4, 8);
  const shadeTrunkInst = new THREE.InstancedMesh(shadeTrunkGeo, trunkMat, shadeTreeSpots.length);
  const boughGeo = new THREE.DodecahedronGeometry(2.1, 1);
  const boughMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const boughInst = new THREE.InstancedMesh(boughGeo, boughMat, shadeTreeSpots.length * 3);

  shadeTreeSpots.forEach(([tx, tz, sc], i) => {
    circleColliders.push({ x: tx, z: tz, radius: 0.56 * sc });
    const baseY =
      tx > 234
        ? sampleBeachHeight(tx, tz)
        : Math.abs(tx) > 235 || Math.abs(tz) > 235
          ? sampleCoastalPerimeterHeight(tx, tz)
          : sampleParkHeight(tx, tz);
    dummy.position.set(tx, baseY + 2.2 * sc, tz);
    dummy.rotation.set(0, i * 0.6, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    shadeTrunkInst.setMatrixAt(i, dummy.matrix);

    const offsets: Array<[number, number, number, number]> = [
      [0, 5.0, 0, 1.15],
      [-1.0, 4.4, 0.7, 0.85],
      [0.9, 4.5, -0.8, 0.88],
    ];
    offsets.forEach(([ox, oy, oz, bs], j) => {
      const idx = i * 3 + j;
      dummy.position.set(tx + ox * sc, baseY + oy * sc, tz + oz * sc);
      dummy.rotation.set(j * 0.5, i + j, 0);
      dummy.scale.set(sc * bs, sc * bs * 0.82, sc * bs);
      dummy.updateMatrix();
      boughInst.setMatrixAt(idx, dummy.matrix);
      tint.setHSL(0.29 + (j % 3) * 0.025, 0.52, 0.25 + ((i + j) % 4) * 0.04);
      boughInst.setColorAt(idx, tint);
    });
  });
  shadeTrunkInst.instanceMatrix.needsUpdate = true;
  boughInst.instanceMatrix.needsUpdate = true;
  if (boughInst.instanceColor) boughInst.instanceColor.needsUpdate = true;
  shadeTrunkInst.computeBoundingSphere();
  boughInst.computeBoundingSphere();
  scene.add(shadeTrunkInst, boughInst);

  // 7c. Thick Understory Shrubs, Planter Bushes, Flowering Hedges & Grass Tufts
  const shrubSpots: Array<[number, number, number, boolean]> = [];
  // Dense park undergrowth
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2 + (i % 3) * 0.2;
    const rad = 9.8 + (i % 5) * 1.9;
    shrubSpots.push([Math.cos(angle) * rad, Math.sin(angle) * rad, 0.85 + (i % 4) * 0.22, i % 4 === 0]);
  }
  // Street corner & sidewalk planter bushes around every city block
  for (let ix = 0; ix < roadCoords.length - 1; ix++) {
    for (let iz = 0; iz < roadCoords.length - 1; iz++) {
      const cx = (roadCoords[ix] + roadCoords[ix + 1]) / 2;
      const cz = (roadCoords[iz] + roadCoords[iz + 1]) / 2;
      const e = 20.6;
      shrubSpots.push(
        [cx - e, cz - e + 3.5, 0.8, false],
        [cx - e + 3.5, cz - e, 0.75, true],
        [cx + e, cz + e - 3.5, 0.85, false],
        [cx + e - 3.5, cz + e, 0.8, true],
        [cx + e, cz - e + 3.5, 0.78, false],
        [cx - e, cz + e - 3.5, 0.82, true]
      );
    }
  }
  // Thick coastal dunes & boardwalk foliage along East Beach
  for (let bz = -225; bz <= 225; bz += 8) {
    shrubSpots.push([237.5, bz, 1.05 + (Math.abs(bz) % 3) * 0.2, bz % 16 === 0]);
    shrubSpots.push([244.5, bz + 3.5, 0.9 + (Math.abs(bz) % 2) * 0.25, false]);
  }

  const shrubGeo = new THREE.IcosahedronGeometry(0.92, 1);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubSpots.length);

  const grassGeo = new THREE.ConeGeometry(0.45, 0.75, 5);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, shrubSpots.length * 2);

  shrubSpots.forEach(([sx, sz, sc, hasFlowers], i) => {
    const groundY =
      sx > 235
        ? sampleBeachHeight(sx, sz)
        : samplePlayableGroundHeight(sx, sz, roadCoords, roadWidth);
    dummy.position.set(sx, groundY + 0.45 * sc, sz);
    dummy.rotation.set((i % 3) * 0.2, i * 0.9, 0);
    dummy.scale.set(sc * 1.15, sc * 0.78, sc * 1.1);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(i, dummy.matrix);

    if (hasFlowers) {
      tint.setHSL(0.92 + (i % 3) * 0.03, 0.68, 0.48);
    } else {
      tint.setHSL(0.3 + (i % 5) * 0.02, 0.56, 0.22 + (i % 4) * 0.04);
    }
    shrubInst.setColorAt(i, tint);

    for (let g = 0; g < 2; g++) {
      const gi = i * 2 + g;
      const gx = sx + (g === 0 ? 0.65 : -0.65);
      const gz = sz + (g === 0 ? -0.45 : 0.45);
      const gy =
        gx > 235
          ? sampleBeachHeight(gx, gz)
          : samplePlayableGroundHeight(gx, gz, roadCoords, roadWidth);
      dummy.position.set(gx, gy + 0.3, gz);
      dummy.rotation.set(0.15, i * 1.3 + g, 0.1);
      dummy.scale.set(sc, sc * 0.95, sc);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gi, dummy.matrix);
      tint.setHSL(0.28 + (g % 2) * 0.03, 0.6, 0.28 + (i % 3) * 0.04);
      grassInst.setColorAt(gi, tint);
    }
  });
  shrubInst.instanceMatrix.needsUpdate = true;
  grassInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  shrubInst.computeBoundingSphere();
  grassInst.computeBoundingSphere();
  scene.add(shrubInst, grassInst);

  // 7d. Coastal Granite Boulders & Shoreline Rock Outcrops
  const rockSpots: Array<[number, number, number, boolean]> = [];
  for (let bz = -228; bz <= 228; bz += 26) {
    const rx = 252 + ((Math.abs(bz * 7) % 13) - 3) * 0.7;
    const rScale = 0.85 + (Math.abs(bz) % 5) * 0.22;
    rockSpots.push([rx, bz, rScale, true]);
    if (bz % 52 === 0) {
      rockSpots.push([rx + 2.4, bz + 2.2, rScale * 0.65, false]);
    }
  }
  for (let bz = -230; bz <= 330; bz += 28) {
    rockSpots.push([-240 - (Math.abs(bz) % 11), bz, 1.3 + (Math.abs(bz) % 4) * 0.35, false]);
  }
  for (let bx = -230; bx <= 230; bx += 28) {
    rockSpots.push([bx, -240 - (Math.abs(bx) % 10), 1.25 + (Math.abs(bx) % 4) * 0.35, false]);
    rockSpots.push([bx, 352 + (Math.abs(bx) % 10), 1.25 + (Math.abs(bx) % 4) * 0.35, false]);
  }
  const boulderGeo = new THREE.DodecahedronGeometry(1.15, 1);
  const boulderMat = new THREE.MeshStandardMaterial({
    map: textures.rock,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.9,
    metalness: 0.04,
  });
  const boulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, rockSpots.length);
  rockSpots.forEach(([rx, rz, sc, collide], i) => {
    const ry =
      rx > 234
        ? sampleBeachHeight(rx, rz)
        : sampleCoastalPerimeterHeight(rx, rz);
    if (collide) {
      circleColliders.push({ x: rx, z: rz, radius: sc * 0.95 });
    }
    dummy.position.set(rx, ry + sc * 0.36, rz);
    dummy.rotation.set(i * 0.4, i * 1.1, (i % 3) * 0.25);
    dummy.scale.set(sc * 1.25, sc * 0.72, sc * 1.05);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(i, dummy.matrix);
    const shade = 0.56 + (i % 4) * 0.08;
    tint.setRGB(shade, shade * 0.97, shade * 0.92);
    boulderInst.setColorAt(i, tint);
  });
  boulderInst.instanceMatrix.needsUpdate = true;
  if (boulderInst.instanceColor) boulderInst.instanceColor.needsUpdate = true;
  boulderInst.computeBoundingSphere();
  scene.add(boulderInst);

  const missionStartSpots = [
    {
      id: 'courier',
      title: 'Neon Courier',
      description: 'Deliver the briefcase across Downtown before time expires.',
      x: 30,
      z: 30,
      reward: 650,
    },
    {
      id: 'getaway',
      title: 'Street Sprint',
      description: 'Hit 3 high-speed checkpoints across Nicholas Cages City avenues.',
      x: -30,
      z: 90,
      reward: 900,
    },
    {
      id: 'harbor',
      title: 'Harbor Drop',
      description: 'Pick up the dock crate and return to Central Plaza.',
      x: 150,
      z: -90,
      reward: 1100,
    },
    {
      id: 'heist',
      title: 'Vault Lockdown',
      description: 'Grab the armored vault case, evade NCCPD heat, and reach your Safe House.',
      x: -90,
      z: 30,
      reward: 1650,
    },
    {
      id: 'beach_patrol',
      title: 'Coastal Blitz',
      description: 'Race across the sculpted East Beach dunes through 3 coastal beacons.',
      x: 210,
      z: 90,
      reward: 1250,
    },
    {
      id: 'air_run',
      title: 'Skyline Air Run',
      description: 'Take off from NCIA Airport and hit 3 aerial & runway checkpoints.',
      x: -30,
      z: 232,
      reward: 2200,
    },
  ];

  return {
    layout: {
      worldHalfSize,
      airportBounds,
      roadCoords,
      roadWidth,
      colliders,
      circleColliders,
      resprayPos: { x: resprayPos.x, z: resprayPos.z },
      policeStationPos,
      shops,
      safeHouse,
      missionStartSpots,
    },
    streetLampBulbs,
    buildingWindowLight,
    skyDomeMat,
    resprayPos,
    oceanMesh,
  };
}
