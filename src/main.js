import * as THREE from 'three';
import './style.css';
import { LEVELS, DEMO } from './levels.js';
import { getOrder, getReview } from './ai.js';
import { sfx } from './audio.js';
import {
  makeToonGradient,
  makeWindowTexture,
  makeSignTexture,
  makeBannerTexture,
  makeRoofTexture,
  makeAcTexture,
  makeGlowTexture,
  buildingGeometry,
} from './textures.js';
import { makeCourier, poseCourier } from './courier.js';

// ---------------------------------------------------------------- constants
const LANES = [-2.5, 0, 2.5];
const GRAVITY = 34;
const JUMP_V = 11.5;
const SLIDE_TIME = 0.75;
const ROOF_W = 10;
const CITY_SPAN = 360;
const CITY_COUNT = 64;

const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- renderer
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xff8f5a, 50, 240);
const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 700);
let baseFov = 65;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  baseFov = camera.aspect < 0.8 ? 80 : 65;
  camera.fov = baseFov;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- sky & light
const skyU = {
  top: { value: new THREE.Color() },
  mid: { value: new THREE.Color() },
  bottom: { value: new THREE.Color() },
  stars: { value: 0 },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(500, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform float stars; varying vec3 vDir;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        float h = vDir.y;
        vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.55, h)) : mix(mid, bottom, smoothstep(0.0, -0.25, h));
        float s = step(0.9972, hash(floor(vDir * 240.0))) * smoothstep(0.06, 0.4, h) * stars;
        c += vec3(s);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }),
);
sky.renderOrder = -2;
scene.add(sky);

const sunGlowMat = new THREE.SpriteMaterial({
  map: makeGlowTexture('rgba(255,216,144,0.85)', 'rgba(255,100,60,0)'),
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  fog: false,
  toneMapped: false,
});
const sunGlow = new THREE.Sprite(sunGlowMat);
sunGlow.scale.set(125, 125, 1);
sunGlow.renderOrder = -1;
scene.add(sunGlow);

const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(24, 36),
  new THREE.MeshBasicMaterial({ color: 0xffd08a, fog: false, toneMapped: false, depthWrite: false }),
);
sunDisc.renderOrder = -1;
scene.add(sunDisc);

const hemi = new THREE.HemisphereLight(0xffc6a0, 0x2a1840, 1.3);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffa070, 2.2);
scene.add(sunLight, sunLight.target);

// Distant lattice tower (Tokyo Tower-ish silhouette), kept at a fixed offset from the camera.
const tower = new THREE.Group();
{
  const red = new THREE.MeshBasicMaterial({ color: 0xff5a2a, fog: false, toneMapped: false, wireframe: true });
  const solid = new THREE.MeshBasicMaterial({ color: 0xff7a3a, fog: false, toneMapped: false });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(20, 150, 4, 10, true), red);
  cone.position.y = 75;
  tower.add(cone);
  const deck1 = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 5, 4), solid);
  deck1.position.y = 52;
  const deck2 = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 3, 4), solid);
  deck2.position.y = 100;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }));
  tip.position.y = 151;
  tower.add(deck1, deck2, tip);
  tower.userData.tip = tip;
}
scene.add(tower);

const SKY_KEYS = [
  [0.0, '#3d3a8f', '#ff9a5c', '#ffcf8a'],
  [0.45, '#2b2266', '#ff5c7a', '#9a3a6e'],
  [0.75, '#140f3a', '#6a2c7a', '#2c1645'],
  [1.0, '#05061a', '#1c1442', '#0b0920'],
].map(([p, t, m, b]) => ({ p, t: new THREE.Color(t), m: new THREE.Color(m), b: new THREE.Color(b) }));

const tmpA = new THREE.Color(), tmpB = new THREE.Color();
function lerpKey(p, field, out) {
  let i = 0;
  while (i < SKY_KEYS.length - 2 && p > SKY_KEYS[i + 1].p) i++;
  const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
  const t = clamp((p - a.p) / (b.p - a.p), 0, 1);
  return out.lerpColors(a[field], b[field], t);
}

const buildingMats = [];
function applyTimeOfDay(p) {
  lerpKey(p, 't', skyU.top.value);
  lerpKey(p, 'm', skyU.mid.value);
  lerpKey(p, 'b', skyU.bottom.value);
  skyU.stars.value = clamp((p - 0.55) / 0.35, 0, 1);
  scene.fog.color.copy(skyU.mid.value).multiplyScalar(0.85);
  hemi.intensity = 1.35 - p * 0.75;
  hemi.color.copy(tmpA.set(0xffc6a0).lerp(tmpB.set(0x8a7cff), p));
  sunLight.intensity = 2.3 * (1 - p) + 0.25;
  sunLight.color.copy(tmpA.set(0xffa070).lerp(tmpB.set(0x6a6cff), p));
  for (const m of buildingMats) m.emissiveIntensity = 0.45 + p * 1.25;
  sunDisc.material.color.copy(tmpA.set(0xffd890).lerp(tmpB.set(0xff4a3a), p));
  sunGlowMat.opacity = Math.max(0.15, 0.9 - p * 0.65);
}

// ---------------------------------------------------------------- materials & shared geometries
const toonGrad = makeToonGradient();
const roofTex = makeRoofTexture();
const acTex = makeAcTexture();
const boostGlowMat = new THREE.SpriteMaterial({
  map: makeGlowTexture('rgba(57,243,255,0.95)', 'rgba(57,243,255,0)'),
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
});

