import * as THREE from 'three';

const JP_FONT = '"Noto Sans JP", "Noto Sans Devanagari", "Yu Gothic", "Meiryo", "Hiragino Sans", sans-serif';
const EN_FONT = '"Chakra Petch", "Segoe UI", system-ui, sans-serif';

function canvasTexture(c, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

let cachedToonGradient = null;
// 3-step nearest-filtered ramp for crisp anime cel-shading on MeshToonMaterial.
export function makeToonGradient() {
  if (cachedToonGradient) return cachedToonGradient;
  const data = new Uint8Array([
    95, 95, 95, 255,
    185, 185, 185, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

// 256×512 texture = 16 m × 32 m of facade with randomly lit windows.
export function makeWindowTexture(colors) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 8; x++) {
      const r = Math.random();
      if (r < 0.42) {
        g.globalAlpha = 0.5 + Math.random() * 0.5;
        g.fillStyle = colors[Math.floor(Math.random() * colors.length)];
        g.fillRect(x * 32 + 8, y * 32 + 9, 17, 15);
      } else if (r < 0.52) {
        g.globalAlpha = 0.16;
        g.fillStyle = '#7b8cff';
        g.fillRect(x * 32 + 8, y * 32 + 9, 17, 15);
      }
    }
  }
  g.globalAlpha = 1;
  return canvasTexture(c, true);
}

// Draw crisp bilingual vertical neon sign (JP vertical stack + EN pill footer).
function drawSignCanvas(c, jp, en, color) {
  const chars = [...jp];
  const cell = 84;
  const footerH = en ? 64 : 0;
  c.width = 160;
  c.height = chars.length * cell + 34 + footerH;
  const g = c.getContext('2d');

  g.fillStyle = '#0f0a1c';
  roundRect(g, 6, 6, c.width - 12, c.height - 12, 16);
  g.fill();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // Fast 3-layer glow stroke (zero CPU shadowBlur)
  g.strokeStyle = color;
  g.globalAlpha = 0.25;
  g.lineWidth = 18;
  g.stroke();
  g.globalAlpha = 0.55;
  g.lineWidth = 10;
  g.stroke();
  g.globalAlpha = 1;
  g.lineWidth = 5;
  g.stroke();

  g.font = `700 66px ${JP_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  chars.forEach((ch, i) => {
    const cy = 18 + cell * i + cell / 2;
    g.strokeStyle = color;
    g.globalAlpha = 0.28;
    g.lineWidth = 13;
    g.strokeText(ch, c.width / 2, cy);
    g.globalAlpha = 0.6;
    g.lineWidth = 5;
    g.strokeText(ch, c.width / 2, cy);
    g.globalAlpha = 1;
    g.fillStyle = '#fff';
    g.fillText(ch, c.width / 2, cy);
  });

  if (en) {
    const py = c.height - footerH - 2;
    g.fillStyle = '#18102d';
    roundRect(g, 14, py, c.width - 28, 48, 10);
    g.fill();
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `700 ${en.length > 7 ? 20 : 25}px ${EN_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(en, c.width / 2, py + 25);
  }
}

export function makeSignTexture(jp, en, color) {
  const c = document.createElement('canvas');
  drawSignCanvas(c, jp, en, color);
  const t = canvasTexture(c);
  t.userData = { aspect: c.width / c.height, canvas: c, jp, en, color };
  return t;
}

export function redrawSignTexture(tex, jp, en, color) {
  drawSignCanvas(tex.userData.canvas, jp, en, color);
  tex.needsUpdate = true;
}

// Horizontal bilingual banner (JP top, EN subtitle, optional ▼ SLIDE ▼ lip).
function drawBannerCanvas(c, jp, en, color, opts = {}) {
  const w = opts.w || 512;
  const h = opts.h || 256;
  const size = opts.size || 96;
  const slideTip = Boolean(opts.slideTip);
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');

  g.fillStyle = '#120a20';
  g.fillRect(0, 0, w, h);

  // Fast 3-layer glow frame (zero CPU shadowBlur)
  g.strokeStyle = color;
  g.globalAlpha = 0.25;
  g.lineWidth = 28;
  g.strokeRect(14, 14, w - 28, h - 28);
  g.globalAlpha = 0.55;
  g.lineWidth = 16;
  g.strokeRect(14, 14, w - 28, h - 28);
  g.globalAlpha = 1;
  g.lineWidth = 8;
  g.strokeRect(14, 14, w - 28, h - 28);

  const jpY = en ? (slideTip ? h * 0.34 : h * 0.42) : h * 0.52;
  g.font = `700 ${size}px ${JP_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.strokeStyle = color;
  g.lineJoin = 'round';
  g.globalAlpha = 0.28;
  g.lineWidth = Math.max(8, size * 0.14);
  g.strokeText(jp, w / 2, jpY);
  g.globalAlpha = 0.6;
  g.lineWidth = Math.max(4, size * 0.06);
  g.strokeText(jp, w / 2, jpY);
  g.globalAlpha = 1;
  g.fillStyle = '#fff';
  g.fillText(jp, w / 2, jpY);

  if (en) {
    const divY = slideTip ? h * 0.56 : h * 0.64;
    g.strokeStyle = color;
    g.globalAlpha = 0.6;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(46, divY);
    g.lineTo(w - 46, divY);
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = '#f8fafc';
    g.font = `700 ${slideTip ? 40 : 46}px ${EN_FONT}`;
    g.fillText(en, w / 2, divY + (slideTip ? 28 : 34));
  }

  if (slideTip) {
    const barH = 38;
    g.fillStyle = color;
    g.fillRect(14, h - barH - 8, w - 28, barH);
    g.fillStyle = '#120a20';
    g.font = `700 26px ${EN_FONT}`;
    g.fillText('▼  SLIDE  ▼', w / 2, h - barH / 2 - 7);
  }
}

export function makeBannerTexture(jp, en, color, opts = {}) {
  const c = document.createElement('canvas');
  drawBannerCanvas(c, jp, en, color, opts);
  const t = canvasTexture(c);
  t.userData = { canvas: c, jp, en, color, opts };
  return t;
}

export function redrawBannerTexture(tex, jp, en, color, opts = {}) {
  drawBannerCanvas(tex.userData.canvas, jp, en, color, opts);
  tex.needsUpdate = true;
}

// High-res streetwear jacket texture with dark shoulder yoke, seams, zipper and anime highlights.
export function makeJacketTexture(baseHex = '#ff5a36', accentHex = '#3ff0ff') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  g.fillStyle = baseHex;
  g.fillRect(0, 0, 512, 512);

  g.fillStyle = 'rgba(255, 255, 255, 0.14)';
  g.fillRect(0, 90, 512, 34);
  g.fillStyle = 'rgba(20, 10, 28, 0.16)';
  g.fillRect(0, 390, 512, 122);

  g.fillStyle = '#1d1b2e';
  g.fillRect(0, 0, 512, 118);

  g.fillStyle = accentHex;
  g.fillRect(0, 118, 512, 10);

  g.fillStyle = '#25213a';
  g.fillRect(112, 128, 32, 384);
  g.fillRect(368, 128, 32, 384);

  g.fillStyle = '#13101f';
  g.fillRect(0, 0, 512, 26);

  g.fillStyle = '#1b1829';
  g.fillRect(246, 26, 20, 486);
  g.fillStyle = '#cbd5e1';
  g.fillRect(254, 26, 4, 486);

  g.strokeStyle = 'rgba(18, 12, 30, 0.45)';
  g.lineWidth = 6;
  for (const x0 of [40, 180, 310, 440]) {
    g.beginPath();
    g.moveTo(x0, 190);
    g.lineTo(x0 + 28, 220);
    g.stroke();
  }

  g.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  g.lineWidth = 3;
  g.setLineDash([12, 10]);
  g.beginPath();
  g.moveTo(148, 134);
  g.lineTo(148, 490);
  g.moveTo(364, 134);
  g.lineTo(364, 490);
  g.stroke();
  g.setLineDash([]);

  g.fillStyle = '#181526';
  g.fillRect(0, 466, 512, 46);
  g.fillStyle = 'rgba(255, 255, 255, 0.25)';
  g.fillRect(0, 466, 512, 5);

  return canvasTexture(c);
}

// Parameterized hardshell delivery backpack texture (instant outfits/city badges!).
export function makeBackpackTexture(baseHex = '#ffd23a', opts = {}) {
  const badgeTop = opts.badgeTop || '配達';
  const badgeBottom = opts.badgeBottom || 'RUSH';
  const accentHex = opts.accentHex || '#3ff0ff';
  const borderHex = opts.borderHex || '#ff3d8b';

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  g.fillStyle = baseHex;
  g.fillRect(0, 0, 512, 512);

  g.fillStyle = 'rgba(20, 10, 30, 0.2)';
  roundRect(g, 20, 20, 472, 472, 34);
  g.fill();

  g.fillStyle = baseHex;
  roundRect(g, 34, 34, 444, 444, 26);
  g.fill();

  g.fillStyle = 'rgba(255, 255, 255, 0.26)';
  roundRect(g, 44, 44, 424, 58, 18);
  g.fill();

  g.fillStyle = '#1d1b2d';
  const corners = [
    [0, 0, 74, 74], [438, 0, 74, 74],
    [0, 438, 74, 74], [438, 438, 74, 74],
  ];
  for (const [x, y, w, h] of corners) {
    roundRect(g, x - 8, y - 8, w + 16, h + 16, 22);
    g.fill();
  }

  g.fillStyle = '#201b30';
  g.fillRect(28, 134, 456, 16);
  g.fillStyle = 'rgba(0, 0, 0, 0.25)';
  g.fillRect(28, 150, 456, 10);

  for (const sx of [106, 368]) {
    g.fillStyle = '#1d1b2d';
    g.fillRect(sx, 36, 38, 220);
    g.fillStyle = '#383452';
    roundRect(g, sx - 6, 122, 50, 56, 8);
    g.fill();
    g.fillStyle = accentHex;
    g.fillRect(sx + 6, 144, 26, 10);
  }

  g.fillStyle = '#141122';
  g.fillRect(28, 258, 456, 46);
  g.fillStyle = accentHex;
  g.fillRect(28, 266, 456, 18);
  g.fillStyle = '#e8fbff';
  g.fillRect(28, 286, 456, 10);

  g.fillStyle = '#181129';
  roundRect(g, 76, 336, 360, 118, 16);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = borderHex;
  g.stroke();

  g.fillStyle = accentHex;
  g.font = `700 ${badgeTop.length > 4 ? 34 : 44}px ${JP_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(badgeTop, 256, 376);

  g.fillStyle = '#ffffff';
  g.font = `700 34px ${EN_FONT}`;
  g.fillText(badgeBottom, 256, 422);

  g.strokeStyle = 'rgba(29, 27, 45, 0.55)';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(164, 86);
  g.lineTo(348, 86);
  g.stroke();

  return canvasTexture(c);
}

// Anime face texture parameterized by skin tone.
export function makeFaceTexture(skinHex = '#ffd9bd') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  g.fillStyle = skinHex;
  g.fillRect(0, 0, 512, 512);

  const drawBlush = (cx, cy) => {
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 26);
    gr.addColorStop(0, 'rgba(255, 110, 120, 0.28)');
    gr.addColorStop(1, 'rgba(255, 110, 120, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, 26, 0, Math.PI * 2);
    g.fill();
  };
  drawBlush(206, 290);
  drawBlush(306, 290);

  for (const [ex, dir] of [[218, -1], [294, 1]]) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(ex, 262, 18, 24, 0, 0, Math.PI * 2);
    g.fill();

    const ig = g.createLinearGradient(ex, 240, ex, 286);
    ig.addColorStop(0, '#171029');
    ig.addColorStop(0.6, '#2b2458');
    ig.addColorStop(1, '#3fa7d6');
    g.fillStyle = ig;
    g.beginPath();
    g.ellipse(ex, 264, 13, 20, 0, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = '#140f20';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - 19, 249);
    g.quadraticCurveTo(ex, 236, ex + 19, 249);
    g.stroke();

    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(ex - 5, 255, 5.5, 0, Math.PI * 2);
    g.arc(ex + 5, 272, 3, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = '#231338';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(ex - 16 * dir, 224);
    g.lineTo(ex + 16 * dir, 231);
    g.stroke();
  }

  g.fillStyle = 'rgba(120, 60, 40, 0.35)';
  g.beginPath();
  g.moveTo(256, 284);
  g.lineTo(252, 294);
  g.lineTo(260, 294);
  g.closePath();
  g.fill();

  g.strokeStyle = '#7a3430';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(238, 314);
  g.quadraticCurveTo(257, 325, 276, 311);
  g.stroke();

  return canvasTexture(c);
}

// Rooftop concrete panels parameterized per city (twilight slate for Tokyo, sun-baked terracotta for Mumbai).
export function makeRoofTexture(baseRgb = [63, 57, 84], dashRgba = 'rgba(255, 225, 160, 0.16)') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  g.fillStyle = `rgb(${baseRgb[0]}, ${baseRgb[1]}, ${baseRgb[2]})`;
  g.fillRect(0, 0, 512, 512);

  const cols = 4, rows = 4;
  const pw = 512 / cols, ph = 512 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const shade = ((x * 7 + y * 13) % 5) * 4 - 8;
      g.fillStyle = `rgb(${baseRgb[0] + shade}, ${baseRgb[1] + shade}, ${baseRgb[2] + shade})`;
      g.fillRect(x * pw + 2, y * ph + 2, pw - 4, ph - 4);
    }
  }

  g.strokeStyle = 'rgba(20, 16, 32, 0.55)';
  g.lineWidth = 4;
  for (let i = 0; i <= cols; i++) {
    g.beginPath();
    g.moveTo(i * pw, 0);
    g.lineTo(i * pw, 512);
    g.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    g.beginPath();
    g.moveTo(0, j * ph);
    g.lineTo(512, j * ph);
    g.stroke();
  }

  for (let i = 0; i < 900; i++) {
    const gx = (i * 73) % 512;
    const gy = (i * 197 + Math.floor(i / 7) * 31) % 512;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    g.fillRect(gx, gy, 3, 3);
  }

  g.fillStyle = dashRgba;
  for (const lx of [192, 320]) {
    for (let y = 18; y < 512; y += 64) {
      g.fillRect(lx - 3, y, 6, 32);
    }
  }

  const t = canvasTexture(c, true);
  t.repeat.set(1, 5);
  return t;
}

