import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  ActiveMission,
  AdsMode,
  BuildingCollider,
  CameraMode,
  CircleCollider,
  CityLayout,
  HudSnapshot,
  RadarBlip,
  RadioStation,
  SafeHouseLocation,
  ShopLocation,
  TimeOfDay,
  TouchInputState,
  VehicleCategory,
  VehicleKind,
  WEAPON_WHEEL_ORDER,
  WEAPONS,
  WeaponId,
  WorldMapSnapshot,
} from '../types/game';
import { buildCityWorld } from './cityBuilder';
import { GamepadManager, GamepadState, GP_BTN } from './gamepad';
import { samplePlayableGroundHeight } from './terrain';
import {
  AdsWeaponRig,
  applyMotoRiderPose,
  applyUpperBodyAimLayer,
  buildAdsWeaponRig,
  buildMixamoSkinnedPlayer,
  ImportedMixamoModel,
  loadMixamoFile,
  MixamoCharacterRig,
  WEAPON_MUZZLE_LOCAL,
} from './mixamoRig';
import {
  buildCharacterModel,
  buildVehicleModel,
  CharacterModelResult,
  getVehicleProfile,
  VehicleModelResult,
} from './models';
import { createProceduralTextures, ProceduralTextures } from './textures';

interface VehicleEntity {
  id: number;
  kind: VehicleKind;
  category: VehicleCategory;
  isAircraft: boolean;
  name: string;
  model: VehicleModelResult;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  throttle: number;
  takeoffSpeed: number;
  yawRate: number;
  speed: number;
  steerAngle: number;
  suspensionBounce: number;
  suspensionVel: number;
  health: number;
  maxHealth: number;
  maxSpeed: number;
  accel: number;
  mass: number;
  drag: number;
  grip: number;
  halfW: number;
  halfL: number;
  occupiedBy: 'none' | 'player' | 'npc' | 'police';
  destroyed: boolean;
  copCrew?: number;
  sirenActiveUntil?: number;
  ambientFlight?: {
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    alt: number;
    speed: number;
    angle: number;
  };
}

interface NpcEntity {
  id: number;
  model: CharacterModelResult;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  ragdollTilt: number;
  ragdollSpin: number;
  ragdollDir: 1 | -1;
  yaw: number;
  speed: number;
  walkSpeed: number;
  runSpeed: number;
  health: number;
  isPolice: boolean;
  alive: boolean;
  respawnTimer: number;
  fireCooldown: number;
  muzzleTimer: number;
  recoilKick: number;
  walkPhase: number;
  dirAngle: number;
  turnTimer: number;
  panicTimer: number;
  fleeX: number;
  fleeZ: number;
  walkAxis: 'x' | 'z';
  walkDir: 1 | -1;
  sidewalkCoord: number;
}

interface PickupEntity {
  id: number;
  kind: 'cash' | 'health' | 'armor' | 'ammo';
  mesh: THREE.Group;
  x: number;
  z: number;
  active: boolean;
  respawnTimer: number;
}

interface TracerEffect {
  line: THREE.Line;
  life: number;
}

interface RocketProjectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  smokeAccum: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface SkidDecal {
  mesh: THREE.Mesh;
  life: number;
}

