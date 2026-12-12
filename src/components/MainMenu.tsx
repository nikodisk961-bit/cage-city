import { Gamepad2, Play, Smartphone, Sun, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { TimeOfDay } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuProps {
  hasStarted: boolean;
  timeOfDay: TimeOfDay;
  muted: boolean;
  touchControlsEnabled: boolean;
  controllerConnected: boolean;
  controllerName: string | null;
  onPlay: () => void;
  onRestart: () => void;
  onTimeOfDay: (tod: TimeOfDay) => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
}

export function MainMenu({
  hasStarted,
  timeOfDay,
  muted,
  touchControlsEnabled,
  controllerConnected,
  controllerName,
  onPlay,
  onRestart,
  onTimeOfDay,
  onToggleMute,
  onToggleTouchControls,
}: MainMenuProps) {
  const [showControls, setShowControls] = useState(false);
  const [controlsTab, setControlsTab] = useState<'keyboard' | 'controller' | 'touch'>(
    controllerConnected
      ? 'controller'
      : typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
      ? 'touch'
      : 'keyboard'
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center bg-gradient-to-r from-zinc-950/92 via-zinc-950/65 to-transparent px-5 py-6 sm:p-14 overflow-y-auto">
      <div className="w-full max-w-lg flex flex-col gap-5 sm:gap-7 my-auto">
        {/* Title Lockup */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] sm:text-xs font-medium text-zinc-400">
            <span>Open-World Action</span>
            <span aria-hidden="true">·</span>
            <span>Phone, Controller &amp; PC</span>
            <span aria-hidden="true">·</span>
            <span>120 Hz Physics</span>
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white leading-none text-balance">
            NICHOLAS CAGES
            <span className="block text-xl sm:text-3xl font-semibold tracking-wider text-amber-400 mt-1">
              CITY
            </span>
          </h1>
          <p className="text-sm text-zinc-300 leading-relaxed max-w-md pt-1">
            Explore downtown blocks, sandy dunes, shops, and precincts. Drive everyday vehicles, evade police patrols, or gear up at Ammu-Nation.
          </p>
        </div>

        {/* Primary Menu Actions */}
        <div className="flex flex-col gap-3 max-w-sm">
          <button
            onClick={onPlay}
            className="flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{hasStarted ? 'Resume Session' : 'Play Game'}</span>
          </button>

          {hasStarted && (
            <button
              onClick={onRestart}
              className="px-6 py-2.5 text-sm font-semibold bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start New Session
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => setShowControls((v) => !v)}
              className="px-4 py-2.5 text-xs font-semibold bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showControls ? 'Hide Controls' : 'Controls Guide'}
            </button>

            <button
              onClick={onToggleTouchControls}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold border rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                touchControlsEnabled
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-zinc-900/95 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{touchControlsEnabled ? 'Touch UI: On' : 'Touch UI: Off'}</span>
            </button>
          </div>

          <PWAInstallButton />
        </div>

        {/* Environment & Audio Settings */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-1 bg-zinc-900/95 border border-zinc-800 p-1 rounded-lg">
            <Sun className="w-3.5 h-3.5 text-amber-400 mx-2 shrink-0" />
            {(['golden', 'noon', 'night'] as TimeOfDay[]).map((tod) => (
              <button
                key={tod}
                onClick={() => onTimeOfDay(tod)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  timeOfDay === tod
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {tod === 'golden' ? 'Sunset' : tod === 'noon' ? 'Noon' : 'Night'}
              </button>
            ))}
          </div>

          <button
            onClick={onToggleMute}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-zinc-900/95 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                <span>Audio Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Audio On</span>
              </>
            )}
          </button>
        </div>

        {/* Expandable Controls Reference */}
        {showControls && (
          <div className="bg-zinc-950/92 border border-zinc-800 rounded-lg p-4 flex flex-col gap-3 max-w-md">
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-2">
              <div className="flex flex-wrap items-center gap-1 bg-zinc-900 p-0.5 rounded border border-zinc-800">
                <button
                  onClick={() => setControlsTab('keyboard')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                    controlsTab === 'keyboard'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  PC / Keys
                </button>
                <button
                  onClick={() => setControlsTab('touch')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                    controlsTab === 'touch'
                      ? 'bg-emerald-400 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Phone Touch
                </button>
                <button
                  onClick={() => setControlsTab('controller')}
                  className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer ${
                    controlsTab === 'controller'
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  <Gamepad2 className="w-3 h-3" />
                  <span>Controller</span>
                </button>
              </div>
              {controllerConnected && (
                <span className="text-[11px] font-medium text-emerald-400 truncate">
                  {controllerName ?? 'Gamepad Ready'}
                </span>
              )}
            </div>

            {controlsTab === 'keyboard' ? (
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-zinc-300">
                <div><span className="font-semibold text-white">WASD</span> Move / Drive</div>
                <div><span className="font-semibold text-white">Drag Mouse</span> Look / Aim</div>
                <div><span className="font-semibold text-white">Right-Click / Q</span> Aim Down Sights</div>
                <div><span className="font-semibold text-white">V</span> Iron Sight / Shoulder</div>
                <div><span className="font-semibold text-white">E / F</span> Enter Car, Plane or Shop</div>
                <div><span className="font-semibold text-white">Tab / 1–6</span> Weapon Wheel</div>
                <div><span className="font-semibold text-white">Space / Shift</span> Jump, Drift or Fly</div>
                <div><span className="font-semibold text-white">Esc / P</span> City Map &amp; Pause</div>
              </div>
            ) : controlsTab === 'touch' ? (
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-zinc-300">
                <div><span className="font-semibold text-white">Left Stick / Pad</span> Move, Steer &amp; Fly</div>
                <div><span className="font-semibold text-white">Drag Viewport</span> Look / Orbit Cam</div>
                <div><span className="font-semibold text-white">AIM / FIRE</span> Toggle ADS &amp; Shoot</div>
                <div><span className="font-semibold text-white">Weapon Strip</span> Tap Center for Wheel</div>
                <div><span className="font-semibold text-white">GAS / BRAKE</span> Drive &amp; Reverse</div>
                <div><span className="font-semibold text-white">THR+ / CLIMB</span> Takeoff &amp; Fly</div>
                <div><span className="font-semibold text-white">Enter / Bail</span> Board Cars &amp; Shops</div>
                <div><span className="font-semibold text-white">Pause Top-Left</span> Full City Map</div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-zinc-300">
                <div><span className="font-semibold text-white">L-Stick</span> Move / Steer / Fly</div>
                <div><span className="font-semibold text-white">R-Stick</span> Look / Orbit Cam</div>
                <div><span className="font-semibold text-white">LT / RT</span> Aim &amp; Fire / Brake &amp; Gas</div>
                <div><span className="font-semibold text-white">Y / △</span> Enter Vehicle, Plane or Shop</div>
                <div><span className="font-semibold text-white">Hold LB / L1</span> Weapon Wheel</div>
                <div><span className="font-semibold text-white">RB / A</span> Handbrake / Jump</div>
                <div><span className="font-semibold text-white">X / L3</span> Sprint / Vehicle Horn</div>
                <div><span className="font-semibold text-white">Start / View</span> Pause / Camera</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