// Roughness for rooftops (green channel): mostly dry, with smooth damp patches that reflect the sky.
export function makeWetnessTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = 'rgb(0, 235, 0)';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {
    const r = 14 + (i * 37) % 30;
    const cx = (i * 97) % 256;
    const cy = (i * 61) % 256;
    // Draw across the edges too, so the pattern repeats without a seam.
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      const x = cx + ox;
      const y = cy + oy;
      if (x + r * 1.5 < 0 || x - r * 1.5 > 256 || y + r < 0 || y - r > 256) continue;
      const wet = g.createRadialGradient(x, y, r * 0.35, x, y, r);
      wet.addColorStop(0, `rgba(0, ${70 + (i % 4) * 25}, 0, 0.85)`);
      wet.addColorStop(1, 'rgba(0, 235, 0, 0)');
      g.fillStyle = wet;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 4);
  t.anisotropy = 4;
  return t;
}

// Fades from the right edge, for light spilling off a neon strip.
export function makeSpillTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 1;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, '#000');
  grad.addColorStop(0.55, '#161616');
  grad.addColorStop(1, '#8a8a8a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 1);
  return canvasTexture(c);
}

// Front face texture for AC unit obstacles.
export function makeAcTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d');

  g.fillStyle = '#aeb8cc';
  g.fillRect(0, 0, 256, 160);
  g.strokeStyle = '#5c667d';
  g.lineWidth = 6;
  g.strokeRect(8, 8, 240, 144);

  g.fillStyle = '#ffb02e';
  g.fillRect(0, 0, 256, 14);
  g.fillStyle = '#252938';
  for (let x = -16; x < 272; x += 28) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 12, 0);
    g.lineTo(x + 4, 14);
    g.lineTo(x - 8, 14);
    g.closePath();
    g.fill();
  }

  for (const cx of [74, 182]) {
    const cy = 88;
    g.fillStyle = '#1f2330';
    g.beginPath();
    g.arc(cx, cy, 44, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#3c4357';
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.4;
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      g.beginPath();
      g.ellipse(18, 0, 18, 9, 0.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    g.strokeStyle = '#8b96ad';
    g.lineWidth = 2.5;
    for (const r of [18, 31, 44]) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(cx - 44, cy); g.lineTo(cx + 44, cy);
    g.moveTo(cx, cy - 44); g.lineTo(cx, cy + 44);
    g.stroke();

    g.fillStyle = '#6c768d';
    g.beginPath();
    g.arc(cx, cy, 9, 0, Math.PI * 2);
    g.fill();
  }

  g.fillStyle = '#475066';
  g.fillRect(24, 140, 208, 4);
  g.fillRect(24, 147, 208, 4);

  return canvasTexture(c);
}

// Lightweight radial glow sprite texture (replaces expensive fullscreen bloom pass).
export function makeGlowTexture(inner = 'rgba(255,216,144,0.9)', outer = 'rgba(255,100,60,0)') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.42, inner.replace(/[\d.]+\)$/, '0.32)'));
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Authentic Hitman-2-inspired Mumbai chawl plaster facade (arched shuttered windows, balconies, cyan shop glow & warm light).
// Copies only the lit window areas onto black, for surfaces that glow at dusk.
function litWindowsTexture(c, rects) {
  const lit = document.createElement('canvas');
  lit.width = c.width;
  lit.height = c.height;
  const g = lit.getContext('2d');
  g.fillRect(0, 0, lit.width, lit.height);
  for (const [x, y, w, h] of rects) g.drawImage(c, x, y, w, h, x, y, w, h);
  return canvasTexture(lit, true);
}
function facadeTexture(c, litRects) {
  const t = canvasTexture(c, true);
  t.userData.litWindows = litWindowsTexture(c, litRects);
  return t;
}

