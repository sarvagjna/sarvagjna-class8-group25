import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  asphaltH: THREE.CanvasTexture;
  asphaltV: THREE.CanvasTexture;
  asphaltCross: THREE.CanvasTexture;
  coolPaveH: THREE.CanvasTexture;
  coolPaveV: THREE.CanvasTexture;
  coolPaveFlat: THREE.CanvasTexture;
  parking: THREE.CanvasTexture;
  plaza: THREE.CanvasTexture;
  windowGlass: THREE.CanvasTexture;
  windowWarm: THREE.CanvasTexture;
  industrialWall: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  grassLawn: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // Asphalt Horizontal
  const [cAH, ctxAH] = createCanvas(256, 256);
  ctxAH.fillStyle = '#334155';
  ctxAH.fillRect(0, 0, 256, 256);
  // Subtle aggregate grain
  for (let i = 0; i < 900; i++) {
    const shade = 40 + (i * 19) % 28;
    ctxAH.fillStyle = `rgb(${shade},${shade + 6},${shade + 12})`;
    ctxAH.fillRect((i * 73) % 256, (i * 139) % 256, 2, 2);
  }
  // Sidewalks
  ctxAH.fillStyle = '#cbd5e1';
  ctxAH.fillRect(0, 0, 256, 26);
  ctxAH.fillRect(0, 230, 256, 26);
  // Curb edges
  ctxAH.fillStyle = '#94a3b8';
  ctxAH.fillRect(0, 24, 256, 4);
  ctxAH.fillRect(0, 228, 256, 4);
  // Dashed lane line
  ctxAH.fillStyle = '#f8fafc';
  for (let x = 10; x < 256; x += 48) {
    ctxAH.fillRect(x, 125, 26, 6);
  }
  const asphaltH = finalizeTexture(cAH, maxAnisotropy);

  // Asphalt Vertical
  const [cAV, ctxAV] = createCanvas(256, 256);
  ctxAV.translate(128, 128);
  ctxAV.rotate(Math.PI / 2);
  ctxAV.drawImage(cAH, -128, -128);
  const asphaltV = finalizeTexture(cAV, maxAnisotropy);

  // Asphalt Intersection
  const [cAC, ctxAC] = createCanvas(256, 256);
  ctxAC.fillStyle = '#2d3748';
  ctxAC.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    const shade = 38 + (i * 17) % 24;
    ctxAC.fillStyle = `rgb(${shade},${shade + 5},${shade + 10})`;
    ctxAC.fillRect((i * 61) % 256, (i * 113) % 256, 2, 2);
  }
  // Corner sidewalks
  ctxAC.fillStyle = '#cbd5e1';
  ctxAC.fillRect(0, 0, 26, 26);
  ctxAC.fillRect(230, 0, 26, 26);
  ctxAC.fillRect(0, 230, 26, 26);
  ctxAC.fillRect(230, 230, 26, 26);
  // Crosswalks
  ctxAC.fillStyle = '#e2e8f0';
  for (let i = 40; i < 216; i += 24) {
    ctxAC.fillRect(i, 14, 14, 24);
    ctxAC.fillRect(i, 218, 14, 24);
    ctxAC.fillRect(14, i, 24, 14);
    ctxAC.fillRect(218, i, 24, 14);
  }
  const asphaltCross = finalizeTexture(cAC, maxAnisotropy);

  // Cool Pavement Horizontal (high albedo permeable pavers)
  const [cCH, ctxCH] = createCanvas(256, 256);
  ctxCH.fillStyle = '#d7e2ec';
  ctxCH.fillRect(0, 0, 256, 256);
  ctxCH.strokeStyle = 'rgba(100,116,139,0.22)';
  ctxCH.lineWidth = 2;
  for (let i = 0; i < 256; i += 32) {
    ctxCH.beginPath();
    ctxCH.moveTo(i, 0);
    ctxCH.lineTo(i, 256);
    ctxCH.stroke();
    ctxCH.beginPath();
    ctxCH.moveTo(0, i);
    ctxCH.lineTo(256, i);
    ctxCH.stroke();
  }
  ctxCH.fillStyle = '#e6eef5';
  ctxCH.fillRect(0, 0, 256, 24);
  ctxCH.fillRect(0, 232, 256, 24);
  ctxCH.fillStyle = '#0d9488';
  for (let x = 14; x < 256; x += 52) {
    ctxCH.fillRect(x, 125, 22, 5);
  }
  const coolPaveH = finalizeTexture(cCH, maxAnisotropy);

  const [cCV, ctxCV] = createCanvas(256, 256);
  ctxCV.translate(128, 128);
  ctxCV.rotate(Math.PI / 2);
  ctxCV.drawImage(cCH, -128, -128);
  const coolPaveV = finalizeTexture(cCV, maxAnisotropy);

  const [cCF, ctxCF] = createCanvas(256, 256);
  ctxCF.fillStyle = '#dde6ee';
  ctxCF.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const tint = ((x + y) / 32) % 2 === 0 ? '#e3ecf3' : '#d5e0ea';
      ctxCF.fillStyle = tint;
      ctxCF.fillRect(x + 2, y + 2, 28, 28);
    }
  }
  const coolPaveFlat = finalizeTexture(cCF, maxAnisotropy);

  // Parking lot
  const [cPk, ctxPk] = createCanvas(256, 256);
  ctxPk.fillStyle = '#374151';
  ctxPk.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const shade = 48 + (i * 13) % 20;
    ctxPk.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    ctxPk.fillRect((i * 89) % 256, (i * 151) % 256, 2, 2);
  }
  ctxPk.strokeStyle = '#cbd5e1';
  ctxPk.lineWidth = 4;
  for (let x = 28; x <= 228; x += 40) {
    ctxPk.beginPath();
    ctxPk.moveTo(x, 20);
    ctxPk.lineTo(x, 96);
    ctxPk.stroke();
    ctxPk.beginPath();
    ctxPk.moveTo(x, 160);
    ctxPk.lineTo(x, 236);
    ctxPk.stroke();
  }
  const parking = finalizeTexture(cPk, maxAnisotropy);

  // Concrete Plaza
  const [cPl, ctxPl] = createCanvas(256, 256);
  ctxPl.fillStyle = '#cbd5e1';
  ctxPl.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const shade = ((x * 3 + y * 5) % 64) < 32 ? '#d3dce6' : '#c3cdd9';
      ctxPl.fillStyle = shade;
      ctxPl.fillRect(x + 1, y + 1, 30, 30);
    }
  }
  ctxPl.strokeStyle = '#94a3b8';
  ctxPl.lineWidth = 4;
  ctxPl.strokeRect(4, 4, 248, 248);
  const plaza = finalizeTexture(cPl, maxAnisotropy);

  // High-rise glass facade
  const [cWG, ctxWG] = createCanvas(256, 256);
  ctxWG.fillStyle = '#64748b';
  ctxWG.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 8; col++) {
      const lit = (row * 7 + col * 13) % 5 === 0;
      const g = ctxWG.createLinearGradient(0, row * 21, 0, row * 21 + 16);
      if (lit) {
        g.addColorStop(0, '#bae6fd');
        g.addColorStop(1, '#7dd3fc');
      } else {
        g.addColorStop(0, '#476885');
        g.addColorStop(1, '#334e68');
      }
      ctxWG.fillStyle = g;
      ctxWG.fillRect(col * 31 + 6, row * 21 + 4, 24, 15);
    }
  }
  const windowGlass = finalizeTexture(cWG, maxAnisotropy);

  // Mid/Low-rise masonry facade
  const [cWW, ctxWW] = createCanvas(256, 256);
  ctxWW.fillStyle = '#e5e7eb';
  ctxWW.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      ctxWW.fillStyle = (row + col) % 3 === 0 ? '#64748b' : '#475569';
      ctxWW.fillRect(col * 40 + 12, row * 40 + 10, 22, 24);
      ctxWW.fillStyle = '#94a3b8';
      ctxWW.fillRect(col * 40 + 10, row * 40 + 34, 26, 3);
    }
  }
  const windowWarm = finalizeTexture(cWW, maxAnisotropy);

  // Industrial corrugated wall
  const [cIn, ctxIn] = createCanvas(256, 256);
  ctxIn.fillStyle = '#94a3b8';
  ctxIn.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    ctxIn.fillStyle = x % 16 === 0 ? '#8592a6' : '#a1aebf';
    ctxIn.fillRect(x, 0, 4, 256);
  }
  // Upper vent band & loading door
  ctxIn.fillStyle = '#475569';
  ctxIn.fillRect(0, 34, 256, 16);
  ctxIn.fillStyle = '#334155';
  ctxIn.fillRect(36, 150, 68, 106);
  ctxIn.fillRect(152, 150, 68, 106);
  const industrialWall = finalizeTexture(cIn, maxAnisotropy);

  // Water ripple texture
  const [cWt, ctxWt] = createCanvas(256, 256);
  ctxWt.fillStyle = '#0ea5e9';
  ctxWt.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    ctxWt.strokeStyle = i % 2 === 0 ? 'rgba(224,242,254,0.38)' : 'rgba(2,132,199,0.35)';
    ctxWt.lineWidth = 3;
    ctxWt.beginPath();
    const y = (i * 19) % 256;
    ctxWt.moveTo(0, y);
    ctxWt.bezierCurveTo(64, y - 6, 192, y + 6, 256, y);
    ctxWt.stroke();
  }
  const waterRipple = finalizeTexture(cWt, maxAnisotropy);
  waterRipple.wrapS = THREE.RepeatWrapping;
  waterRipple.wrapT = THREE.RepeatWrapping;

  // Grass lawn texture
  const [cGr, ctxGr] = createCanvas(256, 256);
  ctxGr.fillStyle = '#4ade80';
  ctxGr.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctxGr.fillStyle = (y / 32) % 2 === 0 ? '#55b86f' : '#4aaa63';
    ctxGr.fillRect(0, y, 256, 32);
  }
  for (let i = 0; i < 500; i++) {
    ctxGr.fillStyle = i % 2 === 0 ? 'rgba(22,101,52,0.12)' : 'rgba(187,247,208,0.18)';
    ctxGr.fillRect((i * 53) % 256, (i * 97) % 256, 3, 3);
  }
  const grassLawn = finalizeTexture(cGr, maxAnisotropy);

  return {
    asphaltH,
    asphaltV,
    asphaltCross,
    coolPaveH,
    coolPaveV,
    coolPaveFlat,
    parking,
    plaza,
    windowGlass,
    windowWarm,
    industrialWall,
    waterRipple,
    grassLawn,
    dispose: () => {
      asphaltH.dispose();
      asphaltV.dispose();
      asphaltCross.dispose();
      coolPaveH.dispose();
      coolPaveV.dispose();
      coolPaveFlat.dispose();
      parking.dispose();
      plaza.dispose();
      windowGlass.dispose();
      windowWarm.dispose();
      industrialWall.dispose();
      waterRipple.dispose();
      grassLawn.dispose();
    },
  };
}
