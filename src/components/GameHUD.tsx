import {
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Gamepad2,
  Pause,
  Radio,
  RotateCcw,
  Smartphone,
  Star,
  Sun,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  CameraMode,
  CityLayout,
  HudSnapshot,
  RadioStation,
  SafeHouseLocation,
  ShopLocation,
  TimeOfDay,
  WEAPONS,
} from '../types/game';
import { RadarMinimap } from './RadarMinimap';

interface GameHUDProps {
  hud: HudSnapshot;
  layout: CityLayout | null;
  muted: boolean;
  touchControlsEnabled: boolean;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenShop: (shop: ShopLocation) => void;
  onOpenSafeHouse: (safeHouse: SafeHouseLocation) => void;
  onVehicleInteract: () => void;
  onAbandonMission: () => void;
  onOpenWeaponWheel: () => void;
  onLoadMixamoFile: (file: File) => void;
  onResetMixamo: () => void;
  onCameraMode: (mode: CameraMode) => void;
  onToggleAdsMode: () => void;
  onTimeOfDay: (tod: TimeOfDay) => void;
  onRadioChange: (station: RadioStation) => void;
  onRespawn: () => void;
}

export function GameHUD({
  hud,
  layout,
  muted,
  touchControlsEnabled,
  onToggleTouchControls,
  onToggleMute,
  onPause,
  onOpenShop,
  onOpenSafeHouse,
  onVehicleInteract,
  onAbandonMission,
  onOpenWeaponWheel,
  onLoadMixamoFile,
  onResetMixamo,
  onCameraMode,
  onToggleAdsMode,
  onTimeOfDay,
  onRadioChange,
  onRespawn,
}: GameHUDProps) {
  const [dockCollapsed, setDockCollapsed] = useState(
    () => touchControlsEnabled || (typeof window !== 'undefined' && window.innerWidth < 768)
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentWeapon = WEAPONS[hud.weapon];

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-5"
      style={{
        paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
        paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
      }}
    >
      {(hud.wasted || hud.busted) && (
        <div
          className="fixed inset-0 pointer-events-none bg-gradient-to-b from-rose-950/35 via-transparent to-zinc-950/60"
          aria-hidden="true"
        />
      )}
      {/* TOP BAR: Title/District Left · GTA Stats & Wanted Right */}
      <div className="flex items-start justify-between gap-2 sm:gap-6">
        {/* Top-Left Brand + Pause Action + Mobile Minimap + Active Mission Card */}
        <div className="flex flex-col gap-2 sm:gap-3 max-w-[58vw] sm:max-w-sm">
          <div className="pointer-events-auto bg-zinc-950/90 border border-zinc-800 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg flex items-center gap-2 sm:gap-3">
            <span className="font-display text-xs sm:text-base font-bold tracking-wider text-amber-400 whitespace-nowrap shrink-0">
              NICHOLAS CAGES CITY
            </span>
            <span className="hidden sm:inline text-zinc-600" aria-hidden="true">·</span>
            <span className="hidden sm:inline text-xs font-medium text-zinc-200 whitespace-nowrap truncate">
              {hud.district}
            </span>
            <button
              onClick={onPause}
              title="Pause Game (Esc or P)"
              className="ml-auto sm:ml-1 flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Pause className="w-3 h-3" />
              <span>Pause</span>
            </button>
          </div>

          {touchControlsEnabled && (
            <RadarMinimap
              layout={layout}
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerYaw={hud.playerYaw}
              blips={hud.blips}
              wantedStars={hud.wantedStars}
              health={hud.health}
              maxHealth={hud.maxHealth}
              armor={hud.armor}
              inVehicle={hud.inVehicle}
              vehicleHealth={hud.vehicleHealth}
              compact
            />
          )}

          {hud.activeMission && (
            <div className="pointer-events-auto bg-zinc-950/90 border border-amber-500/40 px-3 py-2 sm:px-4 sm:py-3 rounded-lg flex flex-col gap-0.5 sm:gap-1">
              <div className="flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-display text-xs sm:text-sm font-bold text-amber-400">
                  {hud.activeMission.title}
                </span>
                <span className="font-mono-tabular text-xs font-semibold text-zinc-100">
                  {Math.max(0, Math.ceil(hud.activeMission.timeLeft))}s
                </span>
              </div>
              <p className="text-xs text-zinc-300 leading-snug">{hud.activeMission.objective}</p>
              <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 pt-0.5">
                <div className="flex items-center gap-2">
                  <span>Reward: ${hud.activeMission.reward}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Stage {hud.activeMission.stage}/{hud.activeMission.totalStages}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-amber-300">
                    {Math.round(
                      Math.hypot(
                        hud.activeMission.targetX - hud.playerX,
                        hud.activeMission.targetZ - hud.playerZ
                      )
                    )}
                    m
                  </span>
                </div>
                <button
                  onClick={onAbandonMission}
                  className="text-[11px] text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  Abandon
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right Classic GTA Wanted Stars, Cash & Weapon/Vehicle */}
        <div className="bg-zinc-950/90 border border-zinc-800 px-2.5 sm:px-4 py-2 sm:py-3 rounded-lg flex flex-col items-end gap-1.5 sm:gap-2 min-w-[144px] sm:min-w-[215px]">
          {/* Wanted Stars */}
          <div className="flex items-center gap-1 sm:gap-1.5" aria-label={`Wanted level ${hud.wantedStars} of 5`}>
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= hud.wantedStars;
              return (
                <Star
                  key={star}
                  className={`w-4 h-4 sm:w-5 sm:h-5 ${
                    active ? 'fill-amber-400 text-amber-400' : 'text-zinc-700'
                  }`}
                />
              );
            })}
          </div>

          {/* Cash */}
          <div className="font-mono-tabular text-lg sm:text-2xl font-bold tracking-tight text-emerald-400 leading-none">
            ${hud.cash.toString().padStart(6, '0')}
          </div>

          {/* Weapon / Vehicle Status */}
          <div className="w-full pt-1 border-t border-zinc-800 flex items-center justify-between gap-2 sm:gap-3 text-[11px] sm:text-xs">
            {hud.inVehicle ? (
              <>
                <span className="font-semibold text-zinc-200 truncate max-w-[85px] sm:max-w-none">{hud.vehicleName}</span>
                <span className="font-mono-tabular font-bold text-amber-400 whitespace-nowrap">
                  {hud.isAircraft ? `ALT ${hud.altitudeM}m · ` : ''}
                  {hud.speedKmh} KM/H
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-zinc-200 truncate max-w-[90px] sm:max-w-none">{currentWeapon.name}</span>
                <span className="font-mono-tabular text-zinc-400 whitespace-nowrap">
                  {hud.weapon === 'fist' ? 'Melee' : `${hud.ammo[hud.weapon]} rds`}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* CENTER OVERLAYS: Crosshair, Prompts, Toast, or Wasted Screen */}
      <div className="relative flex-1 flex flex-col items-center justify-center pointer-events-none">
        {/* Reticle when on foot (subtle center pip in Iron-Sight ADS; amber crosshair in Shoulder Aim) */}
        {!hud.inVehicle && !hud.wasted && !hud.busted && (
          hud.isAiming && hud.adsMode === 'ironsight' && hud.weapon !== 'fist' ? (
            <div className="relative flex items-center justify-center">
              <div
                className={`w-1 h-1 rounded-full ${
                  hud.weapon === 'rifle' || hud.weapon === 'shotgun'
                    ? 'bg-rose-400 shadow-[0_0_6px_rgba(248,113,113,0.9)]'
                    : 'bg-emerald-400 shadow-[0_0_6px_rgba(74,222,128,0.9)]'
                }`}
              />
            </div>
          ) : (
            <div
              className={`relative flex items-center justify-center transition-transform duration-150 ${
                hud.isAiming ? 'w-6 h-6 scale-90 opacity-95' : 'w-4 h-4 scale-100 opacity-70'
              }`}
            >
              <div
                className={`w-1 h-1 rounded-full ${
                  hud.isAiming ? 'bg-amber-400' : 'bg-white'
                }`}
              />
              <div
                className={`absolute inset-0 border rounded-full ${
                  hud.isAiming ? 'border-amber-400/80' : 'border-white/40'
                }`}
              />
              {hud.isAiming && (
                <>
                  <div className="absolute -top-1.5 w-0.5 h-1.5 bg-amber-400/80" />
                  <div className="absolute -bottom-1.5 w-0.5 h-1.5 bg-amber-400/80" />
                  <div className="absolute -left-1.5 h-0.5 w-1.5 bg-amber-400/80" />
                  <div className="absolute -right-1.5 h-0.5 w-1.5 bg-amber-400/80" />
                </>
              )}
            </div>
          )
        )}

        {/* Contextual interaction prompt */}
        {(hud.nearbyShop || hud.nearbySafeHouse || hud.nearbyVehiclePrompt || hud.nearbyResprayPrompt) &&
          !hud.wasted && (
            <div className="mt-16 sm:mt-24 pointer-events-auto">
              {hud.nearbyShop ? (
                <button
                  onClick={() => onOpenShop(hud.nearbyShop!)}
                  className="px-3.5 sm:px-4 py-2 bg-zinc-950/92 hover:bg-zinc-900 border border-emerald-500/60 rounded-lg text-xs font-semibold text-emerald-300 shadow-lg cursor-pointer transition-colors"
                >
                  {touchControlsEnabled
                    ? `Tap to Enter ${hud.nearbyShop.name}`
                    : `Press ${hud.controllerConnected ? (hud.controllerLayout === 'playstation' ? '△ / ' : 'Y / ') : ''}E or F — Enter ${hud.nearbyShop.name}`}
                </button>
              ) : hud.nearbySafeHouse ? (
                <button
                  onClick={() => onOpenSafeHouse(hud.nearbySafeHouse!)}
                  className="px-3.5 sm:px-4 py-2 bg-zinc-950/92 hover:bg-zinc-900 border border-sky-500/60 rounded-lg text-xs font-semibold text-sky-300 shadow-lg cursor-pointer transition-colors"
                >
                  {touchControlsEnabled
                    ? `Tap to Enter ${hud.nearbySafeHouse.name}`
                    : `Press ${hud.controllerConnected ? (hud.controllerLayout === 'playstation' ? '△ / ' : 'Y / ') : ''}E or F — Enter ${hud.nearbySafeHouse.name}`}
                </button>
              ) : (
                <button
                  onClick={onVehicleInteract}
                  className="px-3.5 sm:px-4 py-2 bg-zinc-950/92 hover:bg-zinc-900 border border-zinc-700 rounded-lg text-xs font-semibold text-amber-300 shadow-lg cursor-pointer transition-colors"
                >
                  {hud.nearbyResprayPrompt
                    ? `Pay 'n' Spray Ready ($200) — ${
                        touchControlsEnabled
                          ? 'Tap to Respray & Clear Wanted'
                          : `Press ${hud.controllerConnected ? (hud.controllerLayout === 'playstation' ? '△ / ' : 'Y / ') : ''}F to Respray & Clear Wanted`
                      }`
                    : touchControlsEnabled
                    ? hud.nearbyVehiclePrompt?.replace('Press F to ', 'Tap to ')
                    : hud.nearbyVehiclePrompt}
                </button>
              )}
            </div>
          )}

        {/* Toast feed */}
        {hud.toast && !hud.wasted && (
          <div className="absolute bottom-6 px-4 py-2 bg-zinc-950/92 border border-zinc-800 rounded-lg text-xs font-medium text-zinc-100">
            {hud.toast}
          </div>
        )}

        {/* Wasted / Busted Banner placed cleanly below the fallen character */}
        {(hud.wasted || hud.busted) && (
          <div className="pointer-events-auto mt-56 bg-zinc-950/88 border-y border-rose-500/60 px-12 py-4 flex flex-col items-center gap-2 shadow-2xl">
            <h2 className="font-display text-5xl font-bold tracking-[0.22em] text-rose-500 drop-shadow-[0_2px_12px_rgba(244,63,94,0.55)]">
              {hud.busted ? 'BUSTED' : 'WASTED'}
            </h2>
            <div className="flex items-center gap-4">
              <p className="text-xs text-zinc-200">
                {hud.respawnAtSafeHouse
                  ? 'Respawning at Ocean View Safe House'
                  : 'Respawning at Nicholas Cages General (-$100)'}
              </p>
              <button
                onClick={onRespawn}
                className="px-3.5 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-md transition-colors cursor-pointer"
              >
                Respawn Now
              </button>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM ROW: Box Minimap + Health Bar Left · Collapsible Control Dock Center · Controls Cheat Sheet Right */}
      <div className="flex items-end justify-between gap-4">
        {!touchControlsEnabled ? (
          <RadarMinimap
            layout={layout}
            playerX={hud.playerX}
            playerZ={hud.playerZ}
            playerYaw={hud.playerYaw}
            blips={hud.blips}
            wantedStars={hud.wantedStars}
            health={hud.health}
            maxHealth={hud.maxHealth}
            armor={hud.armor}
            inVehicle={hud.inVehicle}
            vehicleHealth={hud.vehicleHealth}
          />
        ) : (
          <div />
        )}

        {/* Bottom-Center Collapsible Control Dock */}
        <div className="pointer-events-auto mx-auto flex flex-col items-center z-30">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-zinc-950/92 border border-b-0 border-zinc-800 text-zinc-300 hover:text-zinc-100 rounded-t-lg transition-colors cursor-pointer"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {dockCollapsed ? 'Show Controls' : 'Hide Dock'}
          </button>

          {!dockCollapsed && (
            <div className="bg-zinc-950/92 border border-zinc-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-center gap-2.5 shadow-xl">
              {/* Weapon Wheel Trigger */}
              <button
                onClick={onOpenWeaponWheel}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  hud.weaponWheelOpen
                    ? 'bg-amber-500 border-amber-400 text-zinc-950'
                    : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-100'
                }`}
              >
                <Crosshair className={`w-3.5 h-3.5 ${hud.weaponWheelOpen ? 'text-zinc-950' : 'text-amber-400'}`} />
                <span>{currentWeapon.name} (Tab)</span>
              </button>

              {/* Mixamo Character GLB / FBX Importer */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf,.fbx"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onLoadMixamoFile(file);
                  e.target.value = '';
                }}
              />
              <div className="flex items-center gap-1">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  title="Import your own rigged character exported from Mixamo (.glb / .fbx)"
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>{hud.customCharacterName ? hud.customCharacterName : 'Mixamo GLB/FBX'}</span>
                </button>
                {hud.customCharacterName && (
                  <button
                    onClick={onResetMixamo}
                    title="Restore built-in Mixamo rig"
                    aria-label="Restore built-in Mixamo rig"
                    className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* ADS Sight Mode */}
              <button
                onClick={onToggleAdsMode}
                title="Toggle Aim Down Sights view (V)"
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
                <span>{hud.adsMode === 'ironsight' ? 'ADS: Iron Sight' : 'ADS: Shoulder'}</span>
              </button>

              {/* Camera Mode */}
              <button
                onClick={() => {
                  const modes: CameraMode[] = ['chase', 'hood', 'topdown'];
                  onCameraMode(modes[(modes.indexOf(hud.cameraMode) + 1) % modes.length]);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-sky-400" />
                <span>
                  {hud.cameraMode === 'chase'
                    ? 'Chase Cam'
                    : hud.cameraMode === 'hood'
                    ? 'Hood Cam'
                    : 'Top-Down'}
                </span>
              </button>

              {/* Time of Day */}
              <button
                onClick={() => {
                  const tods: TimeOfDay[] = ['golden', 'noon', 'night'];
                  onTimeOfDay(tods[(tods.indexOf(hud.timeOfDay) + 1) % tods.length]);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {hud.timeOfDay === 'golden'
                    ? 'Sunset'
                    : hud.timeOfDay === 'noon'
                    ? 'Noon'
                    : 'Night'}
                </span>
              </button>

              {/* Radio */}
              <button
                onClick={() => {
                  const stations: RadioStation[] = ['off', 'synthwave', 'westcoast'];
                  onRadioChange(stations[(stations.indexOf(hud.radioStation) + 1) % stations.length]);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {hud.radioStation === 'off'
                    ? 'Radio: Off'
                    : hud.radioStation === 'synthwave'
                    ? 'Flash FM'
                    : 'West Coast FM'}
                </span>
              </button>

              {/* Audio Mute */}
              <button
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {/* Reset */}
              <button
                onClick={onRespawn}
                title="Reset player to Central Plaza"
                className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {/* Touch Controls Toggle */}
              <button
                onClick={onToggleTouchControls}
                title="Toggle on-screen Phone / Touch Controls"
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  touchControlsEnabled
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{touchControlsEnabled ? 'Touch UI: On' : 'Touch UI: Off'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom-Right Compact Keybind Legend */}
        <div
          className={`${
            touchControlsEnabled ? 'hidden' : 'hidden lg:flex'
          } flex-col items-end gap-1 bg-zinc-950/88 border border-zinc-800 px-3.5 py-2.5 rounded-lg text-[11px] text-zinc-400`}
        >
          <div className="flex items-center gap-1.5 text-zinc-200 font-semibold">
            {hud.controllerConnected && <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />}
            <span>
              {hud.isAircraft
                ? hud.controllerConnected
                  ? 'Flight Controls (Controller)'
                  : 'Flight Controls'
                : hud.inVehicle
                ? hud.controllerConnected
                  ? 'Driving (Controller)'
                  : 'Driving Controls'
                : hud.controllerConnected
                ? `Controls · ${hud.controllerName ?? 'Controller'}`
                : 'Controls'}
            </span>
          </div>
          {hud.controllerConnected ? (
            hud.isAircraft ? (
              <>
                <div>RT / LT: Throttle or Heli Lift · L-Stick: Bank, Yaw &amp; Pitch</div>
                <div>A / B (✕/◯): Climb &amp; Dive · LB / RB: Rudder</div>
                <div>Y / △: Bail Out (Parachute) · View: Camera</div>
                <div>Start: City Map &amp; Pause · D-Up: Radio</div>
              </>
            ) : hud.inVehicle ? (
              <>
                <div>RT / LT: Gas &amp; Brake/Reverse · L-Stick: Steer</div>
                <div>RB / A: Handbrake Drift · X / L3: Horn</div>
                <div>Y / △: Exit / Pay &apos;n&apos; Spray · R-Stick: Look</div>
                <div>Start: City Map &amp; Pause · D-Up: Radio · View: Cam</div>
              </>
            ) : (
              <>
                <div>L-Stick: Move · X / L3: Sprint · A: Jump</div>
                <div>LT: Aim · RT: Fire · R3: Sight Mode</div>
                <div>Hold LB: Weapon Wheel · D-Pad L/R: Swap Gun</div>
                <div>Y / △: Enter Car, Plane or Shop · Start: Pause</div>
              </>
            )
          ) : hud.isAircraft ? (
            <>
              <div>W / S: Throttle Up &amp; Down · A / D: Bank &amp; Yaw</div>
              <div>Space: Climb / VTOL Lift · Shift: Descend / Dive</div>
              <div>F: Bail Out (Parachute) / Exit · C: Camera View</div>
              <div>Esc / P: City Map &amp; Pause · R: Radio</div>
            </>
          ) : (
            <>
              <div>WASD: Move / Drive · Drag Mouse: Look</div>
              <div>Right-Click / Q: ADS · V: Sight Mode · Click / J: Fire</div>
              <div>E / F: Enter Car, Plane or Shop · Space: Jump / Drift</div>
              <div>Tab: Weapon Wheel · Esc / P: Pause · C: Cam</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