const mats = {
  roof: new THREE.MeshToonMaterial({ color: 0xffffff, map: roofTex, gradientMap: toonGrad }),
  roofLine: new THREE.MeshBasicMaterial({ color: 0x2b2740 }),
  edgeCyan: new THREE.MeshBasicMaterial({ color: 0x3ff0ff, toneMapped: false }),
  edgePink: new THREE.MeshBasicMaterial({ color: 0xff3d8b, toneMapped: false }),
  ac: new THREE.MeshToonMaterial({ color: 0xa9b2c6, gradientMap: toonGrad }),
  acFront: new THREE.MeshToonMaterial({ color: 0xffffff, map: acTex, gradientMap: toonGrad }),
  hazard: new THREE.MeshBasicMaterial({ color: 0xffb02e, toneMapped: false }),
  pole: new THREE.MeshToonMaterial({ color: 0x2a2838, gradientMap: toonGrad }),
  tank: new THREE.MeshToonMaterial({ color: 0xdfe6f0, gradientMap: toonGrad }),
  tankBand: new THREE.MeshToonMaterial({ color: 0x3a7bd5, gradientMap: toonGrad }),
  coin: new THREE.MeshStandardMaterial({ color: 0xffc93a, emissive: 0xff9a00, emissiveIntensity: 0.8, metalness: 0.5, roughness: 0.35 }),
  boost: new THREE.MeshBasicMaterial({ color: 0x39f3ff, toneMapped: false }),
  cable: new THREE.MeshBasicMaterial({ color: 0xffe14d, toneMapped: false }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
  vent: new THREE.MeshToonMaterial({ color: 0x6d6880, gradientMap: toonGrad }),
};
const acBodyMats = [mats.ac, mats.ac, mats.ac, mats.ac, mats.acFront, mats.ac];

const geos = {
  unit: new THREE.BoxGeometry(1, 1, 1),
  acBody: new THREE.BoxGeometry(1.7, 1.0, 1.1),
  hazardStrip: new THREE.BoxGeometry(1.72, 0.08, 1.12),
  pole: new THREE.CylinderGeometry(0.06, 0.06, 3.1, 8),
  board: new THREE.BoxGeometry(2.3, 1.15, 0.14),
  tank: new THREE.CylinderGeometry(1.0, 1.0, 2.3, 16),
  tankBand: new THREE.CylinderGeometry(1.02, 1.02, 0.18, 16),
  tankLeg: new THREE.BoxGeometry(0.14, 1.2, 0.14),
  coin: new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16).rotateX(Math.PI / 2),
  boost: new THREE.OctahedronGeometry(0.42),
  boostRing: new THREE.TorusGeometry(0.62, 0.05, 8, 24),
  vent: new THREE.BoxGeometry(0.6, 0.5, 0.6),
  sign: new THREE.PlaneGeometry(1, 1),
  chevron: new THREE.BoxGeometry(0.18, 0.03, 1.3),
  cable: new THREE.CylinderGeometry(0.05, 0.05, 1, 6),
  finishBanner: new THREE.PlaneGeometry(9.2, 1.7),
};

// Pre-allocated shared rooftop building geometries (eliminates mid-run BoxGeometry allocs/disposals).
const ROOF_BLD_H = 90;
const roofPresets = [45, 65, 85].map((len) => ({ len, geo: buildingGeometry(ROOF_W, ROOF_BLD_H, len) }));

// Pre-allocated shared city building presets.
const cityPresets = [
  [10, 80, 10], [14, 95, 12], [8, 70, 14],
  [16, 110, 14], [12, 85, 10], [18, 120, 16],
].map(([w, h, dep]) => ({ w, h, dep, geo: buildingGeometry(w, h, dep) }));

const winTextures = [
  makeWindowTexture(['#ffd28a', '#ffb36b', '#fff1c9']),
  makeWindowTexture(['#8fe9ff', '#c9f5ff', '#ffd28a']),
  makeWindowTexture(['#ff8fc8', '#ffd28a', '#a5b4ff']),
];
for (const tex of winTextures) {
  for (const color of [0x1c1a33, 0x16233a]) {
    buildingMats.push(new THREE.MeshToonMaterial({ color, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6, gradientMap: toonGrad }));
  }
}

const NEON = ['#ff3d8b', '#3ff0ff', '#ffe14d', '#ff8a3d', '#9dff5a', '#b18cff'];
const signMats = ['ラーメン', '配達', 'カラオケ', 'ゲーム', '寿司', '東京', 'カフェ', '24H', '居酒屋', 'ネオン'].map((w, i) => {
  const map = makeSignTexture(w, NEON[i % NEON.length]);
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, side: THREE.DoubleSide });
  m.userData.aspect = map.userData.aspect;
  return m;
});
const bannerMats = [['ラーメン', '#ff3d8b'], ['カラオケ', '#3ff0ff'], ['SALE', '#ffe14d'], ['ゲーム', '#9dff5a']]
  .map(([t, c]) => new THREE.MeshBasicMaterial({ map: makeBannerTexture(t, c), toneMapped: false }));
const finishMat = new THREE.MeshBasicMaterial({
  map: makeBannerTexture('配達  DELIVERY', '#ffe14d', 1024, 192, 110), toneMapped: false, side: THREE.DoubleSide,
});

// ---------------------------------------------------------------- background city (pooled)
const city = [];
function placeCityBuilding(b, dPos) {
  const near = Math.random() < 0.55;
  const x = b.side * (near ? rand(8.5 + b.w / 2, 22) : rand(26, 95));
  const top = near ? rand(-14, 6) : rand(-6, 42);
  b.d = dPos;
  b.mesh.position.set(x, top - b.h / 2, -dPos);
  if (near && Math.random() < 0.55) {
    const m = pick(signMats);
    b.sign.material = m;
    const w = 1.6;
    b.sign.scale.set(w, w / m.userData.aspect, 1);
    b.sign.position.set(-b.side * (b.w / 2 + 0.6), b.h / 2 - rand(3, 9), rand(-b.dep / 3, b.dep / 3));
    b.sign.rotation.y = b.side < 0 ? Math.PI / 4 : -Math.PI / 4;
    b.sign.visible = true;
  } else {
    b.sign.visible = false;
  }
}
function initCity() {
  for (let i = 0; i < CITY_COUNT; i++) {
    const side = i % 2 ? 1 : -1;
    const preset = cityPresets[i % cityPresets.length];
    const mesh = new THREE.Mesh(preset.geo, pick(buildingMats));
    const sign = new THREE.Mesh(geos.sign, signMats[0]);
    sign.visible = false;
    mesh.add(sign);
    const b = { mesh, side, w: preset.w, h: preset.h, dep: preset.dep, d: 0, sign };
    placeCityBuilding(b, rand(-40, CITY_SPAN - 40));
    scene.add(mesh);
    city.push(b);
  }
}
function recycleCity() {
  for (const b of city) if (b.d < state.dist - 40) placeCityBuilding(b, b.d + CITY_SPAN);
}
function resetCity() {
  for (const b of city) placeCityBuilding(b, state.dist + rand(-40, CITY_SPAN - 40));
}