export function makeMumbaiFacadeTexture(wallHex = '#c89b6e', trimHex = '#2a6f73', accentHex = '#8c3b2b') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');

  // Weathered plaster base
  g.fillStyle = wallHex;
  g.fillRect(0, 0, 256, 512);

  // Subtle vertical plaster aging streaks & damp monsoon patches
  for (let i = 0; i < 60; i++) {
    const x = (i * 37) % 256;
    const w = 10 + (i % 24);
    const y = (i * 71) % 440;
    const h = 36 + (i % 90);
    g.fillStyle = i % 3 === 0 ? 'rgba(40, 24, 16, 0.14)' : 'rgba(255, 232, 198, 0.08)';
    g.fillRect(x, y, w, h);
  }

  // 8 stories of chawl windows, horizontal balcony slabs & security grills
  const lit = [];
  const floors = 8;
  const fh = 512 / floors;
  for (let fy = 0; fy < floors; fy++) {
    const y0 = fy * fh;
    const isShopFloor = fy === floors - 1;

    // Concrete balcony cornice ledge
    g.fillStyle = trimHex;
    g.fillRect(0, y0 + fh - 10, 256, 6);
    g.fillStyle = 'rgba(20, 12, 8, 0.42)';
    g.fillRect(0, y0 + fh - 4, 256, 4);

    // Ornate balcony rail bars
    if (!isShopFloor && fy % 2 === 0) {
      g.strokeStyle = 'rgba(255, 240, 214, 0.42)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, y0 + fh - 18);
      g.lineTo(256, y0 + fh - 18);
      g.stroke();
      for (let rx = 6; rx < 256; rx += 10) {
        g.beginPath();
        g.moveTo(rx, y0 + fh - 18);
        g.lineTo(rx, y0 + fh - 10);
        g.stroke();
      }
    }

    // 4 arched / shuttered chawl windows across
    for (let wx = 0; wx < 4; wx++) {
      const cx = wx * 64 + 32;
      const ww = 28;
      const wh = isShopFloor ? 38 : 30;
      const wy = y0 + (isShopFloor ? 14 : 16);
      const roll = ((fy * 11 + wx * 7) % 10) / 10;
      if (roll < 0.48) lit.push([cx - ww / 2 + 4, wy + 8, ww - 8, wh - 10]);

      // Dark shuttered recess
      g.fillStyle = '#1b1414';
      g.beginPath();
      g.arc(cx, wy + 8, ww / 2, Math.PI, 0, false);
      g.lineTo(cx + ww / 2, wy + wh);
      g.lineTo(cx - ww / 2, wy + wh);
      g.closePath();
      g.fill();

      // Interior glow (warm tungsten gold OR cool teal/cyan shop fluorescent — classic Hitman 2 contrast!)
      if (roll < 0.34) {
        g.fillStyle = '#ffb85c';
        g.globalAlpha = 0.72;
        g.fillRect(cx - ww / 2 + 4, wy + 8, ww - 8, wh - 10);
        g.globalAlpha = 1;
      } else if (roll < 0.48) {
        g.fillStyle = '#38e8df';
        g.globalAlpha = 0.56;
        g.fillRect(cx - ww / 2 + 4, wy + 8, ww - 8, wh - 10);
        g.globalAlpha = 1;
      }

      // Wooden louver shutters framing the window
      g.fillStyle = accentHex;
      g.fillRect(cx - ww / 2 - 5, wy + 8, 5, wh - 8);
      g.fillRect(cx + ww / 2, wy + 8, 5, wh - 8);

      // Security iron grill bars
      g.strokeStyle = 'rgba(20, 16, 18, 0.55)';
      g.lineWidth = 1.5;
      for (let gx = -6; gx <= 6; gx += 6) {
        g.beginPath();
        g.moveTo(cx + gx, wy + 6);
        g.lineTo(cx + gx, wy + wh);
        g.stroke();
      }
    }
  }

  return facadeTexture(c, lit);
}

