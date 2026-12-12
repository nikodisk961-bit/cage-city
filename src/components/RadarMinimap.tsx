import { Heart, Shield } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CityLayout, RadarBlip } from '../types/game';

interface RadarMinimapProps {
  layout: CityLayout | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: RadarBlip[];
  wantedStars: number;
  health: number;
  maxHealth: number;
  armor: number;
  inVehicle: boolean;
  vehicleHealth: number;
  compact?: boolean;
}

export function RadarMinimap({
  layout,
  playerX,
  playerZ,
  playerYaw,
  blips,
  wantedStars,
  health,
  maxHealth,
  armor,
  inVehicle,
  vehicleHealth,
  compact = false,
}: RadarMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layout) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 224;
    const h = 148;
    const halfW = w / 2;
    const halfH = h / 2;
    const scale = 0.52;

    ctx.clearRect(0, 0, w, h);

    // Base dark map background (ocean outside island)
    ctx.fillStyle = '#0a2538';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(halfW, halfH);

    // City landmass & East Beach sand strip
    const landMinX = (-layout.worldHalfSize - playerX) * scale;
    const landMinZ = (-layout.worldHalfSize - playerZ) * scale;
    const landSize = layout.worldHalfSize * 2 * scale;
    ctx.fillStyle = '#10161f';
    ctx.fillRect(landMinX, landMinZ, landSize, landSize);

    const beachX = (234 - playerX) * scale;
    ctx.fillStyle = '#9c845a';
    ctx.fillRect(beachX, landMinZ, 34 * scale, landSize);

    // Nicholas Cages International Airport Peninsula (south of city)
    if (layout.airportBounds) {
      const ab = layout.airportBounds;
      const apX = (ab.minX - playerX) * scale;
      const apZ = (ab.minZ - playerZ) * scale;
      const apW = (ab.maxX - ab.minX) * scale;
      const apH = (ab.maxZ - ab.minZ) * scale;
      ctx.fillStyle = '#18202c';
      ctx.fillRect(apX, apZ, apW, apH);

      // Runway 09L/27R
      ctx.fillStyle = '#090d14';
      ctx.fillRect((-204 - playerX) * scale, (ab.runwayZ - 12 - playerZ) * scale, 408 * scale, 24 * scale);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo((-196 - playerX) * scale, (ab.runwayZ - playerZ) * scale);
      ctx.lineTo((196 - playerX) * scale, (ab.runwayZ - playerZ) * scale);
      ctx.stroke();
      ctx.setLineDash([]);

      // Helipad H ring
      ctx.beginPath();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.arc((ab.helipadX - playerX) * scale, (ab.helipadZ - playerZ) * scale, 9 * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Central Plaza green park
    const parkX = (-20 - playerX) * scale;
    const parkZ = (-20 - playerZ) * scale;
    ctx.fillStyle = '#1f4d2c';
    ctx.fillRect(parkX, parkZ, 40 * scale, 40 * scale);

    // Road grid
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = layout.roadWidth * scale;
    for (const rc of layout.roadCoords) {
      const rx = (rc - playerX) * scale;
      const rz = (rc - playerZ) * scale;
      ctx.beginPath();
      ctx.moveTo(rx, landMinZ);
      ctx.lineTo(rx, landMinZ + landSize);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(landMinX, rz);
      ctx.lineTo(landMinX + landSize, rz);
      ctx.stroke();
    }

    // Building footprints
    ctx.fillStyle = '#1d2735';
    for (const b of layout.colliders) {
      const bx = (b.minX - playerX) * scale;
      const bz = (b.minZ - playerZ) * scale;
      const bw = (b.maxX - b.minX) * scale;
      const bd = (b.maxZ - b.minZ) * scale;
      if (bx + bw < -halfW || bx > halfW || bz + bd < -halfH || bz > halfH) continue;
      ctx.fillRect(bx, bz, bw, bd);
    }

    // Clamp & draw blips inside the rectangular box perimeter
    const padX = halfW - 11;
    const padZ = halfH - 11;
    const clampToBox = (x: number, z: number): [number, number] => {
      if (Math.abs(x) <= padX && Math.abs(z) <= padZ) return [x, z];
      const tx = Math.abs(x) > 0.001 ? padX / Math.abs(x) : 999;
      const tz = Math.abs(z) > 0.001 ? padZ / Math.abs(z) : 999;
      const t = Math.min(tx, tz);
      return [x * t, z * t];
    };

    for (const blip of blips) {
      const [dx, dz] = clampToBox((blip.x - playerX) * scale, (blip.z - playerZ) * scale);

      if (blip.kind === 'police') {
        ctx.beginPath();
        ctx.fillStyle = Date.now() % 380 < 190 ? '#ef4444' : '#3b82f6';
        ctx.arc(dx, dz, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (blip.kind === 'police_patrol') {
        ctx.beginPath();
        ctx.fillStyle = '#38bdf8';
        ctx.arc(dx, dz, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'gunshop') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(dx - 5.5, dz - 5.5, 11, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('G', dx, dz + 0.5);
      } else if (blip.kind === 'diner') {
        ctx.fillStyle = '#059669';
        ctx.fillRect(dx - 5.5, dz - 5.5, 11, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', dx, dz + 0.5);
      } else if (blip.kind === 'cafe') {
        ctx.fillStyle = '#b45309';
        ctx.fillRect(dx - 5.5, dz - 5.5, 11, 11);
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('C', dx, dz + 0.5);
      } else if (blip.kind === 'respray') {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(dx - 5.5, dz - 5.5, 11, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('S', dx, dz + 0.5);
      } else if (blip.kind === 'airport') {
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(dx - 5.5, dz - 5.5, 11, 11);
        ctx.strokeStyle = '#99f6e4';
        ctx.lineWidth = 1;
        ctx.strokeRect(dx - 5.5, dz - 5.5, 11, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✈', dx, dz + 0.5);
      } else if (blip.kind === 'aircraft') {
        ctx.save();
        ctx.translate(dx, dz);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#67e8f9';
        ctx.fillRect(-2.5, -2.5, 5, 5);
        ctx.restore();
      } else if (blip.kind === 'safehouse') {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(dx - 5.5, dz - 5.5, 11, 11);
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1;
        ctx.strokeRect(dx - 5.5, dz - 5.5, 11, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('H', dx, dz + 0.5);
      } else if (blip.kind === 'target') {
        ctx.beginPath();
        ctx.fillStyle = '#facc15';
        ctx.arc(dx, dz, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (blip.kind === 'mission') {
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(dx - 3.5, dz - 3.5, 7, 7);
      }
    }

    // Player view cone + heading arrow
    ctx.save();
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-16, -34);
    ctx.lineTo(16, -34);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.8, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.8, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // North badge top center
    ctx.fillStyle = 'rgba(9, 9, 11, 0.8)';
    ctx.fillRect(halfW - 8, 2, 16, 12);
    ctx.fillStyle = '#e4e4e7';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', halfW, 8.5);
  }, [layout, playerX, playerZ, playerYaw, blips, wantedStars]);

  const hpPct = Math.max(0, Math.min(100, (health / Math.max(1, maxHealth)) * 100));
  const armorPct = Math.max(0, Math.min(100, armor));
  const hpLow = hpPct < 30;
  const sirenFlash = wantedStars > 0 && Date.now() % 480 < 240;

  return (
    <div className="pointer-events-none flex flex-col items-start gap-1.5">
      {/* Rectangular Box Minimap + Health/Armor Bars directly underneath */}
      <div
        className={`bg-zinc-950/92 p-1 rounded-md border-2 shadow-xl transition-colors ${
          wantedStars > 0
            ? sirenFlash
              ? 'border-rose-500'
              : 'border-sky-500'
            : 'border-zinc-800'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={224}
          height={148}
          className={
            compact
              ? 'block w-[138px] h-[90px] sm:w-[168px] sm:h-[110px] rounded-[2px]'
              : 'block w-[192px] h-[126px] sm:w-[224px] sm:h-[148px] rounded-[2px]'
          }
        />

        {/* Health & Armor Bars Directly Under Minimap */}
        <div className="mt-1 grid grid-cols-2 gap-1 px-0.5 pb-0.5">
          <div className="flex items-center gap-1 bg-zinc-900/90 px-1.5 py-0.5 sm:py-1 rounded-[3px]">
            <Heart
              className={`w-3 h-3 shrink-0 ${hpLow ? 'text-rose-500' : 'text-emerald-400'}`}
            />
            <div className="flex-1 h-1.5 sm:h-2 bg-zinc-800 rounded-[2px] overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  hpLow ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[9px] sm:text-[10px] font-semibold text-zinc-200 w-5 sm:w-6 text-right">
              {health}
            </span>
          </div>

          <div className="flex items-center gap-1 bg-zinc-900/90 px-1.5 py-0.5 sm:py-1 rounded-[3px]">
            <Shield className="w-3 h-3 text-sky-400 shrink-0" />
            <div className="flex-1 h-1.5 sm:h-2 bg-zinc-800 rounded-[2px] overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-all duration-150"
                style={{ width: `${armorPct}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[9px] sm:text-[10px] font-semibold text-zinc-200 w-5 sm:w-6 text-right">
              {armor}
            </span>
          </div>
        </div>

        {inVehicle && (
          <div className="mt-0.5 px-0.5 pb-0.5 flex items-center gap-2">
            <span className="text-[9px] sm:text-[10px] font-medium text-zinc-400">Chassis</span>
            <div className="flex-1 h-1.5 bg-zinc-800 rounded-[2px] overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-150"
                style={{ width: `${Math.max(0, Math.min(100, vehicleHealth))}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[9px] sm:text-[10px] text-zinc-300">
              {vehicleHealth}%
            </span>
          </div>
        )}
      </div>

      {/* Clean unboxed legend */}
      {!compact && (
        <div className="flex items-center gap-2 text-[11px] text-zinc-300 bg-zinc-950/88 border border-zinc-800 px-2.5 py-1 rounded">
          <span className="text-sky-400 font-semibold">H</span>
          <span>Home</span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="text-rose-400 font-semibold">G</span>
          <span>Guns</span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="text-emerald-400 font-semibold">+</span>
          <span>24/7</span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="text-amber-300 font-semibold">C</span>
          <span>Cafe</span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="text-amber-400 font-semibold">S</span>
          <span>Spray</span>
        </div>
      )}
    </div>
  );
}