// ---------------------------------------------------------------- player
const courier = makeCourier();
scene.add(courier.group);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), mats.shadow);
shadow.rotation.x = -Math.PI / 2;
scene.add(shadow);

// ---------------------------------------------------------------- state
const state = {
  mode: 'menu', prevMode: null, level: DEMO, dist: 0, speed: 0, elapsed: 0,
  lane: 1, x: 0, y: 0, vy: 0, grounded: true, coyote: 0, slideT: 0, slideQueued: false,
  boostT: 0, zip: null, falling: false, coins: 0, coinsTotal: 0, endT: 0, outcome: null,
  order: null, anim: 0, shake: 0, cd: 0, goHideT: 0, hintT: 0, seen: new Set(), timeOfDay: 0.3,
};
let segments = [], obstacles = [], pickups = [], finishObj = null;
let genD = 0, finishPlaced = false, nextBoostD = 0;

// ---------------------------------------------------------------- world generation
function addRoof(d0, len, opts = {}) {
  const d1 = d0 + len;
  const group = new THREE.Group();
  group.position.z = -(d0 + len / 2);

  // Pick nearest shared preset and scale along Z (zero runtime allocations)
  let preset = roofPresets[0];
  for (const p of roofPresets) {
    if (Math.abs(p.len - len) < Math.abs(preset.len - len)) preset = p;
  }
  const bld = new THREE.Mesh(preset.geo, pick(buildingMats));
  bld.scale.z = len / preset.len;
  bld.position.y = -0.4 - ROOF_BLD_H / 2;
  group.add(bld);

  const slab = new THREE.Mesh(geos.unit, mats.roof);
  slab.scale.set(ROOF_W + 0.3, 0.4, len);
  slab.position.y = -0.2;
  group.add(slab);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(geos.unit, mats.edgeCyan);
    e.scale.set(0.12, 0.12, len);
    e.position.set(s * (ROOF_W / 2 + 0.1), 0.02, 0);
    group.add(e);
    const f = new THREE.Mesh(geos.unit, mats.edgePink);
    f.scale.set(ROOF_W + 0.3, 0.1, 0.25);
    f.position.set(0, 0.03, s * len / 2);
    group.add(f);
  }
  for (const lx of [-1.25, 1.25]) {
    const l = new THREE.Mesh(geos.unit, mats.roofLine);
    l.scale.set(0.08, 0.02, Math.max(1, len - 1));
    l.position.set(lx, 0.005, 0);
    group.add(l);
  }
  const ventStep = Math.max((len - 6) / 4, 7);
  let ventCount = 0;
  for (let z = -len / 2 + 4; z < len / 2 - 4 && ventCount < 4; z += ventStep) {
    const v = new THREE.Mesh(geos.vent, mats.vent);
    v.position.set((Math.random() < 0.5 ? -1 : 1) * 4.5, 0.25, z);
    group.add(v);
    ventCount++;
  }
  scene.add(group);
  segments.push({ type: 'roof', d0, d1, group });
  genD = d1;
  if (!opts.empty) populate(d0 + 12, opts.finish ? state.level.distance - 22 : d1 - 10);
  if (opts.finish) addFinish(state.level.distance);
}

function addGap(d0, len) {
  segments.push({ type: 'gap', d0, d1: d0 + len });
  genD = d0 + len;
}

const upVec = new THREE.Vector3(0, 1, 0);
function addZip(d0, len, lane) {
  const d1 = d0 + len;
  const x = LANES[lane];
  const y0 = 3.55, y1 = 3.05;
  const group = new THREE.Group();
  const a = new THREE.Vector3(x, y0, -(d0 - 1.5));
  const b = new THREE.Vector3(x, y1, -(d1 + 1.5));
  const cable = new THREE.Mesh(geos.cable, mats.cable);
  cable.scale.y = a.distanceTo(b);
  cable.position.copy(a).add(b).multiplyScalar(0.5);
  cable.quaternion.setFromUnitVectors(upVec, b.clone().sub(a).normalize());
  group.add(cable);
  // gantries at both ends: posts at the roof edges, crossbar above jump height
  for (const [dz, yTop] of [[d0 - 1.5, y0], [d1 + 1.5, y1]]) {
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(geos.unit, mats.pole);
      p.scale.set(0.2, 4.2, 0.2);
      p.position.set(s * 4.7, 2.1, -dz);
      group.add(p);
    }
    const bar = new THREE.Mesh(geos.unit, mats.pole);
    bar.scale.set(9.6, 0.2, 0.2);
    bar.position.set(0, Math.max(4.1, yTop + 0.4), -dz);
    group.add(bar);
  }
  // yellow chevrons on the roof showing which lane to take
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(geos.chevron, mats.cable);
      c.position.set(x + s * 0.35, 0.02, -(d0 - 3 - i * 2.2));
      c.rotation.y = s * 0.6;
      group.add(c);
    }
  }
  scene.add(group);
  segments.push({ type: 'zip', d0, d1, lane, x, y0, y1, group });
  genD = d1;
}

function cableY(z, d) {
  const t = clamp((d - (z.d0 - 1.5)) / (z.d1 - z.d0 + 3), 0, 1);
  return z.y0 + (z.y1 - z.y0) * t;
}

function addFinish(d) {
  const g = new THREE.Group();
  g.position.z = -d;
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(geos.unit, mats.edgeCyan);
    p.scale.set(0.3, 5.4, 0.3);
    p.position.set(s * 4.6, 2.7, 0);
    g.add(p);
  }
  const banner = new THREE.Mesh(geos.finishBanner, finishMat);
  banner.position.set(0, 5.2, 0);
  g.add(banner);
  const pad = new THREE.Mesh(geos.unit, mats.cable);
  pad.scale.set(ROOF_W - 0.5, 0.04, 0.4);
  pad.position.y = 0.02;
  g.add(pad);
  const npc = makeCourier({ jacket: 0x3a7bd5, hair: 0xff7ab8, band: 0xff3d8b }, { isNpc: true });
  npc.group.position.set(0, 0, -9);
  npc.group.rotation.y = Math.PI;
  g.add(npc.group);
  scene.add(g);
  finishObj = { group: g, npc };
}

