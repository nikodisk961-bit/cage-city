import { useMemo, useState } from 'react';
import { WEAPON_WHEEL_ORDER, WEAPONS, WeaponId } from '../types/game';

interface WeaponWheelProps {
  open: boolean;
  equipped: WeaponId;
  ammo: Record<WeaponId, number>;
  controllerHighlight?: WeaponId | null;
  controllerConnected?: boolean;
  onSelect: (w: WeaponId) => void;
  onClose: () => void;
}

function WeaponIcon({ id, active }: { id: WeaponId; active: boolean }) {
  const stroke = active ? '#f59e0b' : '#e4e4e7';
  if (id === 'fist') {
    return (
      <svg viewBox="0 0 48 28" className="w-11 h-7">
        <rect x="14" y="8" width="20" height="14" rx="5" fill="none" stroke={stroke} strokeWidth="2.2" />
        <line x1="19" y1="8" x2="19" y2="15" stroke={stroke} strokeWidth="1.8" />
        <line x1="24" y1="8" x2="24" y2="15" stroke={stroke} strokeWidth="1.8" />
        <line x1="29" y1="8" x2="29" y2="15" stroke={stroke} strokeWidth="1.8" />
      </svg>
    );
  }
  if (id === 'pistol') {
    return (
      <svg viewBox="0 0 48 28" className="w-11 h-7">
        <path d="M10 9 H36 V14 H22 L19 23 H13 L15 14 H10 Z" fill="none" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'smg') {
    return (
      <svg viewBox="0 0 48 28" className="w-12 h-7">
        <path d="M8 10 H34 V15 H28 L27 23 H23 L23 15 H16 L14 21 H10 L11 15 H8 Z" fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        <line x1="34" y1="12" x2="41" y2="12" stroke={stroke} strokeWidth="2.2" />
      </svg>
    );
  }
  if (id === 'shotgun') {
    return (
      <svg viewBox="0 0 56 28" className="w-14 h-7">
        <path d="M6 16 L14 11 H48 V14 H24 L14 19 L6 21 Z" fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        <line x1="27" y1="16" x2="39" y2="16" stroke={stroke} strokeWidth="2.2" />
      </svg>
    );
  }
  if (id === 'rifle') {
    return (
      <svg viewBox="0 0 56 28" className="w-14 h-7">
        <path d="M6 12 H40 V15 H31 L33 23 H28 L26 15 H16 L13 20 H8 L9 15 H6 Z" fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        <line x1="40" y1="13" x2="50" y2="13" stroke={stroke} strokeWidth="2" />
        <rect x="21" y="8" width="9" height="3" fill="none" stroke={stroke} strokeWidth="1.6" />
      </svg>
    );
  }
  // launcher
  return (
    <svg viewBox="0 0 56 28" className="w-14 h-7">
      <rect x="8" y="10" width="34" height="6" rx="1.5" fill="none" stroke={stroke} strokeWidth="2" />
      <polygon points="42,9 51,13 42,17" fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
      <line x1="20" y1="16" x2="18" y2="22" stroke={stroke} strokeWidth="2" />
      <line x1="31" y1="16" x2="31" y2="21" stroke={stroke} strokeWidth="2" />
    </svg>
  );
}

export function WeaponWheel({
  open,
  equipped,
  ammo,
  controllerHighlight,
  controllerConnected,
  onSelect,
  onClose,
}: WeaponWheelProps) {
  const [hovered, setHovered] = useState<WeaponId | null>(null);
  const activeId = controllerHighlight ?? hovered ?? equipped;
  const spec = WEAPONS[activeId];

  const slices = useMemo(() => {
    const cx = 200;
    const cy = 200;
    const rOuter = 186;
    const rInner = 84;
    const n = WEAPON_WHEEL_ORDER.length;
    const step = (Math.PI * 2) / n;
    const gap = 0.04;

    return WEAPON_WHEEL_ORDER.map((id, i) => {
      const a0 = -Math.PI / 2 + i * step + gap;
      const a1 = -Math.PI / 2 + (i + 1) * step - gap;
      const aMid = (a0 + a1) / 2;

      const x0 = cx + Math.cos(a0) * rOuter;
      const y0 = cy + Math.sin(a0) * rOuter;
      const x1 = cx + Math.cos(a1) * rOuter;
      const y1 = cy + Math.sin(a1) * rOuter;
      const x2 = cx + Math.cos(a1) * rInner;
      const y2 = cy + Math.sin(a1) * rInner;
      const x3 = cx + Math.cos(a0) * rInner;
      const y3 = cy + Math.sin(a0) * rInner;

      const path = [
        `M ${x0.toFixed(1)} ${y0.toFixed(1)}`,
        `A ${rOuter} ${rOuter} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`,
        `L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
        `A ${rInner} ${rInner} 0 0 0 ${x3.toFixed(1)} ${y3.toFixed(1)}`,
        'Z',
      ].join(' ');

      const labelR = (rOuter + rInner) / 2;
      const lx = cx + Math.cos(aMid) * labelR;
      const ly = cy + Math.sin(aMid) * labelR;

      return { id, path, lx, ly };
    });
  }, []);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 pointer-events-auto"
      onClick={onClose}
      role="dialog"
      aria-label="Weapon Wheel"
    >
      <div
        className="relative w-[400px] h-[400px] scale-[0.76] sm:scale-100 select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <svg viewBox="0 0 400 400" className="w-full h-full drop-shadow-2xl">
          {slices.map((s) => {
            const isSelected = s.id === activeId;
            return (
              <path
                key={s.id}
                d={s.path}
                fill={isSelected ? 'rgba(24, 24, 27, 0.96)' : 'rgba(9, 9, 11, 0.88)'}
                stroke={isSelected ? '#f59e0b' : '#27272a'}
                strokeWidth={isSelected ? 2.5 : 1.5}
                className="cursor-pointer transition-colors duration-100"
                onMouseEnter={() => setHovered(s.id)}
                onClick={() => {
                  onSelect(s.id);
                  onClose();
                }}
              />
            );
          })}
        </svg>

        {/* Slice Icons & Ammo Counts */}
        {slices.map((s, idx) => {
          const isSelected = s.id === activeId;
          return (
            <button
              key={s.id}
              onMouseEnter={() => setHovered(s.id)}
              onClick={() => {
                onSelect(s.id);
                onClose();
              }}
              style={{ left: `${s.lx}px`, top: `${s.ly}px` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 pointer-events-auto cursor-pointer"
            >
              <WeaponIcon id={s.id} active={isSelected} />
              <span className="font-mono-tabular text-[10px] font-semibold text-zinc-300">
                {s.id === 'fist' ? `${idx + 1}` : `${ammo[s.id]}`}
              </span>
            </button>
          );
        })}

        {/* Center Hub Stats */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[152px] h-[152px] rounded-full bg-zinc-950/95 border border-zinc-800 flex flex-col items-center justify-center px-3 text-center pointer-events-none">
          <span className="text-[10px] font-medium text-amber-400">{spec.category}</span>
          <span className="font-display text-xs font-bold text-zinc-100 leading-tight mt-0.5">
            {spec.name}
          </span>
          <span className="font-mono-tabular text-[11px] text-zinc-400 mt-1">
            {activeId === 'fist' ? 'Melee' : `${ammo[activeId]} Rounds`}
          </span>

          <div className="w-24 flex flex-col gap-1 mt-2 text-[9px] text-zinc-400">
            <div className="flex items-center gap-1.5">
              <span className="w-7 text-left">DMG</span>
              <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.min(100, (spec.damage / 130) * 100)}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-7 text-left">ROF</span>
              <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400"
                  style={{ width: `${Math.min(100, (spec.fireRate / 11) * 100)}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-7 text-left">RNG</span>
              <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400"
                  style={{ width: `${Math.min(100, (spec.range / 72) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
        {controllerConnected && (
          <div className="mt-3 text-center text-[11px] font-medium text-zinc-300 bg-zinc-950/90 border border-zinc-800 rounded-lg px-3 py-1.5">
            Stick: Choose Weapon · Release LB / L1 or Press A / ✕ to Equip
          </div>
        )}
      </div>
    </div>
  );
}
