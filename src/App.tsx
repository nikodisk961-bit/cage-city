import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameHUD } from './components/GameHUD';
import { MainMenu } from './components/MainMenu';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PauseMenu } from './components/PauseMenu';
import { SafeHouseModal } from './components/SafeHouseModal';
import { ShopModal } from './components/ShopModal';
import { TouchControls } from './components/TouchControls';
import { WeaponWheel } from './components/WeaponWheel';
import { GameEngine } from './game/GameEngine';
import {
  CameraMode,
  CityLayout,
  HudSnapshot,
  RadioStation,
  SafeHouseLocation,
  ShopLocation,
  TimeOfDay,
  TouchInputState,
  WeaponId,
  WorldMapSnapshot,
} from './types/game';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  maxHealth: 100,
  armor: 50,
  cash: 500,
  wantedStars: 0,
  wantedCooldown: 0,
  weapon: 'pistol',
  ammo: { fist: 999, pistol: 72, smg: 150, shotgun: 32, rifle: 120, launcher: 6 },
  inVehicle: false,
  isAircraft: false,
  isBike: false,
  altitudeM: 0,
  vehicleName: '',
  vehicleHealth: 100,
  speedKmh: 0,
  district: 'Central Plaza',
  playerX: 0,
  playerZ: 21.5,
  playerYaw: 0,
  nearbyVehiclePrompt: null,
  nearbyResprayPrompt: false,
  nearbyShop: null,
  nearbySafeHouse: null,
  activeMission: null,
  completedMissions: [],
  respawnAtSafeHouse: false,
  blips: [],
  cameraMode: 'chase',
  timeOfDay: 'golden',
  radioStation: 'off',
  wasted: false,
  busted: false,
  isAiming: false,
  adsMode: 'ironsight',
  weaponWheelOpen: false,
  weaponWheelHighlight: null,
  controllerConnected: false,
  controllerName: null,
  controllerLayout: 'xbox',
  paused: true,
  customCharacterName: null,
  toast: null,
};