function populate(from, to) {
  if (state.level.demo) return;
  const L = state.level;
  let d = from + rand(0, 4);
  while (d < to) {
    placePattern(d);
    d += rand(L.spacing[0], L.spacing[1]);
  }
}

function placePattern(d) {
  const L = state.level;
  const pool = ['single', 'single', 'single', 'pair'];
  if (L.id === 1) pool.push('rowLow');
  if (L.id >= 2) pool.push('pair', 'rowLow', 'rowHigh');
  if (L.id >= 3) pool.push('mixed', 'pair', 'mixed');
  const kind = pick(pool);
  const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
  let placed;
  if (kind === 'single') placed = [[lanes[0], pick(['low', 'high', 'block'])]];
  else if (kind === 'pair') placed = [[lanes[0], 'block'], [lanes[1], pick(['block', 'low', 'high'])]];
  else if (kind === 'rowLow') placed = [[0, 'low'], [1, 'low'], [2, 'low']];
  else if (kind === 'rowHigh') placed = [[0, 'high'], [1, 'high'], [2, 'high']];
  else placed = [[lanes[0], 'block'], [lanes[1], 'low'], [lanes[2], 'high']];
  for (const [ln, t] of placed) addObstacle(d, ln, t);

  const used = new Set(placed.map((p) => p[0]));
  const free = [0, 1, 2].filter((l) => !used.has(l));
  if (free.length) {
    const ln = pick(free);
    if (d >= nextBoostD) {
      addPickup(d, ln, 1.0, 'boost');
      nextBoostD = d + rand(55, 80);
    } else {
      for (let k = d - 6; k <= d + 4; k += 2) addPickup(k, ln, 0.9, 'coin');
    }
  } else if (kind === 'rowLow') {
    const ln = randInt(0, 2);
    for (let k = -3; k <= 3; k += 1.5) addPickup(d + k, ln, 1.0 + 1.0 * (1 - (k / 3) ** 2), 'coin');
  } else if (kind === 'rowHigh') {
    const ln = randInt(0, 2);
    for (let k = -3; k <= 3; k += 1.5) addPickup(d + k, ln, 0.45, 'coin');
  }
}

function addObstacle(d, lane, type) {
  const x = LANES[lane];
  const mesh = new THREE.Group();
  let hit;
  if (type === 'low') {
    const b = new THREE.Mesh(geos.acBody, acBodyMats);
    b.position.y = 0.5;
    mesh.add(b);
    const s = new THREE.Mesh(geos.hazardStrip, mats.hazard);
    s.position.y = 1.0;
    mesh.add(s);
    hit = { y0: 0, y1: 1.0, depth: 1.1, halfW: 0.85 };
  } else if (type === 'high') {
    for (const sx of [-1.1, 1.1]) {
      const p = new THREE.Mesh(geos.pole, mats.pole);
      p.position.set(sx, 1.55, 0);
      mesh.add(p);
    }
    const bm = pick(bannerMats);
    const board = new THREE.Mesh(geos.board, [mats.pole, mats.pole, mats.pole, mats.pole, bm, mats.pole]);
    board.position.y = 1.85;
    mesh.add(board);
    hit = { y0: 1.2, y1: 3.1, depth: 0.4, halfW: 1.15 };
  } else {
    const t = new THREE.Mesh(geos.tank, mats.tank);
    t.position.y = 2.35;
    mesh.add(t);
    const band = new THREE.Mesh(geos.tankBand, mats.tankBand);
    band.position.y = 2.6;
    mesh.add(band);
    for (const [lx, lz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
      const l = new THREE.Mesh(geos.tankLeg, mats.pole);
      l.position.set(lx, 0.6, lz);
      mesh.add(l);
    }
    hit = { y0: 0, y1: 3.6, depth: 2.0, halfW: 1.0 };
  }
  mesh.position.set(x, 0, -d);
  scene.add(mesh);
  obstacles.push({ d, x, lane, type, mesh, ...hit });
}

function addPickup(d, lane, y, type) {
  let mesh;
  if (type === 'coin') {
    mesh = new THREE.Mesh(geos.coin, mats.coin);
    state.coinsTotal++;
  } else {
    mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(geos.boost, mats.boost));
    mesh.add(new THREE.Mesh(geos.boostRing, mats.boost));
    const glow = new THREE.Sprite(boostGlowMat);
    glow.scale.set(2.3, 2.3, 1);
    mesh.add(glow);
  }
  mesh.position.set(LANES[lane], y, -d);
  scene.add(mesh);
  pickups.push({ d, x: LANES[lane], y, type, mesh, taken: false });
}

function ensureGenerated() {
  const L = state.level;
  let guard = 0;
  while (!finishPlaced && genD < state.dist + 180 && guard++ < 40) {
    const D = L.distance;
    if (D - genD < 90) {
      addRoof(genD, D - genD + 60, { finish: true });
      finishPlaced = true;
      break;
    }
    if (!L.demo && Math.random() < L.zip && D - genD > 140) addZip(genD, 15 + L.id * 1.5, randInt(0, 2));
    else addGap(genD, L.gap * rand(0.85, 1.05));
    const len = rand(L.roof[0], L.roof[1]);
    if (D - genD - len < 70) {
      addRoof(genD, D - genD + 60, { finish: true });
      finishPlaced = true;
      break;
    }
    addRoof(genD, len);
  }
}

function disposeSeg(s) {
  if (s.group) scene.remove(s.group);
}

function cleanup() {
  const cut = state.dist - 25;
  segments = segments.filter((s) => (s.d1 < cut ? (disposeSeg(s), false) : true));
  obstacles = obstacles.filter((o) => (o.d < cut ? (scene.remove(o.mesh), false) : true));
  pickups = pickups.filter((p) => (p.d < cut ? (scene.remove(p.mesh), false) : true));
}

