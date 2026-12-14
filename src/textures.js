import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function toTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures() {
  // 1. Realistic Wood Plank Floor (Color + Bump)
  const floorC = makeCanvas(512, 512);
  const floorB = makeCanvas(512, 512);
  const planks = 8;
  const plankH = 512 / planks;

  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const tone = 72 + ((i * 19) % 24);
    floorC.ctx.fillStyle = `rgb(${tone + 18}, ${tone - 2}, ${tone - 22})`;
    floorC.ctx.fillRect(0, y, 512, plankH);

    floorB.ctx.fillStyle = '#9a9a9a';
    floorB.ctx.fillRect(0, y, 512, plankH);

    // Wood grain lines
    for (let g = 0; g < 26; g++) {
      const gy = y + Math.random() * plankH;
      floorC.ctx.strokeStyle = `rgba(32, 18, 10, ${0.08 + Math.random() * 0.14})`;
      floorC.ctx.lineWidth = 1 + Math.random() * 2;
      floorC.ctx.beginPath();
      floorC.ctx.moveTo(0, gy);
      floorC.ctx.bezierCurveTo(170, gy + (Math.random() - 0.5) * 6, 340, gy + (Math.random() - 0.5) * 6, 512, gy);
      floorC.ctx.stroke();

      floorB.ctx.strokeStyle = 'rgba(200,200,200,0.18)';
      floorB.ctx.beginPath();
      floorB.ctx.moveTo(0, gy);
      floorB.ctx.lineTo(512, gy);
      floorB.ctx.stroke();
    }

    // Plank horizontal seam
    floorC.ctx.fillStyle = 'rgba(18, 10, 6, 0.72)';
    floorC.ctx.fillRect(0, y, 512, 2);
    floorB.ctx.fillStyle = '#181818';
    floorB.ctx.fillRect(0, y, 512, 3);

    // Vertical staggered joint
    const vx = ((i * 173) % 420) + 45;
    floorC.ctx.fillRect(vx, y, 2, plankH);
    floorB.ctx.fillRect(vx, y, 3, plankH);
  }

  // 2. Weathered Campus Plaster Wall
  const wallC = makeCanvas(512, 512);
  const wallB = makeCanvas(512, 512);
  wallC.ctx.fillStyle = '#d4cabd';
  wallC.ctx.fillRect(0, 0, 512, 512);
  wallB.ctx.fillStyle = '#808080';
  wallB.ctx.fillRect(0, 0, 512, 512);

  // Lower wainscoting wood/paint trim
  wallC.ctx.fillStyle = '#6d5748';
  wallC.ctx.fillRect(0, 365, 512, 147);
  wallC.ctx.fillStyle = '#4a382c';
  wallC.ctx.fillRect(0, 360, 512, 8);

  // Subtle plaster grain & smudges
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 360;
    const a = 0.02 + Math.random() * 0.04;
    wallC.ctx.fillStyle = Math.random() > 0.5 ? `rgba(80,65,50,${a})` : `rgba(255,250,242,${a})`;
    wallC.ctx.fillRect(x, y, 3 + Math.random() * 8, 3 + Math.random() * 8);

    const bVal = 110 + Math.floor(Math.random() * 36);
    wallB.ctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    wallB.ctx.fillRect(x, y, 4, 4);
  }

  // 3. Ceiling Acoustic Tiles
  const ceilC = makeCanvas(256, 256);
  ceilC.ctx.fillStyle = '#cbc6be';
  ceilC.ctx.fillRect(0, 0, 256, 256);
  ceilC.ctx.strokeStyle = '#99938a';
  ceilC.ctx.lineWidth = 3;
  ceilC.ctx.strokeRect(1.5, 1.5, 125, 125);
  ceilC.ctx.strokeRect(129.5, 1.5, 125, 125);
  ceilC.ctx.strokeRect(1.5, 129.5, 125, 125);
  ceilC.ctx.strokeRect(129.5, 129.5, 125, 125);

  // 4. Topographic Mountain Map (Gunung Watu Lintang)
  const mapC = makeCanvas(512, 340);
  mapC.ctx.fillStyle = '#e7ddc4';
  mapC.ctx.fillRect(0, 0, 512, 340);
  mapC.ctx.strokeStyle = '#8b7355';
  mapC.ctx.lineWidth = 4;
  mapC.ctx.strokeRect(10, 10, 492, 320);

  // Contour rings
  mapC.ctx.strokeStyle = '#6f8769';
  mapC.ctx.lineWidth = 1.6;
  for (let r = 24; r < 150; r += 18) {
    mapC.ctx.beginPath();
    mapC.ctx.ellipse(265, 168, r * 1.35, r * 0.85, 0.2, 0, Math.PI * 2);
    mapC.ctx.stroke();
  }
  // Red trail line
  mapC.ctx.strokeStyle = '#b53b32';
  mapC.ctx.lineWidth = 3;
  mapC.ctx.setLineDash([8, 6]);
  mapC.ctx.beginPath();
  mapC.ctx.moveTo(70, 290);
  mapC.ctx.quadraticCurveTo(185, 225, 265, 168);
  mapC.ctx.stroke();
  mapC.ctx.setLineDash([]);
  mapC.ctx.fillStyle = '#2d241c';
  mapC.ctx.font = 'bold 20px monospace';
  mapC.ctx.fillText('PETA KONTUR — GUNUNG WATU LINTANG', 38, 42);
  mapC.ctx.fillStyle = '#a12d24';
  mapC.ctx.font = 'bold 16px monospace';
  mapC.ctx.fillText('POS 3 (RAWAN KABUT)', 275, 165);

  // 5. Cork Bulletin Board (Papan Mading)
  const madingC = makeCanvas(512, 320);
  madingC.ctx.fillStyle = '#9c6e44';
  madingC.ctx.fillRect(0, 0, 512, 320);
  for (let i = 0; i < 1600; i++) {
    madingC.ctx.fillStyle = Math.random() > 0.5 ? 'rgba(60,36,16,0.16)' : 'rgba(235,195,145,0.14)';
    madingC.ctx.fillRect(Math.random() * 512, Math.random() * 320, 3, 3);
  }
  // Pinned notes & newspaper clipping
  const papers = [
    { x: 26, y: 26, w: 135, h: 120, bg: '#f6f0e4', title: 'JADWAL PIKET', sub: 'Senin: Tama & Pepe' },
    { x: 184, y: 34, w: 145, h: 155, bg: '#ebe0be', title: 'BERITA LAMA 1998', sub: 'Watu Lintang Ditutup' },
    { x: 354, y: 28, w: 130, h: 115, bg: '#fce8a6', title: 'SOP PENDAKIAN', sub: 'Wajib Lapor & Kompas' },
    { x: 40, y: 170, w: 120, h: 115, bg: '#d7e6f0', title: 'FOTO ANGKATAN', sub: 'Ekspedisi Semeru' },
    { x: 348, y: 165, w: 135, h: 125, bg: '#f3d4cc', title: 'PERINGATAN CUACA', sub: 'Badai Kabut Nov-Des' },
  ];
  papers.forEach((p) => {
    madingC.ctx.fillStyle = 'rgba(0,0,0,0.22)';
    madingC.ctx.fillRect(p.x + 4, p.y + 4, p.w, p.h);
    madingC.ctx.fillStyle = p.bg;
    madingC.ctx.fillRect(p.x, p.y, p.w, p.h);
    madingC.ctx.fillStyle = '#c83e32';
    madingC.ctx.beginPath();
    madingC.ctx.arc(p.x + p.w / 2, p.y + 10, 5, 0, Math.PI * 2);
    madingC.ctx.fill();
    madingC.ctx.fillStyle = '#261e18';
    madingC.ctx.font = 'bold 12px sans-serif';
    madingC.ctx.fillText(p.title, p.x + 10, p.y + 38);
    madingC.ctx.font = '11px sans-serif';
    madingC.ctx.fillText(p.sub, p.x + 10, p.y + 62);
  });

  // 6. Dark Wood Table Texture
  const woodC = makeCanvas(256, 256);
  woodC.ctx.fillStyle = '#4e311d';
  woodC.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 80; i++) {
    woodC.ctx.strokeStyle = `rgba(22, 12, 6, ${0.12 + Math.random() * 0.16})`;
    woodC.ctx.lineWidth = 1 + Math.random() * 2;
    const y = Math.random() * 256;
    woodC.ctx.beginPath();
    woodC.ctx.moveTo(0, y);
    woodC.ctx.lineTo(256, y);
    woodC.ctx.stroke();
  }

  return {
    floorMap: toTexture(floorC.canvas, 4, 4, true),
    floorBump: toTexture(floorB.canvas, 4, 4, false),
    wallMap: toTexture(wallC.canvas, 3, 1, true),
    wallBump: toTexture(wallB.canvas, 3, 1, false),
    ceilingMap: toTexture(ceilC.canvas, 5, 4, true),
    mapTex: toTexture(mapC.canvas, 1, 1, true),
    madingTex: toTexture(madingC.canvas, 1, 1, true),
    tableWoodTex: toTexture(woodC.canvas, 2, 1, true),
  };
}
