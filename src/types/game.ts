export type WeaponId = 'fist' | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'launcher';

export type CameraMode = 'chase' | 'hood' | 'topdown';
export type AdsMode = 'ironsight' | 'shoulder';

export type TimeOfDay = 'golden' | 'noon' | 'night';

export type RadioStation = 'off' | 'synthwave' | 'westcoast';

export type VehicleKind =
  | 'sedan'
  | 'suv'
  | 'hatchback'
  | 'van'
  | 'sports'
  | 'muscle'
  | 'supercar'
  | 'taxi'
  | 'pickup'
  | 'police'
  | 'ambulance'
  | 'firetruck'
  | 'bus'
  | 'truck'
  | 'moto'
  | 'prop_plane'
  | 'jet_plane'
  | 'airliner'
  | 'helicopter';

export type VehicleCategory = 'car' | 'bike' | 'plane' | 'helicopter';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: string;
  damage: number;
  fireRate: number; // shots per second
  range: number;
  spread: number;
  pellets: number;
  magSize: number;
  twoHanded: boolean;
  explosive?: boolean;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  fist: {
    id: 'fist',
    name: 'Unarmed / Fists',
    category: 'Melee',
    damage: 30,
    fireRate: 2.5,
    range: 2.8,
    spread: 0.08,
    pellets: 1,
    magSize: 0,
    twoHanded: false,
  },
  pistol: {
    id: 'pistol',
    name: '9mm Combat Pistol',
    category: 'Handgun',
    damage: 42,
    fireRate: 3.8,
    range: 48,
    spread: 0.022,
    pellets: 1,
    magSize: 12,
    twoHanded: false,
  },
  smg: {
    id: 'smg',
    name: 'Micro SMG',
    category: 'Submachine',
    damage: 22,
    fireRate: 11.0,
    range: 40,
    spread: 0.06,
    pellets: 1,
    magSize: 30,
    twoHanded: true,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Pump Shotgun',
    category: 'Shotgun',
    damage: 24,
    fireRate: 1.35,
    range: 26,
    spread: 0.14,
    pellets: 6,
    magSize: 8,
    twoHanded: true,
  },
  rifle: {
    id: 'rifle',
    name: 'Carbine Rifle',
    category: 'Assault Rifle',
    damage: 36,
    fireRate: 7.5,
    range: 68,
    spread: 0.018,
    pellets: 1,
    magSize: 30,
    twoHanded: true,
  },
  launcher: {
    id: 'launcher',
    name: 'Heavy RPG',
    category: 'Heavy',
    damage: 130,
    fireRate: 0.75,
    range: 72,
    spread: 0.01,
    pellets: 1,
    magSize: 1,
    twoHanded: true,
    explosive: true,
  },
};

export const WEAPON_WHEEL_ORDER: WeaponId[] = [
  'fist',
  'pistol',
  'smg',
  'shotgun',
  'rifle',
  'launcher',
];

export type ShopKind = 'gunshop' | 'diner' | 'cafe';

export interface ShopLocation {
  id: string;
  kind: ShopKind;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  entryX: number;
  entryZ: number;
}

export interface SafeHouseLocation {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  entryX: number;
  entryZ: number;
  garageX: number;
  garageZ: number;
}

export interface RadarBlip {
  x: number;
  z: number;
  kind:
    | 'police'
    | 'police_patrol'
    | 'mission'
    | 'respray'
    | 'pickup'
    | 'target'
    | 'gunshop'
    | 'diner'
    | 'cafe'
    | 'safehouse'
    | 'airport'
    | 'aircraft';
}

export interface ActiveMission {
  id: string;
  title: string;
  objective: string;
  reward: number;
  targetX: number;
  targetZ: number;
  timeLeft: number;
  stage: number;
  totalStages: number;
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  armor: number;
  cash: number;
  wantedStars: number;
  wantedCooldown: number; // 0..1
  weapon: WeaponId;
  ammo: Record<WeaponId, number>;
  inVehicle: boolean;
  isAircraft: boolean;
  isBike: boolean;
  vehicleName: string;
  vehicleHealth: number;
  speedKmh: number;
  altitudeM: number;
  district: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  nearbyVehiclePrompt: string | null;
  nearbyResprayPrompt: boolean;
  nearbyShop: ShopLocation | null;
  nearbySafeHouse: SafeHouseLocation | null;
  activeMission: ActiveMission | null;
  completedMissions: string[];
  respawnAtSafeHouse: boolean;
  blips: RadarBlip[];
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  radioStation: RadioStation;
  wasted: boolean;
  busted: boolean;
  isAiming: boolean;
  adsMode: AdsMode;
  weaponWheelOpen: boolean;
  weaponWheelHighlight: WeaponId | null;
  controllerConnected: boolean;
  controllerName: string | null;
  controllerLayout: 'xbox' | 'playstation' | 'generic';
  paused: boolean;
  customCharacterName: string | null;
  toast: string | null;
}

export interface TouchInputState {
  moveX: number; // -1 left .. 1 right
  moveY: number; // -1 back .. 1 forward
  sprint: boolean;
  aim: boolean;
  fire: boolean;
  throttle: number; // -1 reverse .. 1 gas
  steer: number; // -1 right .. 1 left
  handbrake: boolean;
  climb: boolean;
  descend: boolean;
}

export interface BuildingCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  color: string;
}

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface WorldMapPickup {
  id: number;
  kind: 'cash' | 'health' | 'armor' | 'ammo';
  x: number;
  z: number;
}

export interface WorldMapVehicle {
  id: number;
  name: string;
  kind: VehicleKind;
  isAircraft: boolean;
  occupiedBy: 'none' | 'player' | 'npc' | 'police';
  x: number;
  z: number;
  y: number;
  yaw: number;
}

export interface WorldMapPedestrian {
  id: number;
  x: number;
  z: number;
  isPolice: boolean;
  panicked: boolean;
}

export interface WorldMapSnapshot {
  playerX: number;
  playerZ: number;
  playerY: number;
  playerYaw: number;
  inVehicle: boolean;
  wantedStars: number;
  district: string;
  activeMission: ActiveMission | null;
  completedMissions: string[];
  pickups: WorldMapPickup[];
  vehicles: WorldMapVehicle[];
  pedestrians: WorldMapPedestrian[];
}

export interface CityLayout {
  worldHalfSize: number;
  airportBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    runwayZ: number;
    helipadX: number;
    helipadZ: number;
  };
  roadCoords: number[];
  roadWidth: number;
  colliders: BuildingCollider[];
  circleColliders: CircleCollider[];
  resprayPos: { x: number; z: number };
  policeStationPos: { x: number; z: number };
  safeHouse: SafeHouseLocation;
  shops: ShopLocation[];
  missionStartSpots: Array<{
    id: string;
    title: string;
    description: string;
    x: number;
    z: number;
    reward: number;
  }>;
}