function clearWorld() {
  segments.forEach(disposeSeg);
  obstacles.forEach((o) => scene.remove(o.mesh));
  pickups.forEach((p) => scene.remove(p.mesh));
  if (finishObj) { disposeSeg(finishObj); finishObj = null; }
  segments = []; obstacles = []; pickups = [];
}

function groundAt(d) {
  for (const s of segments) if (s.type === 'roof' && d >= s.d0 - 0.3 && d <= s.d1 + 0.3) return 0;
  return null;
}
function zipAt(d) {
  for (const s of segments) if (s.type === 'zip' && d >= s.d0 - 0.5 && d <= s.d1) return s;
  return null;
}

function resetRun(level) {
  clearWorld();
  Object.assign(state, {
    level, dist: 0, speed: level.s0, elapsed: 0, lane: 1, x: 0, y: 0, vy: 0, grounded: true,
    coyote: 0, slideT: 0, slideQueued: false, boostT: 0, zip: null, falling: false,
    coins: 0, coinsTotal: 0, endT: 0, outcome: null, shake: 0, hintT: 0, goHideT: 0,
  });
  nextBoostD = 45;
  finishPlaced = false;
  addRoof(-25, 70, { empty: true });
  ensureGenerated();
  resetCity();
  courier.group.rotation.set(0, 0, 0);
}

// ---------------------------------------------------------------- input
function act(a) {
  if (state.mode !== 'run') return;
  if (state.falling) return;
  if (a === 'left' || a === 'right') {
    if (state.zip) return;
    const nl = clamp(state.lane + (a === 'left' ? -1 : 1), 0, 2);
    if (nl !== state.lane) state.lane = nl;
  } else if (a === 'jump') {
    if (state.zip) return;
    if (state.grounded || state.coyote > 0) {
      state.vy = JUMP_V;
      state.grounded = false;
      state.coyote = 0;
      state.slideT = 0;
      sfx.jump();
    }
  } else if (a === 'slide') {
    if (state.zip) return;
    if (state.grounded) {
      state.slideT = SLIDE_TIME;
      sfx.slide();
    } else {
      state.vy = Math.min(state.vy, -22);
      state.slideQueued = true;
    }
  }
}

window.addEventListener('keydown', (e) => {
  sfx.unlock();
  const k = e.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(k) && (state.mode === 'run' || state.mode === 'countdown')) e.preventDefault();
  if (e.repeat) return;
  if (k === 'ArrowLeft' || k === 'KeyA') act('left');
  else if (k === 'ArrowRight' || k === 'KeyD') act('right');
  else if (k === 'ArrowUp' || k === 'KeyW' || k === 'Space') act('jump');
  else if (k === 'ArrowDown' || k === 'KeyS') act('slide');
  else if (k === 'Escape' || k === 'KeyP') {
    if (state.mode === 'run' || state.mode === 'countdown') pauseGame();
    else if (state.mode === 'paused') resumeGame();
  }
});

let touchStart = null;
canvas.addEventListener('touchstart', (e) => {
  sfx.unlock();
  const t = e.changedTouches[0];
  touchStart = { x: t.clientX, y: t.clientY, fired: false };
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (!touchStart || touchStart.fired) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
  touchStart.fired = true;
  if (Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? 'left' : 'right');
  else act(dy < 0 ? 'jump' : 'slide');
}, { passive: true });
canvas.addEventListener('touchend', () => {
  if (touchStart && !touchStart.fired) act('jump');
  touchStart = null;
});

// ---------------------------------------------------------------- UI helpers
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.toggleAttribute('data-active', s.id === id));
}
function hideScreens() { show(null); }

const store = {
  load() {
    try { return JSON.parse(localStorage.getItem('rr-progress')) || { unlocked: 1, stars: {} }; } catch { return { unlocked: 1, stars: {} }; }
  },
  save(p) { localStorage.setItem('rr-progress', JSON.stringify(p)); },
};

function starsHtml(n, total = 5) {
  let s = '';
  for (let i = 0; i < total; i++) s += i < n ? '★' : '<span class="off">★</span>';
  return s;
}

function renderLevels() {
  const prog = store.load();
  const grid = $('level-grid');
  grid.innerHTML = '';
  for (const L of LEVELS) {
    const locked = L.id > prog.unlocked;
    const b = document.createElement('button');
    b.className = 'level-card';
    b.disabled = locked;
    b.innerHTML = `<span class="num">District ${L.id}</span><span class="jp">${L.jp}</span><span class="name">${L.district}</span>
      <span class="lvstars">${starsHtml(prog.stars[L.id] || 0)}</span>
      <span class="meta">${locked ? `Deliver in district ${L.id - 1} to unlock` : `${L.distance} m · ${L.time}s before dark`}</span>`;
    b.addEventListener('click', () => openOrder(L));
    grid.appendChild(b);
  }
  show('screen-levels');
  const first = grid.querySelector('.level-card:not(:disabled)');
  if (first && !isTouch) first.focus();
}

let orderToken = 0;
async function openOrder(level) {
  sfx.unlock();
  state.pendingLevel = level;
  $('btn-start').disabled = true;
  $('order-loading').hidden = false;
  $('order-body').hidden = true;
  $('order-source').textContent = '';
  show('screen-order');
  const tok = ++orderToken;
  const order = await getOrder(level);
  if (tok !== orderToken) return;
  state.order = order;
  $('order-customer').textContent = order.customer;
  $('order-item').textContent = order.item;
  $('order-note').textContent = `“${order.note}”`;
  $('order-address').textContent = order.address;
  $('order-dist').textContent = `${level.distance} m`;
  $('order-time').textContent = `${level.time} s`;
  $('order-source').textContent = order.source === 'ai' ? 'Written by Gemini' : 'Offline customer';
  $('order-source').className = `source ${order.source === 'ai' ? 'ai' : ''}`;
  $('order-loading').hidden = true;
  $('order-body').hidden = false;
  $('btn-start').disabled = false;
  if (!isTouch) $('btn-start').focus();
}

