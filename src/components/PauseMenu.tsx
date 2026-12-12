import {
  Crosshair,
  Gamepad2,
  Home,
  MapPin,
  Play,
  RotateCcw,
  Smartphone,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { AdsMode, CityLayout, TimeOfDay, WorldMapSnapshot } from '../types/game';
import { MapLayerFilter, PauseCityMap, SelectedMapFeature } from './PauseCityMap';
import { PWAInstallButton } from './PWAInstallButton';

interface PauseMenuProps {
  layout: CityLayout | null;
  worldMap: WorldMapSnapshot | null;
  timeOfDay: TimeOfDay;
  adsMode: AdsMode;
  muted: boolean;
  controllerConnected: boolean;
  controllerName: string | null;
  touchControlsEnabled: boolean;
  onToggleTouchControls: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onTimeOfDay: (tod: TimeOfDay) => void;
  onToggleAdsMode: () => void;
  onToggleMute: () => void;
  onStartMission: (missionId: string) => void;
}

export function PauseMenu({
  layout,
  worldMap,
  timeOfDay,
  adsMode,
  muted,
  controllerConnected,
  controllerName,
  touchControlsEnabled,
  onToggleTouchControls,
  onResume,
  onRestart,
  onMainMenu,
  onTimeOfDay,
  onToggleAdsMode,
  onToggleMute,
  onStartMission,
}: PauseMenuProps) {
  const [mapFilter, setMapFilter] = useState<MapLayerFilter>('all');
  const [focusCoords, setFocusCoords] = useState<{
    x: number;
    z: number;
    zoom?: number;
    nonce: number;
  } | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<SelectedMapFeature | null>(null);

  const focusOn = (
    feature: SelectedMapFeature,
    targetFilter?: MapLayerFilter,
    zoomLevel = 2.0
  ) => {
    if (targetFilter) setMapFilter(targetFilter);
    setSelectedFeature(feature);
    setFocusCoords((prev) => ({
      x: feature.x,
      z: feature.z,
      zoom: zoomLevel,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  };

  const pickupCount = worldMap?.pickups.length ?? 0;
  const policeCount =
    (worldMap?.vehicles.filter((v) => v.occupiedBy === 'police').length ?? 0) +
    (worldMap?.pedestrians.filter((p) => p.isPolice).length ?? 0);
  const aircraftCount = worldMap?.vehicles.filter((v) => v.isAircraft).length ?? 0;
  const civilianVehCount =
    worldMap?.vehicles.filter((v) => !v.isAircraft && (v.occupiedBy === 'none' || v.occupiedBy === 'npc')).length ?? 0;
  const pedestrianCount = worldMap?.pedestrians.filter((p) => !p.isPolice).length ?? 0;

  const directoryItems: Array<{
    key: string;
    code: string;
    colorClass: string;
    filter: MapLayerFilter;
    feature: SelectedMapFeature;
  }> = layout
    ? [
        {
          key: 'safehouse',
          code: 'H',
          colorClass: 'bg-sky-600 text-white',
          filter: 'landmarks',
          feature: {
            id: 'safehouse',
            title: layout.safeHouse.name,
            category: 'Safe House',
            detail: 'Rest & save game, clear Wanted Stars, garage vehicle delivery, contract board',
            x: layout.safeHouse.entryX,
            z: layout.safeHouse.entryZ,
          },
        },
        {
          key: 'precinct',
          code: 'P',
          colorClass: 'bg-blue-700 text-white',
          filter: 'landmarks',
          feature: {
            id: 'precinct',
            title: 'NCCPD Police Precinct',
            category: 'Law Enforcement',
            detail: 'Nicholas Cages City Police headquarters & patrol cruisers',
            x: layout.policeStationPos.x,
            z: layout.policeStationPos.z,
          },
        },
        {
          key: 'respray',
          code: 'S',
          colorClass: 'bg-amber-600 text-white',
          filter: 'landmarks',
          feature: {
            id: 'respray',
            title: "Pay 'n' Spray Garage",
            category: 'Auto Shop',
            detail: 'Repaint car & clear Wanted Stars ($200)',
            x: layout.resprayPos.x,
            z: layout.resprayPos.z,
          },
        },
        ...layout.shops.map((s) => ({
          key: `shop-${s.id}`,
          code: s.kind === 'gunshop' ? 'G' : s.kind === 'cafe' ? 'C' : '+',
          colorClass:
            s.kind === 'gunshop'
              ? 'bg-red-600 text-white'
              : s.kind === 'cafe'
                ? 'bg-amber-700 text-amber-100'
                : 'bg-emerald-600 text-white',
          filter: 'landmarks' as MapLayerFilter,
          feature: {
            id: `shop-${s.id}`,
            title: s.name,
            category:
              s.kind === 'gunshop'
                ? 'Firearms & Armor'
                : s.kind === 'cafe'
                  ? 'Cafe & Patio'
                  : '24/7 Diner & Medkits',
            detail: s.subtitle,
            x: s.entryX,
            z: s.entryZ,
          },
        })),
        {
          key: 'plaza',
          code: 'C',
          colorClass: 'bg-emerald-800 text-emerald-200',
          filter: 'landmarks',
          feature: {
            id: 'central-plaza',
            title: 'Central Plaza Park',
            category: 'Landmark',
            detail: 'Central fountain square & landscaped park',
            x: 0,
            z: 0,
          },
        },
        {
          key: 'beach',
          code: 'B',
          colorClass: 'bg-amber-800 text-amber-100',
          filter: 'landmarks',
          feature: {
            id: 'east-beach',
            title: 'East Beach Dunes',
            category: 'Coastal Zone',
            detail: 'Ocean boardwalk, sculpted dunes & coastal cliffs',
            x: 245,
            z: 0,
          },
        },
        ...(layout.airportBounds
          ? [
              {
                key: 'airport',
                code: '✈',
                colorClass: 'bg-teal-700 text-white',
                filter: 'landmarks' as MapLayerFilter,
                feature: {
                  id: 'airport-terminal',
                  title: 'Nicholas Cages Intl Airport',
                  category: 'Runway 09L/27R',
                  detail: 'Flyable F-16 Fighter, Executive Jet, Cessna 172 & Hangars',
                  x: -60,
                  z: 256,
                },
              },
              {
                key: 'helipad',
                code: 'H',
                colorClass: 'bg-cyan-700 text-white',
                filter: 'landmarks' as MapLayerFilter,
                feature: {
                  id: 'airport-helipad',
                  title: 'NCIA Helipad',
                  category: 'Helicopter Pad',
                  detail: 'Maverick Chopper VTOL landing pad & apron',
                  x: layout.airportBounds.helipadX,
                  z: layout.airportBounds.helipadZ,
                },
              },
            ]
          : []),
      ]
    : [];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/82 p-2.5 sm:p-4">
      <div className="w-full max-w-5xl bg-zinc-950 border border-zinc-800 rounded-xl p-4 sm:p-6 shadow-2xl max-h-[94dvh] overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Full-City Interactive Map */}
          <div className="lg:col-span-7 flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-4 border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <h2 className="font-display text-lg font-bold tracking-wide text-white">
                    Nicholas Cages City Map
                  </h2>
                  <p className="text-xs text-zinc-400">
                    All landmarks, contracts, shops, pickups, traffic &amp; patrol units
                  </p>
                </div>
              </div>
              {worldMap && (
                <div className="text-right text-[11px] text-zinc-400 font-mono-tabular whitespace-nowrap">
                  <div>{civilianVehCount} Ground · {aircraftCount} Air · {policeCount} Police</div>
                  <div>{pedestrianCount} Pedestrians · {pickupCount} Pickups</div>
                </div>
              )}
            </div>

            <PauseCityMap
              layout={layout}
              snapshot={worldMap}
              filter={mapFilter}
              onFilterChange={setMapFilter}
              focusCoords={focusCoords}
              selectedFeature={selectedFeature}
              onSelectFeature={setSelectedFeature}
              onStartMission={onStartMission}
            />
          </div>

          {/* RIGHT: Pause Actions, Settings & Clickable Map Directory */}
          <div className="lg:col-span-5 flex flex-col gap-4 min-w-0">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                  Game Paused
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {controllerConnected
                    ? `D-Pad: Navigate · A: Select · Start / Esc: Resume`
                    : 'Press Esc or P to resume play'}
                </p>
              </div>
              {controllerConnected && (
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-300 bg-zinc-900 border border-zinc-800 px-2.5 py-1 rounded">
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>{controllerName ?? 'Gamepad'}</span>
                </div>
              )}
            </div>

            {/* Primary Actions */}
            <div className="flex flex-col gap-2">
              <button
                onClick={onResume}
                className="flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume Game</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={onRestart}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart Session</span>
                </button>

                <button
                  onClick={onMainMenu}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Main Menu</span>
                </button>
              </div>

              <PWAInstallButton compact />
            </div>

            {/* Quick Settings */}
            <div className="flex flex-col gap-2.5 pt-3 border-t border-zinc-800">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Time of Day</span>
                </div>
                <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-zinc-800">
                  {(['golden', 'noon', 'night'] as TimeOfDay[]).map((tod) => (
                    <button
                      key={tod}
                      onClick={() => onTimeOfDay(tod)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        timeOfDay === tod
                          ? 'bg-zinc-100 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {tod === 'golden' ? 'Sunset' : tod === 'noon' ? 'Noon' : 'Night'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={onToggleAdsMode}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{adsMode === 'ironsight' ? 'Iron ADS' : 'Shoulder'}</span>
                </button>

                <button
                  onClick={onToggleMute}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {muted ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                      <span>Muted</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Audio On</span>
                    </>
                  )}
                </button>

                <button
                  onClick={onToggleTouchControls}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    touchControlsEnabled
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{touchControlsEnabled ? 'Touch: On' : 'Touch: Off'}</span>
                </button>
              </div>
            </div>

            {/* Map Legend & Clickable City Feature Directory */}
            <div className="flex flex-col gap-2 pt-3 border-t border-zinc-800">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-200">
                <span>City Features &amp; Map Legend</span>
                <span className="text-[11px] font-normal text-zinc-400">Click to locate</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5 max-h-[215px] overflow-y-auto pr-1">
                {directoryItems.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => focusOn(item.feature, item.filter, 2.0)}
                    className="flex items-center justify-between gap-2.5 bg-zinc-900/70 hover:bg-zinc-800/80 border border-zinc-800 px-2.5 py-1.5 rounded text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-[3px] flex items-center justify-center text-[10px] font-bold shrink-0 ${item.colorClass}`}
                      >
                        {item.code}
                      </span>
                      <span className="text-xs font-medium text-zinc-100 truncate">
                        {item.feature.title}
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400 whitespace-nowrap shrink-0">
                      {item.feature.category}
                    </span>
                  </button>
                ))}

                {layout?.missionStartSpots.map((m) => {
                  const done = worldMap?.completedMissions.includes(m.id) ?? false;
                  return (
                    <button
                      key={`dir-m-${m.id}`}
                      onClick={() =>
                        focusOn(
                          {
                            id: `mission-${m.id}`,
                            title: m.title,
                            category: done ? 'Contract Cleared' : 'Available Contract',
                            detail: `${m.description} · Payout $${m.reward}`,
                            x: m.x,
                            z: m.z,
                            missionId: m.id,
                          },
                          'missions',
                          1.9
                        )
                      }
                      className="flex items-center justify-between gap-2.5 bg-zinc-900/70 hover:bg-zinc-800/80 border border-zinc-800 px-2.5 py-1.5 rounded text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-[3px] flex items-center justify-center text-[10px] font-bold shrink-0 ${
                            done ? 'bg-emerald-800 text-emerald-200' : 'bg-cyan-700 text-white'
                          }`}
                        >
                          {done ? '✓' : 'M'}
                        </span>
                        <span className="text-xs font-medium text-zinc-100 truncate">
                          {m.title}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-emerald-400 whitespace-nowrap shrink-0">
                        ${m.reward}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Symbol Key for Live Entities */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400 pt-1">
                <span>$ Cash</span>
                <span aria-hidden="true">·</span>
                <span className="text-rose-400">+ Medkit</span>
                <span aria-hidden="true">·</span>
                <span className="text-sky-400">A Armor</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">• Ammo</span>
                <span aria-hidden="true">·</span>
                <span className="text-yellow-300">● Active Target</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