// Sun-baked Mumbai concrete terrace with sandstone tint, subtle cracks & painted yellow kerb markings.
export function makeMumbaiTerraceTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  // Warm dusty terracotta-sandstone concrete
  g.fillStyle = '#8b6f5c';
  g.fillRect(0, 0, 512, 512);

  // Subtle patchwork concrete slab squares
  const cols = 4, rows = 4;
  const pw = 512 / cols, ph = 512 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const s = ((x * 5 + y * 9) % 5) * 5 - 10;
      g.fillStyle = `rgb(${139 + s}, ${111 + s}, ${92 + s})`;
      g.fillRect(x * pw + 2, y * ph + 2, pw - 4, ph - 4);
    }
  }

  // Monsoon damp stains & dusty patches
  for (let i = 0; i < 18; i++) {
    const px = (i * 97) % 512;
    const py = (i * 149) % 512;
    const r = 24 + (i % 5) * 14;
    const gr = g.createRadialGradient(px, py, 2, px, py, r);
    gr.addColorStop(0, i % 2 === 0 ? 'rgba(65, 45, 34, 0.22)' : 'rgba(218, 178, 132, 0.16)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }

  // Concrete expansion seams
  g.strokeStyle = 'rgba(42, 28, 22, 0.45)';
  g.lineWidth = 3;
  for (let i = 0; i <= cols; i++) {
    g.beginPath(); g.moveTo(i * pw, 0); g.lineTo(i * pw, 512); g.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    g.beginPath(); g.moveTo(0, j * ph); g.lineTo(512, j * ph); g.stroke();
  }

  // Warm chalky marigold/ochre lane guide dashes
  g.fillStyle = 'rgba(255, 204, 102, 0.28)';
  for (const lx of [192, 320]) {
    for (let y = 16; y < 512; y += 64) {
      g.fillRect(lx - 4, y, 8, 30);
    }
  }

  const t = canvasTexture(c, true);
  t.repeat.set(1, 5);
  return t;
}

// Terracotta clay roof tile pattern (Mangalore tiles — classic Mumbai chawls!).
export function makeTileRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8b4129';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 24) {
      const shade = ((x * 3 + y * 5) % 4) * 8 - 12;
      g.fillStyle = `rgb(${152 + shade}, ${72 + Math.floor(shade * 0.5)}, ${46 + Math.floor(shade * 0.3)})`;
      g.fillRect(x + 1, y + 1, 22, 13);
      g.fillStyle = 'rgba(30, 12, 8, 0.35)';
      g.fillRect(x, y + 14, 24, 2);
    }
  }
  const t = canvasTexture(c, true);
  t.repeat.set(2, 2);
  return t;
}