function startLevel(level) {
  hideScreens();
  resetRun(level);
  $('hud').hidden = false;
  $('countdown').hidden = true;
  state.goHideT = 0;
  $('hud-district').textContent = level.district;
  $('hud-levelno').textContent = `District ${level.id}`;
  hudCache = {};
  state.mode = 'countdown';
  state.cd = 3.0;
  state.lastCd = 4;
  if (level.id === 1) showHint(isTouch ? 'Swipe left or right to switch lanes' : 'Use ← → or A D to switch lanes', 3);
}

function startDemo() {
  $('hud').hidden = true;
  $('countdown').hidden = true;
  state.goHideT = 0;
  state.mode = 'menu';
  resetRun(DEMO);
}

function pauseGame() {
  if (state.mode !== 'run' && state.mode !== 'countdown') return;
  state.prevMode = state.mode;
  state.mode = 'paused';
  show('screen-pause');
  if (!isTouch) $('btn-resume').focus();
}
function resumeGame() {
  if (state.mode !== 'paused') return;
  hideScreens();
  state.mode = state.prevMode || 'run';
  last = performance.now();
}

function showHint(text, secs = 2.5) {
  const el = $('hud-hint');
  el.textContent = text;
  el.hidden = false;
  state.hintT = secs;
}

// ---------------------------------------------------------------- HUD
let hudCache = {};
function setText(id, v) {
  if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; }
}
function updateHud() {
  const L = state.level;
  const d = Math.floor(Math.min(state.dist, L.distance));
  setText('hud-dist', `${d} / ${L.distance} m`);
  const fill = `scaleX(${clamp(d / L.distance, 0, 1).toFixed(4)})`;
  if (hudCache.fill !== fill) { hudCache.fill = fill; $('hud-bar-fill').style.transform = fill; }
  const tl = Math.max(0, L.time - state.elapsed);
  setText('hud-time', tl.toFixed(1));
  const low = tl < 10;
  if (hudCache.low !== low) { hudCache.low = low; $('hud-time').classList.toggle('low', low); }
  setText('hud-coins', String(state.coins));
  // pace: distance you'd cover by dark at base speed from here
  const base = L.s0 + (L.s1 - L.s0) * clamp(state.elapsed / L.time, 0, 1);
  const projected = state.dist + ((base + L.s1) / 2) * tl;
  const behind = projected < L.distance;
  if (hudCache.behind !== behind) {
    hudCache.behind = behind;
    $('hud-pace').textContent = behind ? 'Behind: grab blue boosts' : 'On pace';
    $('hud-pace').classList.toggle('behind', behind);
  }
  const boosting = state.boostT > 0;
  if (hudCache.boost !== boosting) { hudCache.boost = boosting; $('hud-boost').hidden = !boosting; }
}

// ---------------------------------------------------------------- update
function updateRun(dt) {
  const L = state.level;
  state.elapsed += dt;
  const base = L.s0 + (L.s1 - L.s0) * clamp(state.elapsed / L.time, 0, 1);
  let mult = 1;
  if (state.boostT > 0) { state.boostT -= dt; mult = 1.45; }
  if (state.zip) mult = Math.max(mult, 1.3);
  state.speed += (base * mult - state.speed) * Math.min(1, dt * 3);
  if (state.falling) state.speed *= 1 - dt * 1.5;
  state.dist += state.speed * dt;

  state.x += (LANES[state.lane] - state.x) * Math.min(1, dt * 16);
  if (state.slideT > 0) state.slideT -= dt;

  // vertical movement, ground, zip lines
  const z = state.zip;
  if (z) {
    if (state.dist >= z.d1 + 0.5) {
      state.zip = null;
      state.vy = 3;
      state.grounded = false;
    } else {
      const cy = cableY(z, state.dist) - 1.95;
      state.y += (cy - state.y) * Math.min(1, dt * 10);
      state.vy = 0;
      state.x += (z.x - state.x) * Math.min(1, dt * 10);
    }
  }
  if (!state.zip) {
    state.vy -= GRAVITY * dt;
    state.y += state.vy * dt;
    const ground = groundAt(state.dist);
    if (ground !== null && state.y <= 0 && state.y > -0.7 && !state.falling) {
      if (!state.grounded && state.slideQueued) {
        state.slideQueued = false;
        state.slideT = SLIDE_TIME;
        sfx.slide();
      }
      state.grounded = true;
      state.y = 0;
      state.vy = 0;
      state.coyote = 0.12;
    } else {
      state.grounded = false;
      state.coyote -= dt;
      const zs = zipAt(state.dist);
      if (zs && !state.falling && Math.abs(state.x - zs.x) < 0.9 && state.y > -1.2) {
        state.zip = zs;
        sfx.zip();
      } else if (state.y < -0.7 && !state.falling) {
        state.falling = true;
        sfx.crash();
      }
      if (state.y < -9) return endRun('fell');
    }
  }

  // obstacles
  if (!state.falling) {
    const ph = state.slideT > 0 ? 0.85 : 1.75;
    for (const o of obstacles) {
      if (Math.abs(o.d - state.dist) > o.depth / 2 + 0.25) continue;
      if (Math.abs(o.x - state.x) > o.halfW + 0.3) continue;
      if (state.y + ph <= o.y0 || state.y >= o.y1) continue;
      return crash();
    }
  }

  // pickups
  const cyP = state.y + (state.slideT > 0 ? 0.4 : 0.9);
  for (const p of pickups) {
    if (p.taken) continue;
    if (Math.abs(p.d - state.dist) > 0.9 || Math.abs(p.x - state.x) > 0.95 || Math.abs(p.y - cyP) > 1.2) continue;
    p.taken = true;
    scene.remove(p.mesh);
    if (p.type === 'coin') { state.coins++; sfx.coin(); } else { state.boostT = 3; sfx.boost(); }
  }

  // first-level tutorial hints
  if (L.id === 1 || L.id === 2) tutorialHints();

  if (state.dist >= L.distance) return winRun();
  if (state.elapsed >= L.time) return endRun('late');

  ensureGenerated();
  cleanup();
  recycleCity();
  updateHud();
}

