import { Crosshair, Maximize2, Minus, Plus, Target } from 'lucide-react';
import { MouseEvent, TouchEvent, WheelEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CityLayout, WorldMapSnapshot } from '../types/game';

export type MapLayerFilter = 'all' | 'landmarks' | 'missions' | 'pickups' | 'traffic';

export interface SelectedMapFeature {
  id: string;
  title: string;
  category: string;
  detail: string;
  x: number;
  z: number;
  missionId?: string;
}

interface PauseCityMapProps {
  layout: CityLayout | null;
  snapshot: WorldMapSnapshot | null;
  filter: MapLayerFilter;
  onFilterChange: (filter: MapLayerFilter) => void;
  focusCoords: { x: number; z: number; zoom?: number; nonce: number } | null;
  selectedFeature: SelectedMapFeature | null;
  onSelectFeature: (feature: SelectedMapFeature | null) => void;
  onStartMission: (missionId: string) => void;
}

const WORLD_SPAN = 640; // covers full metropolis, East Beach, and NCIA International Airport

export function PauseCityMap({
  layout,
  snapshot,
  filter,
  onFilterChange,
  focusCoords,
  selectedFeature,
  onSelectFeature,
  onStartMission,
}: PauseCityMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panZ, setPanZ] = useState(55);
  const draggingRef = useRef<{ active: boolean; moved: boolean; lx: number; ly: number }>({
    active: false,
    moved: false,
    lx: 0,
    ly: 0,
  });

  useEffect(() => {
    if (!focusCoords) return;
    setPanX(focusCoords.x);
    setPanZ(focusCoords.z);
    setZoom(focusCoords.zoom ?? 1.9);
  }, [focusCoords]);

  const interactivePins = useMemo<SelectedMapFeature[]>(() => {
    if (!layout || !snapshot) return [];
    const pins: SelectedMapFeature[] = [];

    const showLandmarks = filter === 'all' || filter === 'landmarks';
    const showMissions = filter === 'all' || filter === 'missions';
    const showPickups = filter === 'all' || filter === 'pickups';
    const showTraffic = filter === 'all' || filter === 'traffic';

    if (showLandmarks) {
      pins.push({
        id: 'safehouse',
        title: layout.safeHouse.name,
        category: 'Safe House',
        detail: 'Rest & save game, clear Wanted Stars, garage vehicle delivery, contract board',
        x: layout.safeHouse.entryX,
        z: layout.safeHouse.entryZ,
      });
      pins.push({
        id: 'precinct',
        title: 'NCCPD Police Precinct',
        category: 'Law Enforcement',
        detail: 'Nicholas Cages City Police headquarters & patrol cruiser dispatch',
        x: layout.policeStationPos.x,
        z: layout.policeStationPos.z,
      });
      pins.push({
        id: 'respray',
        title: "Pay 'n' Spray Garage",
        category: 'Vehicle Service',
        detail: 'Drive inside and press F ($200) to repaint vehicle & clear Wanted Level',
        x: layout.resprayPos.x,
        z: layout.resprayPos.z,
      });
      pins.push({
        id: 'central-plaza',
        title: 'Central Plaza Park & Fountain',
        category: 'City Landmark',
        detail: 'Landscaped central square with palm avenues and cross-town fountain',
        x: 0,
        z: 0,
      });
      pins.push({
        id: 'east-beach',
        title: 'East Beach & Dunes',
        category: 'Coastal Zone',
        detail: 'Sculpted coastal sand dunes, boardwalk palms & ocean surf',
        x: 245,
        z: 0,
      });
      if (layout.airportBounds) {
        pins.push({
          id: 'airport-terminal',
          title: 'Nicholas Cages Intl Airport (NCIA)',
          category: 'International Airport',
          detail: 'Runway 09L/27R, passenger terminal, ATC tower, twin hangars & parked jets/prop planes',
          x: -60,
          z: 256,
        });
        pins.push({
          id: 'airport-helipad',
          title: 'NCIA Helipad & Aircraft Apron',
          category: 'Helipad & Hangars',
          detail: 'Maverick Chopper pad & open hangars with Hydra F-16 Fighter and Cessna 172',
          x: layout.airportBounds.helipadX,
          z: layout.airportBounds.helipadZ,
        });
      }
      for (const shop of layout.shops) {
        pins.push({
          id: `shop-${shop.id}`,
          title: shop.name,
          category:
            shop.kind === 'gunshop'
              ? 'Weapons & Armor'
              : shop.kind === 'cafe'
                ? 'Cafe & Espresso Bar'
                : '24/7 Diner & Medkits',
          detail: shop.subtitle,
          x: shop.entryX,
          z: shop.entryZ,
        });
      }
    }

    if (showMissions) {
      if (snapshot.activeMission) {
        pins.push({
          id: 'active-target',
          title: `${snapshot.activeMission.title} (Objective)`,
          category: `Stage ${snapshot.activeMission.stage}/${snapshot.activeMission.totalStages}`,
          detail: `${snapshot.activeMission.objective} · Reward $${snapshot.activeMission.reward}`,
          x: snapshot.activeMission.targetX,
          z: snapshot.activeMission.targetZ,
        });
      }
      for (const m of layout.missionStartSpots) {
        const done = snapshot.completedMissions.includes(m.id);
        pins.push({
          id: `mission-${m.id}`,
          title: m.title,
          category: done ? 'Contract Cleared' : 'Available Contract',
          detail: `${m.description} · Payout $${m.reward}`,
          x: m.x,
          z: m.z,
          missionId: m.id,
        });
      }
    }

    if (showPickups) {
      for (const p of snapshot.pickups) {
        const meta: Record<typeof p.kind, { title: string; detail: string }> = {
          cash: { title: 'Street Cash Stash', detail: '+$250 instant cash pickup' },
          health: { title: 'Trauma Medkit', detail: 'Restores +50 Health on pickup' },
          armor: { title: 'Kevlar Armor Vest', detail: 'Restores +50 Body Armor' },
          ammo: { title: 'Munitions Crate', detail: 'Refills ammo across all equipped firearms' },
        };
        pins.push({
          id: `pickup-${p.id}`,
          title: meta[p.kind].title,
          category: 'World Pickup',
          detail: meta[p.kind].detail,
          x: p.x,
          z: p.z,
        });
      }
    }

    if (showTraffic) {
      for (const v of snapshot.vehicles) {
        if (v.occupiedBy === 'player') continue;
        pins.push({
          id: `veh-${v.id}`,
          title: v.name,
          category:
            v.isAircraft
              ? v.occupiedBy === 'npc'
                ? 'Cruising Aircraft'
                : 'Flyable Aircraft'
              : v.occupiedBy === 'police'
                ? 'NCCPD Patrol Cruiser'
                : v.occupiedBy === 'none'
                  ? 'Parked Vehicle'
                  : 'Street Traffic',
          detail:
            v.isAircraft
              ? 'Walk near cockpit & press F to pilot (W: Throttle · Space: Climb · Shift: Descend)'
              : v.occupiedBy === 'none'
                ? 'Unoccupied ride ready to enter (Press F nearby)'
                : v.occupiedBy === 'police'
                  ? 'Active police cruiser patrolling city avenues'
                  : 'Civilian driver — can be hijacked (Press F)',
          x: v.x,
          z: v.z,
        });
      }
    }

    return pins;
  }, [layout, snapshot, filter]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layout || !snapshot) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 560;
    const baseScale = size / WORLD_SPAN;
    const scale = baseScale * zoom;
    const toScreenX = (wx: number) => size / 2 + (wx - panX) * scale;
    const toScreenY = (wz: number) => size / 2 + (wz - panZ) * scale;

    ctx.clearRect(0, 0, size, size);

    // 1. Ocean backdrop
    ctx.fillStyle = '#071c2c';
    ctx.fillRect(0, 0, size, size);

    // Subtle ocean bathymetry rings
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 2;
    const shoreX = toScreenX(272);
    const leftEdge = toScreenX(-layout.worldHalfSize);
    const topEdge = toScreenY(-layout.worldHalfSize);
    const landW = (layout.worldHalfSize * 2) * scale;
    ctx.strokeRect(leftEdge - 8 * scale, topEdge - 8 * scale, landW + 16 * scale, landW + 16 * scale);

    // 2. Mainland landmass + bluffs
    ctx.fillStyle = '#121923';
    ctx.fillRect(leftEdge, topEdge, landW, landW);

    // Outer coastal bluff fringe (west, north)
    ctx.fillStyle = '#19231f';
    ctx.fillRect(leftEdge, topEdge, 28 * scale, landW);
    ctx.fillRect(leftEdge, topEdge, landW, 28 * scale);

    // East Beach sculpted dunes strip (x: 234..272)
    const beachLeft = toScreenX(234);
    const beachWidth = Math.max(2, shoreX - beachLeft);
    ctx.fillStyle = '#a48a5c';
    ctx.fillRect(beachLeft, topEdge, beachWidth, landW);

    // Surf foam edge along east coast
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shoreX, topEdge);
    ctx.lineTo(shoreX, topEdge + landW);
    ctx.stroke();

    // Nicholas Cages International Airport Peninsula (south of city)
    if (layout.airportBounds) {
      const ab = layout.airportBounds;
      const apLeft = toScreenX(ab.minX);
      const apTop = toScreenY(ab.minZ);
      const apW = (ab.maxX - ab.minX) * scale;
      const apH = (ab.maxZ - ab.minZ) * scale;
      ctx.fillStyle = '#18202c';
      ctx.fillRect(apLeft, apTop, apW, apH);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(apLeft, apTop, apW, apH);

      // Runway 09L/27R
      ctx.fillStyle = '#090d14';
      ctx.fillRect(toScreenX(-204), toScreenY(ab.runwayZ - 12), 408 * scale, 24 * scale);
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = Math.max(1, 1.2 * scale);
      ctx.setLineDash([6 * zoom, 6 * zoom]);
      ctx.beginPath();
      ctx.moveTo(toScreenX(-196), toScreenY(ab.runwayZ));
      ctx.lineTo(toScreenX(196), toScreenY(ab.runwayZ));
      ctx.stroke();
      ctx.restore();

      // Helipad H ring
      ctx.beginPath();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.arc(toScreenX(ab.helipadX), toScreenY(ab.helipadZ), Math.max(4, 10 * scale), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Central Plaza Park & Fountain
    const parkLeft = toScreenX(-20);
    const parkTop = toScreenY(-20);
    ctx.fillStyle = '#1c4d2e';
    ctx.fillRect(parkLeft, parkTop, 40 * scale, 40 * scale);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(toScreenX(-2.3), parkTop, 4.6 * scale, 40 * scale);
    ctx.fillRect(parkLeft, toScreenY(-2.3), 40 * scale, 4.6 * scale);
    ctx.beginPath();
    ctx.fillStyle = '#38bdf8';
    ctx.arc(toScreenX(0), toScreenY(0), Math.max(2.5, 5.2 * scale), 0, Math.PI * 2);
    ctx.fill();

    // 4. Road Grid + dashed avenue centerlines
    ctx.strokeStyle = '#2c3748';
    ctx.lineWidth = Math.max(2, layout.roadWidth * scale);
    const gridMin = toScreenX(-228);
    const gridMax = toScreenX(228);
    const gridTop = toScreenY(-228);
    const gridBot = toScreenY(228);

    for (const rc of layout.roadCoords) {
      const rx = toScreenX(rc);
      const rz = toScreenY(rc);
      ctx.beginPath();
      ctx.moveTo(rx, gridTop);
      ctx.lineTo(rx, gridBot);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(gridMin, rz);
      ctx.lineTo(gridMax, rz);
      ctx.stroke();
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.lineWidth = Math.max(0.8, 0.7 * scale);
    ctx.setLineDash([4 * zoom, 5 * zoom]);
    for (const rc of layout.roadCoords) {
      const rx = toScreenX(rc);
      const rz = toScreenY(rc);
      ctx.beginPath();
      ctx.moveTo(rx, gridTop);
      ctx.lineTo(rx, gridBot);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gridMin, rz);
      ctx.lineTo(gridMax, rz);
      ctx.stroke();
    }
    ctx.restore();

    // 5. Building footprints
    for (const b of layout.colliders) {
      const bx = toScreenX(b.minX);
      const by = toScreenY(b.minZ);
      const bw = (b.maxX - b.minX) * scale;
      const bh = (b.maxZ - b.minZ) * scale;
      ctx.fillStyle = b.height > 26 ? '#263347' : '#1b2534';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(bx, by, bw, bh);
    }

    // 6. Cartographic District Labels
    const districts: Array<{ label: string; x: number; z: number }> = [
      { label: 'CENTRAL PLAZA', x: 0, z: -26 },
      { label: 'HARBOR DOCKS', x: 0, z: -180 },
      { label: 'WESTSIDE INDUSTRIAL', x: -165, z: 0 },
      { label: 'OCEAN DRIVE', x: 165, z: -60 },
      { label: 'EAST BEACH', x: 252, z: -85 },
      { label: 'NCIA INTL AIRPORT · RWY 09L/27R', x: 0, z: 328 },
    ];
    ctx.fillStyle = 'rgba(226, 232, 240, 0.36)';
    ctx.font = `700 ${Math.round(8.5 + Math.min(3, zoom))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of districts) {
      ctx.fillText(d.label, toScreenX(d.x), toScreenY(d.z));
    }

    const showLandmarks = filter === 'all' || filter === 'landmarks';
    const showMissions = filter === 'all' || filter === 'missions';
    const showPickups = filter === 'all' || filter === 'pickups';
    const showTraffic = filter === 'all' || filter === 'traffic';

    // 7. Sidewalk Pedestrians & Vehicles (bottom dynamic layer)
    if (showTraffic) {
      for (const ped of snapshot.pedestrians) {
        if (ped.isPolice) continue;
        const px = toScreenX(ped.x);
        const py = toScreenY(ped.z);
        ctx.beginPath();
        ctx.fillStyle = ped.panicked ? '#fb923c' : 'rgba(226, 232, 240, 0.52)';
        ctx.arc(px, py, Math.max(1.6, 1.6 * Math.sqrt(zoom)), 0, Math.PI * 2);
        ctx.fill();
      }

      for (const v of snapshot.vehicles) {
        if (v.occupiedBy === 'player') continue;
        const vx = toScreenX(v.x);
        const vy = toScreenY(v.z);
        if (v.isAircraft) {
          ctx.save();
          ctx.translate(vx, vy);
          ctx.rotate(-v.yaw + Math.PI);
          ctx.fillStyle = v.occupiedBy === 'npc' ? '#fde047' : '#22d3ee';
          ctx.beginPath();
          ctx.moveTo(0, -6.5);
          ctx.lineTo(5.5, 2.5);
          ctx.lineTo(1.5, 2.5);
          ctx.lineTo(1.5, 6);
          ctx.lineTo(-1.5, 6);
          ctx.lineTo(-1.5, 2.5);
          ctx.lineTo(-5.5, 2.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (v.occupiedBy === 'police') {
          ctx.save();
          ctx.translate(vx, vy);
          ctx.rotate(-v.yaw + Math.PI);
          ctx.fillStyle = snapshot.wantedStars > 0 ? '#ef4444' : '#38bdf8';
          ctx.fillRect(-3.2, -5, 6.4, 10);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.strokeRect(-3.2, -5, 6.4, 10);
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(vx, vy);
          ctx.rotate(-v.yaw + Math.PI);
          ctx.fillStyle = v.occupiedBy === 'none' ? '#a1a1aa' : '#64748b';
          ctx.fillRect(-2.1, -3.5, 4.2, 7.0);
          ctx.restore();
        }
      }

      // Foot police officers
      for (const ped of snapshot.pedestrians) {
        if (!ped.isPolice) continue;
        const px = toScreenX(ped.x);
        const py = toScreenY(ped.z);
        ctx.beginPath();
        ctx.fillStyle = '#3b82f6';
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // 8. World Pickups (Cash / Health / Armor / Ammo)
    if (showPickups) {
      const pickupColors: Record<'cash' | 'health' | 'armor' | 'ammo', { bg: string; glyph: string }> = {
        cash: { bg: '#22c55e', glyph: '$' },
        health: { bg: '#ef4444', glyph: '+' },
        armor: { bg: '#38bdf8', glyph: 'A' },
        ammo: { bg: '#f59e0b', glyph: '•' },
      };
      for (const p of snapshot.pickups) {
        const px = toScreenX(p.x);
        const py = toScreenY(p.z);
        const cfg = pickupColors[p.kind];
        ctx.beginPath();
        ctx.fillStyle = cfg.bg;
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09090b';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cfg.glyph, px, py + 0.5);
      }
    }

    // 9. Landmarks: Shops, Pay 'n' Spray, Precinct, Safe House
    const drawBadge = (
      wx: number,
      wz: number,
      bg: string,
      border: string,
      glyph: string,
      badgeSize = 14
    ) => {
      const sx = toScreenX(wx);
      const sy = toScreenY(wz);
      const half = badgeSize / 2;
      ctx.fillStyle = bg;
      ctx.fillRect(sx - half, sy - half, badgeSize, badgeSize);
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx - half, sy - half, badgeSize, badgeSize);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, sx, sy + 0.5);
    };

    if (showLandmarks) {
      // NCCPD Precinct
      drawBadge(layout.policeStationPos.x, layout.policeStationPos.z, '#1d4ed8', '#93c5fd', 'P', 15);
      // Pay 'n' Spray
      drawBadge(layout.resprayPos.x, layout.resprayPos.z, '#d97706', '#fde68a', 'S', 15);
      // Ocean View Safe House
      drawBadge(layout.safeHouse.entryX, layout.safeHouse.entryZ, '#0284c7', '#e0f2fe', 'H', 16);
      // NCIA Airport Terminal & Helipad
      if (layout.airportBounds) {
        drawBadge(-60, 256, '#0f766e', '#99f6e4', '✈', 16);
        drawBadge(layout.airportBounds.helipadX, layout.airportBounds.helipadZ, '#0e7490', '#bae6fd', 'H', 13);
      }
      // Shops & Cafes
      for (const shop of layout.shops) {
        if (shop.kind === 'gunshop') {
          drawBadge(shop.entryX, shop.entryZ, '#dc2626', '#fecaca', 'G', 15);
        } else if (shop.kind === 'cafe') {
          drawBadge(shop.entryX, shop.entryZ, '#b45309', '#fde68a', 'C', 15);
        } else {
          drawBadge(shop.entryX, shop.entryZ, '#059669', '#a7f3d0', '+', 15);
        }
      }
    }

    // 10. Mission Contracts & Active Route
    if (showMissions) {
      for (const m of layout.missionStartSpots) {
        const mx = toScreenX(m.x);
        const my = toScreenY(m.z);
        const done = snapshot.completedMissions.includes(m.id);
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = done ? '#065f46' : '#0891b2';
        ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.strokeStyle = done ? '#34d399' : '#a5f3fc';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-5.5, -5.5, 11, 11);
        ctx.restore();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(done ? '✓' : 'M', mx, my + 0.5);
      }

      if (snapshot.activeMission) {
        const tx = toScreenX(snapshot.activeMission.targetX);
        const ty = toScreenY(snapshot.activeMission.targetZ);
        const px = toScreenX(snapshot.playerX);
        const py = toScreenY(snapshot.playerZ);

        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.fillStyle = '#facc15';
        ctx.arc(tx, ty, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // 11. Selected Feature Reticle
    if (selectedFeature) {
      const fx = toScreenX(selectedFeature.x);
      const fy = toScreenY(selectedFeature.z);
      ctx.beginPath();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.arc(fx, fy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 12. Player Icon & Heading Cone
    const playerSX = toScreenX(snapshot.playerX);
    const playerSY = toScreenY(snapshot.playerZ);
    ctx.save();
    ctx.translate(playerSX, playerSY);
    ctx.rotate(-snapshot.playerYaw + Math.PI);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -30);
    ctx.lineTo(14, -30);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.lineTo(6.5, 6.5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6.5, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [layout, snapshot, filter, zoom, panX, panZ, selectedFeature]);

  const handleWheel = (e: WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    setZoom((z) => Math.max(1, Math.min(3.8, Number((z * factor).toFixed(2)))));
  };

  const handleMouseDown = (e: MouseEvent<HTMLCanvasElement>) => {
    draggingRef.current = { active: true, moved: false, lx: e.clientX, ly: e.clientY };
  };

  const handleMouseMove = (e: MouseEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.lx;
    const dy = e.clientY - draggingRef.current.ly;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      draggingRef.current.moved = true;
    }
    draggingRef.current.lx = e.clientX;
    draggingRef.current.ly = e.clientY;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = (rect.width / WORLD_SPAN) * zoom;
    setPanX((x) => Math.max(-260, Math.min(260, x - dx / scale)));
    setPanZ((z) => Math.max(-250, Math.min(350, z - dy / scale)));
  };

  const inspectAtClientPos = (clientX: number, clientY: number) => {
    if (!canvasRef.current || !snapshot) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = ((clientX - rect.left) / rect.width) * 560;
    const cy = ((clientY - rect.top) / rect.height) * 560;
    const scale = (560 / WORLD_SPAN) * zoom;
    const wx = panX + (cx - 280) / scale;
    const wz = panZ + (cy - 280) / scale;

    let closest: SelectedMapFeature | null = null;
    let bestPxDist = 24;
    for (const pin of interactivePins) {
      const d = Math.hypot((pin.x - wx) * scale, (pin.z - wz) * scale);
      if (d < bestPxDist) {
        bestPxDist = d;
        closest = pin;
      }
    }
    onSelectFeature(closest);
  };

  const handleMouseUp = (e: MouseEvent<HTMLCanvasElement>) => {
    const wasMoved = draggingRef.current.moved;
    draggingRef.current.active = false;
    if (wasMoved) return;
    inspectAtClientPos(e.clientX, e.clientY);
  };

  const handleTouchStart = (e: TouchEvent<HTMLCanvasElement>) => {
    const t = e.touches[0];
    if (!t) return;
    draggingRef.current = { active: true, moved: false, lx: t.clientX, ly: t.clientY };
  };

  const handleTouchMove = (e: TouchEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current.active) return;
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - draggingRef.current.lx;
    const dy = t.clientY - draggingRef.current.ly;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      draggingRef.current.moved = true;
    }
    draggingRef.current.lx = t.clientX;
    draggingRef.current.ly = t.clientY;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = (rect.width / WORLD_SPAN) * zoom;
    setPanX((x) => Math.max(-260, Math.min(260, x - dx / scale)));
    setPanZ((z) => Math.max(-250, Math.min(350, z - dy / scale)));
  };

  const handleTouchEnd = (e: TouchEvent<HTMLCanvasElement>) => {
    const wasMoved = draggingRef.current.moved;
    const lx = draggingRef.current.lx;
    const ly = draggingRef.current.ly;
    draggingRef.current.active = false;
    if (wasMoved) return;
    const t = e.changedTouches[0];
    inspectAtClientPos(t ? t.clientX : lx, t ? t.clientY : ly);
  };

  const filterTabs: Array<{ id: MapLayerFilter; label: string }> = [
    { id: 'all', label: 'All Features' },
    { id: 'landmarks', label: 'Landmarks' },
    { id: 'missions', label: 'Missions' },
    { id: 'pickups', label: 'Pickups' },
    { id: 'traffic', label: 'Traffic & Police' },
  ];

  const distMeters =
    selectedFeature && snapshot
      ? Math.round(Math.hypot(selectedFeature.x - snapshot.playerX, selectedFeature.z - snapshot.playerZ))
      : null;

  return (
    <div className="flex flex-col gap-3 min-w-0">
      {/* Map Toolbar: Layer Filter + Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-zinc-800">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onFilterChange(tab.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setZoom((z) => Math.min(3.8, Number((z * 1.25).toFixed(2))))}
            title="Zoom In"
            aria-label="Zoom In"
            className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(1, Number((z * 0.8).toFixed(2))))}
            title="Zoom Out"
            aria-label="Zoom Out"
            className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              if (snapshot) {
                setPanX(snapshot.playerX);
                setPanZ(snapshot.playerZ);
                setZoom(2.1);
              }
            }}
            title="Center on Player"
            aria-label="Center on Player"
            className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded transition-colors cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-amber-400" />
          </button>
          <button
            onClick={() => {
              setPanX(0);
              setPanZ(55);
              setZoom(1);
            }}
            title="Reset Full City View"
            aria-label="Reset Full City View"
            className="p-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Full City Map Canvas */}
      <div className="relative bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
        <canvas
          ref={canvasRef}
          width={560}
          height={560}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            draggingRef.current.active = false;
          }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="block w-full aspect-square max-h-[340px] sm:max-h-[460px] object-contain cursor-grab active:cursor-grabbing select-none touch-none"
        />
        <div className="px-3 py-1.5 border-t border-zinc-800 bg-zinc-950/90 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
          <span>
            Zone: <strong className="text-zinc-200">{snapshot?.district ?? 'Downtown Core'}</strong>
          </span>
          <span className="font-mono-tabular">
            Zoom ({zoom.toFixed(1)}x) · Drag to pan · Tap icon to inspect
          </span>
        </div>
      </div>

      {/* Selected Pin Inspector */}
      <div className="bg-zinc-900/75 border border-zinc-800 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 min-h-[54px]">
        {selectedFeature ? (
          <>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-white truncate">{selectedFeature.title}</span>
                <span className="text-zinc-500" aria-hidden="true">·</span>
                <span className="text-amber-300 font-medium whitespace-nowrap">
                  {selectedFeature.category}
                </span>
                {distMeters !== null && (
                  <>
                    <span className="text-zinc-500" aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-zinc-400 whitespace-nowrap">
                      {distMeters}m away
                    </span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">{selectedFeature.detail}</p>
            </div>
            {selectedFeature.missionId && (
              <button
                onClick={() => onStartMission(selectedFeature.missionId!)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Target className="w-3.5 h-3.5" />
                <span>Start Contract</span>
              </button>
            )}
          </>
        ) : (
          <div className="text-xs text-zinc-400">
            Click any marker on the city map or pick a feature from the directory to locate and inspect it.
          </div>
        )}
      </div>
    </div>
  );
}