// Authentic Parisian Haussmann limestone apartment facade (tall arched French windows, Juliet balconies, warm glow, striped cafe awning).
export function makeParisFacadeTexture(stoneHex = '#dfd4bf', shutterHex = '#33485c', awningHex = '#9e2629') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');

  // Cream Haussmann dressed limestone
  g.fillStyle = stoneHex;
  g.fillRect(0, 0, 256, 512);

  // Subtle horizontal ashlar stone course lines
  g.strokeStyle = 'rgba(70, 58, 48, 0.14)';
  g.lineWidth = 1;
  for (let y = 0; y < 512; y += 16) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
  }

  const lit = [];
  const floors = 8;
  const fh = 512 / floors;
  for (let fy = 0; fy < floors; fy++) {
    const y0 = fy * fh;
    const isCafe = fy === floors - 1;

    // Classic horizontal carved stone cornice band
    g.fillStyle = 'rgba(255, 250, 240, 0.55)';
    g.fillRect(0, y0 + fh - 10, 256, 4);
    g.fillStyle = 'rgba(65, 55, 48, 0.30)';
    g.fillRect(0, y0 + fh - 6, 256, 6);

    // Continuous ornate wrought-iron Haussmann balcony on floors 2 & 5
    if (fy === 2 || fy === 5) {
      g.fillStyle = '#1e242b';
      g.fillRect(0, y0 + fh - 22, 256, 3);
      for (let rx = 4; rx < 256; rx += 8) {
        g.fillRect(rx, y0 + fh - 22, 2, 12);
      }
    }

    // Ground floor striped café awning
    if (isCafe) {
      for (let sx = 0; sx < 256; sx += 16) {
        g.fillStyle = (sx / 16) % 2 === 0 ? awningHex : '#f4eee1';
        g.fillRect(sx, y0 + 2, 16, 14);
      }
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(0, y0 + 16, 256, 4);
    }

    // 4 tall French windows across
    for (let wx = 0; wx < 4; wx++) {
      const cx = wx * 64 + 32;
      const ww = 24;
      const wh = isCafe ? 34 : 38;
      const wy = y0 + (isCafe ? 22 : 12);
      const roll = ((fy * 13 + wx * 5) % 10) / 10;
      if (roll < 0.45) lit.push([cx - ww / 2 + 3, wy + 3, ww - 6, wh - 6]);

      // Dark shuttered frame recess
      g.fillStyle = '#1b1d28';
      g.fillRect(cx - ww / 2, wy, ww, wh);

      // Warm golden Parisian interior glow
      if (roll < 0.45) {
        g.fillStyle = isCafe ? '#ffd285' : '#ffbf6e';
        g.globalAlpha = isCafe ? 0.85 : 0.68;
        g.fillRect(cx - ww / 2 + 3, wy + 3, ww - 6, wh - 6);
        g.globalAlpha = 1;
      } else if (roll < 0.56) {
        g.fillStyle = '#c8d6f0';
        g.globalAlpha = 0.28;
        g.fillRect(cx - ww / 2 + 3, wy + 3, ww - 6, wh - 6);
        g.globalAlpha = 1;
      }

      // Mullion crossbars
      g.strokeStyle = 'rgba(28, 30, 38, 0.72)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, wy); g.lineTo(cx, wy + wh);
      g.moveTo(cx - ww / 2, wy + wh * 0.45); g.lineTo(cx + ww / 2, wy + wh * 0.45);
      g.stroke();

      // Painted French shutters
      if (!isCafe) {
        g.fillStyle = shutterHex;
        g.fillRect(cx - ww / 2 - 5, wy, 5, wh);
        g.fillRect(cx + ww / 2, wy, 5, wh);
      }
      // Small wrought-iron Juliet railing
      if (!isCafe && fy !== 2 && fy !== 5) {
        g.fillStyle = '#1b2026';
        g.fillRect(cx - ww / 2 - 2, wy + wh - 11, ww + 4, 2);
        for (let gx = -10; gx <= 10; gx += 5) {
          g.fillRect(cx + gx, wy + wh - 11, 1.5, 11);
        }
      }
    }
  }
  return facadeTexture(c, lit);
}

