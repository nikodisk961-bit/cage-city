import { Heart, Shield, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { ShopLocation } from '../types/game';

interface ShopItem {
  id: string;
  name: string;
  detail: string;
  cost: number;
}

const GUN_SHOP_ITEMS: ShopItem[] = [
  { id: 'ammo_pistol', name: '9mm Ammunition Pack', detail: '+36 Pistol rounds', cost: 60 },
  { id: 'smg_gun', name: 'Micro SMG', detail: 'Rapid-fire SMG + 90 rounds', cost: 220 },
  { id: 'shotgun_gun', name: 'Pump Shotgun', detail: '12-gauge + 24 shells', cost: 340 },
  { id: 'rifle_gun', name: 'Carbine Rifle', detail: 'Reflex optic rifle + 90 rounds', cost: 540 },
  { id: 'launcher_gun', name: 'Heavy RPG', detail: 'Anti-vehicle launcher + 4 rockets', cost: 850 },
  { id: 'kevlar_armor', name: 'Tactical Kevlar Vest', detail: 'Restores Armor to 100', cost: 180 },
];

const DINER_ITEMS: ShopItem[] = [
  { id: 'snack_coffee', name: 'Espresso & Glazed Donut', detail: '+30 Health', cost: 20 },
  { id: 'snack_burger', name: 'Solis Double Combo', detail: '+65 Health', cost: 45 },
  { id: 'medkit_full', name: 'Trauma First-Aid Kit', detail: 'Full Health + 25 Armor', cost: 110 },
];

const CAFE_ITEMS: ShopItem[] = [
  { id: 'cafe_espresso', name: 'Solis Double Espresso', detail: '+25 Health', cost: 15 },
  { id: 'cafe_latte', name: 'Iced Caramel Latte & Croissant', detail: '+50 Health', cost: 35 },
  { id: 'cafe_smoothie', name: 'Barista Recovery Pack', detail: '+80 Health & +20 Armor', cost: 75 },
];

interface ShopModalProps {
  shop: ShopLocation | null;
  cash: number;
  health: number;
  maxHealth: number;
  armor: number;
  onBuy: (itemId: string) => { ok: boolean; message: string };
  onClose: () => void;
}

export function ShopModal({
  shop,
  cash,
  health,
  maxHealth,
  armor,
  onBuy,
  onClose,
}: ShopModalProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!shop) return null;

  const isGunShop = shop.kind === 'gunshop';
  const isCafe = shop.kind === 'cafe';
  const items = isGunShop ? GUN_SHOP_ITEMS : isCafe ? CAFE_ITEMS : DINER_ITEMS;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-zinc-950/76 p-5">
      <div className="w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-xl p-6 flex flex-col gap-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-lg border ${
                isGunShop
                  ? 'bg-rose-950/50 border-rose-500/40 text-rose-400'
                  : isCafe
                    ? 'bg-amber-950/50 border-amber-500/40 text-amber-400'
                    : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-400'
              }`}
            >
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">{shop.name}</h2>
              <p className="text-xs text-zinc-400">{shop.subtitle}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Leave shop"
            className="p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Player Balance & Vitals */}
        <div className="flex items-center justify-between gap-4 bg-zinc-900/80 border border-zinc-800 px-4 py-2.5 rounded-lg text-xs">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-zinc-200 font-mono-tabular">
              <Heart className="w-3.5 h-3.5 text-emerald-400" />
              {health}/{maxHealth}
            </span>
            <span className="flex items-center gap-1.5 text-zinc-200 font-mono-tabular">
              <Shield className="w-3.5 h-3.5 text-sky-400" />
              {armor}
            </span>
          </div>
          <span className="font-mono-tabular text-base font-bold text-emerald-400">
            ${cash}
          </span>
        </div>

        {/* Inventory List */}
        <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
          {items.map((item) => {
            const canAfford = cash >= item.cost;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 bg-zinc-900/60 border border-zinc-800 px-4 py-3 rounded-lg"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-100 truncate">{item.name}</div>
                  <div className="text-xs text-zinc-400">{item.detail}</div>
                </div>
                <button
                  onClick={() => {
                    const res = onBuy(item.id);
                    setStatusMsg(res.message);
                  }}
                  disabled={!canAfford}
                  className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 font-mono-tabular ${
                    canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  Buy ${item.cost}
                </button>
              </div>
            );
          })}
        </div>

        {statusMsg && (
          <div className="text-xs font-medium text-amber-300 text-center">{statusMsg}</div>
        )}

        <div className="flex justify-end pt-1">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Exit Store (Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