const HINTS = {
  low: ['Jump over AC units', 'Swipe up to jump over AC units'],
  high: ['Slide under neon signs', 'Swipe down to slide under signs'],
  block: ['Water tanks: change lane', 'Water tanks: swipe to change lane'],
  zip: ['Zip line: get in the lane with the yellow cable', 'Zip line: get in the yellow cable lane'],
  gap: ['Jump across the gap', 'Swipe up to jump the gap'],
};
function tutorialHints() {
  const t = isTouch ? 1 : 0;
  for (const o of obstacles) {
    const ahead = o.d - state.dist;
    if (ahead > 0 && ahead < 26 && !state.seen.has(o.type)) {
      state.seen.add(o.type);
      showHint(HINTS[o.type][t]);
      return;
    }
  }
  for (const s of segments) {
    const ahead = s.d0 - state.dist;
    if (s.type !== 'roof' && ahead > 0 && ahead < 26 && !state.seen.has(s.type)) {
      state.seen.add(s.type);
      showHint(HINTS[s.type][t]);
      return;
    }
  }
}

function updateDemo(dt) {
  state.speed = 9;
  state.dist += state.speed * dt;
  if (Math.random() < dt * 0.25) state.lane = randInt(0, 2);
  state.x += (LANES[state.lane] - state.x) * Math.min(1, dt * 6);
  if (state.grounded && groundAt(state.dist + 1.2) === null) {
    state.vy = JUMP_V;
    state.grounded = false;
  }
  state.vy -= GRAVITY * dt;
  state.y += state.vy * dt;
  if (groundAt(state.dist) !== null && state.y <= 0 && state.y > -0.7) {
    state.y = 0; state.vy = 0; state.grounded = true;
  } else {
    state.grounded = false;
    if (state.y < -3) { state.y = 0; state.vy = 0; }
  }
  ensureGenerated();
  cleanup();
  recycleCity();
  if (state.dist > 4000) resetRun(DEMO);
}

function updateCountdown(dt) {
  state.cd -= dt;
  const n = Math.ceil(state.cd);
  if (n !== state.lastCd) {
    state.lastCd = n;
    const el = $('countdown');
    el.hidden = false;
    el.textContent = n > 0 ? String(n) : 'GO';
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    if (n > 0) sfx.tick(); else sfx.go();
  }
  if (state.cd <= 0) {
    state.mode = 'run';
    state.goHideT = 0.45;
  }
  updateHud();
}

function crash() {
  state.mode = 'ending';
  state.outcome = 'crashed';
  state.endT = 0;
  state.shake = 0.6;
  state.speed = 0;
  sfx.crash();
}
function winRun() {
  state.mode = 'ending';
  state.outcome = 'delivered';
  state.endT = 0;
  sfx.win();
}
function endRun(outcome) {
  state.mode = 'ending';
  state.outcome = outcome;
  state.endT = 0;
  if (outcome === 'late') sfx.lose();
}

function updateEnding(dt) {
  state.endT += dt;
  if (state.outcome === 'delivered') {
    state.speed *= 1 - Math.min(1, dt * 2.5);
    state.dist += state.speed * dt;
    state.x += (0 - state.x) * Math.min(1, dt * 4);
    state.y = Math.max(0, state.y + (state.vy -= GRAVITY * dt) * dt);
    if (state.y === 0) state.vy = 0;
  } else if (state.outcome === 'late') {
    state.speed *= 1 - Math.min(1, dt * 3);
    state.dist += state.speed * dt;
  } else if (state.outcome === 'fell') {
    state.y -= 10 * dt;
  }
  const wait = state.outcome === 'delivered' ? 1.8 : state.outcome === 'fell' ? 0.4 : 1.4;
  if (state.endT > wait && state.mode === 'ending') showResult();
}

// ---------------------------------------------------------------- results
let reviewToken = 0;
async function showResult() {
  state.mode = 'result';
  $('hud').hidden = true;
  $('countdown').hidden = true;
  state.goHideT = 0;
  const L = state.level;
  const o = state.outcome;
  const timeLeft = Math.max(0, L.time - state.elapsed);
  let stars = 0;
  if (o === 'delivered') {
    stars = 3;
    if (timeLeft >= L.time * 0.1) stars++;
    if (state.coinsTotal > 0 && state.coins / state.coinsTotal >= 0.5) stars++;
    const prog = store.load();
    prog.unlocked = Math.max(prog.unlocked, Math.min(LEVELS.length, L.id + 1));
    prog.stars[L.id] = Math.max(prog.stars[L.id] || 0, stars);
    store.save(prog);
  }
  const titles = {
    delivered: ['Delivered', L.id === LEVELS.length ? 'Tokyo is yours' : 'Package delivered!'],
    crashed: ['Run over', 'Wiped out'],
    fell: ['Run over', 'Missed the jump'],
    late: ['Run over', 'Too late. It got dark.'],
  };
  $('result-kicker').textContent = titles[o][0];
  $('result-title').textContent = titles[o][1];
  $('result-stars').innerHTML = o === 'delivered' ? starsHtml(stars) : '';
  $('res-dist').textContent = `${Math.floor(Math.min(state.dist, L.distance))} m`;
  $('res-time').textContent = o === 'delivered' ? `${timeLeft.toFixed(1)} s` : '—';
  $('res-coins').textContent = `${state.coins} / ${state.coinsTotal}`;
  $('btn-next').hidden = !(o === 'delivered' && L.id < LEVELS.length);
  $('review-name').textContent = state.order ? state.order.customer : 'Customer';
  $('review-source').textContent = '';
  $('review-text').textContent = 'Customer is typing…';
  $('review-text').className = 'loading';
  show('screen-result');
  const first = !$('btn-next').hidden ? $('btn-next') : $('btn-retry');
  if (!isTouch) first.focus();

  const tok = ++reviewToken;
  const order = state.order || { customer: 'Customer', item: 'a package' };
  const review = await getReview(order, L, { outcome: o, stars: Math.max(1, stars), timeLeft });
  if (tok !== reviewToken) return;
  $('review-text').textContent = `“${review.text}”`;
  $('review-text').className = '';
  $('review-source').textContent = review.source === 'ai' ? 'Written by Gemini' : 'Offline review';
  $('review-source').className = `source ${review.source === 'ai' ? 'ai' : ''}`;
}