// Slate-blue seamed Parisian zinc rooftop deck with warm champagne-gold lane dashes.
export function makeParisZincRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  // Cool slate-blue weathered zinc
  g.fillStyle = '#4c596b';
  g.fillRect(0, 0, 512, 512);

  // Standing-seam vertical zinc strips
  const strips = 16;
  const sw = 512 / strips;
  for (let i = 0; i < strips; i++) {
    const shade = ((i * 7) % 5) * 3 - 6;
    g.fillStyle = `rgb(${76 + shade}, ${89 + shade}, ${107 + shade})`;
    g.fillRect(i * sw + 1, 0, sw - 2, 512);
    g.fillStyle = 'rgba(20, 26, 36, 0.45)';
    g.fillRect(i * sw, 0, 2, 512);
    g.fillStyle = 'rgba(210, 224, 240, 0.14)';
    g.fillRect(i * sw + 2, 0, 2, 512);
  }

  // Horizontal soldered seam lines
  g.fillStyle = 'rgba(25, 32, 44, 0.35)';
  for (let y = 0; y < 512; y += 128) g.fillRect(0, y, 512, 3);

  // Warm champagne-gold lane guide dashes
  g.fillStyle = 'rgba(255, 224, 152, 0.30)';
  for (const lx of [192, 320]) {
    for (let y = 18; y < 512; y += 64) g.fillRect(lx - 3, y, 6, 30);
  }

  const t = canvasTexture(c, true);
  t.repeat.set(1, 5);
  return t;
}