interface ExplosionFlash {
  mesh: THREE.Mesh;
  life: number;
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _bikeRiderPos = new THREE.Vector3();
const _bikeRiderQuat = new THREE.Quaternion();
const _muzzleWorld = new THREE.Vector3();

const CAR_PALETTE = [
  0xf1f5f9, // Pearl White
  0x94a3b8, // Metallic Silver
  0x334155, // Charcoal Graphite
  0x1e3a8a, // Midnight Navy
  0x18181b, // Obsidian Black
  0x7f1d1d, // Deep Burgundy
  0x14532d, // Forest Emerald
  0xd6d3d1, // Champagne Metallic
  0x0369a1, // Slate Blue
  0x78350f, // Bronze Umber
];
const SHIRT_PALETTE = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0xe4e4e7, 0xec4899, 0x8b5cf6];

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextures;
  private isSoftwareGl = false;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private streetLampBulbs!: THREE.MeshStandardMaterial;
  private buildingWindowLight!: THREE.MeshStandardMaterial;
  private skyDomeMat!: THREE.ShaderMaterial;
  private playerHeadlight!: THREE.SpotLight;
  private layout!: CityLayout;

  // Player Mixamo Rig (Built-in SkinnedMesh OR Imported Mixamo GLB/FBX) + Camera ADS Rig
  private playerAnchor = new THREE.Group();
  private mixamoRig!: MixamoCharacterRig;
  private customMixamo: ImportedMixamoModel | null = null;
  private customCharacterName: string | null = null;
  private adsRig!: AdsWeaponRig;
  private adsMode: AdsMode = 'ironsight';

  private playerX = 0;
  private playerY = 0;
  private playerZ = 21.5;
  private playerVx = 0;
  private playerVz = 0;
  private playerVy = 0;
  private fallPeakY = 0;
  private hasParachute = false;
  private playerYaw = 0;
  private aimBlend = 0;
  private recoilKick = 0;
  private firePoseTimer = 0;
  private muzzleTimer = 0;
  private isAimKeyDown = false;
  private isRightMouseDown = false;
  private isAimToggle = false;
  private weaponWheelOpen = false;

  private health = 100;
  private maxHealth = 100;
  private armor = 50;
  private cash = 500;
  private weapon: WeaponId = 'pistol';
  private ammo: Record<WeaponId, number> = {
    fist: 999,
    pistol: 60,
    smg: 120,
    shotgun: 24,
    rifle: 90,
    launcher: 8,
  };
  private fireCooldown = 0;
  private wasted = false;
  private busted = false;
  private wastedAnimElapsed = 0;
  private respawnOverlayTimer = 0;

  // Wanted & Police
  private wantedStars = 0;
  private wantedHeat = 0;
  private policeSpawnTimer = 0;

  // Entities
  private vehicles: VehicleEntity[] = [];
  private currentVehicle: VehicleEntity | null = null;
  private npcs: NpcEntity[] = [];
  private pickups: PickupEntity[] = [];
  private tracers: TracerEffect[] = [];
  private rockets: RocketProjectile[] = [];
  private sparks: SparkParticle[] = [];
  private skidDecals: SkidDecal[] = [];
  private explosions: ExplosionFlash[] = [];
  private skidSpawnAccum = 0;

  // Mission beacons
  private missionBeacons: Map<string, THREE.Group> = new Map();
  private activeMissionBeacon!: THREE.Group;
  private activeMission: ActiveMission | null = null;
  private missionStageTargets: Array<{ x: number; z: number; label: string }> = [];

  // Camera & Input
  private keys = new Set<string>();
  private cameraMode: CameraMode = 'chase';
  private timeOfDay: TimeOfDay = 'golden';
  private radioStation: RadioStation = 'off';
  private camOrbitYaw = Math.PI;
  private camOrbitPitch = 0.24;
  private isDraggingMouse = false;
  private mouseFireDown = false;
  private pendingClickShot = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private fovCurrent = 60;
  private playGraceTimer = 0;
  private gamepad = new GamepadManager();
  private gamepadState: GamepadState = this.gamepad.getState();
  private isGamepadAimDown = false;
  private isGamepadFireDown = false;
  private gamepadSprintToggle = false;
  private gamepadWheelHighlight: WeaponId | null = null;
  private gamepadCamLookActive = false;
  private wasGamepadConnected = false;
  private gpNavRepeatTimer = 0;
  private touchCamId: number | null = null;
  private touchLastX = 0;
  private touchLastY = 0;
  private touchInput: TouchInputState = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    aim: false,
    fire: false,
    throttle: 0,
    steer: 0,
    handbrake: false,
    climb: false,
    descend: false,
  };

  // Loop, Pause & UI Callbacks
  private frameId = 0;
  private disposed = false;
  private paused = true;
  private menuOrbit = true;
  private menuOrbitAngle = 0.65;
  private onPauseToggle?: () => void;
  private onShopOpen?: (shop: ShopLocation) => void;
  private onSafeHouseOpen?: (safeHouse: SafeHouseLocation) => void;
  private onGamepadUiAction?: (
    action: 'start' | 'confirm' | 'back' | 'nav_up' | 'nav_down' | 'nav_left' | 'nav_right'
  ) => void;
  private completedMissions: string[] = [];
  private respawnAtSafeHouse = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private hudEmitAccum = 0;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private nextEntityId = 1;

  // Shared particle/decal/projectile geometries
  private sparkGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
  private sparkMatYellow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  private sparkMatSmoke = new THREE.MeshBasicMaterial({ color: 0x52525b });
  private skidGeo = new THREE.PlaneGeometry(0.28, 1.45);
  private explosionGeo = new THREE.SphereGeometry(1, 16, 12);
  private rocketGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.55, 8);
  private rocketMat = new THREE.MeshStandardMaterial({
    color: 0x3f4f3a,
    emissive: 0xf97316,
    emissiveIntensity: 0.7,
    roughness: 0.4,
  });

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.skidGeo.rotateX(-Math.PI / 2);
    this.rocketGeo.rotateX(Math.PI / 2);
    this.init();
  }

  private detectSoftwareGl(): boolean {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private init() {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1600);
    this.adsRig = buildAdsWeaponRig();
    this.camera.add(this.adsRig.group);
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x334155, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffedd5, 1.9);
    this.sunLight.position.set(110, 140, 80);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 110;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.playerHeadlight = new THREE.SpotLight(0xfffbeb, 0, 58, Math.PI / 4.8, 0.45, 1.4);
    this.scene.add(this.playerHeadlight);
    this.scene.add(this.playerHeadlight.target);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    const city = buildCityWorld(this.scene, this.textures, this.isSoftwareGl);
    this.layout = city.layout;
    this.streetLampBulbs = city.streetLampBulbs;
    this.buildingWindowLight = city.buildingWindowLight;
    this.skyDomeMat = city.skyDomeMat;

    this.loadSavedState();
    this.applyTimeOfDay(this.timeOfDay);

    if (this.respawnAtSafeHouse) {
      this.playerX = this.layout.safeHouse.entryX;
      this.playerZ = this.layout.safeHouse.entryZ;
    }

    // Build Mixamo-rigged SkinnedMesh Player safely on Central Plaza curb (or Safe House)
    this.mixamoRig = buildMixamoSkinnedPlayer(this.textures.contactShadow, this.isSoftwareGl);
    this.playerAnchor.add(this.mixamoRig.root);
    this.playerY = this.getGroundHeightAt(this.playerX, this.playerZ);
    this.playerAnchor.position.set(this.playerX, this.playerY, this.playerZ);
    this.scene.add(this.playerAnchor);
    this.equipWeapon(this.weapon);

    this.spawnInitialWorldActors();
    this.wantedStars = 0;
    this.wantedHeat = 0;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.updateCamera(1);
    this.emitHud();
    this.showToast('Hold Tab: Weapon Wheel · Right-Click: ADS · V: Sight View · F: Hijack');
    this.startLoop();
  }

  public async loadCustomMixamoCharacter(file: File): Promise<void> {
    try {
      const imported = await loadMixamoFile(file, this.isSoftwareGl);
      if (this.customMixamo) {
        this.playerAnchor.remove(this.customMixamo.root);
        this.customMixamo.dispose();
      } else {
        this.mixamoRig.root.visible = false;
      }
      this.customMixamo = imported;
      this.customCharacterName = file.name.replace(/\.(glb|gltf|fbx)$/i, '');
      this.playerAnchor.add(imported.root);
      this.syncActiveWeaponMesh();
      this.showToast(`Mixamo Character Loaded: ${this.customCharacterName}`);
      this.emitHud();
    } catch (err) {
      console.error(err);
      this.showToast('Could not parse Mixamo GLB/FBX file');
    }
  }

  public resetToDefaultMixamoCharacter() {
    if (this.customMixamo) {
      this.playerAnchor.remove(this.customMixamo.root);
      this.customMixamo.dispose();
      this.customMixamo = null;
      this.customCharacterName = null;
      this.mixamoRig.root.visible = true;
      this.syncActiveWeaponMesh();
      this.showToast('Restored Built-in Mixamo Rig');
      this.emitHud();
    }
  }

  private spawnInitialWorldActors() {
    // Parked daily-life, supercar, moto, utility & emergency vehicles across downtown curbs
    this.spawnVehicle('sedan', 0x94a3b8, 8, 23.6, Math.PI / 2, 'none');
    this.spawnVehicle('suv', 0x1e3a8a, -12, 23.6, -Math.PI / 2, 'none');
    this.spawnVehicle('hatchback', 0x7f1d1d, 36.4, -10, 0, 'none');
    this.spawnVehicle('van', 0xf1f5f9, -10, -23.6, Math.PI / 2, 'none');
    this.spawnVehicle('pickup', 0x334155, 36.4, 10, Math.PI, 'none');
    this.spawnVehicle('police', 0x111827, -36.4, 10, Math.PI, 'none');
    this.spawnVehicle('sports', 0xdc2626, 56, 23.6, Math.PI / 2, 'none');
    this.spawnVehicle('supercar', 0xf59e0b, 16, 23.6, -Math.PI / 2, 'none');
    this.spawnVehicle('moto', 0xe11d48, -4, 23.2, Math.PI / 2, 'none');
    this.spawnVehicle('moto', 0x06b6d4, 98, 23.2, -Math.PI / 2, 'none');
    this.spawnVehicle('ambulance', 0xf8fafc, -23.6, 48, 0, 'none');
    this.spawnVehicle('firetruck', 0xdc2626, -83.5, -23.6, Math.PI / 2, 'none');
    this.spawnVehicle('bus', 0x0284c7, 83.5, 48, Math.PI, 'none');
    this.spawnVehicle('truck', 0x475569, -143.5, 16, 0, 'none');
    // Extra parked cars outside cafes, shops, East Beach, and airport parking
    this.spawnVehicle('hatchback', 0xf97316, -48, 83.6, Math.PI / 2, 'none');
    this.spawnVehicle('sedan', 0x0ea5e9, 156, 83.6, -Math.PI / 2, 'none');
    this.spawnVehicle('sports', 0xe11d48, 84, 143.6, Math.PI / 2, 'none');
    this.spawnVehicle('moto', 0x22c55e, -38, 156, 0, 'none');
    this.spawnVehicle('suv', 0x334155, -143.6, 128, Math.PI, 'none');
    this.spawnVehicle('muscle', 0xf59e0b, 143.6, -124, 0, 'none');
    this.spawnVehicle('sedan', 0xe2e8f0, -104, -83.6, Math.PI / 2, 'none');
    this.spawnVehicle('pickup', 0x78350f, 224, -18, 0, 'none');
    this.spawnVehicle('sports', 0x1d4ed8, 224, 96, Math.PI, 'none');
    this.spawnVehicle('van', 0xf8fafc, -180, -36.4, Math.PI / 2, 'none');
    this.spawnVehicle('taxi', 0xfacc15, -36, 236, Math.PI / 2, 'none');
    this.spawnVehicle('suv', 0x18181b, -82, 236, -Math.PI / 2, 'none');
    this.spawnVehicle(
      'supercar',
      0x0284c7,
      this.layout.safeHouse.garageX,
      this.layout.safeHouse.garageZ,
      -Math.PI / 2,
      'none'
    );

    // Flyable Aircraft parked at Nicholas Cages International Airport (NCIA)
    this.spawnVehicle('prop_plane', 0xef4444, 45, 290, -Math.PI / 2, 'none');
    this.spawnVehicle('prop_plane', 0x0ea5e9, 148, 250, 0, 'none');
    this.spawnVehicle('jet_plane', 0x64748b, 76, 250, 0, 'none');
    this.spawnVehicle('jet_plane', 0x334155, -148, 306, Math.PI / 2, 'none');
    this.spawnVehicle('airliner', 0x0284c7, 150, 306, -Math.PI / 2, 'none');
    this.spawnVehicle('helicopter', 0x1e293b, 20, 262, Math.PI, 'none');
    // Downtown Plaza/Hospital Helipad Rescue Chopper
    this.spawnVehicle('helicopter', 0xb91c1c, -150, -150, Math.PI / 4, 'none');

    // Ambient cruising sky traffic circling over the metropolis
    const skyLiner = this.spawnVehicle('airliner', 0x0369a1, 0, -180, Math.PI / 2, 'npc');
    skyLiner.y = 92;
    skyLiner.throttle = 0.85;
    skyLiner.speed = 46;
    skyLiner.ambientFlight = { cx: 0, cz: 20, rx: 245, rz: 245, alt: 92, speed: 44, angle: 0 };

    const skyProp = this.spawnVehicle('prop_plane', 0xfacc15, -180, 40, 0, 'npc');
    skyProp.y = 74;
    skyProp.throttle = 0.8;
    skyProp.speed = 32;
    skyProp.ambientFlight = { cx: 20, cz: 0, rx: 185, rz: 195, alt: 74, speed: -30, angle: Math.PI };

    // Realistic full-city vehicle traffic across the 8x8 avenue grid
    const kinds: VehicleKind[] = [
      'sedan',
      'suv',
      'hatchback',
      'taxi',
      'bus',
      'truck',
      'van',
      'pickup',
      'moto',
      'sedan',
      'suv',
      'sports',
      'muscle',
      'supercar',
      'ambulance',
      'hatchback',
      'taxi',
      'sedan',
    ];
    const vanColors = [0xf1f5f9, 0xd1d5db, 0x475569];
    for (let i = 0; i < 42; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 3 === 0 ? -1 : 1;
      const rc = this.layout.roadCoords[i % this.layout.roadCoords.length];
      const posAlong = -195 + ((i * 53) % 390);
      const laneOffset = dir === 1 ? 3.8 : -3.8;
      const x = axis === 'x' ? posAlong : rc + laneOffset;
      const z = axis === 'x' ? rc + laneOffset : posAlong;
      const yaw =
        axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : dir === 1 ? 0 : Math.PI;
      const kind = kinds[i % kinds.length];
      const paint =
        kind === 'taxi'
          ? 0xfacc15
          : kind === 'ambulance'
            ? 0xf8fafc
            : kind === 'bus'
              ? 0x0284c7
              : kind === 'van'
                ? vanColors[i % vanColors.length]
                : CAR_PALETTE[(i * 3) % CAR_PALETTE.length];
      const v = this.spawnVehicle(kind, paint, x, z, yaw, 'npc');
      v.speed = kind === 'van' || kind === 'truck' || kind === 'bus' ? 9.8 : kind === 'moto' || kind === 'supercar' ? 14.2 : 11.8;
    }

    // SSPD Precinct Cruisers parked outside Police Station + Active City Patrol Cruisers
    this.spawnVehicle('police', 0x111827, -6.5, -45.5, 0, 'none');
    this.spawnVehicle('police', 0x111827, 6.5, -45.5, 0, 'none');
    const patrolSpots: Array<[number, number, number]> = [
      [18, -33.8, -Math.PI / 2],
      [33.8, 42, 0],
      [-33.8, -58, Math.PI],
      [-93.8, 110, 0],
      [153.8, -90, Math.PI],
    ];
    for (const [px, pz, pyaw] of patrolSpots) {
      const pCar = this.spawnVehicle('police', 0x111827, px, pz, pyaw, 'police');
      pCar.speed = 10;
    }

    // Active Patrolling Police Officers (Precinct + Downtown Beat + Airport Security)
    const copSpots: Array<[number, number]> = [
      [-3.5, -43.5],
      [4.5, -43.5],
      [21, 18],
      [-21, -18],
      [40, -18],
      [-55, 255],
    ];
    for (const [cx, cz] of copSpots) {
      this.spawnNpc(cx, cz, true);
    }

    // Sidewalk pedestrian crowd distributed across the 49-block city curbs
    for (let i = 0; i < 52; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const rc = this.layout.roadCoords[i % this.layout.roadCoords.length];
      const curbSide = i % 4 < 2 ? 10.6 : -10.6;
      const sidewalkCoord = rc + curbSide;
      const along = -205 + ((i * 47) % 410);
      const sx = axis === 'x' ? along : sidewalkCoord;
      const sz = axis === 'x' ? sidewalkCoord : along;
      const ped = this.spawnNpc(sx, sz, false);
      ped.walkAxis = axis;
      ped.walkDir = i % 3 === 0 ? -1 : 1;
      ped.sidewalkCoord = sidewalkCoord;
      ped.dirAngle =
        axis === 'x'
          ? ped.walkDir > 0
            ? Math.PI / 2
            : -Math.PI / 2
          : ped.walkDir > 0
          ? 0
          : Math.PI;
      ped.yaw = ped.dirAngle;
    }

    const pickupSpots: Array<{ x: number; z: number; kind: PickupEntity['kind'] }> = [
      { x: 0, z: 12, kind: 'cash' },
      { x: 26, z: 34, kind: 'ammo' },
      { x: -34, z: -26, kind: 'health' },
      { x: 60, z: -18, kind: 'armor' },
      { x: -86, z: 60, kind: 'cash' },
      { x: 90, z: -60, kind: 'ammo' },
      { x: 0, z: -90, kind: 'health' },
      { x: -120, z: -30, kind: 'cash' },
      { x: 180, z: 150, kind: 'armor' },
      { x: -180, z: -150, kind: 'ammo' },
      { x: 62, z: 268, kind: 'health' },
      { x: -110, z: 268, kind: 'cash' },
    ];
    for (const p of pickupSpots) {
      this.spawnPickup(p.x, p.z, p.kind);
    }

    for (const m of this.layout.missionStartSpots) {
      const beacon = this.createBeaconMesh(0x22d3ee, 1.8);
      beacon.position.set(m.x, this.getGroundHeightAt(m.x, m.z) + 0.05, m.z);
      this.scene.add(beacon);
      this.missionBeacons.set(m.id, beacon);
    }

    this.activeMissionBeacon = this.createBeaconMesh(0xfacc15, 2.4);
    this.activeMissionBeacon.visible = false;
    this.scene.add(this.activeMissionBeacon);
  }

  private createBeaconMesh(hex: number, radius: number): THREE.Group {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.72, radius, 28),
      new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.35, radius * 0.55, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 9;
    g.add(ring, beam);
    return g;
  }

  private spawnVehicle(
    kind: VehicleKind,
    paintHex: number,
    x: number,
    z: number,
    yaw: number,
    occupiedBy: VehicleEntity['occupiedBy']
  ): VehicleEntity {
    const profile = getVehicleProfile(kind);
    const isAircraft = profile.category === 'plane' || profile.category === 'helicopter';
    const model = buildVehicleModel(kind, paintHex, this.textures.contactShadow, this.isSoftwareGl);
    const halfW = profile.width * (isAircraft ? 0.28 : 0.52);
    const halfL = profile.length * 0.52;
    let spawnCol = this.resolveVehicleHullCollisions(x, z, yaw, halfW, halfL, 0);
    for (const existing of this.vehicles) {
      if (existing.ambientFlight) continue;
      const dx = spawnCol.x - existing.x;
      const dz = spawnCol.z - existing.z;
      const sepR = halfL + existing.halfL + 1.0;
      if (dx * dx + dz * dz < sepR * sepR) {
        const d = Math.hypot(dx, dz) || 1;
        const push = sepR - d;
        spawnCol = this.resolveVehicleHullCollisions(
          spawnCol.x + (dx / d) * push,
          spawnCol.z + (dz / d) * push,
          yaw,
          halfW,
          halfL,
          0
        );
      }
    }
    const sx = spawnCol.x;
    const sz = spawnCol.z;
    const groundY = this.getGroundHeightAt(sx, sz);
    model.group.position.set(sx, groundY, sz);
    model.group.rotation.y = yaw;
    this.scene.add(model.group);

    const entity: VehicleEntity = {
      id: this.nextEntityId++,
      kind,
      category: profile.category,
      isAircraft,
      name: profile.name,
      model,
      x: sx,
      y: groundY,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      pitch: 0,
      roll: 0,
      throttle: 0,
      takeoffSpeed: profile.takeoffSpeed ?? 0,
      yawRate: 0,
      speed: occupiedBy === 'npc' ? 11.5 : 0,
      steerAngle: 0,
      suspensionBounce: 0,
      suspensionVel: 0,
      health: isAircraft ? 160 : 100,
      maxHealth: isAircraft ? 160 : 100,
      maxSpeed: profile.maxSpeed,
      accel: profile.accel,
      mass: profile.mass,
      drag: profile.drag,
      grip: profile.grip,
      halfW,
      halfL,
      occupiedBy,
      destroyed: false,
      copCrew: kind === 'police' ? 2 : 0,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private spawnNpc(x: number, z: number, isPolice: boolean): NpcEntity {
    const shirt = isPolice
      ? 0x1e3a8a
      : SHIRT_PALETTE[Math.floor(Math.random() * SHIRT_PALETTE.length)];
    const pants = isPolice ? 0x0f172a : 0x27272a;
    const skin = [0xe5b899, 0xc68b59, 0x8d5524, 0xf1c27d][Math.floor(Math.random() * 4)];
    const model = buildCharacterModel(
      shirt,
      pants,
      skin,
      isPolice,
      this.textures.contactShadow,
      this.isSoftwareGl
    );
    if (isPolice) {
      model.gunMesh.visible = this.wantedStars > 0;
    }
    const wallSafe = this.resolveCircleCollisions(x, z, 0.5);
    const carSafe = this.resolvePointAgainstVehicles(wallSafe.x, wallSafe.z, 0.5);
    const sx = carSafe.x;
    const sz = carSafe.z;
    const groundY = this.getGroundHeightAt(sx, sz);
    model.group.position.set(sx, groundY, sz);
    this.scene.add(model.group);

    const walkSpeed = isPolice ? 6.8 : 1.65 + Math.random() * 0.65;
    const runSpeed = isPolice ? 7.4 : 5.6 + Math.random() * 1.1;
    const walkAxis: 'x' | 'z' = Math.random() < 0.5 ? 'x' : 'z';
    const walkDir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const nearestRoad = this.findNearestRoadCoord(walkAxis === 'x' ? sz : sx);
    const sideOffset = (walkAxis === 'x' ? sz : sx) >= nearestRoad ? 10.6 : -10.6;
    const initialDir =
      walkAxis === 'x'
        ? walkDir > 0
          ? Math.PI / 2
          : -Math.PI / 2
        : walkDir > 0
        ? 0
        : Math.PI;

    const npc: NpcEntity = {
      id: this.nextEntityId++,
      model,
      x: sx,
      y: groundY,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      ragdollTilt: 0,
      ragdollSpin: 0,
      ragdollDir: -1,
      yaw: initialDir,
      speed: walkSpeed,
      walkSpeed,
      runSpeed,
      health: isPolice ? 90 : 50,
      isPolice,
      alive: true,
      respawnTimer: 0,
      fireCooldown: 0.6,
      muzzleTimer: 0,
      recoilKick: 0,
      walkPhase: Math.random() * Math.PI * 2,
      dirAngle: initialDir,
      turnTimer: 1.5 + Math.random() * 3.5,
      panicTimer: 0,
      fleeX: 0,
      fleeZ: 0,
      walkAxis,
      walkDir,
      sidewalkCoord: nearestRoad + sideOffset,
    };
    this.npcs.push(npc);
    return npc;
  }

  private findNearestRoadCoord(coord: number): number {
    let best = this.layout.roadCoords[0];
    let bestDist = Infinity;
    for (const rc of this.layout.roadCoords) {
      const d = Math.abs(coord - rc);
      if (d < bestDist) {
        bestDist = d;
        best = rc;
      }
    }
    return best;
  }

  private assignClosestSidewalkLane(npc: NpcEntity) {
    const rx = this.findNearestRoadCoord(npc.x);
    const rz = this.findNearestRoadCoord(npc.z);
    const sideX = rx + (npc.x >= rx ? 10.6 : -10.6);
    const sideZ = rz + (npc.z >= rz ? 10.6 : -10.6);
    if (Math.abs(npc.x - sideX) <= Math.abs(npc.z - sideZ)) {
      npc.walkAxis = 'z';
      npc.sidewalkCoord = sideX;
      npc.walkDir = Math.cos(npc.yaw) >= 0 ? 1 : -1;
      npc.dirAngle = npc.walkDir > 0 ? 0 : Math.PI;
    } else {
      npc.walkAxis = 'x';
      npc.sidewalkCoord = sideZ;
      npc.walkDir = Math.sin(npc.yaw) >= 0 ? 1 : -1;
      npc.dirAngle = npc.walkDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }

  private startleNpcsNear(x: number, z: number, radius: number, duration: number) {
    if (this.paused || this.menuOrbit) return;
    const r2 = radius * radius;
    for (const npc of this.npcs) {
      if (!npc.alive || npc.isPolice) continue;
      const dx = npc.x - x;
      const dz = npc.z - z;
      if (dx * dx + dz * dz <= r2) {
        npc.panicTimer = Math.max(npc.panicTimer, duration * (0.85 + Math.random() * 0.3));
        npc.fleeX = x;
        npc.fleeZ = z;
      }
    }
  }

  private spawnPickup(x: number, z: number, kind: PickupEntity['kind']) {
    const g = new THREE.Group();
    const colorMap: Record<PickupEntity['kind'], number> = {
      cash: 0x22c55e,
      health: 0xef4444,
      armor: 0x3b82f6,
      ammo: 0xf59e0b,
    };
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.55, 0.75),
      new THREE.MeshStandardMaterial({
        color: colorMap[kind],
        emissive: colorMap[kind],
        emissiveIntensity: 0.5,
        roughness: 0.22,
      })
    );
    core.position.y = 0.85;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.85, 20),
      new THREE.MeshBasicMaterial({ color: colorMap[kind], side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(core, ring);
    g.position.set(x, 0, z);
    this.scene.add(g);

    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      mesh: g,
      x,
      z,
      active: true,
      respawnTimer: 0,
    });
  }

  private bindEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('resize', this.handleResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    window.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    window.addEventListener('touchend', this.handleTouchEnd);
    window.addEventListener('touchcancel', this.handleTouchEnd);
    window.addEventListener('gamepadconnected', this.handleGamepadConnectEvent);
    window.addEventListener('gamepaddisconnected', this.handleGamepadConnectEvent);
  }

  private handleTouchStart = (e: TouchEvent) => {
    soundEngine.unlock();
    if (this.paused || this.weaponWheelOpen || this.playGraceTimer > 0) return;
    if (this.touchCamId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    this.touchCamId = t.identifier;
    this.touchLastX = t.clientX;
    this.touchLastY = t.clientY;
    e.preventDefault();
  };

  private handleTouchMove = (e: TouchEvent) => {
    if (this.touchCamId === null || this.paused || this.weaponWheelOpen) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.touchCamId) {
        const dx = t.clientX - this.touchLastX;
        const dy = t.clientY - this.touchLastY;
        this.touchLastX = t.clientX;
        this.touchLastY = t.clientY;
        this.orbitCameraFromTouch(dx, dy);
        e.preventDefault();
        break;
      }
    }
  };

  public orbitCameraFromTouch(dx: number, dy: number) {
    if (this.paused || this.weaponWheelOpen) return;
    const aiming = this.isPlayerAiming();
    const sens = aiming ? (this.adsMode === 'ironsight' ? 0.0038 : 0.0052) : 0.0078;
    this.camOrbitYaw -= dx * sens;
    const minPitch = aiming && this.adsMode === 'ironsight' ? -0.45 : 0.04;
    this.camOrbitPitch = THREE.MathUtils.clamp(
      this.camOrbitPitch + dy * sens * 0.8,
      minPitch,
      1.02
    );
  }

  private handleTouchEnd = (e: TouchEvent) => {
    if (this.touchCamId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.touchCamId) {
        this.touchCamId = null;
        break;
      }
    }
  };

  private handleGamepadConnectEvent = () => {
    this.pollGamepadAndHandleDiscrete(0.016);
  };

  private resetTouchInput() {
    this.touchCamId = null;
    this.touchInput.moveX = 0;
    this.touchInput.moveY = 0;
    this.touchInput.sprint = false;
    this.touchInput.aim = false;
    this.touchInput.fire = false;
    this.touchInput.throttle = 0;
    this.touchInput.steer = 0;
    this.touchInput.handbrake = false;
    this.touchInput.climb = false;
    this.touchInput.descend = false;
  }

  private handleWindowBlur = () => {
    this.keys.clear();
    this.mouseFireDown = false;
    this.isRightMouseDown = false;
    this.isDraggingMouse = false;
    this.isAimKeyDown = false;
    this.isGamepadAimDown = false;
    this.isGamepadFireDown = false;
    this.resetTouchInput();
  };

  private handleContextMenu = (e: MouseEvent) => e.preventDefault();
  private handleContextLost = (e: Event) => e.preventDefault();

  private handleMouseDown = (e: MouseEvent) => {
    soundEngine.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (this.paused || this.weaponWheelOpen || this.playGraceTimer > 0) return;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (e.button === 0) {
      if (this.isPlayerAiming()) {
        this.mouseFireDown = true;
        this.pendingClickShot = false;
        if (!this.currentVehicle && !this.wasted && !this.busted) {
          this.tryFireWeapon();
        }
      } else {
        // Left-drag orbits camera; quick click without dragging fires on release
        this.pendingClickShot = !this.currentVehicle && !this.wasted && !this.busted;
      }
    } else if (e.button === 2) {
      this.isRightMouseDown = true;
    }
    this.isDraggingMouse = true;
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.paused || !this.isDraggingMouse || this.weaponWheelOpen) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (
      this.pendingClickShot &&
      Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 5
    ) {
      this.pendingClickShot = false;
    }

    const aiming = this.isPlayerAiming();
    const sens = aiming ? (this.adsMode === 'ironsight' ? 0.003 : 0.004) : 0.0065;
    this.camOrbitYaw -= dx * sens;
    const minPitch = aiming && this.adsMode === 'ironsight' ? -0.45 : 0.04;
    this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * sens * 0.8, minPitch, 1.02);
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      if (
        this.pendingClickShot &&
        !this.paused &&
        !this.weaponWheelOpen &&
        !this.currentVehicle &&
        !this.wasted &&
        !this.busted
      ) {
        this.tryFireWeapon();
      }
      this.pendingClickShot = false;
      this.mouseFireDown = false;
    }
    if (e.button === 2) this.isRightMouseDown = false;
    if (e.button === 0 || e.button === 2) {
      this.isDraggingMouse = this.isRightMouseDown || this.mouseFireDown;
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    soundEngine.unlock();
    const code = e.code;

    if (
      code === 'Space' ||
      code === 'Tab' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      this.onPauseToggle?.();
      return;
    }

    if (this.paused || this.wasted || this.busted) return;
    this.keys.add(code);

    if (code === 'Tab') {
      if (!e.repeat) {
        this.setWeaponWheelOpen(true);
      }
      return;
    }

    if (code === 'KeyF' || code === 'KeyE') {
      const shop = this.getNearbyShop();
      if (shop && !this.currentVehicle) {
        this.onShopOpen?.(shop);
        return;
      }
      const safeHouse = this.getNearbySafeHouse();
      if (safeHouse && !this.currentVehicle) {
        this.onSafeHouseOpen?.(safeHouse);
        return;
      }
      this.tryVehicleInteract();
    } else if (code === 'KeyQ') {
      this.isAimKeyDown = true;
      if (!e.repeat) {
        this.isAimToggle = !this.isAimToggle;
      }
    } else if (code === 'Digit1') {
      this.equipWeapon(WEAPON_WHEEL_ORDER[0]);
    } else if (code === 'Digit2') {
      this.equipWeapon(WEAPON_WHEEL_ORDER[1]);
    } else if (code === 'Digit3') {
      this.equipWeapon(WEAPON_WHEEL_ORDER[2]);
    } else if (code === 'Digit4') {
      this.equipWeapon(WEAPON_WHEEL_ORDER[3]);
    } else if (code === 'Digit5') {
      this.equipWeapon(WEAPON_WHEEL_ORDER[4]);
    } else if (code === 'Digit6') {
      this.equipWeapon(WEAPON_WHEEL_ORDER[5]);
    } else if (code === 'KeyC') {
      const modes: CameraMode[] = ['chase', 'hood', 'topdown'];
      const next = modes[(modes.indexOf(this.cameraMode) + 1) % modes.length];
      this.setCameraMode(next);
    } else if (code === 'KeyV') {
      this.toggleAdsMode();
    } else if (code === 'KeyR') {
      const stations: RadioStation[] = ['off', 'synthwave', 'westcoast'];
      const next = stations[(stations.indexOf(this.radioStation) + 1) % stations.length];
      this.setRadioStation(next);
    } else if (code === 'KeyH' && this.currentVehicle) {
      soundEngine.playHorn();
      this.startleNpcsNear(this.currentVehicle.x, this.currentVehicle.z, 16, 3.6);
    } else if (code === 'Space' && !this.currentVehicle) {
      const groundY = this.getSurfaceHeightAt(this.playerX, this.playerZ, this.playerY);
      if (this.playerY <= groundY + 0.08) {
        this.playerVy = 7.8;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyQ') {
      this.isAimKeyDown = false;
    } else if (e.code === 'Tab') {
      this.setWeaponWheelOpen(false);
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  public setWeaponWheelOpen(open: boolean) {
    this.weaponWheelOpen = open;
    if (open) {
      this.mouseFireDown = false;
      this.isDraggingMouse = false;
      this.touchCamId = null;
    } else {
      this.gamepadWheelHighlight = null;
    }
    this.emitHud();
  }

  public setTouchInput(partial: Partial<TouchInputState>) {
    soundEngine.unlock();
    const prevFire = this.touchInput.fire;
    Object.assign(this.touchInput, partial);
    if (
      partial.fire &&
      !prevFire &&
      !this.paused &&
      !this.weaponWheelOpen &&
      !this.currentVehicle &&
      !this.wasted &&
      !this.busted
    ) {
      this.tryFireWeapon();
    }
  }

  public triggerJump() {
    soundEngine.unlock();
    if (this.paused || this.wasted || this.busted || this.currentVehicle) return;
    const groundY = this.getSurfaceHeightAt(this.playerX, this.playerZ, this.playerY);
    if (this.playerY <= groundY + 0.08) {
      this.playerVy = 7.8;
    }
  }

  public triggerInteract() {
    soundEngine.unlock();
    if (this.paused || this.wasted || this.busted) return;
    const shop = this.getNearbyShop();
    if (shop && !this.currentVehicle) {
      this.onShopOpen?.(shop);
      return;
    }
    const safeHouse = this.getNearbySafeHouse();
    if (safeHouse && !this.currentVehicle) {
      this.onSafeHouseOpen?.(safeHouse);
      return;
    }
    this.tryVehicleInteract();
  }

  public triggerHorn() {
    soundEngine.unlock();
    if (this.paused || this.wasted || this.busted || !this.currentVehicle || this.currentVehicle.isAircraft) {
      return;
    }
    soundEngine.playHorn();
    this.startleNpcsNear(this.currentVehicle.x, this.currentVehicle.z, 16, 3.6);
  }

  public cycleWeapon(dir: 1 | -1) {
    soundEngine.unlock();
    const len = WEAPON_WHEEL_ORDER.length;
    const nextIdx = (WEAPON_WHEEL_ORDER.indexOf(this.weapon) + dir + len) % len;
    this.equipWeapon(WEAPON_WHEEL_ORDER[nextIdx]);
  }

  private isPlayerAiming(): boolean {
    return (
      !this.currentVehicle &&
      !this.wasted &&
      !this.busted &&
      !this.weaponWheelOpen &&
      (this.isRightMouseDown ||
        this.isAimKeyDown ||
        this.isAimToggle ||
        this.isGamepadAimDown ||
        this.touchInput.aim)
    );
  }

  private isUsingFirstPersonAds(): boolean {
    return (
      this.adsMode === 'ironsight' &&
      this.weapon !== 'fist' &&
      !this.currentVehicle &&
      !this.wasted &&
      !this.busted
    );
  }

  public toggleAdsMode() {
    this.adsMode = this.adsMode === 'ironsight' ? 'shoulder' : 'ironsight';
    if (this.adsMode === 'shoulder' && this.camOrbitPitch < 0.04) {
      this.camOrbitPitch = 0.04;
    }
    this.showToast(
      this.adsMode === 'ironsight' ? 'ADS Mode: Iron Sights / Optic' : 'ADS Mode: Over-Shoulder'
    );
    this.emitHud();
  }

  private syncActiveWeaponMesh() {
    const showWeapon = !this.currentVehicle;
    const [mx, my, mz] = WEAPON_MUZZLE_LOCAL[this.weapon];
    this.mixamoRig.muzzleFlash.position.set(mx, my, mz);
    this.adsRig.muzzleFlash.position.set(mx, my, mz);
    if (!showWeapon || this.weapon === 'fist') {
      this.mixamoRig.muzzleFlash.visible = false;
      this.adsRig.muzzleFlash.visible = false;
      if (this.customMixamo) this.customMixamo.muzzleFlash.visible = false;
    }
    Object.entries(this.mixamoRig.weaponModels).forEach(([id, group]) => {
      group.visible = showWeapon && id === this.weapon && id !== 'fist';
    });
    Object.entries(this.adsRig.models).forEach(([id, group]) => {
      group.visible = showWeapon && id === this.weapon && id !== 'fist';
    });
    if (this.customMixamo) {
      this.customMixamo.muzzleFlash.position.set(mx, my, mz);
      Object.entries(this.customMixamo.weaponModels).forEach(([id, group]) => {
        group.visible = showWeapon && id === this.weapon && id !== 'fist';
      });
    }
  }

  private syncBikeRiderPose(v: VehicleEntity, speedRatio: number, dt: number) {
    const { actions, bones } = this.mixamoRig;
    actions.idle.setEffectiveWeight(1);
    actions.walk.setEffectiveWeight(0);
    actions.run.setEffectiveWeight(0);
    this.mixamoRig.mixer.update(dt);
    bones.hips.position.set(0, 0.9, 0);
    applyMotoRiderPose(bones, v.steerAngle, speedRatio);

    if (this.customMixamo) {
      const ca = this.customMixamo.actions;
      if (ca.idle) {
        ca.idle.setEffectiveWeight(1);
        ca.walk?.setEffectiveWeight(0);
        ca.run?.setEffectiveWeight(0);
      }
      this.customMixamo.mixer.update(dt);
      applyMotoRiderPose(this.customMixamo.bones, v.steerAngle, speedRatio);
    }

    v.model.group.updateMatrixWorld(true);
    _bikeRiderPos.set(0, -0.07, -0.3);
    v.model.chassisGroup.localToWorld(_bikeRiderPos);
    v.model.chassisGroup.getWorldQuaternion(_bikeRiderQuat);
    this.playerAnchor.position.copy(_bikeRiderPos);
    this.playerAnchor.quaternion.copy(_bikeRiderQuat);
  }

  public equipWeapon(id: WeaponId) {
    this.weapon = id;
    this.syncActiveWeaponMesh();
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.showToast(
      `Camera: ${mode === 'chase' ? 'Chase Cam' : mode === 'hood' ? 'Hood / First-Person' : 'Classic Top-Down'}`
    );
    this.emitHud();
  }

  public setTimeOfDay(tod: TimeOfDay) {
    this.timeOfDay = tod;
    this.applyTimeOfDay(tod);
    this.emitHud();
  }

  public setRadioStation(station: RadioStation) {
    this.radioStation = station;
    soundEngine.setRadioStation(station);
    const label =
      station === 'off'
        ? 'Radio Off'
        : station === 'synthwave'
        ? 'Flash FM · Synthwave 84'
        : 'West Coast Classics FM';
    this.showToast(label);
    this.emitHud();
  }

  public setUiCallbacks(cbs: {
    onPauseToggle?: () => void;
    onShopOpen?: (shop: ShopLocation) => void;
    onSafeHouseOpen?: (safeHouse: SafeHouseLocation) => void;
    onGamepadUiAction?: (
      action: 'start' | 'confirm' | 'back' | 'nav_up' | 'nav_down' | 'nav_left' | 'nav_right'
    ) => void;
  }) {
    this.onPauseToggle = cbs.onPauseToggle;
    this.onShopOpen = cbs.onShopOpen;
    this.onSafeHouseOpen = cbs.onSafeHouseOpen;
    this.onGamepadUiAction = cbs.onGamepadUiAction;
  }

  public setPaused(paused: boolean, menuOrbit = false) {
    this.paused = paused;
    this.menuOrbit = menuOrbit;
    if (paused) {
      this.keys.clear();
      this.mouseFireDown = false;
      this.pendingClickShot = false;
      this.isRightMouseDown = false;
      this.isDraggingMouse = false;
      this.isAimKeyDown = false;
      this.isGamepadAimDown = false;
      this.isGamepadFireDown = false;
      this.resetTouchInput();
      soundEngine.setEngineActive(false, 0);
      soundEngine.setSirenActive(false, 0);
    } else {
      this.playGraceTimer = 0.25;
      this.mouseFireDown = false;
      this.pendingClickShot = false;
      this.isDraggingMouse = false;
      this.isGamepadFireDown = false;
      this.touchInput.fire = false;
    }
    this.emitHud();
  }

  public getNearbyShop(): ShopLocation | null {
    if (this.currentVehicle) return null;
    for (const s of this.layout.shops) {
      const d2 = (this.playerX - s.entryX) ** 2 + (this.playerZ - s.entryZ) ** 2;
      if (d2 < 3.6 * 3.6) return s;
    }
    return null;
  }

  public getNearbySafeHouse(): SafeHouseLocation | null {
    if (this.currentVehicle || !this.layout?.safeHouse) return null;
    const sh = this.layout.safeHouse;
    const d2 = (this.playerX - sh.entryX) ** 2 + (this.playerZ - sh.entryZ) ** 2;
    return d2 < 4.0 * 4.0 ? sh : null;
  }

  public restAtSafeHouse(nextTod?: TimeOfDay): { ok: boolean; message: string } {
    this.health = this.maxHealth;
    this.wantedStars = 0;
    this.wantedHeat = 0;
    if (nextTod) {
      this.timeOfDay = nextTod;
      this.applyTimeOfDay(nextTod);
    }
    this.saveGameState();
    soundEngine.playPickup();
    this.showToast('Rested at Ocean View Safe House · Progress Saved');
    this.emitHud();
    return { ok: true, message: 'Health restored, heat cleared, progress saved.' };
  }

  public resupplyAtSafeHouse(): { ok: boolean; message: string } {
    this.ammo.pistol = Math.max(this.ammo.pistol, 72);
    this.ammo.smg = Math.max(this.ammo.smg, 150);
    this.ammo.shotgun = Math.max(this.ammo.shotgun, 32);
    this.ammo.rifle = Math.max(this.ammo.rifle, 120);
    this.ammo.launcher = Math.max(this.ammo.launcher, 6);
    this.armor = Math.max(this.armor, 75);
    this.saveGameState();
    soundEngine.playPickup();
    this.showToast('Safe House Weapon Stash & Armor Resupplied');
    this.emitHud();
    return { ok: true, message: 'Stash ammo & armor topped up.' };
  }

  public spawnGarageVehicle(
    kind: 'supercar' | 'sports' | 'muscle' | 'suv' | 'moto'
  ): { ok: boolean; message: string } {
    const sh = this.layout.safeHouse;
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v === this.currentVehicle || v.occupiedBy !== 'none') continue;
      const d2 = (v.x - sh.garageX) ** 2 + (v.z - sh.garageZ) ** 2;
      if (d2 < 24) {
        this.scene.remove(v.model.group);
        this.vehicles.splice(i, 1);
      }
    }
    const paint =
      kind === 'supercar'
        ? 0xf59e0b
        : kind === 'sports'
          ? 0x0284c7
          : kind === 'muscle'
            ? 0xdc2626
            : kind === 'moto'
              ? 0xe11d48
              : 0x1e293b;
    const car = this.spawnVehicle(kind, paint, sh.garageX, sh.garageZ, -Math.PI / 2, 'none');
    soundEngine.playPickup();
    this.showToast(`${car.name} parked in Safe House Garage`);
    this.emitHud();
    return { ok: true, message: `${car.name} ready in carport outside.` };
  }

  public setRespawnAtSafeHouse(enabled: boolean) {
    this.respawnAtSafeHouse = enabled;
    this.saveGameState();
    this.showToast(
      enabled ? 'Respawn point set to Ocean View Safe House' : 'Respawn point set to Nicholas Cages General'
    );
    this.emitHud();
  }

  private saveGameState() {
    try {
      const payload = {
        cash: this.cash,
        health: Math.round(this.health),
        armor: Math.round(this.armor),
        weapon: this.weapon,
        ammo: this.ammo,
        timeOfDay: this.timeOfDay,
        completedMissions: this.completedMissions,
        respawnAtSafeHouse: this.respawnAtSafeHouse,
      };
      window.localStorage.setItem('nicholas_cages_city_save_v1', JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }

  private loadSavedState() {
    try {
      const raw = window.localStorage.getItem('nicholas_cages_city_save_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (typeof parsed.cash === 'number' && Number.isFinite(parsed.cash)) {
        this.cash = Math.max(0, Math.round(parsed.cash));
      }
      if (typeof parsed.health === 'number' && Number.isFinite(parsed.health)) {
        this.health = THREE.MathUtils.clamp(parsed.health, 20, this.maxHealth);
      }
      if (typeof parsed.armor === 'number' && Number.isFinite(parsed.armor)) {
        this.armor = THREE.MathUtils.clamp(parsed.armor, 0, 100);
      }
      if (
        typeof parsed.weapon === 'string' &&
        (parsed.weapon === 'fist' ||
          parsed.weapon === 'pistol' ||
          parsed.weapon === 'smg' ||
          parsed.weapon === 'shotgun' ||
          parsed.weapon === 'rifle' ||
          parsed.weapon === 'launcher')
      ) {
        this.weapon = parsed.weapon;
      }
      if (parsed.ammo && typeof parsed.ammo === 'object') {
        const a = parsed.ammo as Record<string, unknown>;
        (['pistol', 'smg', 'shotgun', 'rifle', 'launcher'] as const).forEach((k) => {
          if (typeof a[k] === 'number' && Number.isFinite(a[k])) {
            this.ammo[k] = Math.max(0, Math.round(a[k] as number));
          }
        });
      }
      if (parsed.timeOfDay === 'golden' || parsed.timeOfDay === 'noon' || parsed.timeOfDay === 'night') {
        this.timeOfDay = parsed.timeOfDay;
      }
      if (Array.isArray(parsed.completedMissions)) {
        this.completedMissions = parsed.completedMissions.filter((m): m is string => typeof m === 'string');
      }
      if (typeof parsed.respawnAtSafeHouse === 'boolean') {
        this.respawnAtSafeHouse = parsed.respawnAtSafeHouse;
      }
    } catch {
      // Ignore malformed save payload
    }
  }

  private clearSavedState() {
    try {
      window.localStorage.removeItem('nicholas_cages_city_save_v1');
    } catch {
      // Ignore storage restrictions
    }
  }

  public buyShopItem(itemId: string): { ok: boolean; message: string } {
    const prices: Record<
      string,
      { cost: number; label: string; apply: () => void }
    > = {
      ammo_pistol: {
        cost: 60,
        label: '9mm Ammo (+36 rds)',
        apply: () => {
          this.ammo.pistol += 36;
          this.equipWeapon('pistol');
        },
      },
      smg_gun: {
        cost: 220,
        label: 'Micro SMG (+90 rds)',
        apply: () => {
          this.ammo.smg += 90;
          this.equipWeapon('smg');
        },
      },
      shotgun_gun: {
        cost: 340,
        label: 'Pump Shotgun (+24 shells)',
        apply: () => {
          this.ammo.shotgun += 24;
          this.equipWeapon('shotgun');
        },
      },
      rifle_gun: {
        cost: 540,
        label: 'Carbine Rifle (+90 rds)',
        apply: () => {
          this.ammo.rifle += 90;
          this.equipWeapon('rifle');
        },
      },
      launcher_gun: {
        cost: 850,
        label: 'Heavy RPG (+4 rockets)',
        apply: () => {
          this.ammo.launcher += 4;
          this.equipWeapon('launcher');
        },
      },
      kevlar_armor: {
        cost: 180,
        label: 'Tactical Kevlar Vest (+100 Armor)',
        apply: () => {
          this.armor = 100;
        },
      },
      snack_coffee: {
        cost: 20,
        label: 'Espresso & Donut (+30 Health)',
        apply: () => {
          this.health = Math.min(this.maxHealth, this.health + 30);
        },
      },
      snack_burger: {
        cost: 45,
        label: 'Solis Double Combo (+65 Health)',
        apply: () => {
          this.health = Math.min(this.maxHealth, this.health + 65);
        },
      },
      medkit_full: {
        cost: 110,
        label: 'Trauma Medkit (Full Health +25 Armor)',
        apply: () => {
          this.health = this.maxHealth;
          this.armor = Math.min(100, this.armor + 25);
        },
      },
      cafe_espresso: {
        cost: 15,
        label: 'Solis Double Espresso (+25 Health)',
        apply: () => {
          this.health = Math.min(this.maxHealth, this.health + 25);
        },
      },
      cafe_latte: {
        cost: 35,
        label: 'Iced Caramel Latte & Croissant (+50 Health)',
        apply: () => {
          this.health = Math.min(this.maxHealth, this.health + 50);
        },
      },
      cafe_smoothie: {
        cost: 75,
        label: 'Barista Recovery Pack (+80 Health +20 Armor)',
        apply: () => {
          this.health = Math.min(this.maxHealth, this.health + 80);
          this.armor = Math.min(100, this.armor + 20);
        },
      },
    };

    const entry = prices[itemId];
    if (!entry) return { ok: false, message: 'Unknown item' };
    if (this.cash < entry.cost) {
      return { ok: false, message: `Need $${entry.cost} (${entry.label})` };
    }
    this.cash -= entry.cost;
    entry.apply();
    this.saveGameState();
    soundEngine.playPickup();
    this.showToast(`Purchased ${entry.label}`);
    this.emitHud();
    return { ok: true, message: `Purchased ${entry.label}` };
  }

  public restartSession() {
    this.cash = 500;
    this.ammo = {
      fist: 999,
      pistol: 60,
      smg: 120,
      shotgun: 24,
      rifle: 90,
      launcher: 8,
    };
    this.completedMissions = [];
    this.respawnAtSafeHouse = false;
    this.clearSavedState();
    this.equipWeapon('pistol');
    this.respawnPlayer();
    this.showToast('New Nicholas Cages City Session Started');
  }

  public respawnPlayer() {
    this.wasted = false;
    this.busted = false;
    this.wastedAnimElapsed = 0;
    this.health = this.maxHealth;
    this.armor = 50;
    this.wantedStars = 0;
    this.wantedHeat = 0;
    this.isAimToggle = false;
    this.aimBlend = 0;
    if (this.currentVehicle) {
      this.currentVehicle.occupiedBy = 'none';
      this.currentVehicle = null;
    }
    this.playerAnchor.visible = true;
    this.mixamoRig.shadow.visible = true;
    this.playerAnchor.rotation.set(0, 0, 0);
    this.camera.rotation.z = 0;
    this.syncActiveWeaponMesh();

    this.mixamoRig.actions.death.stop();
    this.mixamoRig.actions.death.setEffectiveWeight(0);
    this.mixamoRig.actions.idle.setEffectiveWeight(1);
    this.mixamoRig.actions.walk.setEffectiveWeight(0);
    this.mixamoRig.actions.run.setEffectiveWeight(0);
    if (this.customMixamo) {
      this.customMixamo.actions.death?.stop();
      this.customMixamo.actions.death?.setEffectiveWeight(0);
      this.customMixamo.actions.idle?.setEffectiveWeight(1);
      this.customMixamo.actions.walk?.setEffectiveWeight(0);
      this.customMixamo.actions.run?.setEffectiveWeight(0);
    }

    if (this.respawnAtSafeHouse && this.layout?.safeHouse) {
      this.playerX = this.layout.safeHouse.entryX;
      this.playerZ = this.layout.safeHouse.entryZ;
      this.showToast('Woke up at Ocean View Safe House');
    } else {
      this.playerX = 0;
      this.playerZ = 21.5;
      this.showToast('Discharged from Nicholas Cages General (-$100)');
    }
    this.playerY = this.getGroundHeightAt(this.playerX, this.playerZ);
    this.fallPeakY = this.playerY;
    this.hasParachute = false;
    this.playerVx = 0;
    this.playerVz = 0;
    this.playerVy = 0;
    this.playerAnchor.position.set(this.playerX, this.playerY, this.playerZ);
    this.activeMission = null;
    this.activeMissionBeacon.visible = false;
    this.emitHud();
  }

  private applyTimeOfDay(tod: TimeOfDay) {
    if (tod === 'golden') {
      this.skyDomeMat.uniforms.topColor.value.setHex(0x1e3a8a);
      this.skyDomeMat.uniforms.horizonColor.value.setHex(0xfb923c);
      this.skyDomeMat.uniforms.bottomColor.value.setHex(0x451a03);
      this.scene.fog = new THREE.FogExp2(0xfdba74, 0.0024);
      this.sunLight.color.setHex(0xffd7a8);
      this.sunLight.intensity = 1.95;
      this.hemiLight.color.setHex(0x93c5fd);
      this.hemiLight.groundColor.setHex(0x451a03);
      this.hemiLight.intensity = 0.78;
      this.streetLampBulbs.emissiveIntensity = 0.75;
      this.buildingWindowLight.emissiveIntensity = 0.45;
      this.playerHeadlight.intensity = 3.2;
    } else if (tod === 'noon') {
      this.skyDomeMat.uniforms.topColor.value.setHex(0x1d4ed8);
      this.skyDomeMat.uniforms.horizonColor.value.setHex(0x93c5fd);
      this.skyDomeMat.uniforms.bottomColor.value.setHex(0x1e293b);
      this.scene.fog = new THREE.FogExp2(0x93c5fd, 0.0019);
      this.sunLight.color.setHex(0xfffbeb);
      this.sunLight.intensity = 2.15;
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 0.92;
      this.streetLampBulbs.emissiveIntensity = 0.15;
      this.buildingWindowLight.emissiveIntensity = 0.1;
      this.playerHeadlight.intensity = 0;
    } else {
      this.skyDomeMat.uniforms.topColor.value.setHex(0x020617);
      this.skyDomeMat.uniforms.horizonColor.value.setHex(0x1e293b);
      this.skyDomeMat.uniforms.bottomColor.value.setHex(0x09090b);
      this.scene.fog = new THREE.FogExp2(0x0f172a, 0.0034);
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.78;
      this.hemiLight.color.setHex(0x1e293b);
      this.hemiLight.groundColor.setHex(0x09090b);
      this.hemiLight.intensity = 0.68;
      this.streetLampBulbs.emissiveIntensity = 2.4;
      this.buildingWindowLight.emissiveIntensity = 1.5;
      this.playerHeadlight.intensity = 8.5;
    }
  }

  private showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 3.2;
  }

  private raiseCrime(starsToAdd: number) {
    if (this.paused || this.menuOrbit || this.wasted || this.busted) return;
    const target = Math.min(5, Math.max(this.wantedStars + starsToAdd, 1));
    if (target > this.wantedStars) {
      this.wantedStars = target;
      this.showToast(`Wanted Level: ${'★'.repeat(this.wantedStars)}`);
    }
    this.wantedHeat = 18;
  }

  private hasPoliceWitnessNearby(x: number, z: number, range = 36): boolean {
    const r2 = range * range;
    for (const npc of this.npcs) {
      if (!npc.alive || !npc.isPolice) continue;
      const dx = npc.x - x;
      const dz = npc.z - z;
      if (dx * dx + dz * dz <= r2) return true;
    }
    for (const v of this.vehicles) {
      if (v.destroyed || v.occupiedBy !== 'police') continue;
      const dx = v.x - x;
      const dz = v.z - z;
      if (dx * dx + dz * dz <= r2) return true;
    }
    return false;
  }

  private tryVehicleInteract() {
    if (this.currentVehicle) {
      const dx = this.currentVehicle.x - this.layout.resprayPos.x;
      const dz = this.currentVehicle.z - this.layout.resprayPos.z;
      if (!this.currentVehicle.isAircraft && dx * dx + dz * dz < 42 && this.cash >= 200) {
        this.triggerRespray();
        return;
      }

      const v = this.currentVehicle;
      v.occupiedBy = 'none';
      const groundY = this.getSurfaceHeightAt(v.x, v.z, v.y);
      const isAirborne = v.isAircraft && v.y > groundY + 3.0;
      const exitOffset = v.isAircraft ? Math.max(v.halfW + 1.6, 3.2) : v.halfW + 1.15;
      const rawExitX = v.x - Math.cos(v.yaw) * exitOffset;
      const rawExitZ = v.z + Math.sin(v.yaw) * exitOffset;

      if (isAirborne) {
        this.playerX = rawExitX;
        this.playerZ = rawExitZ;
        this.playerY = v.y;
        this.fallPeakY = v.y;
        this.hasParachute = true;
        this.playerVx = v.vx * 0.45;
        this.playerVz = v.vz * 0.45;
        this.playerVy = -1.5;
      } else {
        const exitCarSafe = this.resolvePointAgainstVehicles(rawExitX, rawExitZ, 0.52, v);
        const safeExit = this.resolveCircleCollisions(exitCarSafe.x, exitCarSafe.z, 0.55, v.y, v.isAircraft);
        this.playerX = safeExit.x;
        this.playerZ = safeExit.z;
        this.playerVx = v.vx * 0.35;
        this.playerVz = v.vz * 0.35;
        this.playerY = this.getSurfaceHeightAt(safeExit.x, safeExit.z, v.y);
        this.fallPeakY = this.playerY;
        this.hasParachute = false;
      }

      this.playerAnchor.visible = true;
      this.mixamoRig.shadow.visible = true;
      this.playerAnchor.rotation.set(0, this.playerYaw, 0);
      this.currentVehicle = null;
      this.syncActiveWeaponMesh();
      soundEngine.setEngineActive(false, 0);
      this.showToast(isAirborne ? `Bailed out of ${v.name} — Parachute Open!` : `Exited ${v.name}`);
      return;
    }

    let closest: VehicleEntity | null = null;
    let bestDist = 7.6 * 7.6;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const dx = v.x - this.playerX;
      const dz = v.z - this.playerZ;
      const dy = v.y - this.playerY;
      if (Math.abs(dy) > 4.5) continue;
      const maxReach = v.isAircraft ? 7.6 : 4.8;
      const d2 = dx * dx + dz * dz;
      if (d2 < maxReach * maxReach && d2 < bestDist) {
        bestDist = d2;
        closest = v;
      }
    }

    if (!closest) return;

    if (closest.occupiedBy === 'npc') {
      const ejected = this.spawnNpc(
        closest.x + Math.cos(closest.yaw) * 2.2,
        closest.z - Math.sin(closest.yaw) * 2.2,
        false
      );
      ejected.panicTimer = 8.5;
      ejected.fleeX = this.playerX;
      ejected.fleeZ = this.playerZ;
      this.startleNpcsNear(closest.x, closest.z, 24, 6.5);
      this.raiseCrime(1);
    } else if (closest.occupiedBy === 'police' || closest.kind === 'police') {
      this.startleNpcsNear(closest.x, closest.z, 26, 7.0);
      this.raiseCrime(2);
    }

    closest.occupiedBy = 'player';
    closest.ambientFlight = undefined;
    this.currentVehicle = closest;
    this.isAimToggle = false;
    const isBike = closest.category === 'bike';
    this.playerAnchor.visible = isBike && this.cameraMode !== 'hood';
    this.mixamoRig.shadow.visible = !isBike;
    this.syncActiveWeaponMesh();
    if (isBike) {
      this.syncBikeRiderPose(closest, 0, 0);
    }
    this.camOrbitYaw = closest.yaw + Math.PI;
    if (closest.category === 'helicopter') {
      this.showToast(`Piloting ${closest.name} · Space: Lift · Shift: Descend · WASD: Fly`);
    } else if (closest.category === 'plane') {
      this.showToast(`Piloting ${closest.name} · W: Throttle · Space: Climb · Shift: Dive`);
    } else {
      this.showToast(`${closest.category === 'bike' ? 'Riding' : 'Driving'} ${closest.name}`);
    }
  }

  private triggerRespray() {
    if (!this.currentVehicle || this.cash < 200) return;
    this.cash -= 200;
    this.currentVehicle.health = this.currentVehicle.maxHealth;
    const newPaint = CAR_PALETTE[Math.floor(Math.random() * CAR_PALETTE.length)];
    if (this.currentVehicle.kind !== 'police') {
      this.currentVehicle.model.bodyMaterial.color.setHex(newPaint);
    }
    this.wantedStars = 0;
    this.wantedHeat = 0;
    soundEngine.playMissionComplete();
    this.showToast("Pay 'n' Spray Complete — Wanted Level Cleared!");
  }

  private triggerExplosion(x: number, y: number, z: number) {
    soundEngine.playImpact(1.4);
    if (this.gamepadState.connected) {
      this.gamepad.rumble(0.7, 0.95, 220);
    }
    this.spawnSparks(x, y + 0.5, z, 24, true);
    this.startleNpcsNear(x, z, 48, 10.0);

    const flash = new THREE.Mesh(
      this.explosionGeo,
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
    );
    flash.position.set(x, y + 0.8, z);
    flash.scale.setScalar(1.2);
    this.scene.add(flash);
    this.explosions.push({ mesh: flash, life: 0.35 });

    const blastR = 12.5;
    for (const npc of this.npcs) {
      if (!npc.alive) continue;
      const dx = npc.x - x;
      const dz = npc.z - z;
      const d = Math.hypot(dx, dz);
      if (d < blastR) {
        const falloff = 1 - d / blastR;
        const inv = d > 0.1 ? 1 / d : 1;
        npc.health -= 125 * falloff;
        if (npc.health <= 0) {
          this.killNpc(npc, dx * inv * falloff * 18, 7.5 * falloff + 3.5, dz * inv * falloff * 18, true);
        }
      }
    }

    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const dx = v.x - x;
      const dz = v.z - z;
      const d = Math.hypot(dx, dz);
      if (d < blastR) {
        const falloff = 1 - d / blastR;
        const massScale = 1600 / v.mass;
        const force = falloff * 26 * massScale;
        if (d > 0.1) {
          v.vx += (dx / d) * force;
          v.vz += (dz / d) * force;
          v.yawRate += (Math.random() - 0.5) * 4.5 * falloff;
        }
        v.suspensionVel += 4.2 * falloff;
        v.health -= 115 * falloff;
        if (v.health <= 0) this.destroyVehicle(v);
      }
    }
  }

  private tryFireWeapon() {
    if (this.fireCooldown > 0) return;
    const spec = WEAPONS[this.weapon];
    if (this.weapon !== 'fist' && this.ammo[this.weapon] <= 0) {
      this.showToast('Out of ammo — switching to Fists');
      this.equipWeapon('fist');
      return;
    }

    this.fireCooldown = 1 / spec.fireRate;
    this.firePoseTimer = 0.55;
    this.recoilKick = spec.explosive ? 1.25 : this.weapon === 'shotgun' ? 1.0 : 0.55;
    if (this.weapon !== 'fist') {
      this.ammo[this.weapon]--;
      this.muzzleTimer = 0.05;
      this.mixamoRig.muzzleFlash.visible = true;
      this.adsRig.muzzleFlash.visible = true;
      if (this.customMixamo) this.customMixamo.muzzleFlash.visible = true;
    }

    soundEngine.playShot(this.weapon === 'rifle' ? 'smg' : this.weapon === 'launcher' ? 'shotgun' : this.weapon);
    if (this.gamepadState.connected) {
      const rumbleStrong =
        this.weapon === 'launcher' ? 0.85 : this.weapon === 'shotgun' ? 0.65 : this.weapon === 'fist' ? 0.3 : 0.22;
      const rumbleWeak =
        this.weapon === 'launcher' ? 0.6 : this.weapon === 'shotgun' ? 0.45 : 0.35;
      this.gamepad.rumble(rumbleWeak, rumbleStrong, this.weapon === 'smg' || this.weapon === 'rifle' ? 65 : 120);
    }

    const aimYaw = this.camOrbitYaw + Math.PI;
    this.playerYaw = aimYaw;

    if (this.weapon !== 'fist') {
      this.startleNpcsNear(this.playerX, this.playerZ, 34, 8.0);
      if (this.hasPoliceWitnessNearby(this.playerX, this.playerZ, 36)) {
        this.raiseCrime(this.wantedStars === 0 ? 1 : 0);
      }
    } else {
      this.startleNpcsNear(this.playerX, this.playerZ, 12, 4.5);
    }

    const forwardX = Math.sin(aimYaw);
    const forwardZ = Math.cos(aimYaw);
    const inFirstPersonAds = this.isUsingFirstPersonAds() && this.aimBlend > 0.6;

    // Physical recoil impulse on shooter & subtle muzzle climb in ADS
    if (spec.explosive || this.weapon === 'shotgun') {
      const kickVel = spec.explosive ? 2.4 : 0.9;
      this.playerVx -= forwardX * kickVel;
      this.playerVz -= forwardZ * kickVel;
    }
    if (inFirstPersonAds && this.weapon !== 'fist') {
      this.camOrbitPitch = Math.max(-0.45, this.camOrbitPitch - (spec.explosive ? 0.025 : 0.008));
    }

    _rayOrigin.set(this.playerX, this.playerY + (inFirstPersonAds ? 1.56 : 1.42), this.playerZ);

    const adsPitchAngle = THREE.MathUtils.clamp(0.22 - this.camOrbitPitch, -0.7, 0.7);

    const aimPitch = THREE.MathUtils.clamp((this.camOrbitPitch - 0.22) * 0.65, -0.42, 0.42);
    const activeRig = this.customMixamo ?? this.mixamoRig;
    if (!inFirstPersonAds && this.weapon !== 'fist') {
      // Pose upper body immediately on shot frame so muzzleFlash world position matches barrel tip
      applyUpperBodyAimLayer(
        activeRig.bones,
        Math.max(this.aimBlend, 0.85),
        this.weapon,
        aimPitch,
        this.recoilKick,
        Math.hypot(this.playerVx, this.playerVz),
        this.elapsed
      );
      this.playerAnchor.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerAnchor.rotation.y = this.playerYaw;
      this.playerAnchor.updateMatrixWorld(true);
      activeRig.muzzleFlash.getWorldPosition(_muzzleWorld);
    } else {
      _muzzleWorld.set(
        _rayOrigin.x + forwardX * 0.72,
        _rayOrigin.y,
        _rayOrigin.z + forwardZ * 0.72
      );
    }

    // Ballistic RPG rocket projectile with gravity arc & smoke trail
    if (spec.explosive) {
      const pitchAim = inFirstPersonAds
        ? Math.sin(adsPitchAngle)
        : THREE.MathUtils.clamp(-Math.sin(this.camOrbitPitch - 0.16) * 0.65, -0.35, 0.55);
      _rayDir.set(forwardX, pitchAim + (inFirstPersonAds ? 0 : 0.04), forwardZ).normalize();
      const speed = 48;
      const sx = _muzzleWorld.x;
      const sy = _muzzleWorld.y;
      const sz = _muzzleWorld.z;

      const rMesh = new THREE.Mesh(this.rocketGeo, this.rocketMat);
      rMesh.position.set(sx, sy, sz);
      rMesh.lookAt(sx + _rayDir.x * 5, sy + _rayDir.y * 5, sz + _rayDir.z * 5);
      this.scene.add(rMesh);

      this.rockets.push({
        mesh: rMesh,
        x: sx,
        y: sy,
        z: sz,
        vx: _rayDir.x * speed,
        vy: _rayDir.y * speed,
        vz: _rayDir.z * speed,
        life: 3.0,
        smokeAccum: 0,
      });
      return;
    }

    const spreadMult = inFirstPersonAds ? 0.12 : this.isPlayerAiming() ? 0.32 : 1.0;

    for (let p = 0; p < spec.pellets; p++) {
      const spreadAngle = (Math.random() - 0.5) * spec.spread * spreadMult;
      const cos = Math.cos(spreadAngle);
      const sin = Math.sin(spreadAngle);
      const dx = forwardX * cos - forwardZ * sin;
      const dz = forwardX * sin + forwardZ * cos;
      const basePitch = inFirstPersonAds ? Math.sin(adsPitchAngle) : -Math.sin(this.camOrbitPitch - 0.16) * 0.6;
      const pitchJitter = (Math.random() - 0.5) * (inFirstPersonAds ? 0.005 : 0.02);
      _rayDir.set(dx, basePitch + pitchJitter, dz).normalize();

      let bestDist = spec.range;
      let hitNpc: NpcEntity | null = null;
      let hitVehicle: VehicleEntity | null = null;

      for (const npc of this.npcs) {
        if (!npc.alive) continue;
        const toX = npc.x - _rayOrigin.x;
        const toZ = npc.z - _rayOrigin.z;
        const proj = toX * _rayDir.x + toZ * _rayDir.z;
        if (proj <= 0 || proj >= bestDist) continue;
        const perpSq = toX * toX + toZ * toZ - proj * proj;
        const hitY = _rayOrigin.y + _rayDir.y * proj;
        if (perpSq < 0.65 && hitY >= npc.y - 0.15 && hitY <= npc.y + 1.98) {
          bestDist = proj;
          hitNpc = npc;
          hitVehicle = null;
        }
      }

      for (const v of this.vehicles) {
        if (v.destroyed) continue;
        const hitDist = this.raycastVehicleOBB(_rayOrigin.x, _rayOrigin.z, _rayDir.x, _rayDir.z, bestDist, v);
        if (hitDist !== null && hitDist < bestDist) {
          bestDist = hitDist;
          hitVehicle = v;
          hitNpc = null;
        }
      }

      const endX = _rayOrigin.x + _rayDir.x * bestDist;
      const endY = Math.max(0.1, _rayOrigin.y + _rayDir.y * bestDist);
      const endZ = _rayOrigin.z + _rayDir.z * bestDist;

      if (this.weapon !== 'fist') {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(_muzzleWorld.x, _muzzleWorld.y, _muzzleWorld.z),
          new THREE.Vector3(endX, endY, endZ),
        ]);
        const line = new THREE.Line(
          lineGeo,
          new THREE.LineBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0.92,
          })
        );
        this.scene.add(line);
        this.tracers.push({ line, life: 0.065 });
      }

      if (hitNpc) {
        hitNpc.health -= spec.damage;
        this.spawnSparks(endX, hitNpc.y + 1.15, endZ, 5, true);
        if (hitNpc.isPolice || this.weapon !== 'fist') {
          this.raiseCrime(hitNpc.isPolice ? 1 : this.wantedStars === 0 ? 1 : 0);
        }
        if (!hitNpc.isPolice && hitNpc.health > 0) {
          hitNpc.panicTimer = 9.0;
          hitNpc.fleeX = this.playerX;
          hitNpc.fleeZ = this.playerZ;
        }
        this.startleNpcsNear(hitNpc.x, hitNpc.z, 22, 7.5);
        const knock = this.weapon === 'shotgun' ? 8.5 : this.weapon === 'fist' ? 5.5 : 3.2;
        if (hitNpc.health <= 0) {
          this.killNpc(hitNpc, _rayDir.x * knock, 2.8, _rayDir.z * knock, true);
        }
      } else if (hitVehicle) {
        hitVehicle.health -= spec.damage * 0.55;
        if (
          hitVehicle.occupiedBy === 'police' ||
          hitVehicle.kind === 'police' ||
          hitVehicle.occupiedBy === 'npc'
        ) {
          this.raiseCrime(hitVehicle.kind === 'police' ? 1 : this.wantedStars === 0 ? 1 : 0);
        }
        const push = (spec.damage * 0.06) * (1600 / hitVehicle.mass);
        hitVehicle.vx += _rayDir.x * push;
        hitVehicle.vz += _rayDir.z * push;
        hitVehicle.suspensionVel += 0.65;
        this.spawnSparks(endX, hitVehicle.y + 0.85, endZ, 6, true);
        if (hitVehicle.health <= 0 && !hitVehicle.destroyed) this.destroyVehicle(hitVehicle);
      }
    }
  }

  private killNpc(
    npc: NpcEntity,
    impulseVx = 0,
    impulseVy = 2.4,
    impulseVz = 0,
    attributedToPlayer = false
  ) {
    npc.alive = false;
    npc.respawnTimer = 18;
    npc.vx = impulseVx;
    npc.vy = impulseVy;
    npc.vz = impulseVz;
    npc.ragdollTilt = 0;
    npc.ragdollSpin = (Math.random() - 0.5) * 8;
    // Fall forward (+1) if knocked from behind, backward (-1) if struck from the front
    const fwdX = Math.sin(npc.yaw);
    const fwdZ = Math.cos(npc.yaw);
    const hitDot = impulseVx * fwdX + impulseVz * fwdZ;
    npc.ragdollDir = Math.abs(hitDot) > 0.4 ? (hitDot >= 0 ? 1 : -1) : Math.random() < 0.5 ? -1 : 1;
    if (attributedToPlayer) {
      this.cash += npc.isPolice ? 120 : 45;
      this.raiseCrime(npc.isPolice ? 2 : 1);
      this.startleNpcsNear(npc.x, npc.z, 26, 8.0);
    }
  }

  private destroyVehicle(v: VehicleEntity) {
    v.destroyed = true;
    v.speed = 0;
    v.vx = 0;
    v.vz = 0;
    v.model.bodyMaterial.color.setHex(0x18181b);
    this.spawnSparks(v.x, 1.2, v.z, 20, true);
    soundEngine.playImpact(1.2);
    if (v === this.currentVehicle) {
      this.applyPlayerDamage(75);
      v.occupiedBy = 'none';
      this.currentVehicle = null;
      this.playerAnchor.visible = true;
      this.mixamoRig.shadow.visible = true;
      this.playerAnchor.rotation.set(0, this.playerYaw, 0);
      this.syncActiveWeaponMesh();
      const ejectCar = this.resolvePointAgainstVehicles(v.x + 2.5, v.z, 0.52, v);
      const ejectWall = this.resolveCircleCollisions(ejectCar.x, ejectCar.z, 0.52);
      this.playerX = ejectWall.x;
      this.playerZ = ejectWall.z;
      this.playerY = this.getGroundHeightAt(ejectWall.x, ejectWall.z);
    }
    this.raiseCrime(1);
  }

  private spawnSparks(x: number, y: number, z: number, count: number, bright: boolean) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, bright ? this.sparkMatYellow : this.sparkMatSmoke);
      m.position.set(x, y, z);
      this.scene.add(m);
      this.sparks.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 9,
        vy: 2 + Math.random() * 6,
        vz: (Math.random() - 0.5) * 9,
        life: 0.35 + Math.random() * 0.3,
      });
    }
  }

  private spawnSkidDecal(x: number, z: number, yaw: number, y = 0) {
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.skidMark,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const m = new THREE.Mesh(this.skidGeo, mat);
    m.position.set(x, y + 0.025, z);
    m.rotation.y = yaw;
    this.scene.add(m);
    this.skidDecals.push({ mesh: m, life: 6.5 });
    if (this.skidDecals.length > 140) {
      const oldest = this.skidDecals.shift()!;
      this.scene.remove(oldest.mesh);
      (oldest.mesh.material as THREE.Material).dispose();
    }
  }

  private applyPlayerDamage(dmg: number, bypassArmor = false) {
    if (this.wasted || this.busted || dmg <= 0) return;
    if (!bypassArmor && this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.7);
      this.armor -= absorbed;
      this.health -= dmg - absorbed;
    } else {
      this.health -= dmg;
    }
    if (this.health <= 0) {
      this.health = 0;
      this.wasted = true;
      this.wastedAnimElapsed = 0;
      this.isAimToggle = false;
      this.isGamepadAimDown = false;
      this.isGamepadFireDown = false;
      this.aimBlend = 0;
      this.weaponWheelOpen = false;
      this.cash = Math.max(0, this.cash - 100);
      this.respawnOverlayTimer = 4.0;
      soundEngine.setEngineActive(false, 0);
      soundEngine.setSirenActive(false);
      soundEngine.playImpact(0.85);
      if (this.gamepadState.connected) {
        this.gamepad.rumble(0.7, 0.9, 260);
      }

      if (this.currentVehicle) {
        const v = this.currentVehicle;
        v.occupiedBy = 'none';
        this.currentVehicle = null;
        const ejectCar = this.resolvePointAgainstVehicles(
          v.x - Math.cos(v.yaw) * (v.halfW + 1.15),
          v.z + Math.sin(v.yaw) * (v.halfW + 1.15),
          0.52,
          v
        );
        const ejectWall = this.resolveCircleCollisions(ejectCar.x, ejectCar.z, 0.52);
        this.playerX = ejectWall.x;
        this.playerZ = ejectWall.z;
        this.playerY = this.getGroundHeightAt(ejectWall.x, ejectWall.z);
        this.playerVx = v.vx * 0.45 - Math.cos(v.yaw) * 2.8;
        this.playerVz = v.vz * 0.45 + Math.sin(v.yaw) * 2.8;
      } else if (Math.hypot(this.playerVx, this.playerVz) < 1.2) {
        // Subtle backward stagger impulse when shot standing still
        this.playerVx -= Math.sin(this.playerYaw) * 2.4;
        this.playerVz -= Math.cos(this.playerYaw) * 2.4;
      }

      this.playerAnchor.visible = true;
      this.mixamoRig.shadow.visible = true;
      this.playerAnchor.rotation.set(0, this.playerYaw, 0);
      this.syncActiveWeaponMesh();
      this.mixamoRig.actions.death.reset().play();
      this.mixamoRig.actions.death.setEffectiveWeight(1);
      if (this.customMixamo?.actions.death) {
        this.customMixamo.actions.death.reset().play();
        this.customMixamo.actions.death.setEffectiveWeight(1);
      }
      this.emitHud();
    }
  }

  private pollGamepadAndHandleDiscrete(realDt: number) {
    const gp = this.gamepad.poll();
    this.gamepadState = gp;

    if (gp.connected !== this.wasGamepadConnected) {
      this.wasGamepadConnected = gp.connected;
      if (gp.connected) {
        this.showToast(`Controller Connected: ${gp.shortName ?? 'Gamepad'}`);
        this.gamepad.rumble(0.25, 0.4, 120);
      } else {
        this.isGamepadAimDown = false;
        this.isGamepadFireDown = false;
        this.gamepadCamLookActive = false;
        this.showToast('Controller Disconnected');
      }
      this.emitHud();
    }

    if (!gp.connected) {
      this.gamepadCamLookActive = false;
      return;
    }

    // Menu & Pause UI navigation when paused
    if (this.paused) {
      this.isGamepadAimDown = false;
      this.isGamepadFireDown = false;
      this.gamepadCamLookActive = false;

      if (gp.justPressed[GP_BTN.START]) {
        soundEngine.unlock();
        if (this.menuOrbit) {
          this.onGamepadUiAction?.('start');
        } else {
          this.onPauseToggle?.();
        }
        return;
      }
      if (gp.justPressed[GP_BTN.A]) {
        soundEngine.unlock();
        this.onGamepadUiAction?.('confirm');
        return;
      }
      if (gp.justPressed[GP_BTN.B]) {
        this.onGamepadUiAction?.('back');
        return;
      }

      if (this.gpNavRepeatTimer > 0) {
        this.gpNavRepeatTimer -= realDt;
      }

      const dUp = gp.justPressed[GP_BTN.DPAD_UP];
      const dDown = gp.justPressed[GP_BTN.DPAD_DOWN];
      const dLeft = gp.justPressed[GP_BTN.DPAD_LEFT];
      const dRight = gp.justPressed[GP_BTN.DPAD_RIGHT];

      if (dUp) this.onGamepadUiAction?.('nav_up');
      else if (dDown) this.onGamepadUiAction?.('nav_down');
      else if (dLeft) this.onGamepadUiAction?.('nav_left');
      else if (dRight) this.onGamepadUiAction?.('nav_right');
      else if (this.gpNavRepeatTimer <= 0 && (Math.abs(gp.lx) > 0.65 || Math.abs(gp.ly) > 0.65)) {
        this.gpNavRepeatTimer = 0.22;
        if (Math.abs(gp.ly) >= Math.abs(gp.lx)) {
          this.onGamepadUiAction?.(gp.ly < 0 ? 'nav_up' : 'nav_down');
        } else {
          this.onGamepadUiAction?.(gp.lx < 0 ? 'nav_left' : 'nav_right');
        }
      }
      return;
    }

    // In-game Pause / Options button
    if (gp.justPressed[GP_BTN.START]) {
      this.onPauseToggle?.();
      return;
    }

    if (this.wasted || this.busted) {
      if (gp.justPressed[GP_BTN.A]) {
        this.respawnPlayer();
      }
      return;
    }

    if (this.playGraceTimer > 0) return;

    // Weapon Wheel on foot (Hold LB, select slice with stick, release LB to equip)
    if (!this.currentVehicle && gp.justPressed[GP_BTN.LB]) {
      this.gamepadWheelHighlight = this.weapon;
      this.setWeaponWheelOpen(true);
    }

    if (this.weaponWheelOpen) {
      const stickX = Math.hypot(gp.rx, gp.ry) > 0.3 ? gp.rx : gp.lx;
      const stickY = Math.hypot(gp.rx, gp.ry) > 0.3 ? gp.ry : gp.ly;
      if (Math.hypot(stickX, stickY) > 0.32) {
        let angle = Math.atan2(stickX, -stickY);
        if (angle < 0) angle += Math.PI * 2;
        const step = (Math.PI * 2) / WEAPON_WHEEL_ORDER.length;
        const idx = Math.floor(((angle + step * 0.5) % (Math.PI * 2)) / step);
        const picked = WEAPON_WHEEL_ORDER[idx];
        if (picked && picked !== this.gamepadWheelHighlight) {
          this.gamepadWheelHighlight = picked;
          this.emitHud();
        }
      }

      if (gp.justReleased[GP_BTN.LB] || gp.justPressed[GP_BTN.A]) {
        if (this.gamepadWheelHighlight) {
          this.equipWeapon(this.gamepadWheelHighlight);
        }
        this.setWeaponWheelOpen(false);
      } else if (gp.justPressed[GP_BTN.B]) {
        this.setWeaponWheelOpen(false);
      }
      return;
    }

    // Camera Look with Right Stick
    const lookMag = Math.hypot(gp.rx, gp.ry);
    this.gamepadCamLookActive = lookMag > 0.01;
    if (this.gamepadCamLookActive) {
      const aiming = this.isPlayerAiming();
      const sens = aiming ? (this.adsMode === 'ironsight' ? 1.55 : 2.15) : 3.1;
      this.camOrbitYaw -= gp.rx * sens * realDt;
      const minPitch = aiming && this.adsMode === 'ironsight' ? -0.45 : 0.04;
      this.camOrbitPitch = THREE.MathUtils.clamp(
        this.camOrbitPitch + gp.ry * sens * 0.72 * realDt,
        minPitch,
        1.02
      );
    }

    // Aim & Fire triggers on foot
    this.isGamepadAimDown = !this.currentVehicle && gp.lt > 0.25;
    this.isGamepadFireDown = !this.currentVehicle && gp.rt > 0.25;

    if (!this.currentVehicle && gp.justPressed[GP_BTN.RT]) {
      soundEngine.unlock();
      this.tryFireWeapon();
    }

    // Quick Weapon Switch (D-Pad Left/Right or RB on foot)
    if (!this.currentVehicle) {
      if (gp.justPressed[GP_BTN.DPAD_RIGHT] || gp.justPressed[GP_BTN.RB]) {
        const nextIdx = (WEAPON_WHEEL_ORDER.indexOf(this.weapon) + 1) % WEAPON_WHEEL_ORDER.length;
        this.equipWeapon(WEAPON_WHEEL_ORDER[nextIdx]);
      } else if (gp.justPressed[GP_BTN.DPAD_LEFT]) {
        const prevIdx =
          (WEAPON_WHEEL_ORDER.indexOf(this.weapon) - 1 + WEAPON_WHEEL_ORDER.length) %
          WEAPON_WHEEL_ORDER.length;
        this.equipWeapon(WEAPON_WHEEL_ORDER[prevIdx]);
      }
      if (gp.justPressed[GP_BTN.R3]) {
        this.toggleAdsMode();
      }
      if (gp.justPressed[GP_BTN.L3]) {
        this.gamepadSprintToggle = !this.gamepadSprintToggle;
      }
      if (gp.justPressed[GP_BTN.A]) {
        const groundY = this.getGroundHeightAt(this.playerX, this.playerZ);
        if (this.playerY <= groundY + 0.06) {
          this.playerVy = 7.8;
        }
      }
      if (gp.justPressed[GP_BTN.B]) {
        this.isAimToggle = false;
      }
    } else if (!this.currentVehicle.isAircraft) {
      if (gp.justPressed[GP_BTN.L3] || gp.justPressed[GP_BTN.X]) {
        soundEngine.playHorn();
        this.startleNpcsNear(this.currentVehicle.x, this.currentVehicle.z, 16, 3.6);
      }
    }

    // Enter / Hijack Vehicle, Shop, Safe House (Y / Triangle)
    if (gp.justPressed[GP_BTN.Y]) {
      soundEngine.unlock();
      const shop = this.getNearbyShop();
      if (shop && !this.currentVehicle) {
        this.onShopOpen?.(shop);
        return;
      }
      const safeHouse = this.getNearbySafeHouse();
      if (safeHouse && !this.currentVehicle) {
        this.onSafeHouseOpen?.(safeHouse);
        return;
      }
      this.tryVehicleInteract();
    }

    // Camera Mode (Select / View), Radio (D-Pad Up), Time of Day (D-Pad Down)
    if (gp.justPressed[GP_BTN.SELECT]) {
      const modes: CameraMode[] = ['chase', 'hood', 'topdown'];
      const next = modes[(modes.indexOf(this.cameraMode) + 1) % modes.length];
      this.setCameraMode(next);
    }
    if (gp.justPressed[GP_BTN.DPAD_UP]) {
      const stations: RadioStation[] = ['off', 'synthwave', 'westcoast'];
      const next = stations[(stations.indexOf(this.radioStation) + 1) % stations.length];
      this.setRadioStation(next);
    }
    if (gp.justPressed[GP_BTN.DPAD_DOWN]) {
      const tods: TimeOfDay[] = ['golden', 'noon', 'night'];
      const next = tods[(tods.indexOf(this.timeOfDay) + 1) % tods.length];
      this.setTimeOfDay(next);
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = Math.min(this.clock.getDelta(), 0.05);
      this.pollGamepadAndHandleDiscrete(rawDt);
      if (this.paused) {
        if (this.menuOrbit) {
          this.menuOrbitAngle += rawDt * 0.14;
          this.textures.water.offset.x += rawDt * 0.016;
          this.textures.water.offset.y += rawDt * 0.011;
          this.textures.waterNormal.offset.x -= rawDt * 0.012;
          this.textures.waterNormal.offset.y += rawDt * 0.015;
          this.updateTrafficAndPoliceVehicles(rawDt * 0.45);
          this.updateNpcs(rawDt * 0.45);
          const camR = 74;
          this.camera.position.set(
            Math.cos(this.menuOrbitAngle) * camR,
            28,
            Math.sin(this.menuOrbitAngle) * camR
          );
          this.camera.lookAt(0, 5, 0);
        } else {
          this.emitHudThrottled(rawDt);
        }
        this.renderer.render(this.scene, this.camera);
        if (this.isSoftwareGl) {
          this.afterDraw(tick);
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
        return;
      }

      // GTA V slow-motion for both Weapon Wheel & dramatic Wasted death collapse!
      const timeScale = this.wasted
        ? this.wastedAnimElapsed < 1.8
          ? 0.42
          : 0.22
        : this.weaponWheelOpen
        ? 0.2
        : 1.0;
      const dt = rawDt * timeScale;
      this.elapsed += dt;

      this.update(dt, rawDt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, realDt: number) {
    if (this.toastTimer > 0) {
      this.toastTimer -= realDt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }
    if (this.playGraceTimer > 0) this.playGraceTimer = Math.max(0, this.playGraceTimer - realDt);
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.firePoseTimer > 0) this.firePoseTimer -= dt;
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.mixamoRig.muzzleFlash.visible = false;
        this.adsRig.muzzleFlash.visible = false;
        if (this.customMixamo) this.customMixamo.muzzleFlash.visible = false;
      }
    }
    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 18, dt);

    this.textures.water.offset.x += dt * 0.016;
    this.textures.water.offset.y += dt * 0.011;
    this.textures.waterNormal.offset.x -= dt * 0.012;
    this.textures.waterNormal.offset.y += dt * 0.015;

    if (this.wasted || this.busted) {
      this.wastedAnimElapsed += realDt;
      this.respawnOverlayTimer -= realDt;
      if (this.respawnOverlayTimer <= 0) {
        this.respawnPlayer();
        return;
      }
      if (this.wasted) {
        this.updatePlayerWasted(dt, realDt);
      }
      this.updateTrafficAndPoliceVehicles(dt);
      this.updateNpcs(dt);
      this.updateEffects(dt);
      this.updateCamera(realDt);
      this.emitHudThrottled(realDt);
      return;
    }

    if (
      (this.mouseFireDown || this.keys.has('KeyJ') || this.isGamepadFireDown || this.touchInput.fire) &&
      !this.weaponWheelOpen
    ) {
      if (!this.currentVehicle && (this.weapon === 'smg' || this.weapon === 'rifle' || this.fireCooldown <= 0)) {
        this.tryFireWeapon();
      }
    }

    if (this.currentVehicle) {
      if (this.currentVehicle.isAircraft) {
        this.updatePlayerAircraft(dt);
      } else {
        this.updatePlayerVehicle(dt);
      }
      this.playerX = this.currentVehicle.x;
      this.playerY = this.currentVehicle.y;
      this.playerZ = this.currentVehicle.z;
      this.playerYaw = this.currentVehicle.yaw;
      this.updateVehicleHeadlight(this.currentVehicle);
    } else {
      this.updatePlayerOnFoot(dt);
      soundEngine.setEngineActive(false, 0);
      this.playerHeadlight.intensity = 0;
    }

    this.updateTrafficAndPoliceVehicles(dt);
    this.updateNpcs(dt);
    this.updateWantedAndPoliceSpawning(dt);
    this.updatePickupsAndMissions(dt);
    this.updateEffects(dt);
    this.updateCamera(realDt);
    this.emitHudThrottled(realDt);
  }

  private updateVehicleHeadlight(v: VehicleEntity) {
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    this.playerHeadlight.position.set(v.x + fwdX * 1.9, 0.9, v.z + fwdZ * 1.9);
    this.playerHeadlight.target.position.set(v.x + fwdX * 26, 0.1, v.z + fwdZ * 26);
    if (this.timeOfDay === 'night') this.playerHeadlight.intensity = 8.5;
    else if (this.timeOfDay === 'golden') this.playerHeadlight.intensity = 3.2;
    else this.playerHeadlight.intensity = 0;
  }

  private updatePlayerWasted(dt: number, realDt: number) {
    // Slide & settle fallen body on asphalt with collisions and gravity
    this.playerVx *= Math.exp(-5.5 * dt);
    this.playerVz *= Math.exp(-5.5 * dt);
    const nx = this.playerX + this.playerVx * dt;
    const nz = this.playerZ + this.playerVz * dt;
    const wall = this.resolveCircleCollisions(nx, nz, 0.5);
    const car = this.resolvePointAgainstVehicles(wall.x, wall.z, 0.5);
    const finalPos = car.hit ? this.resolveCircleCollisions(car.x, car.z, 0.5) : wall;
    this.playerX = finalPos.x;
    this.playerZ = finalPos.z;

    const gY = this.getGroundHeightAt(this.playerX, this.playerZ);
    if (this.playerY > gY + 0.01 || this.playerVy > 0) {
      this.playerVy -= 21.5 * dt;
      this.playerY = Math.max(gY, this.playerY + this.playerVy * dt);
      if (this.playerY <= gY) this.playerVy = 0;
    } else {
      this.playerY = THREE.MathUtils.damp(this.playerY, gY, 18, dt);
    }

    // Cross-fade Mixamo rig cleanly from locomotion into skeletal Death collapse
    const deathBlend = Math.min(1, this.wastedAnimElapsed / 0.22);
    const { actions } = this.mixamoRig;
    actions.idle.setEffectiveWeight(Math.max(0, actions.idle.getEffectiveWeight() * (1 - deathBlend)));
    actions.walk.setEffectiveWeight(Math.max(0, actions.walk.getEffectiveWeight() * (1 - deathBlend)));
    actions.run.setEffectiveWeight(Math.max(0, actions.run.getEffectiveWeight() * (1 - deathBlend)));
    actions.death.setEffectiveWeight(1);
    this.mixamoRig.mixer.update(realDt * 0.72);

    if (this.customMixamo) {
      const ca = this.customMixamo.actions;
      ca.idle?.setEffectiveWeight(Math.max(0, (ca.idle?.getEffectiveWeight() ?? 0) * (1 - deathBlend)));
      ca.walk?.setEffectiveWeight(Math.max(0, (ca.walk?.getEffectiveWeight() ?? 0) * (1 - deathBlend)));
      ca.run?.setEffectiveWeight(Math.max(0, (ca.run?.getEffectiveWeight() ?? 0) * (1 - deathBlend)));
      if (ca.death) {
        ca.death.setEffectiveWeight(1);
        this.customMixamo.mixer.update(realDt * 0.72);
      } else {
        const tilt = Math.min(Math.PI * 0.48, this.wastedAnimElapsed * 1.45);
        this.playerAnchor.rotation.x = -tilt;
      }
    }

    this.playerAnchor.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerAnchor.rotation.y = this.playerYaw;
  }

  private updatePlayerOnFoot(dt: number) {
    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;

    const gp = this.gamepadState;
    if (gp.connected) {
      moveF += -gp.ly;
      moveR += gp.lx;
    }
    moveF += this.touchInput.moveY;
    moveR += this.touchInput.moveX;

    const inputMag = Math.hypot(moveF, moveR);
    if (inputMag > 1) {
      moveF /= inputMag;
      moveR /= inputMag;
    }
    const analogScale = Math.min(1, inputMag);
    if (analogScale < 0.08) {
      this.gamepadSprintToggle = false;
    }

    const aiming = this.isPlayerAiming() || this.firePoseTimer > 0;
    this.aimBlend = THREE.MathUtils.damp(this.aimBlend, aiming ? 1 : 0, 14, dt);

    const hasInput = analogScale > 0.01 && !this.weaponWheelOpen;
    const gpSprint =
      gp.connected && (gp.buttons[GP_BTN.X] || (this.gamepadSprintToggle && analogScale > 0.65));
    const sprint =
      !aiming &&
      (this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        gpSprint ||
        this.touchInput.sprint);
    const maxMoveSpeed = (aiming ? 4.2 : sprint ? 11.4 : 6.2) * analogScale;

    let targetVx = 0;
    let targetVz = 0;
    if (hasInput) {
      const camForwardX = -Math.sin(this.camOrbitYaw);
      const camForwardZ = -Math.cos(this.camOrbitYaw);
      const camRightX = Math.cos(this.camOrbitYaw);
      const camRightZ = -Math.sin(this.camOrbitYaw);

      let dirX = camForwardX * moveF + camRightX * moveR;
      let dirZ = camForwardZ * moveF + camRightZ * moveR;
      const len = Math.hypot(dirX, dirZ) || 1;
      dirX /= len;
      dirZ /= len;

      targetVx = dirX * maxMoveSpeed;
      targetVz = dirZ * maxMoveSpeed;
    }

    const accelLambda = hasInput ? 14 : 11;
    this.playerVx = THREE.MathUtils.damp(this.playerVx, targetVx, accelLambda, dt);
    this.playerVz = THREE.MathUtils.damp(this.playerVz, targetVz, accelLambda, dt);

    const speedMag = Math.hypot(this.playerVx, this.playerVz);
    const nextX = this.playerX + this.playerVx * dt;
    const nextZ = this.playerZ + this.playerVz * dt;
    const wallRes = this.resolveCircleCollisions(nextX, nextZ, 0.52, this.playerY, true);
    const carRes = this.resolvePointAgainstVehicles(wallRes.x, wallRes.z, 0.52);
    const finalRes = carRes.hit
      ? this.resolveCircleCollisions(carRes.x, carRes.z, 0.52, this.playerY, true)
      : wallRes;

    if (wallRes.hit) {
      const vn = this.playerVx * wallRes.nx + this.playerVz * wallRes.nz;
      if (vn < 0) {
        this.playerVx -= vn * wallRes.nx;
        this.playerVz -= vn * wallRes.nz;
      }
    }
    if (carRes.hit && carRes.hitVehicle) {
      const hv = carRes.hitVehicle;
      const relVx = this.playerVx - hv.vx;
      const relVz = this.playerVz - hv.vz;
      const relVn = relVx * carRes.nx + relVz * carRes.nz;
      if (relVn < 0) {
        this.playerVx -= relVn * carRes.nx;
        this.playerVz -= relVn * carRes.nz;
      }
      const carSpeed = Math.hypot(hv.vx, hv.vz);
      if (carSpeed > 7.5) {
        this.playerVx += carRes.nx * Math.min(8, carSpeed * 0.45);
        this.playerVz += carRes.nz * Math.min(8, carSpeed * 0.45);
        this.applyPlayerDamage(Math.min(14, carSpeed * 0.5) * dt * 12);
      }
    }
    this.playerX = finalRes.x;
    this.playerZ = finalRes.z;

    const desiredYaw =
      this.aimBlend > 0.25
        ? this.camOrbitYaw + Math.PI
        : speedMag > 0.4
        ? Math.atan2(this.playerVx, this.playerVz)
        : this.playerYaw;

    let yawDiff = desiredYaw - this.playerYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.playerYaw += yawDiff * Math.min(1, dt * 16);

    // Elevation, Rooftop Footing & Realistic Gravity / Fall Damage
    const groundY = this.getSurfaceHeightAt(this.playerX, this.playerZ, this.playerY);
    const airborne = this.playerY > groundY + 0.03 || this.playerVy > 0;
    if (airborne) {
      this.fallPeakY = Math.max(this.fallPeakY, this.playerY);
      this.playerVy -= 24.0 * dt;
      if (this.hasParachute) {
        this.playerVy = Math.max(-8.0, this.playerVy);
      }
      this.playerY += this.playerVy * dt;
      if (this.playerY <= groundY) {
        const impactSpeed = -this.playerVy;
        const dropHeight = this.fallPeakY - groundY;
        this.playerY = groundY;
        this.playerVy = 0;
        if (!this.hasParachute && (impactSpeed > 13.5 || dropHeight > 4.8)) {
          const excessSpeed = Math.max(0, impactSpeed - 13.0);
          const heightFactor = Math.max(0, dropHeight - 4.5);
          const fallDmg = Math.round(Math.max(excessSpeed * 4.8, heightFactor * 5.2));
          if (fallDmg > 0) {
            soundEngine.playImpact(Math.min(1.3, 0.5 + fallDmg / 60));
            this.playerVx *= 0.25;
            this.playerVz *= 0.25;
            this.applyPlayerDamage(fallDmg, true);
            if (!this.wasted) {
              this.showToast(`Hard Fall! -${fallDmg} HP`);
            }
          }
        }
        this.hasParachute = false;
        this.fallPeakY = groundY;
      }
    } else {
      // Smooth step-up / step-down over 0.24m sidewalk curbs & rooftop footing
      this.playerY = THREE.MathUtils.damp(this.playerY, groundY, 22, dt);
      this.playerVy = 0;
      this.fallPeakY = this.playerY;
      this.hasParachute = false;
    }

    // Drive Mixamo AnimationMixer clip weights smoothly (Idle / Walk / Run)
    const walkWeight =
      speedMag <= 0.25
        ? 0
        : speedMag < 6.8
        ? Math.min(1, speedMag / 4.8)
        : Math.max(0, 1 - (speedMag - 6.8) / 3.2);
    const runWeight = speedMag > 6.8 ? Math.min(1, (speedMag - 6.8) / 3.2) : 0;
    const idleWeight = Math.max(0, 1 - walkWeight - runWeight);
    const aimPitch = THREE.MathUtils.clamp((this.camOrbitPitch - 0.22) * 0.65, -0.42, 0.42);

    const { actions, bones } = this.mixamoRig;
    actions.idle.setEffectiveWeight(idleWeight);
    actions.walk.setEffectiveWeight(walkWeight);
    actions.run.setEffectiveWeight(runWeight);
    actions.walk.setEffectiveTimeScale(speedMag > 0.25 ? Math.max(0.75, speedMag / 4.4) : 1);
    actions.run.setEffectiveTimeScale(speedMag > 6.8 ? Math.max(0.85, speedMag / 9.2) : 1);

    this.mixamoRig.mixer.update(dt);

    // Subtle procedural banking lean when sprinting through tight turns
    if (speedMag > 2.5 && this.aimBlend < 0.2) {
      const turnLean = THREE.MathUtils.clamp(yawDiff * 0.22, -0.18, 0.18);
      bones.spine.rotation.z += turnLean;
    }

    // Layer upper-body weapon carry & aiming poses on top of locomotion without disrupting leg stride
    applyUpperBodyAimLayer(bones, this.aimBlend, this.weapon, aimPitch, this.recoilKick, speedMag, this.elapsed);

    // Freefall arm flail when falling fast without a parachute
    if (this.playerVy < -8.5 && !this.hasParachute) {
      const flail = Math.sin(this.elapsed * 16) * 0.42;
      bones.leftArm.rotation.x = -1.6 + flail;
      bones.rightArm.rotation.x = -1.6 - flail;
      bones.leftArm.rotation.z = -0.65;
      bones.rightArm.rotation.z = 0.65;
    }

    if (this.customMixamo) {
      const ca = this.customMixamo.actions;
      if (ca.idle && ca.walk && ca.run) {
        ca.idle.setEffectiveWeight(idleWeight);
        ca.walk.setEffectiveWeight(walkWeight);
        ca.run.setEffectiveWeight(runWeight);
        ca.walk.setEffectiveTimeScale(speedMag > 0.25 ? Math.max(0.75, speedMag / 4.4) : 1);
        ca.run.setEffectiveTimeScale(speedMag > 6.8 ? Math.max(0.85, speedMag / 9.2) : 1);
        this.customMixamo.mixer.update(dt);
      } else if (ca.walk) {
        ca.walk.setEffectiveWeight(speedMag > 0.25 ? 1 : 0.15);
        this.customMixamo.mixer.update(dt * (speedMag > 0.25 ? Math.max(0.7, speedMag / 4.6) : 0.15));
      } else {
        this.customMixamo.mixer.update(dt * (speedMag > 0.25 ? Math.max(0.8, speedMag / 4.8) : 0.5));
      }
      applyUpperBodyAimLayer(
        this.customMixamo.bones,
        this.aimBlend,
        this.weapon,
        aimPitch,
        this.recoilKick,
        speedMag,
        this.elapsed
      );
    }

    this.playerAnchor.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerAnchor.rotation.y = this.playerYaw;
  }

  private resolveVehiclePairCollision(a: VehicleEntity, b: VehicleEntity) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const maxR = Math.hypot(a.halfW, a.halfL) + Math.hypot(b.halfW, b.halfL) + 0.15;
    if (dx * dx + dz * dz >= maxR * maxR) return;

    const afX = Math.sin(a.yaw);
    const afZ = Math.cos(a.yaw);
    const arX = Math.cos(a.yaw);
    const arZ = -Math.sin(a.yaw);

    const bfX = Math.sin(b.yaw);
    const bfZ = Math.cos(b.yaw);
    const brX = Math.cos(b.yaw);
    const brZ = -Math.sin(b.yaw);

    // 2D Oriented Bounding Box Separating Axis Theorem (4 face normals)
    let minOverlap = Infinity;
    let ux = 0;
    let uz = 1;

    const axes: [number, number][] = [
      [afX, afZ],
      [arX, arZ],
      [bfX, bfZ],
      [brX, brZ],
    ];

    for (let i = 0; i < 4; i++) {
      const ax = axes[i][0];
      const az = axes[i][1];
      const centerProj = dx * ax + dz * az;
      const dist = Math.abs(centerProj);
      const projA =
        a.halfL * Math.abs(afX * ax + afZ * az) + a.halfW * Math.abs(arX * ax + arZ * az);
      const projB =
        b.halfL * Math.abs(bfX * ax + bfZ * az) + b.halfW * Math.abs(brX * ax + brZ * az);
      const pen = projA + projB - dist;
      if (pen <= 0) return;

      if (pen < minOverlap) {
        minOverlap = pen;
        const sign = centerProj >= 0 ? 1 : -1;
        ux = ax * sign;
        uz = az * sign;
      }
    }

    const overlap = minOverlap + 0.004;
    const massA = a.destroyed ? a.mass * 2.2 : a.mass;
    const massB = b.destroyed ? b.mass * 2.2 : b.mass;
    const invMassA = 1 / massA;
    const invMassB = 1 / massB;
    const invSum = invMassA + invMassB;
    const shareA = invMassA / invSum;
    const shareB = invMassB / invSum;

    a.x -= ux * overlap * shareA;
    a.z -= uz * overlap * shareA;
    b.x += ux * overlap * shareB;
    b.z += uz * overlap * shareB;

    // Prevent vehicle-to-vehicle push from shoving either car inside a building or tree
    const clampB = this.resolveVehicleHullCollisions(b.x, b.z, b.yaw, b.halfW, b.halfL);
    b.x = clampB.x;
    b.z = clampB.z;
    const clampA = this.resolveVehicleHullCollisions(a.x, a.z, a.yaw, a.halfW, a.halfL);
    a.x = clampA.x;
    a.z = clampA.z;

    const relVx = a.vx - b.vx;
    const relVz = a.vz - b.vz;
    const relVn = relVx * ux + relVz * uz;
    if (relVn > 0) {
      const restitution = 0.42;
      const j = ((1 + restitution) * relVn) / invSum;
      a.vx -= ux * j * invMassA;
      a.vz -= uz * j * invMassA;
      b.vx += ux * j * invMassB;
      b.vz += uz * j * invMassB;

      // Tangential friction impulse for realistic scraping instead of frictionless sliding
      const tx = -uz;
      const tz = ux;
      const relVt = relVx * tx + relVz * tz;
      const jt = THREE.MathUtils.clamp((relVt * 0.25) / invSum, -j * 0.4, j * 0.4);
      a.vx -= tx * jt * invMassA;
      a.vz -= tz * jt * invMassA;
      b.vx += tx * jt * invMassB;
      b.vz += tz * jt * invMassB;

      // Estimate world contact point by clamping centers into opposite OBBs
      const bInAr = THREE.MathUtils.clamp(dx * arX + dz * arZ, -a.halfW, a.halfW);
      const bInAf = THREE.MathUtils.clamp(dx * afX + dz * afZ, -a.halfL, a.halfL);
      const cpAx = a.x + arX * bInAr + afX * bInAf;
      const cpAz = a.z + arZ * bInAr + afZ * bInAf;

      const aInBr = THREE.MathUtils.clamp(-dx * brX - dz * brZ, -b.halfW, b.halfW);
      const aInBf = THREE.MathUtils.clamp(-dx * bfX - dz * bfZ, -b.halfL, b.halfL);
      const cpBx = b.x + brX * aInBr + bfX * aInBf;
      const cpBz = b.z + brZ * aInBr + bfZ * aInBf;

      const contactX = (cpAx + cpBx) * 0.5;
      const contactZ = (cpAz + cpBz) * 0.5;

      // Realistic off-center PIT / corner impact yaw torque: r.z * F.x - r.x * F.z
      const rbx = contactX - b.x;
      const rbz = contactZ - b.z;
      const torqueB = (rbz * ux - rbx * uz) * relVn * 0.14 * (1600 / massB);
      b.yawRate += THREE.MathUtils.clamp(torqueB, -4.5, 4.5);

      const rax = contactX - a.x;
      const raz = contactZ - a.z;
      const torqueA = -(raz * ux - rax * uz) * relVn * 0.12 * (1600 / massA);
      a.yawRate += THREE.MathUtils.clamp(torqueA, -3.5, 3.5);

      if (relVn > 6.5) {
        soundEngine.playImpact(Math.min(1.2, relVn / 22));
        this.spawnSparks(contactX, Math.max(a.y, b.y) + 0.72, contactZ, 7, true);
        a.suspensionVel += 1.6 * shareA;
        b.suspensionVel += 1.6 * shareB;
        if (a === this.currentVehicle || b === this.currentVehicle) {
          if (this.gamepadState.connected) {
            const crashPower = Math.min(0.85, relVn / 22);
            this.gamepad.rumble(crashPower * 0.65, crashPower, 130);
          }
          const other = a === this.currentVehicle ? b : a;
          if (other.occupiedBy === 'police' || other.kind === 'police') {
            this.raiseCrime(1);
          }
          if (relVn > 14) {
            this.currentVehicle!.health = Math.max(0, this.currentVehicle!.health - relVn * 0.32);
          }
        }
      }
    }
  }

  private updatePlayerVehicle(dt: number) {
    const v = this.currentVehicle!;
    const gp = this.gamepadState;
    let throttle = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (gp.connected) {
      throttle += gp.rt - gp.lt;
    }
    throttle += this.touchInput.throttle;
    throttle = THREE.MathUtils.clamp(throttle, -1, 1);

    let steerInput = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
    if (gp.connected) {
      steerInput += -gp.lx;
    }
    steerInput += this.touchInput.steer;
    steerInput = THREE.MathUtils.clamp(steerInput, -1, 1);

    const handbrake =
      this.keys.has('Space') ||
      this.touchInput.handbrake ||
      (gp.connected && (gp.buttons[GP_BTN.RB] || gp.buttons[GP_BTN.A]));
    const substeps = Math.min(6, Math.max(1, Math.ceil(dt / (1 / 120))));
    const subDt = dt / substeps;

    let vForward = 0;
    let vLateral = 0;
    let braking = false;
    let speedRatio = 0;

    for (let s = 0; s < substeps; s++) {
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const rightX = Math.cos(v.yaw);
      const rightZ = -Math.sin(v.yaw);

      vForward = v.vx * fwdX + v.vz * fwdZ;
      vLateral = v.vx * rightX + v.vz * rightZ;

      speedRatio = Math.min(1, Math.abs(vForward) / v.maxSpeed);
      const torqueCurve = 1.22 - speedRatio * 0.52;
      braking = false;

      if (throttle > 0) {
        if (vForward < -1) braking = true;
        vForward += v.accel * torqueCurve * subDt;
      } else if (throttle < 0) {
        if (vForward > 1.2) {
          vForward -= v.accel * 2.25 * subDt;
          braking = true;
        } else {
          vForward -= v.accel * 0.78 * subDt;
        }
      } else {
        // Rolling resistance + engine braking
        vForward *= Math.exp(-0.95 * subDt);
      }

      // Quadratic aerodynamic drag
      vForward -= v.drag * vForward * Math.abs(vForward) * subDt;

      if (handbrake) {
        braking = true;
        vForward *= Math.exp(-2.6 * subDt);
      }

      vForward = THREE.MathUtils.clamp(vForward, -v.maxSpeed * 0.44, v.maxSpeed);
      v.speed = vForward;

      const maxSteer = 0.48 - speedRatio * 0.16;
      const targetSteer = steerInput * maxSteer;
      v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, 12, subDt);

      // Weight transfer: braking loads front axle (+turn-in); handbrake releases rear grip (drift!)
      const weightTransferBoost = braking && !handbrake ? 1.15 : 1.0;
      const turnAuthority = THREE.MathUtils.clamp(Math.abs(vForward) / 4.8, 0, 1);
      const revSign = vForward >= -0.2 ? 1 : -1;
      const driftTurnBoost = handbrake ? 1.62 : 1.0;
      const targetYawRate =
        v.steerAngle * 3.3 * turnAuthority * revSign * driftTurnBoost * weightTransferBoost;
      v.yawRate = THREE.MathUtils.damp(v.yawRate, targetYawRate, handbrake ? 7.5 : 12.5, subDt);
      v.yaw += v.yawRate * subDt;

      // Tire lateral slip curve: tires lose some peak grip when sliding laterally at high angle
      const slipMag = Math.abs(vLateral);
      const tireSaturation = 1 / (1 + slipMag * 0.085);
      const effectiveGrip = (handbrake ? 1.85 : v.grip) * tireSaturation;
      vLateral *= Math.exp(-effectiveGrip * subDt);

      const newFwdX = Math.sin(v.yaw);
      const newFwdZ = Math.cos(v.yaw);
      const newRightX = Math.cos(v.yaw);
      const newRightZ = -Math.sin(v.yaw);

      v.vx = newFwdX * vForward + newRightX * vLateral;
      v.vz = newFwdZ * vForward + newRightZ * vLateral;

      const nx = v.x + v.vx * subDt;
      const nz = v.z + v.vz * subDt;
      const resolved = this.resolveVehicleHullCollisions(nx, nz, v.yaw, v.halfW, v.halfL);

      if (resolved.hit) {
        const vn = v.vx * resolved.nx + v.vz * resolved.nz;
        if (vn < 0) {
          const impactNormal = -vn;
          if (impactNormal > 7.5) {
            soundEngine.playImpact(Math.min(1.2, impactNormal / 28));
            if (this.gamepadState.connected) {
              const hitForce = Math.min(0.8, impactNormal / 26);
              this.gamepad.rumble(hitForce * 0.6, hitForce, 120);
            }
            this.spawnSparks(
              resolved.x - resolved.nx * v.halfW,
              v.y + 0.65,
              resolved.z - resolved.nz * v.halfW,
              8,
              true
            );
            v.health = Math.max(0, v.health - impactNormal * 0.42);
            v.suspensionVel += Math.min(3.5, impactNormal * 0.14);
          }
          // Reflect normal component with restitution while scraping smoothly along wall tangent
          const restitution = 0.28;
          v.vx -= (1 + restitution) * vn * resolved.nx;
          v.vz -= (1 + restitution) * vn * resolved.nz;
          v.vx *= 0.94;
          v.vz *= 0.94;
          const wallCross = newFwdX * resolved.nz - newFwdZ * resolved.nx;
          const leverBoost = 1 + Math.abs(resolved.leverArm) * 0.85;
          v.yawRate += THREE.MathUtils.clamp(
            wallCross * impactNormal * 0.12 * leverBoost,
            -3.6,
            3.6
          );
        }
      }
      v.x = resolved.x;
      v.z = resolved.z;

      for (const other of this.vehicles) {
        if (other === v) continue;
        this.resolveVehiclePairCollision(v, other);
      }

      // Curb / Terrain elevation & spring suspension kick
      const targetGroundY = this.getGroundHeightAt(v.x, v.z);
      const groundDelta = targetGroundY - v.y;
      if (Math.abs(groundDelta) > 0.04) {
        v.suspensionVel += groundDelta * 12;
      }
      v.y = THREE.MathUtils.damp(v.y, targetGroundY, 24, subDt);

      // Vertical spring-damper chassis suspension
      v.suspensionVel += (-v.suspensionBounce * 105 - v.suspensionVel * 11.5) * subDt;
      v.suspensionBounce += v.suspensionVel * subDt;
    }

    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);

    // Emit twin rear-wheel skid tracks & tire smoke when drifting or handbraking
    const slipSpeed = Math.abs(vLateral);
    if ((handbrake && Math.abs(vForward) > 7.5) || slipSpeed > 4.2) {
      this.skidSpawnAccum += dt;
      if (this.skidSpawnAccum >= 0.042) {
        this.skidSpawnAccum = 0;
        const rearX = v.x - fwdX * (v.halfL * 0.65);
        const rearZ = v.z - fwdZ * (v.halfL * 0.65);
        const trackHalf = v.halfW * 0.72;
        this.spawnSkidDecal(rearX - rightX * trackHalf, rearZ - rightZ * trackHalf, v.yaw, v.y);
        this.spawnSkidDecal(rearX + rightX * trackHalf, rearZ + rightZ * trackHalf, v.yaw, v.y);
        this.spawnSparks(rearX, v.y + 0.16, rearZ, 2, false);
      }
    }

    // Sample ground slope under front/rear/side wheels for realistic dune & curb pitch/roll
    const hFwd = this.getGroundHeightAt(v.x + fwdX * v.halfL * 0.65, v.z + fwdZ * v.halfL * 0.65);
    const hRear = this.getGroundHeightAt(v.x - fwdX * v.halfL * 0.65, v.z - fwdZ * v.halfL * 0.65);
    const hLeft = this.getGroundHeightAt(v.x + rightX * v.halfW * 0.8, v.z + rightZ * v.halfW * 0.8);
    const hRight = this.getGroundHeightAt(v.x - rightX * v.halfW * 0.8, v.z - rightZ * v.halfW * 0.8);
    const slopePitch = -Math.atan2(hFwd - hRear, Math.max(1.2, v.halfL * 1.3));
    const slopeRoll = Math.atan2(hLeft - hRight, Math.max(0.8, v.halfW * 1.6));

    const targetPitch = -throttle * 0.042 + (braking ? 0.052 : 0) + slopePitch;
    const bikeLean = v.category === 'bike' ? -steerInput * speedRatio * 0.42 : 0;
    const targetRoll =
      THREE.MathUtils.clamp(vLateral * 0.016 + steerInput * speedRatio * 0.06, -0.11, 0.11) +
      bikeLean +
      slopeRoll;

    v.model.chassisGroup.rotation.x = THREE.MathUtils.damp(
      v.model.chassisGroup.rotation.x,
      targetPitch,
      10,
      dt
    );
    v.model.chassisGroup.rotation.z = THREE.MathUtils.damp(
      v.model.chassisGroup.rotation.z,
      targetRoll,
      10,
      dt
    );
    v.model.chassisGroup.position.y = THREE.MathUtils.clamp(v.suspensionBounce * 0.085, -0.09, 0.09);
    v.model.taillightMat.emissiveIntensity = braking ? 3.8 : 1.0;

    const wheelSpin = vForward * dt * 2.6;
    v.model.wheels.forEach((w) => {
      w.rotation.x += wheelSpin;
    });
    v.model.frontSteerPivots.forEach((p) => {
      p.rotation.y = v.steerAngle;
    });

    v.model.group.position.set(v.x, v.y, v.z);
    v.model.group.rotation.y = v.yaw;

    if (v.category === 'bike') {
      this.syncBikeRiderPose(v, speedRatio, dt);
    }

    const rdx = v.x - this.layout.resprayPos.x;
    const rdz = v.z - this.layout.resprayPos.z;
    if (rdx * rdx + rdz * rdz < 14 && (this.wantedStars > 0 || v.health < 90) && this.cash >= 200) {
      this.triggerRespray();
    }

    const totalSpeed = Math.hypot(v.vx, v.vz);
    if (totalSpeed > 5.5) {
      for (const npc of this.npcs) {
        if (!npc.alive) continue;
        if (this.isPointInsideVehicleOBB(npc.x, npc.z, v, 0.42, 0.42)) {
          const dx = npc.x - v.x;
          const dz = npc.z - v.z;
          this.killNpc(
            npc,
            v.vx * 1.15 + dx * 2.5,
            Math.min(10, 3.2 + totalSpeed * 0.25),
            v.vz * 1.15 + dz * 2.5,
            true
          );
          v.suspensionVel += 0.85;
          soundEngine.playImpact(0.75);
        }
      }
    }

    soundEngine.setEngineActive(true, Math.abs(vForward) / v.maxSpeed);

    if ((v.kind === 'police' || v.kind === 'ambulance' || v.kind === 'firetruck') && v.model.sirenRed && v.model.sirenBlue) {
      const flash = Math.sin(this.elapsed * 16) > 0;
      (v.model.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 3.8 : 0.3;
      (v.model.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.3 : 3.8;
    }

    if (!this.isDraggingMouse && !this.gamepadCamLookActive && this.touchCamId === null && Math.abs(vForward) > 3) {
      const desiredCamYaw = v.yaw + Math.PI;
      let diff = desiredCamYaw - this.camOrbitYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camOrbitYaw += diff * Math.min(1, dt * 3.8);
    }
  }

  private updatePlayerAircraft(dt: number) {
    const v = this.currentVehicle!;
    const gp = this.gamepadState;
    const isHeli = v.category === 'helicopter';

    let forwardIn = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardIn += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardIn -= 1;
    if (gp.connected) {
      forwardIn += isHeli ? -gp.ly : gp.rt - gp.lt;
    }
    forwardIn += isHeli ? this.touchInput.moveY : this.touchInput.throttle;
    forwardIn = THREE.MathUtils.clamp(forwardIn, -1, 1);

    let yawIn = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) yawIn += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) yawIn -= 1;
    if (gp.connected) {
      const rudder = (gp.buttons[GP_BTN.LB] ? 1 : 0) - (gp.buttons[GP_BTN.RB] ? 1 : 0);
      yawIn += -gp.lx + rudder * 0.75;
    }
    yawIn += -this.touchInput.moveX + this.touchInput.steer;
    yawIn = THREE.MathUtils.clamp(yawIn, -1, 1);

    let climbIn = this.keys.has('Space') || this.touchInput.climb ? 1 : 0;
    let descendIn =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchInput.descend ? 1 : 0;
    if (gp.connected) {
      if (isHeli) {
        climbIn = Math.max(climbIn, gp.rt, gp.buttons[GP_BTN.A] ? 1 : 0);
        descendIn = Math.max(descendIn, gp.lt, gp.buttons[GP_BTN.B] ? 1 : 0);
      } else {
        climbIn = Math.max(climbIn, gp.buttons[GP_BTN.A] ? 1 : 0, gp.ly < -0.15 ? -gp.ly : 0);
        descendIn = Math.max(descendIn, gp.buttons[GP_BTN.B] ? 1 : 0, gp.ly > 0.15 ? gp.ly : 0);
      }
    }
    if (!isHeli && Math.abs(this.touchInput.moveY) > 0.15) {
      if (this.touchInput.moveY > 0) climbIn = Math.max(climbIn, this.touchInput.moveY);
      else descendIn = Math.max(descendIn, -this.touchInput.moveY);
    }

    const groundY = this.getSurfaceHeightAt(v.x, v.z, v.y);
    const airborne = v.y > groundY + 0.35;

    if (v.category === 'helicopter') {
      v.throttle = THREE.MathUtils.damp(
        v.throttle,
        climbIn > 0 ? 1 : Math.abs(forwardIn) > 0 ? 0.85 : airborne ? 0.72 : 0.35,
        5,
        dt
      );
      if (climbIn > 0) v.vy += 20 * dt;
      else if (descendIn > 0) v.vy -= 18 * dt;
      else v.vy *= Math.exp(-3.4 * dt);
      v.vy = THREE.MathUtils.clamp(v.vy, -18, 22);

      v.yaw += yawIn * 1.85 * dt;
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const targetFwdSpeed = airborne ? forwardIn * v.maxSpeed * 0.78 : forwardIn * 6.5;
      const curFwd = v.vx * fwdX + v.vz * fwdZ;
      const nextFwd = THREE.MathUtils.damp(curFwd, targetFwdSpeed, 2.8, dt);

      v.vx = THREE.MathUtils.damp(v.vx, fwdX * nextFwd, 4.5, dt);
      v.vz = THREE.MathUtils.damp(v.vz, fwdZ * nextFwd, 4.5, dt);
      v.speed = Math.hypot(v.vx, v.vz);

      const nx = v.x + v.vx * dt;
      const nz = v.z + v.vz * dt;
      const ny = Math.min(240, v.y + v.vy * dt);
      const col = this.resolveVehicleHullCollisions(nx, nz, v.yaw, v.halfW, v.halfL, ny, true);
      if (col.hit) {
        v.vx *= 0.4;
        v.vz *= 0.4;
      }
      v.x = col.x;
      v.z = col.z;
      const newGroundY = this.getSurfaceHeightAt(v.x, v.z, v.y);
      if (ny <= newGroundY) {
        if (v.vy < -17) {
          soundEngine.playImpact(0.85);
          this.spawnSparks(v.x, newGroundY + 0.5, v.z, 8, true);
          v.health = Math.max(0, v.health - (Math.abs(v.vy) - 14) * 1.6);
        }
        v.y = newGroundY;
        v.vy = Math.max(0, v.vy);
        v.vx *= Math.exp(-4.5 * dt);
        v.vz *= Math.exp(-4.5 * dt);
      } else {
        v.y = ny;
      }

      v.pitch = THREE.MathUtils.damp(v.pitch, airborne ? forwardIn * 0.24 : 0, 6, dt);
      v.roll = THREE.MathUtils.damp(v.roll, airborne ? yawIn * 0.28 : 0, 6, dt);

      if (v.model.mainRotor) v.model.mainRotor.rotation.y += (5 + v.throttle * 22) * dt;
      if (v.model.tailRotor) v.model.tailRotor.rotation.x += (8 + v.throttle * 28) * dt;
    } else {
      // Fixed-Wing Planes (prop_plane, jet_plane, airliner) — smooth airbrake & rooftop/terrain landing
      if (forwardIn > 0) v.throttle = Math.min(1, v.throttle + dt * 0.55);
      else if (forwardIn < 0) v.throttle = Math.max(0, v.throttle - dt * 0.85);
      else if (!airborne) v.throttle *= Math.exp(-0.65 * dt);

      const targetSpeed =
        forwardIn < 0 && !airborne && v.speed < 4
          ? -8
          : v.maxSpeed * v.throttle;
      const speedLambda = !airborne && forwardIn < 0 ? 3.2 : forwardIn > 0 ? 1.45 : 2.1;
      v.speed = THREE.MathUtils.damp(v.speed, targetSpeed, speedLambda, dt);

      const steerRate = airborne ? 1.35 : Math.min(1, Math.abs(v.speed) / 6) * 1.45;
      v.yaw += yawIn * steerRate * dt;

      const pitchInput = climbIn - descendIn;
      const altitudeAboveSurface = v.y - groundY;
      if (airborne) {
        const targetPitch = pitchInput * 0.44;
        v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 4.2, dt);
      } else if (climbIn > 0 && v.speed >= v.takeoffSpeed) {
        v.pitch = THREE.MathUtils.damp(v.pitch, 0.28, 4.5, dt);
        v.vy = Math.max(v.vy, 5.2);
      } else {
        v.pitch = THREE.MathUtils.damp(v.pitch, 0, 8, dt);
      }

      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      v.vx = fwdX * v.speed;
      v.vz = fwdZ * v.speed;

      if (airborne) {
        // Gentle controllable glide when descending or flaring near rooftops/land
        const lift = v.speed >= v.takeoffSpeed * 0.68 ? -0.9 : -6.2;
        let targetVy = Math.sin(v.pitch) * v.speed + lift;
        if (altitudeAboveSurface < 12 && forwardIn <= 0 && descendIn > 0) {
          targetVy = Math.max(-7.5, targetVy);
        }
        v.vy = THREE.MathUtils.damp(v.vy, targetVy, 4.2, dt);
      } else if (v.speed < v.takeoffSpeed) {
        v.vy = Math.min(0, v.vy);
      }

      const nx = v.x + v.vx * dt;
      const nz = v.z + v.vz * dt;
      const ny = Math.min(240, v.y + v.vy * dt);
      const col = this.resolveVehicleHullCollisions(nx, nz, v.yaw, v.halfW, v.halfL, ny, true);
      if (col.hit && v.speed > 18) {
        soundEngine.playImpact(1.0);
        this.spawnSparks(col.x, Math.max(0.5, ny + 0.8), col.z, 10, true);
        v.health = Math.max(0, v.health - v.speed * 0.55);
        v.speed *= 0.45;
        if (v.health <= 0 && !v.destroyed) this.destroyVehicle(v);
      }
      v.x = col.x;
      v.z = col.z;

      const newGroundY = this.getSurfaceHeightAt(v.x, v.z, v.y);
      if (ny <= newGroundY) {
        if (v.vy < -21) {
          soundEngine.playImpact(0.95);
          this.spawnSparks(v.x, newGroundY + 0.5, v.z, 10, true);
          v.health = Math.max(0, v.health - (Math.abs(v.vy) - 16) * 1.4);
          if (v.health <= 0 && !v.destroyed) this.destroyVehicle(v);
        }
        v.y = newGroundY;
        v.vy = 0;
        v.pitch = THREE.MathUtils.damp(v.pitch, 0, 12, dt);
        v.roll = THREE.MathUtils.damp(v.roll, 0, 12, dt);
        if (forwardIn <= 0) {
          v.speed *= Math.exp(-1.8 * dt);
        }
      } else {
        v.y = ny;
        v.roll = THREE.MathUtils.damp(v.roll, yawIn * 0.58, 4.5, dt);
      }

      if (v.model.propeller) {
        v.model.propeller.rotation.z += (2 + v.throttle * 38) * dt;
      }
      if (v.model.afterburner) {
        const abScale = 0.2 + v.throttle * 1.05;
        v.model.afterburner.visible = v.throttle > 0.08;
        v.model.afterburner.scale.set(0.65 + v.throttle * 0.5, 0.65 + v.throttle * 0.5, abScale);
      }
      if (!airborne) {
        v.model.wheels.forEach((w) => {
          w.rotation.x += v.speed * dt * 2.4;
        });
        v.model.frontSteerPivots.forEach((p) => {
          p.rotation.y = yawIn * 0.35;
        });
      }
    }

    v.model.chassisGroup.rotation.x = -v.pitch;
    v.model.chassisGroup.rotation.z = -v.roll;
    v.model.group.position.set(v.x, v.y, v.z);
    v.model.group.rotation.y = v.yaw;

    soundEngine.setEngineActive(true, Math.max(0.2, v.throttle));

    if (
      !this.isDraggingMouse &&
      !this.gamepadCamLookActive &&
      this.touchCamId === null &&
      (Math.abs(v.speed) > 2 || airborne)
    ) {
      const desiredCamYaw = v.yaw + Math.PI;
      let diff = desiredCamYaw - this.camOrbitYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camOrbitYaw += diff * Math.min(1, dt * 4.2);
    }
  }

  private updateTrafficAndPoliceVehicles(dt: number) {
    let policeActive = false;

    for (const v of this.vehicles) {
      if (v === this.currentVehicle) continue;

      if (v.destroyed) {
        v.vx *= Math.exp(-3.5 * dt);
        v.vz *= Math.exp(-3.5 * dt);
        v.yawRate *= Math.exp(-5 * dt);
        v.yaw += v.yawRate * dt;
        if (Math.abs(v.vx) > 0.05 || Math.abs(v.vz) > 0.05) {
          const res = this.resolveVehicleHullCollisions(
            v.x + v.vx * dt,
            v.z + v.vz * dt,
            v.yaw,
            v.halfW,
            v.halfL
          );
          v.x = res.x;
          v.z = res.z;
        }
        v.speed = 0;
        continue;
      }

      if (v.ambientFlight) {
        const af = v.ambientFlight;
        af.angle += (af.speed * dt) / af.rx;
        v.x = af.cx + Math.cos(af.angle) * af.rx;
        v.z = af.cz + Math.sin(af.angle) * af.rz;
        v.y = af.alt;
        const dirSign = af.speed >= 0 ? 1 : -1;
        const tx = -Math.sin(af.angle) * dirSign;
        const tz = Math.cos(af.angle) * dirSign;
        v.yaw = Math.atan2(tx, tz);
        v.vx = tx * Math.abs(af.speed);
        v.vz = tz * Math.abs(af.speed);
        v.speed = Math.abs(af.speed);
        v.roll = dirSign * 0.18;
        v.model.chassisGroup.rotation.z = -v.roll;
        if (v.model.propeller) v.model.propeller.rotation.z += dt * 36;
        if (v.model.afterburner) v.model.afterburner.visible = true;
        v.model.group.position.set(v.x, v.y, v.z);
        v.model.group.rotation.y = v.yaw;
        continue;
      }

      if (v.occupiedBy === 'npc') {
        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);
        const rightX = Math.cos(v.yaw);
        const rightZ = -Math.sin(v.yaw);

        // Forward traffic awareness: brake smoothly behind stopped cars or pedestrians
        let blockedAhead = false;
        for (const other of this.vehicles) {
          if (other === v || other.isAircraft) continue;
          const dx = other.x - v.x;
          const dz = other.z - v.z;
          const fwdDist = dx * fwdX + dz * fwdZ;
          const sideDist = Math.abs(dx * rightX + dz * rightZ);
          if (fwdDist > 0.5 && fwdDist < v.halfL + other.halfL + 4.4 && sideDist < v.halfW + other.halfW + 0.4) {
            blockedAhead = true;
            break;
          }
        }
        if (!blockedAhead && !this.currentVehicle) {
          const pdx = this.playerX - v.x;
          const pdz = this.playerZ - v.z;
          const fwdDist = pdx * fwdX + pdz * fwdZ;
          const sideDist = Math.abs(pdx * rightX + pdz * rightZ);
          if (fwdDist > 0 && fwdDist < v.halfL + 3.4 && sideDist < v.halfW + 0.7) {
            blockedAhead = true;
          }
        }

        const targetSpeed = blockedAhead ? 0 : 11.5;
        v.vx = THREE.MathUtils.damp(v.vx, fwdX * targetSpeed, blockedAhead ? 7.5 : 4, dt);
        v.vz = THREE.MathUtils.damp(v.vz, fwdZ * targetSpeed, blockedAhead ? 7.5 : 4, dt);
        v.yawRate *= Math.exp(-5 * dt);
        v.yaw += v.yawRate * dt;
        const nx = v.x + v.vx * dt;
        const nz = v.z + v.vz * dt;
        const res = this.resolveVehicleHullCollisions(nx, nz, v.yaw, v.halfW, v.halfL);
        if (res.hit) {
          const vn = v.vx * res.nx + v.vz * res.nz;
          if (vn < 0) {
            v.vx -= 1.3 * vn * res.nx;
            v.vz -= 1.3 * vn * res.nz;
          }
          v.yaw += Math.PI * 0.5;
        }
        v.x = res.x;
        v.z = res.z;
        v.speed = Math.hypot(v.vx, v.vz);

        const bound = this.layout.worldHalfSize - 10;
        if (v.x > bound) v.x = -bound;
        if (v.x < -bound) v.x = bound;
        if (v.z > bound) v.z = -bound;
        if (v.z < -bound) v.z = bound;
      } else if (v.occupiedBy === 'police') {
        const pursuing = this.wantedStars > 0;
        if (pursuing) policeActive = true;
        if (v.model.sirenRed && v.model.sirenBlue) {
          if (pursuing) {
            const flash = Math.sin(this.elapsed * 18 + v.id) > 0;
            (v.model.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 4 : 0.2;
            (v.model.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : 4;
          } else {
            (v.model.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12;
            (v.model.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12;
          }
        }

        if (!pursuing) {
          v.speed = 10.2;
          v.vx = Math.sin(v.yaw) * v.speed;
          v.vz = Math.cos(v.yaw) * v.speed;
          const res = this.resolveVehicleHullCollisions(
            v.x + v.vx * dt,
            v.z + v.vz * dt,
            v.yaw,
            v.halfW,
            v.halfL
          );
          v.x = res.x;
          v.z = res.z;
          if (res.hit) v.yaw += Math.PI * 0.5;
          const bound = this.layout.worldHalfSize - 10;
          if (v.x > bound) v.x = -bound;
          if (v.x < -bound) v.x = bound;
          if (v.z > bound) v.z = -bound;
          if (v.z < -bound) v.z = bound;
        } else {
          const toPX = this.playerX - v.x;
          const toPZ = this.playerZ - v.z;
          const dist = Math.hypot(toPX, toPZ);
          const targetYaw = Math.atan2(toPX, toPZ);
          let diff = targetYaw - v.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          v.yaw += THREE.MathUtils.clamp(diff, -2.6 * dt, 2.6 * dt);

          const playerSlowOrOnFoot =
            !this.currentVehicle || Math.hypot(this.currentVehicle.vx, this.currentVehicle.vz) < 6.5;
          const chaseSpeed = Math.min(v.maxSpeed, 21 + this.wantedStars * 3.5);
          // Brake patrol car cleanly before reaching on-foot player so officers exit & chase on foot
          const shouldStopAndDeploy = playerSlowOrOnFoot && dist < 17;
          const targetVelSpeed = shouldStopAndDeploy
            ? 0
            : !this.currentVehicle && dist < 24
              ? 12.5
              : chaseSpeed;
          v.vx = THREE.MathUtils.damp(v.vx, Math.sin(v.yaw) * targetVelSpeed, shouldStopAndDeploy ? 9 : 5, dt);
          v.vz = THREE.MathUtils.damp(v.vz, Math.cos(v.yaw) * targetVelSpeed, shouldStopAndDeploy ? 9 : 5, dt);
          v.speed = Math.hypot(v.vx, v.vz);

          const nx = v.x + v.vx * dt;
          const nz = v.z + v.vz * dt;
          const res = this.resolveVehicleHullCollisions(nx, nz, v.yaw, v.halfW, v.halfL);
          if (res.hit) {
            const vn = v.vx * res.nx + v.vz * res.nz;
            if (vn < 0) {
              v.vx -= 1.25 * vn * res.nx;
              v.vz -= 1.25 * vn * res.nz;
            }
            v.yaw += 0.9 * dt * 10;
          }
          v.x = res.x;
          v.z = res.z;

          if (dist < 44) this.wantedHeat = 18;
          if (shouldStopAndDeploy && (v.copCrew ?? 0) > 0) {
            const crewCount = v.copCrew ?? 2;
            const rightX = Math.cos(v.yaw);
            const rightZ = -Math.sin(v.yaw);
            for (let i = 0; i < crewCount; i++) {
              const side = i === 0 ? -1 : 1;
              const cop = this.spawnNpc(
                v.x + rightX * side * (v.halfW + 1.15),
                v.z + rightZ * side * (v.halfW + 1.15),
                true
              );
              cop.fireCooldown = 0.55;
            }
            v.occupiedBy = 'none';
            v.copCrew = 0;
            v.sirenActiveUntil = this.elapsed + 14;
            v.vx *= 0.2;
            v.vz *= 0.2;
            v.speed = 0;
          } else if (dist < 3.4 && this.currentVehicle) {
            // Only ram/damage if player is speeding away inside a vehicle
            this.currentVehicle.health = Math.max(0, this.currentVehicle.health - 12 * dt);
            this.applyPlayerDamage(7 * dt);
          }
        }
      } else {
        // Coasting / rammed unoccupied vehicles, parked squad cars with sirens, or settling aircraft
        if (v.kind === 'police' && v.model.sirenRed && v.model.sirenBlue) {
          const keepSiren = this.wantedStars > 0 && (v.sirenActiveUntil ?? 0) > this.elapsed;
          if (keepSiren) {
            policeActive = true;
            const flash = Math.sin(this.elapsed * 18 + v.id) > 0;
            (v.model.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 4 : 0.2;
            (v.model.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : 4;
          } else {
            (v.model.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12;
            (v.model.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12;
          }
        }
        v.vx *= Math.exp(-3.2 * dt);
        v.vz *= Math.exp(-3.2 * dt);
        v.yawRate *= Math.exp(-4.5 * dt);
        v.yaw += v.yawRate * dt;
        const gY = this.getSurfaceHeightAt(v.x, v.z, v.y);
        if (v.isAircraft && v.y > gY + 0.1) {
          v.vy -= 14 * dt;
          v.y = Math.max(gY, v.y + v.vy * dt);
        }
        if (Math.abs(v.vx) > 0.05 || Math.abs(v.vz) > 0.05 || Math.abs(v.yawRate) > 0.02) {
          const res = this.resolveVehicleHullCollisions(
            v.x + v.vx * dt,
            v.z + v.vz * dt,
            v.yaw,
            v.halfW,
            v.halfL,
            v.y,
            v.isAircraft
          );
          if (res.hit) {
            const vn = v.vx * res.nx + v.vz * res.nz;
            if (vn < 0) {
              v.vx -= 1.3 * vn * res.nx;
              v.vz -= 1.3 * vn * res.nz;
            }
          }
          v.x = res.x;
          v.z = res.z;
          v.speed = Math.hypot(v.vx, v.vz);
        } else {
          v.speed = 0;
        }
      }

      const movedSpeed = Math.hypot(v.vx, v.vz);
      if (movedSpeed > 6.5 && !v.ambientFlight) {
        for (const npc of this.npcs) {
          if (!npc.alive) continue;
          if (this.isPointInsideVehicleOBB(npc.x, npc.z, v, 0.35, 0.35)) {
            this.killNpc(npc, v.vx * 1.1, 4.5, v.vz * 1.1);
          }
        }
      }
    }

    // Resolve car-to-car OBB collisions across ground vehicles
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.vehicles.length; i++) {
        const a = this.vehicles[i];
        if (a.ambientFlight || (a.isAircraft && a.y > 4)) continue;
        for (let j = i + 1; j < this.vehicles.length; j++) {
          const b = this.vehicles[j];
          if (b.ambientFlight || (b.isAircraft && b.y > 4)) continue;
          this.resolveVehiclePairCollision(a, b);
        }
      }
    }

    for (const v of this.vehicles) {
      if (v.ambientFlight) continue;
      if (!v.isAircraft) {
        v.y = THREE.MathUtils.damp(v.y, this.getGroundHeightAt(v.x, v.z), 18, dt);
      } else if (v !== this.currentVehicle) {
        const gY = this.getSurfaceHeightAt(v.x, v.z, v.y);
        if (v.y <= gY + 0.15) v.y = THREE.MathUtils.damp(v.y, gY, 12, dt);
      }
      if (v !== this.currentVehicle) {
        v.suspensionVel += (-v.suspensionBounce * 90 - v.suspensionVel * 11) * dt;
        v.suspensionBounce += v.suspensionVel * dt;
        v.model.chassisGroup.position.y = THREE.MathUtils.clamp(v.suspensionBounce * 0.08, -0.08, 0.08);
        v.model.wheels.forEach((w) => {
          w.rotation.x += v.speed * dt * 2.4;
        });
      }
      v.model.group.position.set(v.x, v.y, v.z);
      v.model.group.rotation.y = v.yaw;
    }

    soundEngine.setSirenActive(policeActive && this.wantedStars > 0, this.elapsed);
  }

  private updateNpcs(dt: number) {
    for (const npc of this.npcs) {
      if (!npc.alive) {
        npc.muzzleTimer = 0;
        npc.recoilKick = 0;
        npc.model.muzzleFlash.visible = false;
        // Ragdoll gravity, ground bounce & friction slide while knocked down
        const gY = this.getGroundHeightAt(npc.x, npc.z);
        if (npc.y > gY + 0.05 || npc.vy !== 0 || Math.abs(npc.vx) > 0.08 || Math.abs(npc.vz) > 0.08) {
          npc.vy -= 21.5 * dt;
          npc.x += npc.vx * dt;
          npc.y += npc.vy * dt;
          npc.z += npc.vz * dt;
          npc.yaw += npc.ragdollSpin * dt;

          const wall = this.resolveCircleCollisions(npc.x, npc.z, 0.45);
          const car = this.resolvePointAgainstVehicles(wall.x, wall.z, 0.45);
          const finalPos = car.hit ? this.resolveCircleCollisions(car.x, car.z, 0.45) : wall;
          if (wall.hit) {
            const vn = npc.vx * wall.nx + npc.vz * wall.nz;
            if (vn < 0) {
              npc.vx -= 1.4 * vn * wall.nx;
              npc.vz -= 1.4 * vn * wall.nz;
            }
          }
          if (car.hit) {
            const vn = npc.vx * car.nx + npc.vz * car.nz;
            if (vn < 0) {
              npc.vx -= 1.4 * vn * car.nx;
              npc.vz -= 1.4 * vn * car.nz;
            }
          }
          npc.x = finalPos.x;
          npc.z = finalPos.z;

          if (npc.y <= gY) {
            npc.y = gY;
            if (npc.vy < -2.4) {
              npc.vy = -npc.vy * 0.28;
            } else {
              npc.vy = 0;
            }
            npc.vx *= Math.exp(-6.5 * dt);
            npc.vz *= Math.exp(-6.5 * dt);
            npc.ragdollSpin *= Math.exp(-7 * dt);
          }
        }
        npc.ragdollTilt = Math.min(Math.PI * 0.48, npc.ragdollTilt + dt * 7.2);
        const fallRatio = npc.ragdollTilt / (Math.PI * 0.48);
        const dir = npc.ragdollDir;
        const sideSign = npc.id % 2 === 0 ? 1 : -1;
        const m = npc.model;

        // Articulated multi-limb collapse: knees buckle, arms splay onto asphalt, head slumps
        m.torsoGroup.rotation.x = fallRatio * (dir > 0 ? 0.24 : -0.18);
        m.torsoGroup.rotation.z = fallRatio * 0.14 * sideSign;
        m.headGroup.rotation.x = fallRatio * (dir > 0 ? -0.32 : 0.25);
        m.headGroup.rotation.y = fallRatio * 0.35 * sideSign;

        m.leftLeg.rotation.x = fallRatio * (dir > 0 ? -0.35 : 0.22);
        m.leftLeg.rotation.z = fallRatio * -0.22;
        m.leftKnee.rotation.x = fallRatio * 0.55;
        m.rightLeg.rotation.x = fallRatio * (dir > 0 ? -0.15 : 0.34);
        m.rightLeg.rotation.z = fallRatio * 0.26;
        m.rightKnee.rotation.x = fallRatio * 0.28;

        m.leftArm.rotation.x = fallRatio * (dir > 0 ? -0.85 : -0.35);
        m.leftArm.rotation.z = fallRatio * -1.15;
        m.leftElbow.rotation.x = fallRatio * -0.42;
        m.rightArm.rotation.x = fallRatio * (dir > 0 ? -0.65 : -0.25);
        m.rightArm.rotation.z = fallRatio * 1.18;
        m.rightElbow.rotation.x = fallRatio * -0.32;

        m.group.position.set(npc.x, npc.y + 0.16 * fallRatio, npc.z);
        m.group.rotation.set(npc.ragdollTilt * dir, npc.yaw, fallRatio * 0.12 * sideSign);

        npc.respawnTimer -= dt;
        if (npc.respawnTimer <= 0) {
          npc.alive = true;
          npc.health = npc.isPolice ? 90 : 50;
          npc.vx = 0;
          npc.vy = 0;
          npc.vz = 0;
          npc.ragdollTilt = 0;
          npc.panicTimer = 0;
          m.torsoGroup.rotation.set(0, 0, 0);
          m.headGroup.rotation.set(0, 0, 0);
          m.leftLeg.rotation.set(0, 0, 0);
          m.leftKnee.rotation.set(0, 0, 0);
          m.rightLeg.rotation.set(0, 0, 0);
          m.rightKnee.rotation.set(0, 0, 0);
          m.leftArm.rotation.set(0, 0, 0);
          m.leftElbow.rotation.set(0, 0, 0);
          m.rightArm.rotation.set(0, 0, 0);
          m.rightElbow.rotation.set(0, 0, 0);
          m.group.rotation.set(0, npc.yaw, 0);

          const axis: 'x' | 'z' = Math.random() < 0.5 ? 'x' : 'z';
          const rc = this.layout.roadCoords[Math.floor(Math.random() * this.layout.roadCoords.length)];
          const sideCoord = rc + (Math.random() < 0.5 ? 10.6 : -10.6);
          const along = (Math.random() - 0.5) * 420;
          const rx = axis === 'x' ? along : sideCoord;
          const rz = axis === 'x' ? sideCoord : along;
          const wallSafe = this.resolveCircleCollisions(rx, rz, 0.5);
          const carSafe = this.resolvePointAgainstVehicles(wallSafe.x, wallSafe.z, 0.5);
          npc.x = carSafe.x;
          npc.z = carSafe.z;
          npc.y = this.getGroundHeightAt(npc.x, npc.z);
          npc.walkAxis = axis;
          npc.sidewalkCoord = sideCoord;
          npc.walkDir = Math.random() < 0.5 ? 1 : -1;
          npc.dirAngle =
            axis === 'x'
              ? npc.walkDir > 0
                ? Math.PI / 2
                : -Math.PI / 2
              : npc.walkDir > 0
              ? 0
              : Math.PI;
          npc.yaw = npc.dirAngle;
          m.group.position.set(npc.x, npc.y, npc.z);
        }
        continue;
      }

      // During active police chases, nearby sidewalk pedestrians panic and flee the pursuit
      if (!npc.isPolice && this.wantedStars > 0) {
        const pdx = npc.x - this.playerX;
        const pdz = npc.z - this.playerZ;
        if (pdx * pdx + pdz * pdz < 36 * 36) {
          npc.panicTimer = Math.max(npc.panicTimer, 4.5);
          npc.fleeX = this.playerX;
          npc.fleeZ = this.playerZ;
        } else {
          for (const v of this.vehicles) {
            if (v.destroyed || v.occupiedBy !== 'police') continue;
            const vdx = npc.x - v.x;
            const vdz = npc.z - v.z;
            if (vdx * vdx + vdz * vdz < 30 * 30) {
              npc.panicTimer = Math.max(npc.panicTimer, 4.0);
              npc.fleeX = v.x;
              npc.fleeZ = v.z;
              break;
            }
          }
        }
      }

      // Startle nearby pedestrians if a fast vehicle barrels close to them
      if (!npc.isPolice) {
        for (const v of this.vehicles) {
          if (v.destroyed) continue;
          const speedSq = v.vx * v.vx + v.vz * v.vz;
          if (speedSq < 12 * 12) continue;
          const vdx = npc.x - v.x;
          const vdz = npc.z - v.z;
          if (vdx * vdx + vdz * vdz < 9.5 * 9.5) {
            npc.panicTimer = Math.max(npc.panicTimer, 3.2);
            npc.fleeX = v.x;
            npc.fleeZ = v.z;
            break;
          }
        }
      }

      if (npc.muzzleTimer > 0) {
        npc.muzzleTimer = Math.max(0, npc.muzzleTimer - dt);
        npc.model.muzzleFlash.visible = npc.muzzleTimer > 0;
      } else if (npc.model.muzzleFlash.visible) {
        npc.model.muzzleFlash.visible = false;
      }
      if (npc.recoilKick > 0) {
        npc.recoilKick = Math.max(0, npc.recoilKick - dt * 2.8);
      }

      if (npc.isPolice && this.wantedStars > 0) {
        npc.model.gunMesh.visible = true;
        const dx = this.playerX - npc.x;
        const dz = this.playerZ - npc.z;
        const dy = (this.playerY + 1.25) - (npc.y + 1.38);
        const dist = Math.hypot(dx, dz);
        const chaseYaw = Math.atan2(dx, dz);
        npc.yaw = chaseYaw;

        if (dist > 4.2) {
          const pursuitSpeed = Math.min(9.2, npc.runSpeed + this.wantedStars * 0.35);
          const stepDirX = Math.sin(npc.dirAngle || chaseYaw);
          const stepDirZ = Math.cos(npc.dirAngle || chaseYaw);
          let moveAngle = chaseYaw;
          const nx = npc.x + Math.sin(moveAngle) * pursuitSpeed * dt;
          const nz = npc.z + Math.cos(moveAngle) * pursuitSpeed * dt;
          const wall = this.resolveCircleCollisions(nx, nz, 0.5);
          const car = this.resolvePointAgainstVehicles(wall.x, wall.z, 0.5);
          const finalPos = car.hit ? this.resolveCircleCollisions(car.x, car.z, 0.5) : wall;
          if (wall.hit || car.hit) {
            const hitNx = car.hit ? car.nx : wall.nx;
            const hitNz = car.hit ? car.nz : wall.nz;
            const slideX = Math.sin(chaseYaw) - hitNx * (Math.sin(chaseYaw) * hitNx + Math.cos(chaseYaw) * hitNz);
            const slideZ = Math.cos(chaseYaw) - hitNz * (Math.sin(chaseYaw) * hitNx + Math.cos(chaseYaw) * hitNz);
            if (Math.hypot(slideX, slideZ) > 0.15) {
              moveAngle = Math.atan2(slideX, slideZ);
            } else {
              moveAngle = chaseYaw + Math.PI * 0.5 * (npc.id % 2 === 0 ? 1 : -1);
            }
            npc.x = finalPos.x + (Math.sin(moveAngle) + stepDirX * 0.1) * pursuitSpeed * dt * 0.5;
            npc.z = finalPos.z + (Math.cos(moveAngle) + stepDirZ * 0.1) * pursuitSpeed * dt * 0.5;
            const slideSafe = this.resolveCircleCollisions(npc.x, npc.z, 0.5);
            npc.x = slideSafe.x;
            npc.z = slideSafe.z;
          } else {
            npc.x = finalPos.x;
            npc.z = finalPos.z;
          }
          npc.dirAngle = moveAngle;
          npc.walkPhase += dt * 13.5;
        }

        // Two-handed police firing stance tracking target elevation + recoil
        const copAimPitch = THREE.MathUtils.clamp(Math.atan2(dy, Math.max(1, dist)), -0.65, 0.65);
        npc.model.torsoGroup.rotation.set(0.03, 0.16, 0);
        npc.model.headGroup.rotation.set(-copAimPitch * 0.35, -0.16, 0);
        npc.model.rightArm.rotation.set(-1.38 - copAimPitch - npc.recoilKick * 0.32, -0.26, 0);
        npc.model.rightElbow.rotation.set(-0.18 - npc.recoilKick * 0.14, 0, 0);
        npc.model.leftArm.rotation.set(-1.26 - copAimPitch * 0.9, 0.56, 0.08);
        npc.model.leftElbow.rotation.set(-0.42, 0.12, 0);

        if (dist < 36) {
          this.wantedHeat = 18;
          npc.fireCooldown -= dt;
          if (npc.fireCooldown <= 0) {
            npc.fireCooldown = Math.max(0.65, 1.5 - this.wantedStars * 0.15);
            npc.muzzleTimer = 0.06;
            npc.recoilKick = 0.45;
            npc.model.muzzleFlash.visible = true;
            npc.model.group.position.set(npc.x, npc.y, npc.z);
            npc.model.group.rotation.y = npc.yaw;
            npc.model.group.updateMatrixWorld(true);
            npc.model.muzzleFlash.getWorldPosition(_muzzleWorld);

            this.applyPlayerDamage(6);
            soundEngine.playShot('pistol');
            const lineGeo = new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(_muzzleWorld.x, _muzzleWorld.y, _muzzleWorld.z),
              new THREE.Vector3(this.playerX, this.playerY + 1.2, this.playerZ),
            ]);
            const line = new THREE.Line(
              lineGeo,
              new THREE.LineBasicMaterial({ color: 0xf87171 })
            );
            this.scene.add(line);
            this.tracers.push({ line, life: 0.08 });
          }
        }
      } else if (!npc.isPolice && npc.panicTimer > 0) {
        // Panicked pedestrian sprinting away from gunfire, explosions, or police chase
        npc.panicTimer = Math.max(0, npc.panicTimer - dt);
        const awayX = npc.x - npc.fleeX;
        const awayZ = npc.z - npc.fleeZ;
        const scatter = ((npc.id % 5) - 2) * 0.14;
        const desiredAngle =
          Math.hypot(awayX, awayZ) > 0.2
            ? Math.atan2(awayX, awayZ) + scatter
            : npc.dirAngle;

        let diff = desiredAngle - npc.dirAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        npc.dirAngle += diff * Math.min(1, dt * 8);
        npc.yaw = npc.dirAngle;

        const nx = npc.x + Math.sin(npc.yaw) * npc.runSpeed * dt;
        const nz = npc.z + Math.cos(npc.yaw) * npc.runSpeed * dt;
        const wall = this.resolveCircleCollisions(nx, nz, 0.5);
        const car = this.resolvePointAgainstVehicles(wall.x, wall.z, 0.5);
        const finalPos = car.hit ? this.resolveCircleCollisions(car.x, car.z, 0.5) : wall;
        if (wall.hit || car.hit) {
          // Deflect cleanly around buildings/vehicles while continuing to flee
          const hitNx = car.hit ? car.nx : wall.nx;
          const hitNz = car.hit ? car.nz : wall.nz;
          const slideX = Math.sin(npc.dirAngle) - hitNx * (Math.sin(npc.dirAngle) * hitNx + Math.cos(npc.dirAngle) * hitNz);
          const slideZ = Math.cos(npc.dirAngle) - hitNz * (Math.sin(npc.dirAngle) * hitNx + Math.cos(npc.dirAngle) * hitNz);
          if (Math.hypot(slideX, slideZ) > 0.15) {
            npc.dirAngle = Math.atan2(slideX, slideZ);
          } else {
            npc.dirAngle += Math.PI * 0.5 * (npc.id % 2 === 0 ? 1 : -1);
          }
        }
        npc.x = finalPos.x;
        npc.z = finalPos.z;
        npc.walkPhase += dt * 15.5;

        // Panic sprint arms raised + torso forward lean
        const swing = Math.sin(npc.walkPhase) * 0.85;
        npc.model.torsoGroup.rotation.x = 0.16;
        npc.model.leftArm.rotation.x = -0.9 - swing * 0.65;
        npc.model.rightArm.rotation.x = -0.9 + swing * 0.65;
        npc.model.leftElbow.rotation.x = -0.85;
        npc.model.rightElbow.rotation.x = -0.85;

        if (npc.panicTimer <= 0) {
          npc.model.torsoGroup.rotation.x = 0;
          npc.model.leftElbow.rotation.x = 0;
          npc.model.rightElbow.rotation.x = 0;
          this.assignClosestSidewalkLane(npc);
        }
      } else if (!npc.isPolice) {
        // Calm civilian sidewalk walk along city blocks with natural corner turns
        npc.model.torsoGroup.rotation.x = THREE.MathUtils.damp(npc.model.torsoGroup.rotation.x, 0, 10, dt);
        npc.model.leftElbow.rotation.x = THREE.MathUtils.damp(npc.model.leftElbow.rotation.x, 0, 10, dt);
        npc.model.rightElbow.rotation.x = THREE.MathUtils.damp(npc.model.rightElbow.rotation.x, 0, 10, dt);

        npc.turnTimer -= dt;
        const alongCoord = npc.walkAxis === 'x' ? npc.x : npc.z;
        const crossRoad = this.findNearestRoadCoord(alongCoord);
        if (npc.turnTimer <= 0 && Math.abs(alongCoord - crossRoad) < 1.2) {
          npc.turnTimer = 3.5 + Math.random() * 4.5;
          if (Math.random() < 0.45) {
            const oldSide = npc.sidewalkCoord;
            const turnSign: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
            npc.walkAxis = npc.walkAxis === 'x' ? 'z' : 'x';
            npc.walkDir = turnSign;
            npc.sidewalkCoord = crossRoad + (alongCoord >= crossRoad ? 10.6 : -10.6);
            if (npc.walkAxis === 'x') {
              npc.z = THREE.MathUtils.clamp(oldSide, -168, 168);
            } else {
              npc.x = THREE.MathUtils.clamp(oldSide, -168, 168);
            }
          }
        }

        // Gently keep pedestrian centered along their sidewalk strip
        const laneTarget =
          npc.walkAxis === 'x'
            ? npc.sidewalkCoord - npc.z
            : npc.sidewalkCoord - npc.x;
        const laneSteer = THREE.MathUtils.clamp(laneTarget * 0.45, -1, 1);
        const moveX = npc.walkAxis === 'x' ? npc.walkDir : laneSteer;
        const moveZ = npc.walkAxis === 'z' ? npc.walkDir : laneSteer;
        const moveLen = Math.hypot(moveX, moveZ) || 1;
        npc.dirAngle = Math.atan2(moveX / moveLen, moveZ / moveLen);
        npc.yaw = npc.dirAngle;

        const nx = npc.x + (moveX / moveLen) * npc.walkSpeed * dt;
        const nz = npc.z + (moveZ / moveLen) * npc.walkSpeed * dt;
        const wall = this.resolveCircleCollisions(nx, nz, 0.5);
        const car = this.resolvePointAgainstVehicles(wall.x, wall.z, 0.5);
        const finalPos = car.hit ? this.resolveCircleCollisions(car.x, car.z, 0.5) : wall;
        if (wall.hit || car.hit || Math.abs(finalPos.x) > 224 || Math.abs(finalPos.z) > 224) {
          npc.walkDir = (npc.walkDir * -1) as 1 | -1;
        }
        npc.x = finalPos.x;
        npc.z = finalPos.z;
        npc.walkPhase += dt * (npc.walkSpeed * 3.5);

        const swing = Math.sin(npc.walkPhase) * 0.48;
        npc.model.leftArm.rotation.x = -swing * 0.52;
        npc.model.rightArm.rotation.x = swing * 0.52;
      } else {
        // Calm patrolling officer beat walk — pistol holstered
        npc.model.gunMesh.visible = false;
        npc.model.torsoGroup.rotation.set(0, 0, 0);
        npc.model.headGroup.rotation.set(0, 0, 0);
        npc.model.leftElbow.rotation.set(0, 0, 0);
        npc.model.rightElbow.rotation.set(0, 0, 0);
        npc.turnTimer -= dt;
        if (npc.turnTimer <= 0) {
          npc.turnTimer = 2.5 + Math.random() * 4;
          npc.dirAngle += (Math.random() - 0.5) * Math.PI;
        }
        npc.yaw = npc.dirAngle;
        const nx = npc.x + Math.sin(npc.yaw) * 1.9 * dt;
        const nz = npc.z + Math.cos(npc.yaw) * 1.9 * dt;
        const wall = this.resolveCircleCollisions(nx, nz, 0.5);
        const car = this.resolvePointAgainstVehicles(wall.x, wall.z, 0.5);
        const finalPos = car.hit ? this.resolveCircleCollisions(car.x, car.z, 0.5) : wall;
        if (wall.hit || car.hit) npc.dirAngle += Math.PI * 0.75;
        npc.x = finalPos.x;
        npc.z = finalPos.z;
        npc.walkPhase += dt * 6.5;

        const swing = Math.sin(npc.walkPhase) * 0.5;
        npc.model.leftArm.rotation.set(-swing * 0.5, 0, 0);
        npc.model.rightArm.rotation.set(swing * 0.5, 0, 0);
      }

      npc.y = THREE.MathUtils.damp(npc.y, this.getGroundHeightAt(npc.x, npc.z), 16, dt);
      const strideAmp = !npc.isPolice && npc.panicTimer > 0 ? 0.88 : 0.55;
      const swing = Math.sin(npc.walkPhase) * strideAmp;
      npc.model.leftLeg.rotation.x = swing;
      npc.model.rightLeg.rotation.x = -swing;
      npc.model.leftKnee.rotation.x = Math.max(0, -swing * 0.85);
      npc.model.rightKnee.rotation.x = Math.max(0, swing * 0.85);
      npc.model.group.position.set(npc.x, npc.y, npc.z);
      npc.model.group.rotation.y = npc.yaw;
    }
  }

  private updateWantedAndPoliceSpawning(dt: number) {
    if (this.wantedStars === 0) return;

    this.wantedHeat -= dt;
    if (this.wantedHeat <= 0) {
      this.wantedStars = Math.max(0, this.wantedStars - 1);
      this.wantedHeat = this.wantedStars > 0 ? 14 : 0;
      if (this.wantedStars === 0) {
        this.showToast('Police Pursuit Evaded');
      }
    }

    const activePoliceCars = this.vehicles.filter(
      (v) => v.occupiedBy === 'police' && !v.destroyed
    ).length;
    const desiredCars = Math.min(4, this.wantedStars);

    this.policeSpawnTimer -= dt;
    if (activePoliceCars < desiredCars && this.policeSpawnTimer <= 0) {
      this.policeSpawnTimer = 4.5;
      const angle = Math.random() * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(this.playerX + Math.cos(angle) * 78, -225, 225);
      const sz = THREE.MathUtils.clamp(this.playerZ + Math.sin(angle) * 78, -225, 225);
      this.spawnVehicle('police', 0x111827, sx, sz, 0, 'police');

      if (this.wantedStars >= 2) {
        this.spawnNpc(sx + 2, sz, true);
      }
    }
  }

  private updatePickupsAndMissions(dt: number) {
    for (const p of this.pickups) {
      if (!p.active) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.mesh.visible = true;
        }
        continue;
      }

      p.mesh.rotation.y += dt * 1.8;
      const dx = p.x - this.playerX;
      const dz = p.z - this.playerZ;
      if (dx * dx + dz * dz < 4.5) {
        p.active = false;
        p.mesh.visible = false;
        p.respawnTimer = 25;
        soundEngine.playPickup();

        if (p.kind === 'cash') {
          this.cash += 250;
          this.showToast('Picked up +$250');
        } else if (p.kind === 'health') {
          this.health = Math.min(this.maxHealth, this.health + 50);
          this.showToast('Medkit +50 Health');
        } else if (p.kind === 'armor') {
          this.armor = Math.min(100, this.armor + 50);
          this.showToast('Body Armor +50');
        } else if (p.kind === 'ammo') {
          this.ammo.pistol += 24;
          this.ammo.smg += 60;
          this.ammo.shotgun += 12;
          this.ammo.rifle += 45;
          this.ammo.launcher += 2;
          this.showToast('Ammo Crate Collected');
        }
      }
    }

    if (!this.activeMission) {
      for (const m of this.layout.missionStartSpots) {
        const beacon = this.missionBeacons.get(m.id);
        if (beacon) {
          beacon.visible = true;
          beacon.rotation.y += dt * 0.9;
        }
        const dx = m.x - this.playerX;
        const dz = m.z - this.playerZ;
        if (dx * dx + dz * dz < 16) {
          this.startMission(m.id);
          break;
        }
      }
    } else {
      this.activeMission.timeLeft -= dt;
      this.activeMissionBeacon.rotation.y += dt * 1.5;

      const dx = this.activeMission.targetX - this.playerX;
      const dz = this.activeMission.targetZ - this.playerZ;
      const hitDistSq = this.currentVehicle?.isAircraft ? 18 * 18 : 24;
      if (dx * dx + dz * dz < hitDistSq) {
        if (this.activeMission.stage < this.activeMission.totalStages) {
          const nextTarget = this.missionStageTargets[this.activeMission.stage];
          this.activeMission.stage++;
          this.activeMission.targetX = nextTarget.x;
          this.activeMission.targetZ = nextTarget.z;
          this.activeMission.objective = nextTarget.label;
          this.activeMissionBeacon.position.set(
            nextTarget.x,
            this.getGroundHeightAt(nextTarget.x, nextTarget.z) + 0.05,
            nextTarget.z
          );
          soundEngine.playPickup();
          if (this.activeMission.id === 'heist' && this.activeMission.stage === 2) {
            this.wantedStars = Math.max(this.wantedStars, 2);
            this.wantedHeat = 22;
            this.showToast('Vault Alarm! NCCPD En Route — Lose Them at Safe House');
          } else {
            this.showToast(
              `Checkpoint Reached (${this.activeMission.stage}/${this.activeMission.totalStages})`
            );
          }
        } else {
          const finishedId = this.activeMission.id;
          const reward = this.activeMission.reward;
          this.cash += reward;
          if (!this.completedMissions.includes(finishedId)) {
            this.completedMissions.push(finishedId);
          }
          if (finishedId === 'heist') {
            this.wantedStars = 0;
            this.wantedHeat = 0;
          }
          this.saveGameState();
          soundEngine.playMissionComplete();
          this.showToast(`Mission Passed! +$${reward}`);
          this.activeMission = null;
          this.activeMissionBeacon.visible = false;
          this.emitHud();
        }
      } else if (this.activeMission.timeLeft <= 0) {
        this.showToast('Mission Failed — Time Expired');
        this.activeMission = null;
        this.activeMissionBeacon.visible = false;
      }
    }
  }

  public abandonMission() {
    if (!this.activeMission) return;
    this.activeMission = null;
    this.activeMissionBeacon.visible = false;
    this.showToast('Contract Abandoned');
    this.emitHud();
  }

  public startMission(id: string) {
    this.missionBeacons.forEach((b) => (b.visible = false));
    const sh = this.layout.safeHouse;

    if (id === 'courier') {
      this.missionStageTargets = [
        { x: 0, z: 32, label: 'Pick up Encrypted Case at Central Plaza North' },
        { x: -90, z: -90, label: 'Deliver Case to North-West Financial Tower' },
      ];
      this.activeMission = {
        id,
        title: 'Neon Courier',
        objective: this.missionStageTargets[0].label,
        reward: 650,
        targetX: this.missionStageTargets[0].x,
        targetZ: this.missionStageTargets[0].z,
        timeLeft: 80,
        stage: 1,
        totalStages: 2,
      };
    } else if (id === 'getaway') {
      this.missionStageTargets = [
        { x: 90, z: 90, label: 'Checkpoint 1: East Boulevard' },
        { x: 90, z: -90, label: 'Checkpoint 2: Midtown Plaza' },
        { x: -90, z: -30, label: 'Final Checkpoint: Harbor Expressway' },
      ];
      this.activeMission = {
        id,
        title: 'Street Sprint',
        objective: this.missionStageTargets[0].label,
        reward: 900,
        targetX: this.missionStageTargets[0].x,
        targetZ: this.missionStageTargets[0].z,
        timeLeft: 95,
        stage: 1,
        totalStages: 3,
      };
    } else if (id === 'heist') {
      this.missionStageTargets = [
        { x: -90, z: -30, label: 'Infiltrate Downtown Armored Vault' },
        { x: 30, z: -90, label: 'Evade Police & Secure Decoy Exchange' },
        { x: sh.entryX, z: sh.entryZ, label: 'Escape to Ocean View Safe House' },
      ];
      this.activeMission = {
        id,
        title: 'Vault Lockdown',
        objective: this.missionStageTargets[0].label,
        reward: 1650,
        targetX: this.missionStageTargets[0].x,
        targetZ: this.missionStageTargets[0].z,
        timeLeft: 120,
        stage: 1,
        totalStages: 3,
      };
    } else if (id === 'beach_patrol') {
      this.missionStageTargets = [
        { x: 244, z: 60, label: 'Dune Marker 1: South Boardwalk' },
        { x: 245, z: -30, label: 'Dune Marker 2: Ocean Surf Crest' },
        { x: 242, z: -135, label: 'Final Marker: North Jetty Cove' },
      ];
      this.activeMission = {
        id,
        title: 'Coastal Blitz',
        objective: this.missionStageTargets[0].label,
        reward: 1250,
        targetX: this.missionStageTargets[0].x,
        targetZ: this.missionStageTargets[0].z,
        timeLeft: 105,
        stage: 1,
        totalStages: 3,
      };
    } else if (id === 'air_run') {
      this.missionStageTargets = [
        { x: 244, z: 0, label: 'Flyby Waypoint 1: East Beach Coastline' },
        { x: 0, z: -210, label: 'Flyby Waypoint 2: Harbor Docks Overflight' },
        { x: 0, z: 306, label: 'Land on NCIA Runway 09L/27R' },
      ];
      this.activeMission = {
        id,
        title: 'Skyline Air Run',
        objective: this.missionStageTargets[0].label,
        reward: 2200,
        targetX: this.missionStageTargets[0].x,
        targetZ: this.missionStageTargets[0].z,
        timeLeft: 140,
        stage: 1,
        totalStages: 3,
      };
    } else {
      this.missionStageTargets = [
        { x: -30, z: -150, label: 'Collect Harbor Crate at Pier 4' },
        { x: 0, z: 0, label: 'Return Crate to Central Plaza Fountain' },
      ];
      this.activeMission = {
        id: 'harbor',
        title: 'Harbor Drop',
        objective: this.missionStageTargets[0].label,
        reward: 1100,
        targetX: this.missionStageTargets[0].x,
        targetZ: this.missionStageTargets[0].z,
        timeLeft: 90,
        stage: 1,
        totalStages: 2,
      };
    }

    this.activeMissionBeacon.position.set(
      this.activeMission.targetX,
      this.getGroundHeightAt(this.activeMission.targetX, this.activeMission.targetZ) + 0.05,
      this.activeMission.targetZ
    );
    this.activeMissionBeacon.visible = true;
    soundEngine.playPickup();
    this.showToast(`Mission Started: ${this.activeMission.title}`);
    this.emitHud();
  }

  private updateEffects(dt: number) {
    // Update ballistic RPG rocket projectiles with gravity & impact checks
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      r.vy -= 4.2 * dt; // realistic mild rocket arc
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.lookAt(r.x + r.vx, r.y + r.vy, r.z + r.vz);

      r.smokeAccum += dt;
      if (r.smokeAccum >= 0.025) {
        r.smokeAccum = 0;
        this.spawnSparks(r.x, r.y, r.z, 1, false);
      }

      let exploded = r.life <= 0 || r.y <= this.getGroundHeightAt(r.x, r.z);
      if (!exploded) {
        const hitWall = this.resolveCircleCollisions(r.x, r.z, 0.35);
        if (hitWall.hit) exploded = true;
      }
      if (!exploded) {
        for (const v of this.vehicles) {
          if (v === this.currentVehicle) continue;
          if (this.isPointInsideVehicleOBB(r.x, r.z, v, 0.35, 0.35) && r.y < 2.2) {
            exploded = true;
            break;
          }
        }
      }
      if (!exploded) {
        for (const npc of this.npcs) {
          if (!npc.alive) continue;
          const dx = npc.x - r.x;
          const dz = npc.z - r.z;
          if (dx * dx + dz * dz < 0.9 && Math.abs(r.y - (npc.y + 1.0)) < 1.1) {
            exploded = true;
            break;
          }
        }
      }

      if (exploded) {
        this.triggerExplosion(r.x, Math.max(0, r.y), r.z);
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vy -= 14 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      const gY = this.getGroundHeightAt(s.mesh.position.x, s.mesh.position.z);
      if (s.mesh.position.y < gY + 0.05) {
        s.mesh.position.y = gY + 0.05;
        s.vy = Math.abs(s.vy) * 0.35;
        s.vx *= 0.7;
        s.vz *= 0.7;
      }
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.sparks.splice(i, 1);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      ex.mesh.scale.addScalar(dt * 26);
      (ex.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (ex.life / 0.35) * 0.85);
      if (ex.life <= 0) {
        this.scene.remove(ex.mesh);
        (ex.mesh.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
      }
    }

    for (let i = this.skidDecals.length - 1; i >= 0; i--) {
      const d = this.skidDecals[i];
      d.life -= dt;
      if (d.life < 1.5) {
        (d.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (d.life / 1.5) * 0.55);
      }
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        (d.mesh.material as THREE.Material).dispose();
        this.skidDecals.splice(i, 1);
      }
    }
  }

  private getGroundHeightAt(x: number, z: number): number {
    return samplePlayableGroundHeight(x, z, this.layout.roadCoords, this.layout.roadWidth);
  }

  private getSurfaceHeightAt(x: number, z: number, currentY = 0): number {
    let h = this.getGroundHeightAt(x, z);
    for (const c of this.layout.colliders as BuildingCollider[]) {
      if (
        x >= c.minX - 0.15 &&
        x <= c.maxX + 0.15 &&
        z >= c.minZ - 0.15 &&
        z <= c.maxZ + 0.15 &&
        currentY >= c.height - 0.9
      ) {
        if (c.height > h) h = c.height;
      }
    }
    return h;
  }

  private resolveCircleCollisions(
    x: number,
    z: number,
    radius: number,
    altitudeY = 0,
    allowExtendedLand = false
  ): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    let rx = x;
    let rz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;

    if (altitudeY > 2.8) {
      // Airborne aircraft & parachute bailouts can roam freely over ocean, airport & skyline
      const airBoundX = 520;
      const airBoundMinZ = -520;
      const airBoundMaxZ = 560;
      if (rx < -airBoundX) { rx = -airBoundX; hit = true; nx += 1; }
      else if (rx > airBoundX) { rx = airBoundX; hit = true; nx -= 1; }
      if (rz < airBoundMinZ) { rz = airBoundMinZ; hit = true; nz += 1; }
      else if (rz > airBoundMaxZ) { rz = airBoundMaxZ; hit = true; nz -= 1; }
    } else {
      const bound = this.layout.worldHalfSize;
      const landPad = allowExtendedLand ? 24 : 0;
      const airportMaxZ = this.layout.airportBounds?.maxZ ?? bound;
      const inAirportZ = rz > bound - 3;
      const westBound = -bound - landPad;
      const northBound = -bound - landPad;
      const eastBound = inAirportZ ? bound : 268;
      if (rx < westBound + radius) {
        rx = westBound + radius;
        hit = true;
        nx += 1;
      } else if (rx > eastBound - radius) {
        rx = eastBound - radius;
        hit = true;
        nx -= 1;
      }
      if (rz < northBound + radius) {
        rz = northBound + radius;
        hit = true;
        nz += 1;
      } else if (rz > airportMaxZ - radius) {
        rz = airportMaxZ - radius;
        hit = true;
        nz -= 1;
      }
    }

    for (const c of this.layout.colliders as BuildingCollider[]) {
      if (altitudeY >= c.height - 0.45) continue;
      const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        hit = true;
        const d = Math.sqrt(d2);
        if (d > 0.0001) {
          const ux = dx / d;
          const uz = dz / d;
          const push = radius - d;
          rx += ux * push;
          rz += uz * push;
          nx += ux;
          nz += uz;
        } else {
          rx += radius;
          nx += 1;
        }
      }
    }

    if (altitudeY <= 10) {
      for (const c of this.layout.circleColliders as CircleCollider[]) {
        const dx = rx - c.x;
        const dz = rz - c.z;
        const minD = radius + c.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          hit = true;
          const d = Math.sqrt(d2);
          if (d > 0.0001) {
            const ux = dx / d;
            const uz = dz / d;
            const push = minD - d;
            rx += ux * push;
            rz += uz * push;
            nx += ux;
            nz += uz;
          } else {
            rx += minD;
            nx += 1;
          }
        }
      }
    }

    if (hit) {
      const nLen = Math.hypot(nx, nz) || 1;
      nx /= nLen;
      nz /= nLen;
    }

    return { x: rx, z: rz, hit, nx, nz };
  }

  /**
   * Resolves full-length oriented car/aircraft hull collisions across buildings, trees, and airport structures.
   */
  private resolveVehicleHullCollisions(
    x: number,
    z: number,
    yaw: number,
    halfW: number,
    halfL: number,
    altitudeY = 0,
    allowExtendedLand = false
  ): { x: number; z: number; hit: boolean; nx: number; nz: number; leverArm: number } {
    let cx = x;
    let cz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;
    let leverSum = 0;

    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const offset = Math.max(0.25, halfL - halfW);
    const stations = [0, offset, -offset];

    for (let pass = 0; pass < 2; pass++) {
      for (const s of stations) {
        const sx = cx + fwdX * s;
        const sz = cz + fwdZ * s;
        const res = this.resolveCircleCollisions(sx, sz, halfW, altitudeY, allowExtendedLand);
        if (res.hit) {
          hit = true;
          cx += res.x - sx;
          cz += res.z - sz;
          nx += res.nx;
          nz += res.nz;
          leverSum += s / offset;
        }
      }
    }

    if (hit) {
      const nLen = Math.hypot(nx, nz) || 1;
      nx /= nLen;
      nz /= nLen;
    }

    return {
      x: cx,
      z: cz,
      hit,
      nx,
      nz,
      leverArm: THREE.MathUtils.clamp(leverSum, -1, 1),
    };
  }

  /**
   * Pushes a pedestrian/player circle cleanly out of every vehicle's oriented bounding box
   * so actors cannot walk or ragdoll through car bumpers, hoods, doors, or trunks.
   */
  private resolvePointAgainstVehicles(
    x: number,
    z: number,
    radius: number,
    ignoreVehicle: VehicleEntity | null = null
  ): { x: number; z: number; hit: boolean; nx: number; nz: number; hitVehicle: VehicleEntity | null } {
    let px = x;
    let pz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;
    let hitVehicle: VehicleEntity | null = null;

    for (let pass = 0; pass < 2; pass++) {
      for (const v of this.vehicles) {
        if (v === ignoreVehicle) continue;
        const dx = px - v.x;
        const dz = pz - v.z;
        const maxR = v.halfL + radius + 1.2;
        if (dx * dx + dz * dz > maxR * maxR) continue;

        const fwdX = Math.sin(v.yaw);
        const fwdZ = Math.cos(v.yaw);
        const rightX = Math.cos(v.yaw);
        const rightZ = -Math.sin(v.yaw);

        const localR = dx * rightX + dz * rightZ;
        const localF = dx * fwdX + dz * fwdZ;

        const clampedR = THREE.MathUtils.clamp(localR, -v.halfW, v.halfW);
        const clampedF = THREE.MathUtils.clamp(localF, -v.halfL, v.halfL);

        const dr = localR - clampedR;
        const df = localF - clampedF;
        const d2 = dr * dr + df * df;

        if (d2 < radius * radius) {
          hit = true;
          hitVehicle = v;
          let localNx = 0;
          let localNz = 0;
          let push = 0;

          if (d2 > 0.0001) {
            const d = Math.sqrt(d2);
            localNx = dr / d;
            localNz = df / d;
            push = radius - d;
          } else {
            const penR = v.halfW - Math.abs(localR);
            const penF = v.halfL - Math.abs(localF);
            if (penR < penF) {
              localNx = localR >= 0 ? 1 : -1;
              push = penR + radius;
            } else {
              localNz = localF >= 0 ? 1 : -1;
              push = penF + radius;
            }
          }

          const worldNx = rightX * localNx + fwdX * localNz;
          const worldNz = rightZ * localNx + fwdZ * localNz;
          px += worldNx * push;
          pz += worldNz * push;
          nx += worldNx;
          nz += worldNz;
        }
      }
    }

    if (hit) {
      const nLen = Math.hypot(nx, nz) || 1;
      nx /= nLen;
      nz /= nLen;
    }

    return { x: px, z: pz, hit, nx, nz, hitVehicle };
  }

  private isPointInsideVehicleOBB(
    px: number,
    pz: number,
    v: VehicleEntity,
    padW = 0,
    padL = 0
  ): boolean {
    const dx = px - v.x;
    const dz = pz - v.z;
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);
    const localR = dx * rightX + dz * rightZ;
    const localF = dx * fwdX + dz * fwdZ;
    return Math.abs(localR) <= v.halfW + padW && Math.abs(localF) <= v.halfL + padL;
  }

  private raycastVehicleOBB(
    ox: number,
    oz: number,
    dirX: number,
    dirZ: number,
    maxDist: number,
    v: VehicleEntity
  ): number | null {
    const relX = ox - v.x;
    const relZ = oz - v.z;
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);

    const loR = relX * rightX + relZ * rightZ;
    const loF = relX * fwdX + relZ * fwdZ;
    const ldR = dirX * rightX + dirZ * rightZ;
    const ldF = dirX * fwdX + dirZ * fwdZ;

    let tMin = 0;
    let tMax = maxDist;

    if (Math.abs(ldR) < 1e-6) {
      if (loR < -v.halfW || loR > v.halfW) return null;
    } else {
      let t1 = (-v.halfW - loR) / ldR;
      let t2 = (v.halfW - loR) / ldR;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }

    if (Math.abs(ldF) < 1e-6) {
      if (loF < -v.halfL || loF > v.halfL) return null;
    } else {
      let t1 = (-v.halfL - loF) / ldF;
      let t2 = (v.halfL - loF) / ldF;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }

    return tMin > 0 && tMin <= maxDist ? tMin : null;
  }

  private updateCamera(dt: number) {
    const targetX = this.playerX;
    const targetZ = this.playerZ;
    const targetY = this.wasted
      ? this.playerY + 0.42
      : this.currentVehicle
      ? this.currentVehicle.y + (this.currentVehicle.isAircraft ? 2.4 : 1.3)
      : this.playerY + 1.52;

    if (this.wasted) {
      this.adsRig.group.visible = false;
      this.playerAnchor.visible = true;
      // Dramatic GTA-style slow orbital pull-back & subtle Dutch tilt above the fallen character
      this.camOrbitYaw += dt * 0.36;
      const pullDist = 4.6 + Math.min(3.4, this.wastedAnimElapsed * 0.9);
      const liftY = targetY + 1.9 + Math.min(2.2, this.wastedAnimElapsed * 0.55);
      _camDesired.set(
        targetX + Math.sin(this.camOrbitYaw) * pullDist,
        liftY,
        targetZ + Math.cos(this.camOrbitYaw) * pullDist
      );
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-5.5 * dt));
      _camTarget.set(targetX, targetY, targetZ);
      this.camera.lookAt(_camTarget);
      this.camera.rotateZ(Math.min(0.14, this.wastedAnimElapsed * 0.045));
      return;
    }

    const useFirstPersonAds = this.isUsingFirstPersonAds();
    const adsZoom = useFirstPersonAds && this.aimBlend > 0.02;
    const speedNorm = this.currentVehicle
      ? Math.min(1, Math.abs(this.currentVehicle.speed) / (this.currentVehicle.isAircraft ? 90 : 42))
      : 0;

    const weaponAdsFov = this.adsRig.sightConfig[this.weapon].fov;
    const desiredFov =
      this.cameraMode === 'topdown'
        ? 54
        : adsZoom
        ? THREE.MathUtils.lerp(60, weaponAdsFov, this.aimBlend)
        : this.aimBlend > 0.05
        ? THREE.MathUtils.lerp(60, 44, this.aimBlend)
        : 60 + speedNorm * 16;

    if (Math.abs(this.fovCurrent - desiredFov) > 0.05) {
      this.fovCurrent = THREE.MathUtils.damp(this.fovCurrent, desiredFov, 12, dt);
      this.camera.fov = this.fovCurrent;
      this.camera.updateProjectionMatrix();
    }

    if (this.cameraMode === 'topdown') {
      this.adsRig.group.visible = false;
      this.playerAnchor.visible = !this.currentVehicle || this.currentVehicle.category === 'bike';
      const topHeight = targetY + 38 + speedNorm * 16;
      _camDesired.set(targetX, topHeight, targetZ + 12);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-8 * dt));
      _camTarget.set(targetX, targetY, targetZ);
      this.camera.lookAt(_camTarget);
    } else if (this.cameraMode === 'hood' && this.currentVehicle) {
      this.adsRig.group.visible = false;
      this.playerAnchor.visible = false;
      const v = this.currentVehicle;
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      const hoodY = v.y + (v.isAircraft ? 2.1 : 1.52);
      this.camera.position.set(v.x + fwdX * (v.isAircraft ? 1.8 : 0.62), hoodY, v.z + fwdZ * (v.isAircraft ? 1.8 : 0.62));
      _camTarget.set(v.x + fwdX * 26, hoodY + Math.sin(v.pitch) * 18, v.z + fwdZ * 26);
      this.camera.lookAt(_camTarget);
    } else if (adsZoom && !this.currentVehicle) {
      // Smoothly transition from 3rd-person shoulder cam into First-Person Iron-Sight / Optic ADS
      const dist = THREE.MathUtils.lerp(5.4, 0.0, this.aimBlend);
      const shoulderArc = Math.sin(this.aimBlend * Math.PI) * 0.34;
      const rightX = Math.cos(this.camOrbitYaw);
      const rightZ = -Math.sin(this.camOrbitYaw);
      const eyeY = this.playerY + 1.56;

      const camX =
        targetX +
        rightX * shoulderArc +
        Math.sin(this.camOrbitYaw) * Math.cos(Math.max(0.04, this.camOrbitPitch)) * dist;
      const camZ =
        targetZ +
        rightZ * shoulderArc +
        Math.cos(this.camOrbitYaw) * Math.cos(Math.max(0.04, this.camOrbitPitch)) * dist;
      const camY = THREE.MathUtils.lerp(
        Math.max(1.05, targetY + 0.82 + Math.sin(Math.max(0.04, this.camOrbitPitch)) * dist * 0.45),
        eyeY,
        this.aimBlend
      );

      _camDesired.set(camX, camY, camZ);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-20 * dt));

      const adsPitchAngle = THREE.MathUtils.clamp(0.22 - this.camOrbitPitch, -0.7, 0.7);
      const lookFwdX = -Math.sin(this.camOrbitYaw) * Math.cos(adsPitchAngle) * 18;
      const lookFwdY = Math.sin(adsPitchAngle) * 18;
      const lookFwdZ = -Math.cos(this.camOrbitYaw) * Math.cos(adsPitchAngle) * 18;
      _camTarget.set(
        targetX + lookFwdX * this.aimBlend,
        THREE.MathUtils.lerp(targetY, eyeY + lookFwdY, this.aimBlend),
        targetZ + lookFwdZ * this.aimBlend
      );
      this.camera.lookAt(_camTarget);

      // Hide player torso/head once camera enters eye position; show crisp 3D ADS sights viewmodel
      this.playerAnchor.visible = this.aimBlend < 0.62;
      const showAdsView = this.aimBlend > 0.36;
      this.adsRig.group.visible = showAdsView;
      if (showAdsView) {
        const cfg = this.adsRig.sightConfig[this.weapon];
        const alignT = THREE.MathUtils.clamp((this.aimBlend - 0.36) / 0.64, 0, 1);
        const smoothT = alignT * alignT * (3 - 2 * alignT);
        const footSpeed = Math.hypot(this.playerVx, this.playerVz);
        const bobX = Math.sin(this.elapsed * 7.2) * 0.004 * Math.min(1, footSpeed / 4.2);
        const bobY = Math.abs(Math.cos(this.elapsed * 7.2)) * 0.0045 * Math.min(1, footSpeed / 4.2);
        const swayX = Math.sin(this.elapsed * 2.1) * 0.0018;
        const swayY = Math.cos(this.elapsed * 1.5) * 0.0014;

        this.adsRig.group.position.set(
          THREE.MathUtils.lerp(0.16, 0, smoothT) + bobX + swayX,
          THREE.MathUtils.lerp(-cfg.sightY - 0.16, -cfg.sightY, smoothT) - bobY + swayY,
          THREE.MathUtils.lerp(cfg.adsZ - 0.08, cfg.adsZ, smoothT) + this.recoilKick * 0.055
        );
        this.adsRig.group.rotation.set(
          THREE.MathUtils.lerp(-0.1, 0, smoothT) + this.recoilKick * 0.085,
          0,
          THREE.MathUtils.lerp(0.22, 0, smoothT)
        );
      }
    } else {
      this.adsRig.group.visible = false;
      this.playerAnchor.visible = !this.currentVehicle || this.currentVehicle.category === 'bike';

      const baseDist = this.currentVehicle
        ? this.currentVehicle.isAircraft
          ? 17.5 + speedNorm * 6.5
          : 9.6 + speedNorm * 2.5
        : 5.4;
      const dist = THREE.MathUtils.lerp(baseDist, 2.55, this.aimBlend);
      const height = this.currentVehicle
        ? this.currentVehicle.isAircraft
          ? 5.2
          : 3.2
        : THREE.MathUtils.lerp(2.05, 1.68, this.aimBlend);

      const shoulderOffset = THREE.MathUtils.lerp(0, 0.72, this.aimBlend);
      const rightX = Math.cos(this.camOrbitYaw);
      const rightZ = -Math.sin(this.camOrbitYaw);

      const camX =
        targetX +
        rightX * shoulderOffset +
        Math.sin(this.camOrbitYaw) * Math.cos(this.camOrbitPitch) * dist;
      const camZ =
        targetZ +
        rightZ * shoulderOffset +
        Math.cos(this.camOrbitYaw) * Math.cos(this.camOrbitPitch) * dist;
      const camY = Math.max(
        this.getSurfaceHeightAt(camX, camZ, targetY) + 1.05,
        targetY + height * 0.4 + Math.sin(this.camOrbitPitch) * dist * 0.45
      );

      _camDesired.set(camX, camY, camZ);
      this.camera.position.lerp(_camDesired, 1 - Math.exp(-(this.aimBlend > 0.1 ? 16 : 11) * dt));

      const lookFwdX = -Math.sin(this.camOrbitYaw) * 14 * this.aimBlend;
      const lookFwdZ = -Math.cos(this.camOrbitYaw) * 14 * this.aimBlend;
      _camTarget.set(
        targetX + rightX * shoulderOffset * 0.6 + lookFwdX,
        targetY + (this.aimBlend > 0.1 ? -Math.sin(this.camOrbitPitch - 0.15) * 4 : 0),
        targetZ + rightZ * shoulderOffset * 0.6 + lookFwdZ
      );
      this.camera.lookAt(_camTarget);
    }

    this.sunLight.target.position.set(targetX, 0, targetZ);
    if (this.timeOfDay === 'golden') {
      this.sunLight.position.set(targetX + 95, 85, targetZ + 75);
    } else if (this.timeOfDay === 'noon') {
      this.sunLight.position.set(targetX + 55, 145, targetZ + 45);
    } else {
      this.sunLight.position.set(targetX - 75, 110, targetZ - 65);
    }
  }

  private emitHudThrottled(dt: number) {
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.066) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private getDistrictName(x: number, z: number): string {
    if (z >= 230) return 'Nicholas Cages Intl Airport';
    if (x >= 230) return 'East Beach Dunes';
    if (Math.abs(x) < 42 && Math.abs(z) < 42) return 'Central Plaza';
    if (x > 110) return 'Ocean Drive Boardwalk';
    if (z < -110) return 'Harbor Docks';
    if (x < -110) return 'Westside Industrial';
    return 'Downtown Metropolis';
  }

  private emitHud() {
    const usePadPrompt = this.gamepadState.connected;
    let nearbyVehiclePrompt: string | null = null;
    if (!this.currentVehicle) {
      let best = 7.6 * 7.6;
      for (const v of this.vehicles) {
        if (v.destroyed) continue;
        const maxReach = v.isAircraft ? 7.6 : 4.8;
        const d2 = (v.x - this.playerX) ** 2 + (v.z - this.playerZ) ** 2;
        if (Math.abs(v.y - this.playerY) <= 4.5 && d2 < maxReach * maxReach && d2 < best) {
          best = d2;
          const btnLabel = usePadPrompt
            ? this.gamepadState.layout === 'playstation'
              ? '△ / F'
              : 'Y / F'
            : 'F';
          nearbyVehiclePrompt = `Press ${btnLabel} to ${
            v.isAircraft ? 'Pilot' : v.occupiedBy === 'npc' ? 'Hijack' : 'Enter'
          } ${v.name}`;
        }
      }
    }

    const nearbyResprayPrompt =
      !!this.currentVehicle &&
      !this.currentVehicle.isAircraft &&
      (this.playerX - this.layout.resprayPos.x) ** 2 +
        (this.playerZ - this.layout.resprayPos.z) ** 2 <
        42;

    const blips: RadarBlip[] = [];
    blips.push({
      x: this.layout.resprayPos.x,
      z: this.layout.resprayPos.z,
      kind: 'respray',
    });
    if (this.layout.airportBounds) {
      blips.push({
        x: -60,
        z: 256,
        kind: 'airport',
      });
    }
    if (this.layout.safeHouse) {
      blips.push({
        x: this.layout.safeHouse.entryX,
        z: this.layout.safeHouse.entryZ,
        kind: 'safehouse',
      });
    }
    for (const shop of this.layout.shops) {
      blips.push({ x: shop.entryX, z: shop.entryZ, kind: shop.kind });
    }

    for (const v of this.vehicles) {
      if (v.destroyed || v === this.currentVehicle) continue;
      if (v.isAircraft) {
        blips.push({ x: v.x, z: v.z, kind: 'aircraft' });
      } else if (v.occupiedBy === 'police') {
        blips.push({ x: v.x, z: v.z, kind: this.wantedStars > 0 ? 'police' : 'police_patrol' });
      }
    }
    for (const npc of this.npcs) {
      if (npc.isPolice && npc.alive) {
        blips.push({ x: npc.x, z: npc.z, kind: this.wantedStars > 0 ? 'police' : 'police_patrol' });
      }
    }

    if (this.activeMission) {
      blips.push({
        x: this.activeMission.targetX,
        z: this.activeMission.targetZ,
        kind: 'target',
      });
    } else {
      for (const m of this.layout.missionStartSpots) {
        blips.push({ x: m.x, z: m.z, kind: 'mission' });
      }
    }

    const currentY = this.currentVehicle ? this.currentVehicle.y : this.playerY;

    this.onHudUpdate({
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      armor: Math.round(this.armor),
      cash: this.cash,
      wantedStars: this.wantedStars,
      wantedCooldown: this.wantedStars > 0 ? Math.max(0, Math.min(1, this.wantedHeat / 18)) : 0,
      weapon: this.weapon,
      ammo: { ...this.ammo },
      inVehicle: !!this.currentVehicle,
      isAircraft: !!this.currentVehicle?.isAircraft,
      isBike: this.currentVehicle?.category === 'bike',
      altitudeM: Math.max(
        0,
        Math.round(currentY - this.getSurfaceHeightAt(this.playerX, this.playerZ, currentY))
      ),
      vehicleName: this.currentVehicle?.name ?? '',
      vehicleHealth: this.currentVehicle
        ? Math.round((this.currentVehicle.health / this.currentVehicle.maxHealth) * 100)
        : 100,
      speedKmh: this.currentVehicle ? Math.round(Math.abs(this.currentVehicle.speed) * 3.4) : 0,
      district: this.getDistrictName(this.playerX, this.playerZ),
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      nearbyVehiclePrompt,
      nearbyResprayPrompt,
      nearbyShop: this.getNearbyShop(),
      nearbySafeHouse: this.getNearbySafeHouse(),
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      completedMissions: [...this.completedMissions],
      respawnAtSafeHouse: this.respawnAtSafeHouse,
      blips,
      cameraMode: this.cameraMode,
      timeOfDay: this.timeOfDay,
      radioStation: this.radioStation,
      wasted: this.wasted,
      busted: this.busted,
      isAiming: this.isPlayerAiming(),
      adsMode: this.adsMode,
      weaponWheelOpen: this.weaponWheelOpen,
      weaponWheelHighlight: this.gamepadWheelHighlight,
      controllerConnected: this.gamepadState.connected,
      controllerName: this.gamepadState.shortName,
      controllerLayout: this.gamepadState.layout,
      paused: this.paused,
      customCharacterName: this.customCharacterName,
      toast: this.toastMessage,
    });
  }

  public getCityLayout(): CityLayout {
    return this.layout;
  }

  public getWorldMapSnapshot(): WorldMapSnapshot {
    return {
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      inVehicle: !!this.currentVehicle,
      wantedStars: this.wantedStars,
      district: this.getDistrictName(this.playerX, this.playerZ),
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      completedMissions: [...this.completedMissions],
      pickups: this.pickups
        .filter((p) => p.active)
        .map((p) => ({
          id: p.id,
          kind: p.kind,
          x: p.x,
          z: p.z,
        })),
      vehicles: this.vehicles
        .filter((v) => !v.destroyed)
        .map((v) => ({
          id: v.id,
          name: v.name,
          kind: v.kind,
          isAircraft: v.isAircraft,
          occupiedBy: v.occupiedBy,
          x: v.x,
          y: v.y,
          z: v.z,
          yaw: v.yaw,
        })),
      pedestrians: this.npcs
        .filter((n) => n.alive)
        .map((n) => ({
          id: n.id,
          x: n.x,
          z: n.z,
          isPolice: n.isPolice,
          panicked: n.panicTimer > 0,
        })),
    };
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('gamepadconnected', this.handleGamepadConnectEvent);
    window.removeEventListener('gamepaddisconnected', this.handleGamepadConnectEvent);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('touchstart', this.handleTouchStart);
    window.removeEventListener('touchmove', this.handleTouchMove);
    window.removeEventListener('touchend', this.handleTouchEnd);
    window.removeEventListener('touchcancel', this.handleTouchEnd);

    soundEngine.setEngineActive(false, 0);
    soundEngine.setSirenActive(false);
    soundEngine.setRadioStation('off');

    this.mixamoRig.dispose();
    this.customMixamo?.dispose();
    this.textures.dispose();
    this.sparkGeo.dispose();
    this.sparkMatYellow.dispose();
    this.sparkMatSmoke.dispose();
    this.skidGeo.dispose();
    this.explosionGeo.dispose();
    this.rocketGeo.dispose();
    this.rocketMat.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