// ---------------------------------------------------------------- visuals
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
function updateVisuals(dt) {
  const z = -state.dist;
  // courier
  courier.group.position.set(state.x, state.y, z);
  let pose = 'run';
  if (state.mode === 'countdown' || (state.mode === 'paused' && state.prevMode === 'countdown')) pose = 'idle';
  else if (state.mode === 'ending' || state.mode === 'result') {
    pose = state.outcome === 'delivered' ? 'win' : state.outcome === 'crashed' ? 'crash' : state.outcome === 'fell' ? 'fall' : 'idle';
  } else if (state.falling) pose = 'fall';
  else if (state.zip) pose = 'zip';
  else if (state.slideT > 0) pose = 'slide';
  else if (!state.grounded) pose = 'air';
  if (state.mode !== 'paused') poseCourier(courier, pose, state.anim, dt, state.speed);

  const g = groundAt(state.dist);
  shadow.visible = g !== null && state.y > -0.5;
  shadow.position.set(state.x, 0.03, z);
  const s = clamp(1 - state.y * 0.2, 0.4, 1);
  shadow.scale.set(s, s, s);

  if (finishObj) poseCourier(finishObj.npc, state.outcome === 'delivered' ? 'win' : 'wave', state.anim + 1, dt, 0);

  for (const p of pickups) if (!p.taken) {
    p.mesh.rotation.y += dt * 3;
    if (p.type === 'boost') p.mesh.position.y = p.y + Math.sin(state.anim * 4 + p.d) * 0.12;
  }

  // time of day
  let p;
  if (state.level.demo) p = 0.3 + 0.22 * Math.sin(state.anim * 0.07);
  else p = clamp(state.elapsed / state.level.time, 0, 1);
  state.timeOfDay = p;
  applyTimeOfDay(p);

  // camera + smooth FOV kick during speed boosts
  const portrait = camera.aspect < 0.8;
  const back = portrait ? 7.6 : 6.6;
  const up = portrait ? 4.0 : 3.4;
  const fy = Math.max(-2, state.y);
  camPos.set(state.x * 0.55, up + fy * 0.45, z + back);
  camera.position.x += (camPos.x - camera.position.x) * Math.min(1, dt * 8);
  camera.position.y += (camPos.y - camera.position.y) * Math.min(1, dt * 8);
  camera.position.z = camPos.z;
  if (state.shake > 0) {
    state.shake -= dt;
    camera.position.x += (Math.random() - 0.5) * state.shake;
    camera.position.y += (Math.random() - 0.5) * state.shake;
  }
  const targetFov = baseFov + (state.boostT > 0 ? 6 : 0);
  if (Math.abs(targetFov - camera.fov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();
  }
  camTarget.set(state.x * 0.7, 1.3 + fy * 0.35, z - 9);
  camera.lookAt(camTarget);

  // sky dome, sun, glow sprite, tower follow the camera
  sky.position.copy(camera.position);
  const elev = 0.1 - 0.2 * p;
  sunDisc.position.set(camera.position.x - 150, camera.position.y + elev * 420, camera.position.z - 400);
  sunDisc.lookAt(camera.position);
  sunGlow.position.set(sunDisc.position.x, sunDisc.position.y, sunDisc.position.z - 2);
  sunLight.position.set(camera.position.x - 40, 30 + elev * 200, camera.position.z - 60);
  sunLight.target.position.set(camera.position.x, 0, camera.position.z - 10);
  tower.position.set(camera.position.x + 130, -60, camera.position.z - 430);
  tower.userData.tip.visible = Math.sin(state.anim * 4) > 0;

  // hint timer
  if (state.hintT > 0) {
    state.hintT -= dt;
    if (state.hintT <= 0) $('hud-hint').hidden = true;
  }
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (state.mode !== 'paused') {
    state.anim += dt;
    if (state.goHideT > 0) {
      state.goHideT -= dt;
      if (state.goHideT <= 0) $('countdown').hidden = true;
    }
  }
  switch (state.mode) {
    case 'menu': updateDemo(dt); break;
    case 'countdown': updateCountdown(dt); break;
    case 'run': updateRun(dt); break;
    case 'ending': updateEnding(dt); break;
    default: break;
  }
  updateVisuals(dt);
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- wiring
$('btn-play').addEventListener('click', () => { sfx.unlock(); renderLevels(); });
$('btn-how').addEventListener('click', () => show('screen-how'));
$('btn-how-back').addEventListener('click', () => show('screen-title'));
$('btn-levels-back').addEventListener('click', () => show('screen-title'));
$('btn-order-back').addEventListener('click', () => { orderToken++; renderLevels(); });
$('btn-start').addEventListener('click', () => startLevel(state.pendingLevel));
$('btn-pause').addEventListener('click', pauseGame);
$('btn-resume').addEventListener('click', resumeGame);
$('btn-restart').addEventListener('click', () => startLevel(state.level));
$('btn-quit').addEventListener('click', () => { startDemo(); renderLevels(); });
$('btn-retry').addEventListener('click', () => { reviewToken++; startLevel(state.level); });
$('btn-next').addEventListener('click', () => {
  reviewToken++;
  const next = LEVELS[state.level.id];
  startDemo();
  if (next) openOrder(next); else renderLevels();
});
$('btn-res-levels').addEventListener('click', () => { reviewToken++; startDemo(); renderLevels(); });

function syncMute() {
  $('mute-waves').style.display = sfx.muted ? 'none' : '';
  $('mute-x').style.display = sfx.muted ? '' : 'none';
  $('btn-mute').setAttribute('aria-label', sfx.muted ? 'Unmute sound' : 'Mute sound');
}
$('btn-mute').addEventListener('click', () => { sfx.toggle(); syncMute(); });
syncMute();

document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

// debug/test hook (used for automated checks; harmless for players)
window.__rr = { state, act, LEVELS };

initCity();
resetRun(DEMO);
requestAnimationFrame(frame);