// Classic striped Parisian bistro awning canvas.
export function makeCafeAwningTexture(stripeHex = '#9e2629') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  for (let x = 0; x < 256; x += 32) {
    g.fillStyle = (x / 32) % 2 === 0 ? stripeHex : '#f5eee0';
    g.fillRect(x, 0, 32, 128);
  }
  g.fillStyle = 'rgba(20, 12, 16, 0.25)';
  g.fillRect(0, 108, 256, 20);
  const t = canvasTexture(c, false);
  return t;
}

// Crisp 128x128 smartphone badge rendered on every courier's backpack in San Francisco.
export function makePhoneLogoTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');

  // Rounded dark-navy badge plate with glowing cyan border
  g.fillStyle = '#0f172a';
  roundRect(g, 8, 8, 112, 112, 24);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#38e8ff';
  g.stroke();

  // Smartphone outer body
  g.fillStyle = '#e2e8f0';
  roundRect(g, 40, 22, 48, 84, 10);
  g.fill();

  // Glowing cyan screen
  const sg = g.createLinearGradient(44, 28, 84, 98);
  sg.addColorStop(0, '#0ea5e9');
  sg.addColorStop(1, '#38f2ff');
  g.fillStyle = sg;
  roundRect(g, 44, 29, 40, 70, 6);
  g.fill();

  // Tiny top camera notch & home indicator bar
  g.fillStyle = '#0f172a';
  roundRect(g, 56, 32, 16, 4, 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.9)';
  roundRect(g, 54, 91, 20, 3, 1.5);
  g.fill();

  // Subtle 5G signal arcs on screen
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3;
  g.lineCap = 'round';
  for (const r of [8, 15]) {
    g.beginPath();
    g.arc(64, 68, r, Math.PI * 1.22, Math.PI * 1.78);
    g.stroke();
  }
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(64, 70, 2.8, 0, Math.PI * 2);
  g.fill();

  return canvasTexture(c, false);
}

