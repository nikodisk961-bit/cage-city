import {
  BedDouble,
  Car,
  CheckCircle2,
  Heart,
  Home,
  Shield,
  Target,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  ActiveMission,
  CityLayout,
  SafeHouseLocation,
  TimeOfDay,
} from '../types/game';

interface SafeHouseModalProps {
  safeHouse: SafeHouseLocation | null;
  layout: CityLayout | null;
  cash: number;
  health: number;
  maxHealth: number;
  armor: number;
  timeOfDay: TimeOfDay;
  respawnAtSafeHouse: boolean;
  activeMission: ActiveMission | null;
  completedMissions: string[];
  onRestAndSave: (tod?: TimeOfDay) => { ok: boolean; message: string };
  onResupply: () => { ok: boolean; message: string };
  onSpawnGarageCar: (kind: 'supercar' | 'sports' | 'muscle' | 'suv' | 'moto') => {
    ok: boolean;
    message: string;
  };
  onToggleRespawnHome: (enabled: boolean) => void;
  onStartMission: (id: string) => void;
  onAbandonMission: () => void;
  onClose: () => void;
}

const GARAGE_VEHICLES: Array<{
  kind: 'supercar' | 'sports' | 'muscle' | 'suv' | 'moto';
  label: string;
  tag: string;
}> = [
  { kind: 'supercar', label: 'Infernus V12', tag: 'Supercar' },
  { kind: 'sports', label: 'Cheetah GT', tag: 'Sports Coupe' },
  { kind: 'moto', label: 'PCJ-600 Sportbike', tag: '2-Wheel Moto' },
  { kind: 'muscle', label: 'Sabre Turbo', tag: 'Muscle' },
  { kind: 'suv', label: 'Solis Trail SUV', tag: 'All-Terrain' },
];

export function SafeHouseModal({
  safeHouse,
  layout,
  cash,
  health,
  maxHealth,
  armor,
  timeOfDay,
  respawnAtSafeHouse,
  activeMission,
  completedMissions,
  onRestAndSave,
  onResupply,
  onSpawnGarageCar,
  onToggleRespawnHome,
  onStartMission,
  onAbandonMission,
  onClose,
}: SafeHouseModalProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!safeHouse) return null;

  const missions = layout?.missionStartSpots ?? [];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/78 p-4">
      <div className="w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-xl p-6 flex flex-col gap-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg border bg-sky-950/50 border-sky-500/40 text-sky-400">
              <Home className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">{safeHouse.name}</h2>
              <p className="text-xs text-zinc-400">{safeHouse.subtitle}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Leave safe house"
            className="p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-zinc-900/80 border border-zinc-800 px-4 py-2.5 rounded-lg text-xs">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-zinc-200 font-mono-tabular">
              <Heart className="w-3.5 h-3.5 text-emerald-400" />
              {health}/{maxHealth}
            </span>
            <span className="flex items-center gap-1.5 text-zinc-200 font-mono-tabular">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              {armor}
            </span>
            <span className="text-zinc-400">
              Contracts: <strong className="text-amber-300">{completedMissions.length}/{missions.length}</strong>
            </span>
          </div>
          <span className="font-mono-tabular text-base font-bold text-emerald-400">
            ${cash}
          </span>
        </div>

        {/* Safe House Quarters: Rest & Save, Stash, Respawn Toggle */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <BedDouble className="w-4 h-4 text-sky-400" />
              <span>Quarters · Rest &amp; Save Game</span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Heals to full, clears NCCPD Wanted Stars, advances time if chosen, and saves your city progress.
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'golden', label: 'Sunset' },
                  { id: 'noon', label: 'Noon' },
                  { id: 'night', label: 'Night' },
                ] as Array<{ id: TimeOfDay; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    const res = onRestAndSave(t.id);
                    setStatusMsg(`${res.message} (${t.label})`);
                  }}
                  className={`py-1.5 text-[11px] font-semibold rounded border transition-colors cursor-pointer ${
                    timeOfDay === t.id
                      ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                      : 'bg-zinc-950 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
                  }`}
                >
                  Rest ({t.label})
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-800">
              <button
                onClick={() => {
                  const res = onResupply();
                  setStatusMsg(res.message);
                }}
                className="px-3 py-1.5 text-[11px] font-semibold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 rounded transition-colors cursor-pointer"
              >
                Stash Ammo &amp; Armor
              </button>
              <button
                onClick={() => onToggleRespawnHome(!respawnAtSafeHouse)}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                  respawnAtSafeHouse
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-zinc-950 hover:bg-zinc-800 border-zinc-800 text-zinc-400'
                }`}
              >
                {respawnAtSafeHouse ? 'Home Spawn: ON' : 'Home Spawn: OFF'}
              </button>
            </div>
          </div>

          {/* Private Garage */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <Car className="w-4 h-4 text-amber-400" />
              <span>Private Villa Garage</span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Summon any personal ride directly into the covered Safe House carport on the north driveway.
            </p>
            <div className="flex flex-col gap-1.5 mt-auto">
              {GARAGE_VEHICLES.map((v) => (
                <button
                  key={v.kind}
                  onClick={() => {
                    const res = onSpawnGarageCar(v.kind);
                    setStatusMsg(res.message);
                  }}
                  className="flex items-center justify-between px-3 py-1.5 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded text-xs text-zinc-200 transition-colors cursor-pointer"
                >
                  <span className="font-semibold">{v.label}</span>
                  <span className="text-[11px] text-amber-400">{v.tag}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* City Contracts / Mission Dispatch Board */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
              <Target className="w-4 h-4 text-cyan-400" />
              <span>City Contracts &amp; Missions</span>
            </div>
            {activeMission && (
              <button
                onClick={() => {
                  onAbandonMission();
                  setStatusMsg(`Abandoned ${activeMission.title}`);
                }}
                className="text-[11px] font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                Abandon Active ({activeMission.title})
              </button>
            )}
          </div>

          <div className="flex flex-col gap-2 max-h-[210px] overflow-y-auto pr-1">
            {missions.map((m) => {
              const isCompleted = completedMissions.includes(m.id);
              const isActive = activeMission?.id === m.id;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-4 bg-zinc-900/60 border border-zinc-800 px-3.5 py-2.5 rounded-lg"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-100 truncate">{m.title}</span>
                      {isCompleted && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" />
                          Cleared
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate">{m.description}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-tabular text-xs font-bold text-emerald-400">
                      ${m.reward}
                    </span>
                    <button
                      onClick={() => {
                        onStartMission(m.id);
                        onClose();
                      }}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-300'
                          : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                      }`}
                    >
                      {isActive ? 'Restart' : 'Accept'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {statusMsg && (
          <div className="text-xs font-medium text-sky-300 text-center">{statusMsg}</div>
        )}

        <div className="flex justify-end pt-1">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Exit Safe House (Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
