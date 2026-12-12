import * as THREE from 'three';

export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  buildingNormal: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  sandNormal: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  rock: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  soil: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  respraySign: THREE.CanvasTexture;
  ammuNationSign: THREE.CanvasTexture;
  dinerSign: THREE.CanvasTexture;
  cafeSign: THREE.CanvasTexture;
  policeSign: THREE.CanvasTexture;
  safeHouseSign: THREE.CanvasTexture;
  airportSign: THREE.CanvasTexture;
  skidMark: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const textures: THREE.CanvasTexture[] = [];

  // 1. Rich Asphalt texture with subtle wear, tar seams, and aggregate
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#1f2126';
  actx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 24 + Math.floor(Math.random() * 28);
    actx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    actx.fillRect(x, y, 2, 2);
  }
  // Subtle tar crack lines
  actx.strokeStyle = 'rgba(12, 13, 16, 0.55)';
  actx.lineWidth = 1.5;
  for (let c = 0; c < 6; c++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    actx.beginPath();
    actx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) {
      cx += (Math.random() - 0.5) * 45;
      cy += (Math.random() - 0.5) * 45;
      actx.lineTo(cx, cy);
    }
    actx.stroke();
  }
  const asphalt = new THREE.CanvasTexture(asphaltCanvas);
  asphalt.colorSpace = THREE.SRGBColorSpace;
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(38, 38);
  asphalt.anisotropy = maxAnisotropy;
  textures.push(asphalt);

  // 1b. Asphalt micro-bump/normal map (linear space)
  const normCanvas = document.createElement('canvas');
  normCanvas.width = 256;
  normCanvas.height = 256;
  const nctx = normCanvas.getContext('2d')!;
  nctx.fillStyle = 'rgb(128,128,255)';
  nctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const r = 112 + Math.floor(Math.random() * 32);
    const g = 112 + Math.floor(Math.random() * 32);
    nctx.fillStyle = `rgb(${r},${g},255)`;
    nctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltNormal = new THREE.CanvasTexture(normCanvas);
  asphaltNormal.wrapS = THREE.RepeatWrapping;
  asphaltNormal.wrapT = THREE.RepeatWrapping;
  asphaltNormal.repeat.set(44, 44);
  textures.push(asphaltNormal);

  // 2. Concrete sidewalk tiles with subtle weathering, expansion joints & normal map
  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = 512;
  sideCanvas.height = 512;
  const sctx = sideCanvas.getContext('2d')!;
  sctx.fillStyle = '#9aa0a8';
  sctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const shade = 122 + Math.floor(Math.random() * 44);
    sctx.fillStyle = `rgba(${shade},${shade},${shade + 4},0.38)`;
    sctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + (i % 2), 2);
  }
  sctx.strokeStyle = '#5b6069';
  sctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    sctx.beginPath();
    sctx.moveTo(i, 0);
    sctx.lineTo(i, 512);
    sctx.stroke();
    sctx.beginPath();
    sctx.moveTo(0, i);
    sctx.lineTo(512, i);
    sctx.stroke();
    // Subtle sun-bleached edge bevel beside each paver joint
    sctx.strokeStyle = 'rgba(220,224,230,0.22)';
    sctx.lineWidth = 1.5;
    sctx.beginPath();
    sctx.moveTo(i + 3, 0);
    sctx.lineTo(i + 3, 512);
    sctx.stroke();
    sctx.strokeStyle = '#5b6069';
    sctx.lineWidth = 3;
  }
  const sidewalk = new THREE.CanvasTexture(sideCanvas);
  sidewalk.colorSpace = THREE.SRGBColorSpace;
  sidewalk.wrapS = THREE.RepeatWrapping;
  sidewalk.wrapT = THREE.RepeatWrapping;
  sidewalk.repeat.set(6, 6);
  sidewalk.anisotropy = maxAnisotropy;
  textures.push(sidewalk);

  const sideNormCanvas = document.createElement('canvas');
  sideNormCanvas.width = 256;
  sideNormCanvas.height = 256;
  const snc = sideNormCanvas.getContext('2d')!;
  snc.fillStyle = 'rgb(128,128,255)';
  snc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const r = 116 + Math.floor(Math.random() * 24);
    const g = 116 + Math.floor(Math.random() * 24);
    snc.fillStyle = `rgb(${r},${g},255)`;
    snc.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  snc.strokeStyle = 'rgb(70,70,220)';
  snc.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    snc.beginPath();
    snc.moveTo(i, 0);
    snc.lineTo(i, 256);
    snc.stroke();
    snc.beginPath();
    snc.moveTo(0, i);
    snc.lineTo(256, i);
    snc.stroke();
  }
  const sidewalkNormal = new THREE.CanvasTexture(sideNormCanvas);
  sidewalkNormal.wrapS = THREE.RepeatWrapping;
  sidewalkNormal.wrapT = THREE.RepeatWrapping;
  sidewalkNormal.repeat.set(6, 6);
  textures.push(sidewalkNormal);

  // 3. Detailed Building Facades with mullions, stone masonry courses, blinds & normal relief
  const palettes = [
    { wall: '#cec6bc', frame: '#2e3440', glass: '#568ea6', lit: '#fde68a', sill: '#9ca3af' },
    { wall: '#28303d', frame: '#111827', glass: '#386fa4', lit: '#fef08a', sill: '#475569' },
    { wall: '#b87d63', frame: '#3d2a22', glass: '#6b9ac4', lit: '#fed7aa', sill: '#785a4c' },
    { wall: '#b8c1cc', frame: '#334155', glass: '#4b86b4', lit: '#fef9c3', sill: '#64748b' },
  ];

  const buildingFacades = palettes.map((pal) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = pal.wall;
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle stone / concrete grain across facade piers
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * 512, Math.random() * 1024, 4, 2);
    }

    const cols = 5;
    const rows = 14;
    const padX = 16;
    const padY = 14;
    const winW = (512 - padX * (cols + 1)) / cols;
    const winH = (1024 - padY * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      // Floor slab seam & shadow reveal
      ctx.fillStyle = pal.sill;
      ctx.fillRect(0, r * (winH + padY), 512, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, r * (winH + padY) + 5, 512, 2);

      for (let col = 0; col < cols; col++) {
        const x = padX + col * (winW + padX);
        const y = padY + r * (winH + padY);
        ctx.fillStyle = pal.frame;
        ctx.fillRect(x - 3, y - 3, winW + 6, winH + 6);

        const isLit = Math.random() > 0.62;
        const grad = ctx.createLinearGradient(x, y, x, y + winH);
        if (isLit) {
          grad.addColorStop(0, pal.lit);
          grad.addColorStop(1, '#d97706');
        } else {
          grad.addColorStop(0, pal.glass);
          grad.addColorStop(1, '#1e293b');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, winW, winH);

        // Diagonal sky reflection sheen + interior venetian blinds
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + 2, y + 2, winW * 0.35, winH * 0.32);
        ctx.fillStyle = pal.frame;
        ctx.fillRect(x + winW * 0.5 - 1, y, 2, winH);
        ctx.fillRect(x, y + winH * 0.55, winW, 2);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    textures.push(tex);
    return tex;
  });

  // Matching recessed window + stone course normal map for all building facades
  const bNormCanvas = document.createElement('canvas');
  bNormCanvas.width = 512;
  bNormCanvas.height = 1024;
  const bnctx = bNormCanvas.getContext('2d')!;
  bnctx.fillStyle = 'rgb(128,128,255)';
  bnctx.fillRect(0, 0, 512, 1024);
  {
    const cols = 5;
    const rows = 14;
    const padX = 16;
    const padY = 14;
    const winW = (512 - padX * (cols + 1)) / cols;
    const winH = (1024 - padY * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) {
      bnctx.fillStyle = 'rgb(128,170,255)';
      bnctx.fillRect(0, r * (winH + padY), 512, 4);
      for (let col = 0; col < cols; col++) {
        const x = padX + col * (winW + padX);
        const y = padY + r * (winH + padY);
        // Beveled recessed window frame
        bnctx.fillStyle = 'rgb(128,96,240)';
        bnctx.fillRect(x - 3, y - 3, winW + 6, 3);
        bnctx.fillStyle = 'rgb(128,162,240)';
        bnctx.fillRect(x - 3, y + winH, winW + 6, 3);
        bnctx.fillStyle = 'rgb(96,128,240)';
        bnctx.fillRect(x - 3, y, 3, winH);
        bnctx.fillStyle = 'rgb(162,128,240)';
        bnctx.fillRect(x + winW, y, 3, winH);
      }
    }
  }
  const buildingNormal = new THREE.CanvasTexture(bNormCanvas);
  buildingNormal.wrapS = THREE.RepeatWrapping;
  buildingNormal.wrapT = THREE.RepeatWrapping;
  textures.push(buildingNormal);

  // 4. Ocean water surface texture with wave crests + normal map
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 512;
  waterCanvas.height = 512;
  const wctx = waterCanvas.getContext('2d')!;
  wctx.fillStyle = '#0c5c75';
  wctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    wctx.fillStyle =
      i % 3 === 0
        ? 'rgba(125,211,252,0.18)'
        : i % 2 === 0
        ? 'rgba(14,116,144,0.32)'
        : 'rgba(8,47,73,0.3)';
    wctx.fillRect(Math.random() * 512, Math.random() * 512, 22 + Math.random() * 48, 3);
  }
  const water = new THREE.CanvasTexture(waterCanvas);
  water.colorSpace = THREE.SRGBColorSpace;
  water.wrapS = THREE.RepeatWrapping;
  water.wrapT = THREE.RepeatWrapping;
  water.repeat.set(48, 48);
  water.anisotropy = maxAnisotropy;
  textures.push(water);

  const waterNormCanvas = document.createElement('canvas');
  waterNormCanvas.width = 256;
  waterNormCanvas.height = 256;
  const wnctx = waterNormCanvas.getContext('2d')!;
  wnctx.fillStyle = 'rgb(128,128,255)';
  wnctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const gx =
        128 +
        Math.sin(x * 0.14 + Math.cos(y * 0.08) * 1.6) * 26 +
        Math.cos(y * 0.21 - x * 0.07) * 14;
      const gy =
        128 +
        Math.cos(y * 0.16 + Math.sin(x * 0.09) * 1.4) * 28 +
        Math.sin(x * 0.12 + y * 0.05) * 12;
      wnctx.fillStyle = `rgb(${Math.round(gx)},${Math.round(gy)},255)`;
      wnctx.fillRect(x, y, 2, 2);
    }
  }
  const waterNormal = new THREE.CanvasTexture(waterNormCanvas);
  waterNormal.wrapS = THREE.RepeatWrapping;
  waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(56, 56);
  textures.push(waterNormal);

  // 5. Coastal beach sand texture + wind-rippled normal map
  const sandCanvas = document.createElement('canvas');
  sandCanvas.width = 512;
  sandCanvas.height = 512;
  const sndCtx = sandCanvas.getContext('2d')!;
  sndCtx.fillStyle = '#e4cc9a';
  sndCtx.fillRect(0, 0, 512, 512);
  // Subtle wind-blown dune ripple bands
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.12) * 8 + Math.cos(y * 0.045) * 5;
    sndCtx.fillStyle = wave > 0 ? 'rgba(255,244,218,0.11)' : 'rgba(176,144,96,0.12)';
    sndCtx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 12000; i++) {
    const v = 190 + Math.floor(Math.random() * 52);
    sndCtx.fillStyle = `rgb(${v},${v - 18},${v - 56})`;
    sndCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const sand = new THREE.CanvasTexture(sandCanvas);
  sand.colorSpace = THREE.SRGBColorSpace;
  sand.wrapS = THREE.RepeatWrapping;
  sand.wrapT = THREE.RepeatWrapping;
  sand.repeat.set(16, 16);
  sand.anisotropy = maxAnisotropy;
  textures.push(sand);

  const sandNormCanvas = document.createElement('canvas');
  sandNormCanvas.width = 256;
  sandNormCanvas.height = 256;
  const snctx = sandNormCanvas.getContext('2d')!;
  snctx.fillStyle = 'rgb(128,128,255)';
  snctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const ripple = Math.sin(y * 0.25) * 18;
    for (let x = 0; x < 256; x += 2) {
      const grain = (Math.random() - 0.5) * 14;
      const r = Math.round(128 + grain);
      const g = Math.round(128 + ripple + grain * 0.7);
      snctx.fillStyle = `rgb(${r},${g},255)`;
      snctx.fillRect(x, y, 2, 2);
    }
  }
  const sandNormal = new THREE.CanvasTexture(sandNormCanvas);
  sandNormal.wrapS = THREE.RepeatWrapping;
  sandNormal.wrapT = THREE.RepeatWrapping;
  sandNormal.repeat.set(22, 22);
  textures.push(sandNormal);

  // 5b. Natural Turf / Meadow Grass + Normal Map
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gctx = grassCanvas.getContext('2d')!;
  gctx.fillStyle = '#3b6b35';
  gctx.fillRect(0, 0, 512, 512);
  // Organic clover / dry patch mottling
  for (let i = 0; i < 160; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const rad = 14 + Math.random() * 34;
    gctx.fillStyle =
      i % 3 === 0
        ? 'rgba(78, 122, 56, 0.22)'
        : i % 3 === 1
        ? 'rgba(42, 82, 39, 0.24)'
        : 'rgba(108, 118, 62, 0.16)';
    gctx.beginPath();
    gctx.arc(gx, gy, rad, 0, Math.PI * 2);
    gctx.fill();
  }
  // Fine grass blades
  for (let i = 0; i < 14000; i++) {
    const bx = Math.random() * 512;
    const by = Math.random() * 512;
    const g = 88 + Math.floor(Math.random() * 56);
    const r = Math.floor(g * 0.62 + Math.random() * 14);
    const b = Math.floor(g * 0.44);
    gctx.fillStyle = `rgb(${r},${g},${b})`;
    gctx.fillRect(bx, by, 2, 4);
  }
  const grass = new THREE.CanvasTexture(grassCanvas);
  grass.colorSpace = THREE.SRGBColorSpace;
  grass.wrapS = THREE.RepeatWrapping;
  grass.wrapT = THREE.RepeatWrapping;
  grass.repeat.set(14, 14);
  grass.anisotropy = maxAnisotropy;
  textures.push(grass);

  const grassNormCanvas = document.createElement('canvas');
  grassNormCanvas.width = 256;
  grassNormCanvas.height = 256;
  const gnctx = grassNormCanvas.getContext('2d')!;
  gnctx.fillStyle = 'rgb(128,128,255)';
  gnctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8500; i++) {
    const r = 98 + Math.floor(Math.random() * 60);
    const g = 98 + Math.floor(Math.random() * 60);
    gnctx.fillStyle = `rgb(${r},${g},255)`;
    gnctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 3);
  }
  const grassNormal = new THREE.CanvasTexture(grassNormCanvas);
  grassNormal.wrapS = THREE.RepeatWrapping;
  grassNormal.wrapT = THREE.RepeatWrapping;
  grassNormal.repeat.set(18, 18);
  textures.push(grassNormal);

  // 5c. Stratified Coastal Granite / Cliff Rock + Normal Map
  const rockCanvas = document.createElement('canvas');
  rockCanvas.width = 512;
  rockCanvas.height = 512;
  const rctx = rockCanvas.getContext('2d')!;
  rctx.fillStyle = '#6c6862';
  rctx.fillRect(0, 0, 512, 512);
  // Sedimentary mineral strata bands
  for (let y = 0; y < 512; y += 6) {
    const tone = 82 + Math.floor(Math.sin(y * 0.08) * 18 + Math.random() * 24);
    rctx.fillStyle = `rgba(${tone + 6},${tone + 2},${tone - 4},0.35)`;
    rctx.fillRect(0, y, 512, 6);
  }
  // Rock grain & moss speckles
  for (let i = 0; i < 12000; i++) {
    const v = 64 + Math.floor(Math.random() * 82);
    rctx.fillStyle = `rgba(${v + 4},${v},${v - 5},0.55)`;
    rctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  // Dark rock fissures
  rctx.strokeStyle = 'rgba(28,26,24,0.52)';
  rctx.lineWidth = 2;
  for (let f = 0; f < 16; f++) {
    let fx = Math.random() * 512;
    let fy = Math.random() * 512;
    rctx.beginPath();
    rctx.moveTo(fx, fy);
    for (let s = 0; s < 7; s++) {
      fx += 14 + Math.random() * 28;
      fy += (Math.random() - 0.5) * 24;
      rctx.lineTo(fx, fy);
    }
    rctx.stroke();
  }
  const rock = new THREE.CanvasTexture(rockCanvas);
  rock.colorSpace = THREE.SRGBColorSpace;
  rock.wrapS = THREE.RepeatWrapping;
  rock.wrapT = THREE.RepeatWrapping;
  rock.repeat.set(10, 10);
  rock.anisotropy = maxAnisotropy;
  textures.push(rock);

  const rockNormCanvas = document.createElement('canvas');
  rockNormCanvas.width = 256;
  rockNormCanvas.height = 256;
  const rnctx = rockNormCanvas.getContext('2d')!;
  rnctx.fillStyle = 'rgb(128,128,255)';
  rnctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7500; i++) {
    const r = 84 + Math.floor(Math.random() * 88);
    const g = 84 + Math.floor(Math.random() * 88);
    rnctx.fillStyle = `rgb(${r},${g},255)`;
    rnctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const rockNormal = new THREE.CanvasTexture(rockNormCanvas);
  rockNormal.wrapS = THREE.RepeatWrapping;
  rockNormal.wrapT = THREE.RepeatWrapping;
  rockNormal.repeat.set(12, 12);
  textures.push(rockNormal);

  // 5d. Rich Garden Soil / Mulch for Tree Planters & Park Edges
  const soilCanvas = document.createElement('canvas');
  soilCanvas.width = 256;
  soilCanvas.height = 256;
  const slctx = soilCanvas.getContext('2d')!;
  slctx.fillStyle = '#473323';
  slctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const r = 52 + Math.floor(Math.random() * 44);
    const g = Math.floor(r * 0.72);
    const b = Math.floor(r * 0.48);
    slctx.fillStyle = `rgb(${r},${g},${b})`;
    slctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const soil = new THREE.CanvasTexture(soilCanvas);
  soil.colorSpace = THREE.SRGBColorSpace;
  soil.wrapS = THREE.RepeatWrapping;
  soil.wrapT = THREE.RepeatWrapping;
  soil.repeat.set(4, 4);
  soil.anisotropy = maxAnisotropy;
  textures.push(soil);

  // 6. Radial contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shctx = shadowCanvas.getContext('2d')!;
  const grad = shctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shctx.fillStyle = grad;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  textures.push(contactShadow);

  // 7. Storefront & Civic Signage Textures
  const makeSignTex = (bg: string, border: string, title: string, sub: string, titleColor: string) => {
    const sc = document.createElement('canvas');
    sc.width = 512;
    sc.height = 128;
    const ctx = sc.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = titleColor;
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, sub ? 48 : 66);
    if (sub) {
      ctx.fillStyle = '#e4e4e7';
      ctx.font = '600 20px sans-serif';
      ctx.fillText(sub, 256, 92);
    }
    const t = new THREE.CanvasTexture(sc);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAnisotropy;
    textures.push(t);
    return t;
  };

  const respraySign = makeSignTex('#141417', '#f59e0b', "PAY 'N' SPRAY  ·  $200", 'AUTO PAINT & REPAIRS', '#fbbf24');
  const ammuNationSign = makeSignTex('#18181b', '#ef4444', 'AMMU-NATION', 'FIREARMS · AMMO · KEVLAR', '#f87171');
  const dinerSign = makeSignTex('#0f172a', '#10b981', 'SOLIS 24/7 MART', 'SNACKS · MEDKITS · DRINKS', '#34d399');
  const cafeSign = makeSignTex('#1c110b', '#f59e0b', 'ROAST & BEAN CAFE', 'ESPRESSO · PASTRIES · PATIO', '#fcd34d');
  const policeSign = makeSignTex('#0f172a', '#3b82f6', 'NCCPD PRECINCT', 'NICHOLAS CAGES POLICE DEPT', '#93c5fd');
  const safeHouseSign = makeSignTex('#090d1a', '#38bdf8', 'OCEAN VIEW SAFE HOUSE', 'REST · GARAGE · CONTRACTS', '#7dd3fc');
  const airportSign = makeSignTex('#0c1220', '#facc15', 'NICHOLAS CAGES INTL', 'RUNWAY 09L/27R · HANGARS · HELIPAD', '#fde047');

  // 8. Tire skid mark decal
  const skidCanvas = document.createElement('canvas');
  skidCanvas.width = 64;
  skidCanvas.height = 128;
  const skctx = skidCanvas.getContext('2d')!;
  skctx.fillStyle = 'rgba(10, 10, 12, 0.72)';
  skctx.fillRect(6, 0, 16, 128);
  skctx.fillRect(42, 0, 16, 128);
  const skidMark = new THREE.CanvasTexture(skidCanvas);
  skidMark.colorSpace = THREE.SRGBColorSpace;
  textures.push(skidMark);

  return {
    asphalt,
    asphaltNormal,
    sidewalk,
    sidewalkNormal,
    buildingFacades,
    buildingNormal,
    water,
    waterNormal,
    sand,
    sandNormal,
    grass,
    grassNormal,
    rock,
    rockNormal,
    soil,
    contactShadow,
    respraySign,
    ammuNationSign,
    dinerSign,
    cafeSign,
    policeSign,
    safeHouseSign,
    airportSign,
    skidMark,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