// San Francisco Painted Ladies pastel Victorian rowhouse facade (bay windows, ornate white trim, warm glows).
export function makeSfVictorianFacadeTexture(wallHex = '#8ca692', trimHex = '#f5efe6', bayHex = '#d9c3a3') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');

  // Painted clapboard siding base
  g.fillStyle = wallHex;
  g.fillRect(0, 0, 256, 512);
  g.fillStyle = 'rgba(20, 18, 22, 0.12)';
  for (let y = 0; y < 512; y += 8) g.fillRect(0, y, 256, 1.5);

  const lit = [];
  const floors = 8;
  const fh = 512 / floors;
  for (let fy = 0; fy < floors; fy++) {
    const y0 = fy * fh;
    // Ornate white Victorian cornice & decorative brackets
    g.fillStyle = trimHex;
    g.fillRect(0, y0 + fh - 10, 256, 6);
    g.fillStyle = 'rgba(30, 24, 20, 0.25)';
    g.fillRect(0, y0 + fh - 4, 256, 4);
    for (let bx = 8; bx < 256; bx += 24) {
      g.fillStyle = trimHex;
      g.fillRect(bx, y0 + fh - 14, 5, 5);
    }

    // Two projecting 3-panel bay windows across each Victorian flat
    for (let i = 0; i < 2; i++) {
      const bx = i * 128 + 18;
      const bw = 92;
      g.fillStyle = bayHex;
      g.fillRect(bx, y0 + 8, bw, fh - 18);
      g.strokeStyle = trimHex;
      g.lineWidth = 3;
      g.strokeRect(bx, y0 + 8, bw, fh - 18);

      // 3 tall bay panes
      for (let p = 0; p < 3; p++) {
        const px = bx + 8 + p * 28;
        const pw = 20;
        const ph = fh - 28;
        const py = y0 + 13;
        const roll = ((fy * 9 + i * 5 + p * 3) % 10) / 10;
        if (roll < 0.42) lit.push([px + 2, py + 2, pw - 4, ph - 4]);
        g.fillStyle = '#182230';
        g.fillRect(px, py, pw, ph);
        if (roll < 0.42) {
          g.fillStyle = roll < 0.14 ? '#67e8f9' : '#ffd28a';
          g.globalAlpha = roll < 0.14 ? 0.55 : 0.72;
          g.fillRect(px + 2, py + 2, pw - 4, ph - 4);
          g.globalAlpha = 1;
        }
        // White sash bar
        g.fillStyle = trimHex;
        g.fillRect(px, py + ph * 0.48, pw, 2);
      }
    }
  }
  return facadeTexture(c, lit);
}

// San Francisco tar-and-gravel coastal rooftop deck with white & International Orange dashes.
export function makeSfRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  g.fillStyle = '#474c54';
  g.fillRect(0, 0, 512, 512);

  // Subtle asphalt roof roll seams
  const cols = 4, rows = 4;
  const pw = 512 / cols, ph = 512 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const shade = ((x * 5 + y * 7) % 5) * 3 - 6;
      g.fillStyle = `rgb(${71 + shade}, ${76 + shade}, ${84 + shade})`;
      g.fillRect(x * pw + 2, y * ph + 2, pw - 4, ph - 4);
    }
  }
  // Fine gravel texture speckles
  for (let i = 0; i < 800; i++) {
    const gx = (i * 83) % 512;
    const gy = (i * 193 + Math.floor(i / 5) * 29) % 512;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)';
    g.fillRect(gx, gy, 3, 3);
  }
  // Crisp white + International Orange lane dashes
  for (const lx of [192, 320]) {
    for (let y = 16; y < 512; y += 64) {
      g.fillStyle = y % 128 === 16 ? 'rgba(224, 79, 38, 0.55)' : 'rgba(241, 245, 249, 0.35)';
      g.fillRect(lx - 4, y, 8, 30);
    }
  }

  const t = canvasTexture(c, true);
  t.repeat.set(1, 5);
  return t;
}

// Box whose side UVs are scaled to real-world size so windows don't stretch.
export function buildingGeometry(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const ox = Math.random(), oy = Math.random();
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      let u = uv.getX(idx);
      let v = uv.getY(idx);
      if (f === 2 || f === 3) {
        u = 0.005; v = 0.005;
      } else {
        const faceW = f < 2 ? d : w;
        u = u * (faceW / 16) + ox;
        v = v * (h / 32) + oy;
      }
      uv.setXY(idx, u, v);
    }
  }
  return geo;
}
