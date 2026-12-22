import * as THREE from 'three';

const JP_FONT = '"Yu Gothic", "Meiryo", "Hiragino Sans", "Noto Sans JP", sans-serif';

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

// Vertical neon sign with one character per row.
export function makeSignTexture(word, color) {
  const chars = [...word];
  const cell = 92;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = chars.length * cell + 36;
  const g = c.getContext('2d');
  g.fillStyle = '#0f0a1c';
  roundRect(g, 6, 6, c.width - 12, c.height - 12, 14);
  g.fill();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // Fast 3-layer glow stroke (replaces slow CPU shadowBlur Gaussian filter)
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

  g.font = `bold 68px ${JP_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  chars.forEach((ch, i) => {
    const cy = 18 + cell * i + cell / 2;
    g.strokeStyle = color;
    g.globalAlpha = 0.28;
    g.lineWidth = 14;
    g.strokeText(ch, c.width / 2, cy);
    g.globalAlpha = 0.6;
    g.lineWidth = 6;
    g.strokeText(ch, c.width / 2, cy);
    g.globalAlpha = 1;
    g.fillStyle = '#fff';
    g.fillText(ch, c.width / 2, cy);
  });
  const t = canvasTexture(c);
  t.userData.aspect = c.width / c.height;
  return t;
}

// Horizontal banner (used for the slide-under signs and the finish gate).
export function makeBannerTexture(text, color, w = 512, h = 256, size = 120) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#120a20';
  g.fillRect(0, 0, w, h);
  // Fast 3-layer glow frame + text (zero CPU shadowBlur)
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

  g.font = `bold ${size}px ${JP_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.strokeStyle = color;
  g.lineJoin = 'round';
  g.globalAlpha = 0.28;
  g.lineWidth = Math.max(8, size * 0.14);
  g.strokeText(text, w / 2, h / 2 + 4);
  g.globalAlpha = 0.6;
  g.lineWidth = Math.max(4, size * 0.06);
  g.strokeText(text, w / 2, h / 2 + 4);
  g.globalAlpha = 1;
  g.fillStyle = '#fff';
  g.fillText(text, w / 2, h / 2 + 4);
  return canvasTexture(c);
}

// High-res streetwear jacket texture with dark shoulder yoke, seams, zipper and anime highlights.
export function makeJacketTexture(baseHex = '#ff5a36') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  // Base jacket color
  g.fillStyle = baseHex;
  g.fillRect(0, 0, 512, 512);

  // Subtle cel-shaded highlight bands along upper chest/back
  g.fillStyle = 'rgba(255, 255, 255, 0.14)';
  g.fillRect(0, 90, 512, 34);
  g.fillStyle = 'rgba(20, 10, 28, 0.16)';
  g.fillRect(0, 390, 512, 122);

  // Dark cyberpunk shoulder yoke
  g.fillStyle = '#1d1b2e';
  g.fillRect(0, 0, 512, 118);

  // Bright cyan reflective trim under yoke
  g.fillStyle = '#3ff0ff';
  g.fillRect(0, 118, 512, 10);

  // Vertical side panels and seams
  g.fillStyle = '#25213a';
  g.fillRect(112, 128, 32, 384);
  g.fillRect(368, 128, 32, 384);

  // Collar band seam
  g.fillStyle = '#13101f';
  g.fillRect(0, 0, 512, 26);

  // Front zipper strip (centered at u=0.5) and subtle stitch lines
  g.fillStyle = '#1b1829';
  g.fillRect(246, 26, 20, 486);
  g.fillStyle = '#cbd5e1';
  g.fillRect(254, 26, 4, 486);

  // Diagonal techwear vent stripes
  g.strokeStyle = 'rgba(18, 12, 30, 0.45)';
  g.lineWidth = 6;
  for (const x0 of [40, 180, 310, 440]) {
    g.beginPath();
    g.moveTo(x0, 190);
    g.lineTo(x0 + 28, 220);
    g.stroke();
  }

  // Subtle stitched seam dashes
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

  // Bottom hem ribbing
  g.fillStyle = '#181526';
  g.fillRect(0, 466, 512, 46);
  g.fillStyle = 'rgba(255, 255, 255, 0.25)';
  g.fillRect(0, 466, 512, 5);

  return canvasTexture(c);
}

