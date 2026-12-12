import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  DoorOpen,
  Flame,
  Radio,
  Volume2,
  Zap,
} from 'lucide-react';
import { PointerEvent, useEffect, useRef, useState } from 'react';
import { HudSnapshot, TouchInputState, WEAPONS } from '../types/game';

interface TouchControlsProps {
  visible: boolean;
  hud: HudSnapshot;
  onTouchInput: (partial: Partial<TouchInputState>) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onJump: () => void;
  onInteract: () => void;
  onHorn: () => void;
  onOpenWeaponWheel: () => void;
  onCycleWeapon: (dir: 1 | -1) => void;
  onCycleCamera: () => void;
  onCycleRadio: () => void;
}

export function TouchControls({
  visible,
  hud,
  onTouchInput,
  onTouchLook,
  onJump,
  onInteract,
  onHorn,
  onOpenWeaponWheel,
  onCycleWeapon,
  onCycleCamera,
  onCycleRadio,
}: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [sprintLocked, setSprintLocked] = useState(false);
  const [aimLocked, setAimLocked] = useState(false);
  const [activeSteerDir, setActiveSteerDir] = useState<-1 | 0 | 1>(0);
  const [pedalState, setPedalState] = useState({
    gas: false,
    brake: false,
    drift: false,
    fire: false,
    climb: false,
    descend: false,
  });

  const stickPointerIdRef = useRef<number | null>(null);
  const steerPointerIdRef = useRef<number | null>(null);
  const fireLookPointerIdRef = useRef<number | null>(null);
  const fireLookLastRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const stickRef = useRef<HTMLDivElement | null>(null);
  const steerPadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!visible || hud.inVehicle) {
      setAimLocked(false);
      setSprintLocked(false);
      onTouchInput({ aim: false, sprint: false, fire: false });
    }
  }, [visible, hud.inVehicle, onTouchInput]);

  useEffect(() => {
    if (!visible) {
      stickPointerIdRef.current = null;
      steerPointerIdRef.current = null;
      fireLookPointerIdRef.current = null;
      setStickActive(false);
      setKnobOffset({ x: 0, y: 0 });
      setActiveSteerDir(0);
      setPedalState({
        gas: false,
        brake: false,
        drift: false,
        fire: false,
        climb: false,
        descend: false,
      });
    }
  }, [visible]);

  if (!visible) return null;

  const maxRadius = 42;

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    const nx = dx / maxRadius;
    const ny = -dy / maxRadius; // +1 forward/up
    const mag = Math.min(1, dist / maxRadius);
    onTouchInput({
      moveX: Math.abs(nx) < 0.12 ? 0 : nx,
      moveY: Math.abs(ny) < 0.12 ? 0 : ny,
      sprint: sprintLocked || (!hud.inVehicle && mag > 0.82),
    });
  };

  const handleStickDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (stickPointerIdRef.current !== null) return;
    stickPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStickActive(true);
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleStickMove = (e: PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStickFromPointer(e.clientX, e.clientY);
  };

  const handleStickUp = (e: PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    stickPointerIdRef.current = null;
    setStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onTouchInput({ moveX: 0, moveY: 0, sprint: sprintLocked });
  };

  const updateSteerFromPointer = (clientX: number) => {
    const el = steerPadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rel = ((clientX - rect.left) / rect.width) * 2 - 1; // -1 left .. +1 right
    const clamped = Math.max(-1, Math.min(1, rel));
    // steer > 0 turns left in GameEngine
    const dir = clamped < -0.15 ? 1 : clamped > 0.15 ? -1 : 0;
    setActiveSteerDir(dir);
    onTouchInput({ steer: Math.abs(clamped) < 0.12 ? 0 : -clamped * 1.15 });
  };

  const handleSteerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (steerPointerIdRef.current !== null) return;
    steerPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSteerFromPointer(e.clientX);
  };

  const handleSteerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (steerPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateSteerFromPointer(e.clientX);
  };

  const handleSteerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (steerPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    steerPointerIdRef.current = null;
    setActiveSteerDir(0);
    onTouchInput({ steer: 0 });
  };

  const holdButtonProps = (
    key: keyof typeof pedalState,
    onChange: (pressed: boolean) => void
  ) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setPedalState((s) => ({ ...s, [key]: true }));
      onChange(true);
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setPedalState((s) => ({ ...s, [key]: false }));
      onChange(false);
    },
    onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setPedalState((s) => ({ ...s, [key]: false }));
      onChange(false);
    },
  });

  const canInteract =
    hud.inVehicle || !!hud.nearbyShop || !!hud.nearbySafeHouse || !!hud.nearbyVehiclePrompt;

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex items-end justify-between px-3 pb-3 sm:px-6 sm:pb-6"
      style={{
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* LEFT THUMB ZONE: Virtual Analog Stick (On-Foot & Aircraft) OR Steer Pad (Driving) */}
      <div className="pointer-events-auto flex flex-col items-start gap-2">
        {hud.inVehicle && !hud.isAircraft ? (
          <div
            ref={steerPadRef}
            onPointerDown={handleSteerDown}
            onPointerMove={handleSteerMove}
            onPointerUp={handleSteerUp}
            onPointerCancel={handleSteerUp}
            className="flex items-center gap-2 touch-none select-none"
          >
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 flex flex-col items-center justify-center transition-colors ${
                activeSteerDir === 1
                  ? 'bg-amber-500/35 border-amber-400 text-amber-200'
                  : 'bg-zinc-950/75 border-zinc-700/90 text-zinc-200'
              }`}
            >
              <ArrowLeft className="w-7 h-7" />
              <span className="text-[9px] font-bold tracking-wider">LEFT</span>
            </div>
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 flex flex-col items-center justify-center transition-colors ${
                activeSteerDir === -1
                  ? 'bg-amber-500/35 border-amber-400 text-amber-200'
                  : 'bg-zinc-950/75 border-zinc-700/90 text-zinc-200'
              }`}
            >
              <ArrowRight className="w-7 h-7" />
              <span className="text-[9px] font-bold tracking-wider">RIGHT</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1">
            {hud.isAircraft && (
              <span className="text-[9px] font-bold tracking-wider uppercase text-zinc-300 bg-zinc-950/75 px-2 py-0.5 rounded border border-zinc-800">
                Flight Stick
              </span>
            )}
            <div
              ref={stickRef}
              onPointerDown={handleStickDown}
              onPointerMove={handleStickMove}
              onPointerUp={handleStickUp}
              onPointerCancel={handleStickUp}
              className={`relative w-[124px] h-[124px] rounded-full border-2 touch-none select-none flex items-center justify-center transition-colors ${
                stickActive
                  ? 'bg-zinc-950/75 border-amber-400/75'
                  : 'bg-zinc-950/60 border-zinc-700/80'
              }`}
            >
              <div className="w-16 h-16 rounded-full border border-zinc-800/80 pointer-events-none" />
              <div
                className={`absolute w-12 h-12 rounded-full border-2 shadow-lg pointer-events-none transition-colors ${
                  stickActive
                    ? 'bg-amber-500/90 border-amber-200'
                    : 'bg-zinc-800/90 border-zinc-500'
                }`}
                style={{
                  transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* RIGHT THUMB ZONE: Context-Aware Combat / Driving / Flight Controls */}
      <div className="pointer-events-auto flex flex-col items-end gap-2 touch-none select-none">
        {/* Top Utility Strip (Camera + Radio + Interact) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onCycleCamera();
            }}
            aria-label="Switch Camera"
            className="w-10 h-10 rounded-lg bg-zinc-950/80 border border-zinc-700 text-sky-300 active:bg-zinc-800 flex items-center justify-center"
          >
            <Camera className="w-4 h-4" />
          </button>

          {hud.inVehicle && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onCycleRadio();
              }}
              aria-label="Cycle Radio"
              className="w-10 h-10 rounded-lg bg-zinc-950/80 border border-zinc-700 text-emerald-300 active:bg-zinc-800 flex items-center justify-center"
            >
              <Radio className="w-4 h-4" />
            </button>
          )}

          {canInteract && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onInteract();
              }}
              className={`h-10 px-3 rounded-lg border-2 font-bold text-xs flex items-center gap-1.5 shadow-lg ${
                hud.nearbyResprayPrompt || hud.nearbyShop || hud.nearbySafeHouse
                  ? 'bg-emerald-500/90 border-emerald-200 text-zinc-950'
                  : hud.inVehicle
                  ? 'bg-zinc-950/85 border-zinc-600 text-zinc-100'
                  : 'bg-amber-500/95 border-amber-200 text-zinc-950'
              }`}
            >
              <DoorOpen className="w-4 h-4" />
              <span>
                {hud.nearbyResprayPrompt
                  ? 'Spray'
                  : hud.nearbyShop
                  ? 'Shop'
                  : hud.nearbySafeHouse
                  ? 'Home'
                  : hud.inVehicle
                  ? hud.isAircraft
                    ? 'Bail'
                    : 'Exit'
                  : 'Enter'}
              </span>
            </button>
          )}
        </div>

        {hud.isAircraft ? (
          /* AIRCRAFT TOUCH CONTROLS */
          <div className="flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <button
                type="button"
                {...holdButtonProps('climb', (pressed) => onTouchInput({ climb: pressed }))}
                className={`w-14 h-12 rounded-xl border-2 flex flex-col items-center justify-center text-[10px] font-bold ${
                  pedalState.climb
                    ? 'bg-sky-500/80 border-sky-200 text-zinc-950'
                    : 'bg-zinc-950/80 border-zinc-700 text-sky-300'
                }`}
              >
                <ArrowUp className="w-4 h-4" />
                <span>CLIMB</span>
              </button>
              <button
                type="button"
                {...holdButtonProps('descend', (pressed) => onTouchInput({ descend: pressed }))}
                className={`w-14 h-12 rounded-xl border-2 flex flex-col items-center justify-center text-[10px] font-bold ${
                  pedalState.descend
                    ? 'bg-amber-500/80 border-amber-200 text-zinc-950'
                    : 'bg-zinc-950/80 border-zinc-700 text-amber-300'
                }`}
              >
                <ArrowDown className="w-4 h-4" />
                <span>DIVE</span>
              </button>
            </div>

            <button
              type="button"
              {...holdButtonProps('brake', (pressed) =>
                onTouchInput({ throttle: pressed ? -1 : 0 })
              )}
              className={`w-14 h-16 rounded-xl border-2 flex flex-col items-center justify-center text-[10px] font-bold ${
                pedalState.brake
                  ? 'bg-rose-500/85 border-rose-200 text-white'
                  : 'bg-zinc-950/80 border-zinc-700 text-rose-300'
              }`}
            >
              <span>THR -</span>
            </button>

            <button
              type="button"
              {...holdButtonProps('gas', (pressed) =>
                onTouchInput({ throttle: pressed ? 1 : 0 })
              )}
              className={`w-16 h-20 rounded-xl border-2 flex flex-col items-center justify-center text-xs font-bold ${
                pedalState.gas
                  ? 'bg-emerald-500/90 border-emerald-200 text-zinc-950'
                  : 'bg-zinc-950/80 border-emerald-500/70 text-emerald-300'
              }`}
            >
              <span>THR +</span>
            </button>
          </div>
        ) : hud.inVehicle ? (
          /* GROUND VEHICLE PEDALS & DRIFT */
          <div className="flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onHorn();
                }}
                aria-label="Horn"
                className="w-14 h-11 rounded-xl bg-zinc-950/80 border border-zinc-700 text-zinc-200 active:bg-zinc-800 flex flex-col items-center justify-center text-[9px] font-bold"
              >
                <Volume2 className="w-4 h-4" />
                <span>HORN</span>
              </button>
              <button
                type="button"
                {...holdButtonProps('drift', (pressed) =>
                  onTouchInput({ handbrake: pressed })
                )}
                className={`w-14 h-12 rounded-xl border-2 flex flex-col items-center justify-center text-[10px] font-bold ${
                  pedalState.drift
                    ? 'bg-amber-500/90 border-amber-200 text-zinc-950'
                    : 'bg-zinc-950/80 border-zinc-700 text-amber-300'
                }`}
              >
                <span>DRIFT</span>
              </button>
            </div>

            <button
              type="button"
              {...holdButtonProps('brake', (pressed) =>
                onTouchInput({ throttle: pressed ? -1 : pedalState.gas ? 1 : 0 })
              )}
              className={`w-14 h-16 rounded-xl border-2 flex flex-col items-center justify-center text-[10px] font-bold ${
                pedalState.brake
                  ? 'bg-rose-500/90 border-rose-200 text-white'
                  : 'bg-zinc-950/80 border-rose-500/60 text-rose-300'
              }`}
            >
              <span>BRAKE</span>
              <span className="text-[8px] opacity-80">REV</span>
            </button>

            <button
              type="button"
              {...holdButtonProps('gas', (pressed) =>
                onTouchInput({ throttle: pressed ? 1 : pedalState.brake ? -1 : 0 })
              )}
              className={`w-16 h-20 rounded-xl border-2 flex flex-col items-center justify-center text-xs font-bold ${
                pedalState.gas
                  ? 'bg-emerald-500/90 border-emerald-200 text-zinc-950'
                  : 'bg-zinc-950/80 border-emerald-500/70 text-emerald-300'
              }`}
            >
              <span>GAS</span>
            </button>
          </div>
        ) : (
          /* ON-FOOT COMBAT & MOVEMENT CLUSTER */
          <div className="flex flex-col items-end gap-2">
            {/* Weapon Strip */}
            <div className="flex items-center gap-1 bg-zinc-950/85 border border-zinc-700 rounded-lg p-1">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCycleWeapon(-1);
                }}
                aria-label="Previous Weapon"
                className="p-1.5 text-zinc-300 active:bg-zinc-800 rounded"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onOpenWeaponWheel();
                }}
                className="px-2 py-1 text-[11px] font-bold text-amber-300 whitespace-nowrap"
              >
                {WEAPONS[hud.weapon].name.split(' ').slice(-1)[0]}
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCycleWeapon(1);
                }}
                aria-label="Next Weapon"
                className="p-1.5 text-zinc-300 active:bg-zinc-800 rounded"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const next = !sprintLocked;
                    setSprintLocked(next);
                    onTouchInput({ sprint: next });
                  }}
                  aria-label="Toggle Sprint"
                  className={`w-12 h-11 rounded-xl border flex flex-col items-center justify-center text-[9px] font-bold ${
                    sprintLocked
                      ? 'bg-sky-500/85 border-sky-200 text-zinc-950'
                      : 'bg-zinc-950/80 border-zinc-700 text-zinc-300'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>RUN</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onJump();
                  }}
                  aria-label="Jump"
                  className="w-12 h-12 rounded-xl bg-zinc-950/80 border border-zinc-700 text-zinc-100 active:bg-zinc-800 flex flex-col items-center justify-center text-[9px] font-bold"
                >
                  <ArrowUp className="w-4 h-4" />
                  <span>JUMP</span>
                </button>
              </div>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const next = !aimLocked;
                  setAimLocked(next);
                  onTouchInput({ aim: next });
                }}
                aria-label="Toggle Aim"
                className={`w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center text-[10px] font-bold ${
                  aimLocked || hud.isAiming
                    ? 'bg-amber-500/90 border-amber-200 text-zinc-950'
                    : 'bg-zinc-950/80 border-zinc-700 text-amber-300'
                }`}
              >
                <Crosshair className="w-5 h-5" />
                <span>AIM</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  fireLookPointerIdRef.current = e.pointerId;
                  fireLookLastRef.current = { x: e.clientX, y: e.clientY };
                  setPedalState((s) => ({ ...s, fire: true }));
                  onTouchInput({ fire: true });
                }}
                onPointerMove={(e) => {
                  if (fireLookPointerIdRef.current !== e.pointerId) return;
                  e.stopPropagation();
                  const dx = e.clientX - fireLookLastRef.current.x;
                  const dy = e.clientY - fireLookLastRef.current.y;
                  if (Math.hypot(dx, dy) > 1.5) {
                    fireLookLastRef.current = { x: e.clientX, y: e.clientY };
                    onTouchLook(dx, dy);
                  }
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  if (fireLookPointerIdRef.current === e.pointerId) {
                    fireLookPointerIdRef.current = null;
                  }
                  setPedalState((s) => ({ ...s, fire: false }));
                  onTouchInput({ fire: false });
                }}
                onPointerCancel={(e) => {
                  e.stopPropagation();
                  if (fireLookPointerIdRef.current === e.pointerId) {
                    fireLookPointerIdRef.current = null;
                  }
                  setPedalState((s) => ({ ...s, fire: false }));
                  onTouchInput({ fire: false });
                }}
                aria-label="Fire Weapon"
                className={`w-[74px] h-[74px] rounded-full border-2 flex flex-col items-center justify-center text-xs font-bold shadow-xl ${
                  pedalState.fire
                    ? 'bg-rose-500 border-rose-200 text-white scale-95'
                    : 'bg-rose-950/85 border-rose-500/80 text-rose-200'
                }`}
              >
                <Flame className="w-6 h-6" />
                <span className="text-[10px] mt-0.5">
                  {hud.weapon === 'fist' ? 'HIT' : 'FIRE'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