type ScreenMode = 'menu' | 'playing' | 'paused';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [layout, setLayout] = useState<CityLayout | null>(null);
  const [muted, setMuted] = useState(false);
  const [screenMode, setScreenMode] = useState<ScreenMode>('menu');
  const [hasStarted, setHasStarted] = useState(false);
  const [activeShop, setActiveShop] = useState<ShopLocation | null>(null);
  const [activeSafeHouse, setActiveSafeHouse] = useState<SafeHouseLocation | null>(null);
  const [pauseMapSnapshot, setPauseMapSnapshot] = useState<WorldMapSnapshot | null>(null);
  const [touchControlsEnabled, setTouchControlsEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0
    );
  });

  const screenModeRef = useRef<ScreenMode>('menu');
  const activeShopRef = useRef<ShopLocation | null>(null);
  const activeSafeHouseRef = useRef<SafeHouseLocation | null>(null);

  useEffect(() => {
    screenModeRef.current = screenMode;
  }, [screenMode]);

  useEffect(() => {
    activeShopRef.current = activeShop;
  }, [activeShop]);

  useEffect(() => {
    activeSafeHouseRef.current = activeSafeHouse;
  }, [activeSafeHouse]);

  useEffect(() => {
    const clearGpNav = () => document.body.classList.remove('gp-nav');
    window.addEventListener('mousedown', clearGpNav);
    return () => window.removeEventListener('mousedown', clearGpNav);
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const getVisibleUiButtons = (): HTMLButtonElement[] => {
      const rootSelector = '.fixed.z-30';
      const scopes = Array.from(document.querySelectorAll(rootSelector));
      const scope = scopes[scopes.length - 1] ?? document.body;
      return Array.from(scope.querySelectorAll('button:not(:disabled)')).filter((el): el is HTMLButtonElement => {
        if (!(el instanceof HTMLButtonElement)) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
    };

    const moveGamepadFocus = (dir: 'up' | 'down' | 'left' | 'right') => {
      const buttons = getVisibleUiButtons();
      if (buttons.length === 0) return;
      document.body.classList.add('gp-nav');
      const active = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null;
      if (!active || !buttons.includes(active)) {
        buttons[0].focus();
        buttons[0].scrollIntoView({ block: 'nearest' });
        return;
      }

      const cur = active.getBoundingClientRect();
      const cx = cur.left + cur.width / 2;
      const cy = cur.top + cur.height / 2;

      let best: HTMLButtonElement | null = null;
      let bestScore = Infinity;

      for (const btn of buttons) {
        if (btn === active) continue;
        const r = btn.getBoundingClientRect();
        const bx = r.left + r.width / 2;
        const by = r.top + r.height / 2;
        const dx = bx - cx;
        const dy = by - cy;

        const inDir =
          (dir === 'up' && dy < -8) ||
          (dir === 'down' && dy > 8) ||
          (dir === 'left' && dx < -8) ||
          (dir === 'right' && dx > 8);
        if (!inDir) continue;

        const primary = dir === 'up' || dir === 'down' ? Math.abs(dy) : Math.abs(dx);
        const cross = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
        const score = primary + cross * 2.2;
        if (score < bestScore) {
          bestScore = score;
          best = btn;
        }
      }

      if (!best) {
        const idx = buttons.indexOf(active);
        const delta = dir === 'up' || dir === 'left' ? -1 : 1;
        best = buttons[(idx + delta + buttons.length) % buttons.length];
      }
      best.focus();
      best.scrollIntoView({ block: 'nearest' });
    };

    const engine = new GameEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engine.setUiCallbacks({
      onPauseToggle: () => {
        if (activeShopRef.current) {
          setActiveShop(null);
          engine.setPaused(false, false);
          return;
        }
        if (activeSafeHouseRef.current) {
          setActiveSafeHouse(null);
          engine.setPaused(false, false);
          return;
        }
        if (screenModeRef.current === 'playing') {
          setPauseMapSnapshot(engine.getWorldMapSnapshot());
          setScreenMode('paused');
          engine.setPaused(true, false);
        } else if (screenModeRef.current === 'paused') {
          setScreenMode('playing');
          engine.setPaused(false, false);
        }
      },
      onShopOpen: (shop) => {
        setActiveShop(shop);
        engine.setPaused(true, false);
      },
      onSafeHouseOpen: (safeHouse) => {
        setActiveSafeHouse(safeHouse);
        engine.setPaused(true, false);
      },
      onGamepadUiAction: (action) => {
        if (action === 'start') {
          if (screenModeRef.current === 'menu') {
            soundEngine.unlock();
            setHasStarted(true);
            setScreenMode('playing');
            engine.setPaused(false, false);
          }
          return;
        }
        if (action === 'back') {
          if (activeShopRef.current) {
            setActiveShop(null);
            engine.setPaused(false, false);
          } else if (activeSafeHouseRef.current) {
            setActiveSafeHouse(null);
            engine.setPaused(false, false);
          } else if (screenModeRef.current === 'paused') {
            setScreenMode('playing');
            engine.setPaused(false, false);
          }
          return;
        }
        if (action === 'confirm') {
          const buttons = getVisibleUiButtons();
          const active =
            document.activeElement instanceof HTMLButtonElement &&
            buttons.includes(document.activeElement)
              ? document.activeElement
              : buttons[0];
          if (active) {
            active.click();
          }
          return;
        }
        if (action === 'nav_up') moveGamepadFocus('up');
        else if (action === 'nav_down') moveGamepadFocus('down');
        else if (action === 'nav_left') moveGamepadFocus('left');
        else if (action === 'nav_right') moveGamepadFocus('right');
      },
    });
    engine.setPaused(true, true);
    engineRef.current = engine;
    setLayout(engine.getCityLayout());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handlePlayFromMenu = useCallback(() => {
    soundEngine.unlock();
    setHasStarted(true);
    setScreenMode('playing');
    engineRef.current?.setPaused(false, false);
  }, []);

  const handleRestartSession = useCallback(() => {
    soundEngine.unlock();
    setHasStarted(true);
    setActiveShop(null);
    setActiveSafeHouse(null);
    engineRef.current?.restartSession();
    setScreenMode('playing');
    engineRef.current?.setPaused(false, false);
  }, []);

  const handlePauseGame = useCallback(() => {
    if (screenModeRef.current !== 'playing') return;
    if (engineRef.current) {
      setPauseMapSnapshot(engineRef.current.getWorldMapSnapshot());
    }
    setScreenMode('paused');
    engineRef.current?.setPaused(true, false);
  }, []);

  const handleResumeGame = useCallback(() => {
    setScreenMode('playing');
    engineRef.current?.setPaused(false, false);
  }, []);

  const handleReturnMainMenu = useCallback(() => {
    setActiveShop(null);
    setActiveSafeHouse(null);
    setScreenMode('menu');
    engineRef.current?.setPaused(true, true);
  }, []);

  const handleOpenShop = useCallback((shop: ShopLocation) => {
    setActiveShop(shop);
    engineRef.current?.setPaused(true, false);
  }, []);

  const handleCloseShop = useCallback(() => {
    setActiveShop(null);
    engineRef.current?.setPaused(false, false);
  }, []);

  const handleBuyShopItem = useCallback((itemId: string) => {
    if (!engineRef.current) return { ok: false, message: 'Engine unavailable' };
    return engineRef.current.buyShopItem(itemId);
  }, []);

  const handleOpenSafeHouse = useCallback((sh: SafeHouseLocation) => {
    setActiveSafeHouse(sh);
    engineRef.current?.setPaused(true, false);
  }, []);

  const handleCloseSafeHouse = useCallback(() => {
    setActiveSafeHouse(null);
    engineRef.current?.setPaused(false, false);
  }, []);

  const handleRestAndSave = useCallback((tod?: TimeOfDay) => {
    if (!engineRef.current) return { ok: false, message: 'Engine unavailable' };
    return engineRef.current.restAtSafeHouse(tod);
  }, []);

  const handleResupplySafeHouse = useCallback(() => {
    if (!engineRef.current) return { ok: false, message: 'Engine unavailable' };
    return engineRef.current.resupplyAtSafeHouse();
  }, []);

  const handleSpawnGarageCar = useCallback(
    (kind: 'supercar' | 'sports' | 'muscle' | 'suv' | 'moto') => {
      if (!engineRef.current) return { ok: false, message: 'Engine unavailable' };
      return engineRef.current.spawnGarageVehicle(kind);
    },
    []
  );

  const handleToggleRespawnHome = useCallback((enabled: boolean) => {
    engineRef.current?.setRespawnAtSafeHouse(enabled);
  }, []);

  const handleStartMission = useCallback((id: string) => {
    engineRef.current?.startMission(id);
  }, []);

  const handleAbandonMission = useCallback(() => {
    engineRef.current?.abandonMission();
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  }, [muted]);

  const handleEquipWeapon = useCallback((w: WeaponId) => {
    engineRef.current?.equipWeapon(w);
  }, []);

  const handleOpenWeaponWheel = useCallback(() => {
    engineRef.current?.setWeaponWheelOpen(!hud.weaponWheelOpen);
  }, [hud.weaponWheelOpen]);

  const handleCloseWeaponWheel = useCallback(() => {
    engineRef.current?.setWeaponWheelOpen(false);
  }, []);

  const handleLoadMixamoFile = useCallback((file: File) => {
    void engineRef.current?.loadCustomMixamoCharacter(file);
  }, []);

  const handleResetMixamo = useCallback(() => {
    engineRef.current?.resetToDefaultMixamoCharacter();
  }, []);

  const handleCameraMode = useCallback((mode: CameraMode) => {
    engineRef.current?.setCameraMode(mode);
  }, []);

  const handleToggleAdsMode = useCallback(() => {
    engineRef.current?.toggleAdsMode();
  }, []);

  const handleTimeOfDay = useCallback((tod: TimeOfDay) => {
    engineRef.current?.setTimeOfDay(tod);
  }, []);

  const handleRadioChange = useCallback((station: RadioStation) => {
    engineRef.current?.setRadioStation(station);
  }, []);

  const handleRespawn = useCallback(() => {
    engineRef.current?.respawnPlayer();
  }, []);

  const handleToggleTouchControls = useCallback(() => {
    setTouchControlsEnabled((prev) => !prev);
  }, []);

  const handleTouchInput = useCallback((partial: Partial<TouchInputState>) => {
    engineRef.current?.setTouchInput(partial);
  }, []);

  const handleTouchLook = useCallback((dx: number, dy: number) => {
    engineRef.current?.orbitCameraFromTouch(dx, dy);
  }, []);

  const handleTouchJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleVehicleInteract = useCallback(() => {
    engineRef.current?.triggerInteract();
  }, []);

  const handleTouchHorn = useCallback(() => {
    engineRef.current?.triggerHorn();
  }, []);

  const handleCycleWeapon = useCallback((dir: 1 | -1) => {
    engineRef.current?.cycleWeapon(dir);
  }, []);

  const handleCycleCamera = useCallback(() => {
    const modes: CameraMode[] = ['chase', 'hood', 'topdown'];
    const next = modes[(modes.indexOf(hud.cameraMode) + 1) % modes.length];
    engineRef.current?.setCameraMode(next);
  }, [hud.cameraMode]);

  const handleCycleRadio = useCallback(() => {
    const stations: RadioStation[] = ['off', 'synthwave', 'westcoast'];
    const next = stations[(stations.indexOf(hud.radioStation) + 1) % stations.length];
    engineRef.current?.setRadioStation(next);
  }, [hud.radioStation]);

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-zinc-950">
      <OfflineIndicator />
      {/* Isolated WebGL viewport mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Phone / Touch Virtual Controls Overlay */}
      <TouchControls
        visible={
          touchControlsEnabled &&
          screenMode === 'playing' &&
          !activeShop &&
          !activeSafeHouse &&
          !hud.weaponWheelOpen &&
          !hud.wasted &&
          !hud.busted
        }
        hud={hud}
        onTouchInput={handleTouchInput}
        onTouchLook={handleTouchLook}
        onJump={handleTouchJump}
        onInteract={handleVehicleInteract}
        onHorn={handleTouchHorn}
        onOpenWeaponWheel={handleOpenWeaponWheel}
        onCycleWeapon={handleCycleWeapon}
        onCycleCamera={handleCycleCamera}
        onCycleRadio={handleCycleRadio}
      />

      {/* GTA HUD overlay (hidden while Main Menu showcases the live 3D skyline) */}
      {screenMode !== 'menu' && (
        <GameHUD
          hud={hud}
          layout={layout}
          muted={muted}
          touchControlsEnabled={touchControlsEnabled}
          onToggleTouchControls={handleToggleTouchControls}
          onToggleMute={handleToggleMute}
          onPause={handlePauseGame}
          onOpenShop={handleOpenShop}
          onOpenSafeHouse={handleOpenSafeHouse}
          onVehicleInteract={handleVehicleInteract}
          onAbandonMission={handleAbandonMission}
          onOpenWeaponWheel={handleOpenWeaponWheel}
          onLoadMixamoFile={handleLoadMixamoFile}
          onResetMixamo={handleResetMixamo}
          onCameraMode={handleCameraMode}
          onToggleAdsMode={handleToggleAdsMode}
          onTimeOfDay={handleTimeOfDay}
          onRadioChange={handleRadioChange}
          onRespawn={handleRespawn}
        />
      )}

      {/* Main Menu */}
      {screenMode === 'menu' && (
        <MainMenu
          hasStarted={hasStarted}
          timeOfDay={hud.timeOfDay}
          muted={muted}
          touchControlsEnabled={touchControlsEnabled}
          controllerConnected={hud.controllerConnected}
          controllerName={hud.controllerName}
          onPlay={handlePlayFromMenu}
          onRestart={handleRestartSession}
          onTimeOfDay={handleTimeOfDay}
          onToggleMute={handleToggleMute}
          onToggleTouchControls={handleToggleTouchControls}
        />
      )}

      {/* Pause Menu */}
      {screenMode === 'paused' && !activeShop && !activeSafeHouse && (
        <PauseMenu
          layout={layout}
          worldMap={pauseMapSnapshot}
          timeOfDay={hud.timeOfDay}
          adsMode={hud.adsMode}
          muted={muted}
          controllerConnected={hud.controllerConnected}
          controllerName={hud.controllerName}
          touchControlsEnabled={touchControlsEnabled}
          onToggleTouchControls={handleToggleTouchControls}
          onResume={handleResumeGame}
          onRestart={handleRestartSession}
          onMainMenu={handleReturnMainMenu}
          onTimeOfDay={handleTimeOfDay}
          onToggleAdsMode={handleToggleAdsMode}
          onToggleMute={handleToggleMute}
          onStartMission={(missionId) => {
            handleStartMission(missionId);
            handleResumeGame();
          }}
        />
      )}

      {/* Interactive Shops (Ammu-Nation & 24/7 Marts) */}
      <ShopModal
        shop={activeShop}
        cash={hud.cash}
        health={hud.health}
        maxHealth={hud.maxHealth}
        armor={hud.armor}
        onBuy={handleBuyShopItem}
        onClose={handleCloseShop}
      />

      {/* Ocean View Safe House Modal (Rest/Save, Garage, Mission Dispatch Board) */}
      <SafeHouseModal
        safeHouse={activeSafeHouse}
        layout={layout}
        cash={hud.cash}
        health={hud.health}
        maxHealth={hud.maxHealth}
        armor={hud.armor}
        timeOfDay={hud.timeOfDay}
        respawnAtSafeHouse={hud.respawnAtSafeHouse}
        activeMission={hud.activeMission}
        completedMissions={hud.completedMissions}
        onRestAndSave={handleRestAndSave}
        onResupply={handleResupplySafeHouse}
        onSpawnGarageCar={handleSpawnGarageCar}
        onToggleRespawnHome={handleToggleRespawnHome}
        onStartMission={handleStartMission}
        onAbandonMission={handleAbandonMission}
        onClose={handleCloseSafeHouse}
      />

      {/* GTA V-Style Radial Weapon Wheel */}
      <WeaponWheel
        open={
          screenMode === 'playing' &&
          !activeShop &&
          !activeSafeHouse &&
          hud.weaponWheelOpen &&
          !hud.wasted &&
          !hud.busted
        }
        equipped={hud.weapon}
        ammo={hud.ammo}
        controllerHighlight={hud.weaponWheelHighlight}
        controllerConnected={hud.controllerConnected}
        onSelect={handleEquipWeapon}
        onClose={handleCloseWeaponWheel}
      />

    </main>
  );
}