// High-res back panel texture for the yellow hardshell delivery backpack.
export function makeBackpackTexture(baseHex = '#ffd23a') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  // Yellow outer shell
  g.fillStyle = baseHex;
  g.fillRect(0, 0, 512, 512);

  // Outer panel bevel shadow
  g.fillStyle = 'rgba(130, 75, 0, 0.22)';
  roundRect(g, 20, 20, 472, 472, 34);
  g.fill();

  g.fillStyle = baseHex;
  roundRect(g, 34, 34, 444, 444, 26);
  g.fill();

  // Top highlight band
  g.fillStyle = 'rgba(255, 255, 255, 0.28)';
  roundRect(g, 44, 44, 424, 58, 18);
  g.fill();

  // Dark rounded corner bumpers
  g.fillStyle = '#1d1b2d';
  const corners = [
    [0, 0, 74, 74], [438, 0, 74, 74],
    [0, 438, 74, 74], [438, 438, 74, 74],
  ];
  for (const [x, y, w, h] of corners) {
    roundRect(g, x - 8, y - 8, w + 16, h + 16, 22);
    g.fill();
  }

  // Top flap seam
  g.fillStyle = '#201b30';
  g.fillRect(28, 134, 456, 16);
  g.fillStyle = '#d99b00';
  g.fillRect(28, 150, 456, 10);

  // Vertical buckle straps
  for (const sx of [106, 368]) {
    g.fillStyle = '#1d1b2d';
    g.fillRect(sx, 36, 38, 220);
    g.fillStyle = '#383452';
    roundRect(g, sx - 6, 122, 50, 56, 8);
    g.fill();
    g.fillStyle = '#3ff0ff';
    g.fillRect(sx + 6, 144, 26, 10);
  }

  // Reflective cyan & white safety strip
  g.fillStyle = '#141122';
  g.fillRect(28, 258, 456, 46);
  g.fillStyle = '#3ff0ff';
  g.fillRect(28, 266, 456, 18);
  g.fillStyle = '#e8fbff';
  g.fillRect(28, 286, 456, 10);

  // Crisp cyberpunk delivery badge
  g.fillStyle = '#181129';
  roundRect(g, 82, 336, 348, 118, 16);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = '#ff3d8b';
  g.stroke();

  g.fillStyle = '#3ff0ff';
  g.font = `bold 44px ${JP_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('配達', 256, 376);

  g.fillStyle = '#ffffff';
  g.font = 'bold 34px "Chakra Petch", "Segoe UI", sans-serif';
  g.fillText('RUSH', 256, 422);

  // Small zippered pocket outline at top
  g.strokeStyle = 'rgba(29, 27, 45, 0.55)';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(164, 86);
  g.lineTo(348, 86);
  g.stroke();

  return canvasTexture(c);
}

// High-res anime face texture oriented so the face sits on the front (-Z) hemisphere.
export function makeFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  // Warm anime skin base
  g.fillStyle = '#ffd9bd';
  g.fillRect(0, 0, 512, 512);

  // Soft blush patches
  const drawBlush = (cx, cy) => {
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 26);
    gr.addColorStop(0, 'rgba(255, 110, 120, 0.32)');
    gr.addColorStop(1, 'rgba(255, 110, 120, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, 26, 0, Math.PI * 2);
    g.fill();
  };

  // Face center at u=0.5, v=0.5 (head sphere rotated so u=0.5 faces -Z)
  drawBlush(206, 290);
  drawBlush(306, 290);

  // Anime eyes
  for (const [ex, dir] of [[218, -1], [294, 1]]) {
    // White sclera
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(ex, 262, 18, 24, 0, 0, Math.PI * 2);
    g.fill();

    // Dark iris gradient
    const ig = g.createLinearGradient(ex, 240, ex, 286);
    ig.addColorStop(0, '#171029');
    ig.addColorStop(0.6, '#2b2458');
    ig.addColorStop(1, '#3fa7d6');
    g.fillStyle = ig;
    g.beginPath();
    g.ellipse(ex, 264, 13, 20, 0, 0, Math.PI * 2);
    g.fill();

    // Upper lash line
    g.strokeStyle = '#140f20';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - 19, 249);
    g.quadraticCurveTo(ex, 236, ex + 19, 249);
    g.stroke();

    // Bright glint highlights
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(ex - 5, 255, 5.5, 0, Math.PI * 2);
    g.arc(ex + 5, 272, 3, 0, Math.PI * 2);
    g.fill();

    // Determined brow
    g.strokeStyle = '#231338';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(ex - 16 * dir, 224);
    g.lineTo(ex + 16 * dir, 231);
    g.stroke();
  }

  // Subtle nose shadow
  g.fillStyle = 'rgba(180, 110, 80, 0.45)';
  g.beginPath();
  g.moveTo(256, 284);
  g.lineTo(252, 294);
  g.lineTo(260, 294);
  g.closePath();
  g.fill();

  // Confident smile
  g.strokeStyle = '#7a3430';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(238, 314);
  g.quadraticCurveTo(257, 325, 276, 311);
  g.stroke();

  return canvasTexture(c);
}

// Dark twilight concrete rooftop panels with grit, expansion seams and lane accents.
export function makeRoofTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  g.fillStyle = '#3f3954';
  g.fillRect(0, 0, 512, 512);

  // Subtle panel tint variation
  const cols = 4, rows = 4;
  const pw = 512 / cols, ph = 512 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const shade = ((x * 7 + y * 13) % 5) * 4 - 8;
      g.fillStyle = `rgb(${63 + shade}, ${57 + shade}, ${84 + shade})`;
      g.fillRect(x * pw + 2, y * ph + 2, pw - 4, ph - 4);
    }
  }

  // Expansion seams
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

  // Fine asphalt/concrete grit
  for (let i = 0; i < 900; i++) {
    const gx = (i * 73) % 512;
    const gy = (i * 197 + Math.floor(i / 7) * 31) % 512;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    g.fillRect(gx, gy, 3, 3);
  }

  // Painted subtle dashed lane guides matching the 3-lane width
  g.fillStyle = 'rgba(255, 225, 160, 0.14)';
  for (const lx of [192, 320]) {
    for (let y = 18; y < 512; y += 64) {
      g.fillRect(lx - 3, y, 6, 32);
    }
  }

  const t = canvasTexture(c, true);
  t.repeat.set(1, 5);
  return t;
}

// Front face texture for AC unit obstacles (metallic housing, louvered slats & dual fan grilles).
export function makeAcTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d');

  // Metallic housing
  g.fillStyle = '#aeb8cc';
  g.fillRect(0, 0, 256, 160);

  // Inner recessed panel
  g.strokeStyle = '#5c667d';
  g.lineWidth = 6;
  g.strokeRect(8, 8, 240, 144);

  // Top hazard accent stripe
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

  // Dual circular fan grilles with blades
  for (const cx of [74, 182]) {
    const cy = 88;
    // Fan cavity
    g.fillStyle = '#1f2330';
    g.beginPath();
    g.arc(cx, cy, 44, 0, Math.PI * 2);
    g.fill();

    // Blades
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

    // Concentric wire grille rings
    g.strokeStyle = '#8b96ad';
    g.lineWidth = 2.5;
    for (const r of [18, 31, 44]) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
    // Crossbars
    g.beginPath();
    g.moveTo(cx - 44, cy); g.lineTo(cx + 44, cy);
    g.moveTo(cx, cy - 44); g.lineTo(cx, cy + 44);
    g.stroke();

    // Center hub
    g.fillStyle = '#6c768d';
    g.beginPath();
    g.arc(cx, cy, 9, 0, Math.PI * 2);
    g.fill();
  }

  // Lower louver vent strip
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
        u = 0.005; v = 0.005; // roof/floor: dark corner of the texture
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
