import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import './style.css';
import { WORLDS, getWorldLevels, LEVELS, DEMO, DIFFICULTIES, getLevelConfig, getDailyChallenge } from './levels.js';
import { store, todayKey, yesterdayKey } from './store.js';
import { getOrder, getReview } from './customers.js';
import { sfx } from './audio.js';
import avatarData from './data/avatars.json';
import {
  makeWindowTexture,
  makeSignTexture,
  redrawSignTexture,
  makeBannerTexture,
  redrawBannerTexture,
  makeRoofTexture,
  makeAcTexture,
  makeGlowTexture,
  makeWetnessTexture,
  makeSpillTexture,
  buildingGeometry,
} from './textures.js';
import { createSky, createSun, createReflections, sunDirection } from './lighting.js';
import { createGlow } from './glow.js';
import { surface, setBump } from './surfaces.js';
import { createBatcher } from './batcher.js';
import { createQuality, QUALITY, QUALITY_MODES } from './quality.js';
import {
  LANES, GRAVITY, JUMP_V, SLIDE_TIME,
  RIDGE, RIDGE_LEN, ridgeHeight, onSlide, planRidge, planHiddenRow,
  SKID_TIME, laneGrip, rainAt, planSwing, swingX,
  planSections, planPattern, patternStep, hitsObstacle, isNearMiss, starsFor,
} from './rules.js';
import { makeCourier, makeSpriteCourier, poseCourier } from './courier.js';
import { preloadRen, renReady, makeRen } from './ren.js';
import { createRain } from './rain.js';
import { weather } from './worlds/kit.js';
import { tokyo } from './worlds/tokyo.js';
import { mumbai } from './worlds/mumbai.js';
import { paris } from './worlds/paris.js';
import {
  preloadSfAssets,
  createSfMaterials,
  dressSfRoof,
  buildSfObstacle,
} from './worlds/sf.js';

// ---------------------------------------------------------------- constants
const JUMP_BUFFER = 0.12;
const ROOF_W = 10;
const SLIDE_BOOST = 1.25; // how much faster a ridge's zinc side is
const CITY_SPAN = 360;
const CITY_COUNT = 64;
const COIN_POOL = 180;

const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;

function mergeParts(specs) {
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const list = specs.map(({ geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] }) => {
    const g = geo.clone();
    pos.set(p[0], p[1], p[2]);
    euler.set(r[0], r[1], r[2]);
    quat.setFromEuler(euler);
    scale.set(s[0], s[1], s[2]);
    mat4.compose(pos, quat, scale);
    g.applyMatrix4(mat4);
    return g;
  });
  const merged = mergeGeometries(list, false);
  for (const g of list) g.dispose();
  if (!merged) throw new Error('Failed to merge geometries');
  return merged;
}

function compactInPlace(arr, keepFn) {
  let w = 0;
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (keepFn(item)) arr[w++] = item;
  }
  arr.length = w;
}

// ---------------------------------------------------------------- renderer
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const glow = createGlow(renderer);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xff8f5a, 50, 240);
const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 700);
let baseFov = 65;

const quality = createQuality(store.load().quality, isTouch, () => applyQuality());

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[quality.level].pixelRatio));
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  baseFov = camera.aspect < 0.8 ? 80 : 65;
  camera.fov = baseFov;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- sky, landmarks & light
const { mesh: sky, uniforms: skyU } = createSky();
scene.add(sky);
const reflectionsFor = createReflections(renderer, sky);

const sunGlowMat = new THREE.SpriteMaterial({
  map: makeGlowTexture('rgba(255,216,144,0.85)', 'rgba(255,100,60,0)'),
  blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
});
const sunGlow = new THREE.Sprite(sunGlowMat);
sunGlow.scale.set(125, 125, 1);
sunGlow.renderOrder = -1;
scene.add(sunGlow);

const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(24, 36),
  new THREE.MeshBasicMaterial({ color: 0xffd08a, fog: false, toneMapped: false, depthWrite: false, transparent: true }),
);
sunDisc.renderOrder = -1;
scene.add(sunDisc);

const hemi = new THREE.HemisphereLight(0xffc6a0, 0x2a1840, 1.3);
scene.add(hemi);
const sun = createSun(scene);
const sunLight = sun.light;
const rain = createRain(scene, weather.time);
// Dim sky light from behind the camera, so surfaces facing the player keep their shape.
const fillLight = new THREE.DirectionalLight(0xb8c4ff, 0.5);
fillLight.position.set(0.5, 0.8, 1);
scene.add(fillLight);

function applyQuality() {
  const q = QUALITY[quality.level];
  resize();
  sun.setShadowSize(q.shadowSize);
  if (!q.glow) glow.release();
  refreshCourier();
}
sun.setShadowSize(QUALITY[quality.level].shadowSize);

// Tokyo Landmark: Tokyo Tower silhouette
const tokyoTower = new THREE.Group();
{
  const red = new THREE.MeshBasicMaterial({ color: 0xff5a2a, fog: false, toneMapped: false, wireframe: true });
  const solid = new THREE.MeshBasicMaterial({ color: 0xff7a3a, fog: false, toneMapped: false });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(20, 150, 4, 10, true), red);
  cone.position.y = 75;
  tokyoTower.add(cone);
  const deck1 = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 5, 4), solid);
  deck1.position.y = 52;
  const deck2 = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 3, 4), solid);
  deck2.position.y = 100;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }));
  tip.position.y = 151;
  tokyoTower.add(deck1, deck2, tip);
  tokyoTower.userData.tip = tip;
}
scene.add(tokyoTower);

// Mumbai Landmark: Bandra-Worli Sea Link twin cable-stayed pylons + golden stay cables
const seaLink = new THREE.Group();
{
  const pylonMat = new THREE.MeshBasicMaterial({ color: 0xffb347, fog: false, toneMapped: false });
  const cableMat = new THREE.MeshBasicMaterial({ color: 0xffe29a, fog: false, toneMapped: false });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const pylonSpecs = [];
  const cableSpecs = [];
  for (const px of [-48, 48]) {
    // Twin A-frame inclined legs meeting at apex y=126
    pylonSpecs.push(
      { geo: box, p: [px - 6, 62, 0], r: [0, 0, -0.095], s: [2.6, 126, 2.6] },
      { geo: box, p: [px + 6, 62, 0], r: [0, 0, 0.095], s: [2.6, 126, 2.6] },
      { geo: box, p: [px, 34, 0], s: [14, 2.6, 2.8] },
      { geo: box, p: [px, 82, 0], s: [8, 2.2, 2.6] },
    );
    // Fan of radiating stay cables from top of pylon to bridge deck (y=26)
    for (const dx of [-36, -26, -16, 16, 26, 36]) {
      const x1 = px, y1 = 118;
      const x2 = px + dx, y2 = 26;
      const len = Math.hypot(x2 - x1, y2 - y1);
      const ang = Math.atan2(x2 - x1, y1 - y2);
      cableSpecs.push({ geo: box, p: [(x1 + x2) / 2, (y1 + y2) / 2, 0], r: [0, 0, ang], s: [0.45, len, 0.45] });
    }
  }
  // Bridge road deck spanning across the horizon
  pylonSpecs.push({ geo: box, p: [0, 25, 0], s: [200, 2.6, 4] });
  seaLink.add(new THREE.Mesh(mergeParts(pylonSpecs), pylonMat));
  seaLink.add(new THREE.Mesh(mergeParts(cableSpecs), cableMat));
  const tipL = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }));
  tipL.position.set(-48, 127, 0);
  const tipR = tipL.clone();
  tipR.position.set(48, 127, 0);
  seaLink.add(tipL, tipR);
  seaLink.userData.tips = [tipL, tipR];
  box.dispose();
  seaLink.visible = false;
}
scene.add(seaLink);

// Paris Landmark: Eiffel Tower golden-amber lattice silhouette on twilight horizon
const eiffelTower = new THREE.Group();
{
  const metalMat = new THREE.MeshBasicMaterial({ color: 0xe6b873, fog: false, toneMapped: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe4a0, fog: false, toneMapped: false });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const specs = [];
  // 4 sweeping curved legs tapering into the upper spire
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      specs.push(
        { geo: box, p: [sx * 24, 22, sz * 12], r: [0, 0, sx * 0.36], s: [4.2, 48, 4.2] },
        { geo: box, p: [sx * 12, 62, sz * 6], r: [0, 0, sx * 0.20], s: [3.2, 42, 3.2] },
        { geo: box, p: [sx * 4.5, 108, sz * 2.5], r: [0, 0, sx * 0.08], s: [2.2, 54, 2.2] },
      );
    }
  }
  // 3 observation decks + delicate cross-bracing
  specs.push(
    { geo: box, p: [0, 40, 0], s: [36, 4.5, 22] },
    { geo: box, p: [0, 78, 0], s: [20, 3.8, 12] },
    { geo: box, p: [0, 134, 0], s: [7, 4.2, 7] },
    { geo: box, p: [0, 152, 0], s: [2.2, 32, 2.2] },
    // Lower base arch cross-beams
    { geo: box, p: [0, 18, 0], s: [32, 2.8, 16] },
    { geo: box, p: [0, 58, 0], s: [24, 2.0, 12] },
    { geo: box, p: [0, 106, 0], s: [12, 1.8, 7] },
  );
  eiffelTower.add(new THREE.Mesh(mergeParts(specs), metalMat));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(2.0, 8, 6), glowMat);
  tip.position.y = 169;
  eiffelTower.add(tip);
  eiffelTower.userData.tip = tip;
  box.dispose();
  eiffelTower.visible = false;
}
scene.add(eiffelTower);

// San Francisco Landmark: Golden Gate Bridge (International Orange twin Art Deco towers + sweeping cables)
const goldenGate = new THREE.Group();
{
  const orangeMat = new THREE.MeshBasicMaterial({ color: 0xe04f26, fog: false, toneMapped: false });
  const cableMat = new THREE.MeshBasicMaterial({ color: 0xf47a52, fog: false, toneMapped: false });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const tSpecs = [];
  const cSpecs = [];
  for (const px of [-64, 64]) {
    // Twin Art Deco stepped suspension tower legs + horizontal portals
    tSpecs.push(
      { geo: box, p: [px - 8, 66, 0], s: [4.2, 132, 4.2] },
      { geo: box, p: [px + 8, 66, 0], s: [4.2, 132, 4.2] },
      { geo: box, p: [px, 44, 0], s: [18, 4.2, 4.4] },
      { geo: box, p: [px, 78, 0], s: [18, 3.8, 4.2] },
      { geo: box, p: [px, 108, 0], s: [18, 3.4, 4.0] },
      { geo: box, p: [px, 128, 0], s: [18, 3.0, 3.8] },
    );
  }
  const drawCable = (x1, y1, x2, y2, sag, segs = 10) => {
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const ax = x1 + (x2 - x1) * t0;
      const bx = x1 + (x2 - x1) * t1;
      const ay = y1 + (y2 - y1) * t0 - Math.sin(t0 * Math.PI) * sag;
      const by = y1 + (y2 - y1) * t1 - Math.sin(t1 * Math.PI) * sag;
      const len = Math.hypot(bx - ax, by - ay);
      const ang = Math.atan2(bx - ax, ay - by);
      cSpecs.push({ geo: box, p: [(ax + bx) / 2, (ay + by) / 2, 0], r: [0, 0, ang], s: [1.1, len, 1.1] });
    }
  };
  drawCable(-64, 128, 64, 128, 56, 12);
  drawCable(-136, 30, -64, 128, 18, 7);
  drawCable(64, 128, 136, 30, 18, 7);
  tSpecs.push({ geo: box, p: [0, 28, 0], s: [280, 3.6, 5] });
  goldenGate.add(new THREE.Mesh(mergeParts(tSpecs), orangeMat));
  goldenGate.add(new THREE.Mesh(mergeParts(cSpecs), cableMat));
  const tipL = new THREE.Mesh(new THREE.SphereGeometry(2.0, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe4a0, fog: false, toneMapped: false }));
  tipL.position.set(-64, 134, 0);
  const tipR = tipL.clone();
  tipR.position.set(64, 134, 0);
  goldenGate.add(tipL, tipR);
  goldenGate.userData.tips = [tipL, tipR];
  box.dispose();
  goldenGate.visible = false;
}
scene.add(goldenGate);

const skyKeysByWorld = {};
for (const wid of Object.keys(WORLDS)) {
  skyKeysByWorld[wid] = WORLDS[wid].skyKeys.map(([p, t, m, b]) => ({
    p, t: new THREE.Color(t), m: new THREE.Color(m), b: new THREE.Color(b),
  }));
}
let activeWorldId = 'tokyo';
let activeSkyKeys = skyKeysByWorld.tokyo;

const tmpA = new THREE.Color(), tmpB = new THREE.Color();
function lerpKey(p, field, out) {
  let i = 0;
  while (i < activeSkyKeys.length - 2 && p > activeSkyKeys[i + 1].p) i++;
  const a = activeSkyKeys[i], b = activeSkyKeys[i + 1];
  const t = clamp((p - a.p) / (b.p - a.p), 0, 1);
  return out.lerpColors(a[field], b[field], t);
}

const buildingMats = [];
const runnerLight = new THREE.Color(0xffffff);
const stormTop = new THREE.Color(0x343b4a), stormMid = new THREE.Color(0x77777d);
let lastTodP = -1, lastRain = 0;
// `wet` is how hard it is raining (0..1): clouds cover the sun and the sky turns grey.
function applyTimeOfDay(p, wet = 0) {
  if (Math.abs(p - lastTodP) <= 0.002 && Math.abs(wet - lastRain) <= 0.01) return;
  lastTodP = p;
  lastRain = wet;
  lerpKey(p, 't', skyU.top.value);
  lerpKey(p, 'm', skyU.mid.value);
  lerpKey(p, 'b', skyU.bottom.value);
  const night = 1 - p * 0.72;
  skyU.top.value.lerp(tmpA.copy(stormTop).multiplyScalar(night), wet * 0.75);
  skyU.mid.value.lerp(tmpA.copy(stormMid).multiplyScalar(night), wet * 0.6);
  skyU.stars.value = clamp((p - 0.55) / 0.35, 0, 1) * (1 - wet);
  skyU.dusk.value = p;
  sunDirection(p, skyU.sunDir.value);
  skyU.sunColor.value.copy(tmpA.set(0xffc58a).lerp(tmpB.set(0xff5a3c), p));
  scene.fog.color.copy(skyU.mid.value).multiplyScalar(0.9);
  // Shade is lit by the sky: its colour overhead, and the warm horizon bouncing up from below.
  hemi.color.copy(skyU.top.value).lerp(tmpA.set(0xffffff), 0.45);
  hemi.groundColor.copy(skyU.mid.value).multiplyScalar(0.5);
  hemi.intensity = 1.5 - p * 0.15;
  scene.environmentIntensity = 0.75 - p * 0.45;
  sunLight.intensity = (4.6 * (1 - p) ** 1.3 + 0.35) * (1 - wet * 0.6);
  sunLight.color.copy(tmpA.set(0xffb27a).lerp(tmpB.set(p > 0.8 ? 0x8088ff : 0xff6a4a), p));
  fillLight.intensity = 0.55 + p * 0.25;
  const windowLight = 0.35 + p * 1.5;
  for (const m of facadesFor(activeWorldId)) m.emissiveIntensity = windowLight;
  spillMat.opacity = 0.15 + p * 0.5;
  runnerLight.set(0xffffff).lerp(tmpB.set(0x9a92c8), p * 0.6);
  if (courier) tintCourier();
  sunDisc.material.color.copy(tmpA.set(0xffd890).lerp(tmpB.set(0xff4a3a), p));
  sunGlowMat.opacity = Math.max(0.15, 0.9 - p * 0.65) * (1 - wet * 0.8);
  sunDisc.material.opacity = 1 - wet * 0.85;
}

// ---------------------------------------------------------------- materials & shared geometries
// Each city's textures, materials and props are only made when that city is first chosen.
// Tokyo, Mumbai and Paris have full Blender kits. A kit replaces whole buildings, so it only joins in
// once every file has arrived (see useCityKit); until then the built-in shapes below are used.
const CITY_KITS = {
  tokyo,
  mumbai,
  paris,
  sf: { preload: preloadSfAssets, create: createSfMaterials, roofTex: 'roofTex', dress: dressSfRoof, obstacle: buildSfObstacle },
};
const tokyoRoofTex = makeRoofTexture([63, 57, 84], 'rgba(255, 225, 160, 0.14)');

function cityKit(wid) {
  const kit = CITY_KITS[wid];
  if (kit && kit.ready && !kit.live) return null;
  if (kit && !kit.mats) kit.mats = kit.create();
  return kit || null;
}
// Returns true when a late-arriving kit has just been switched on.
function useCityKit(wid) {
  const kit = CITY_KITS[wid];
  if (!kit || !kit.ready || kit.live || !kit.ready()) return false;
  kit.live = true;
  return true;
}
function facadesFor(wid) {
  const kit = cityKit(wid);
  return kit ? kit.mats.facadeMats : buildingMats;
}
function roofTextureFor(wid) {
  const kit = cityKit(wid);
  return kit && kit.roofTex ? kit.mats[kit.roofTex] : tokyoRoofTex;
}
function preloadCity(wid) {
  return CITY_KITS[wid] ? CITY_KITS[wid].preload() : Promise.resolve();
}
const acTex = makeAcTexture();
const texLoader = new THREE.TextureLoader();
const magnetTex = texLoader.load('/pickups/magnet.webp');
magnetTex.colorSpace = THREE.SRGBColorSpace;
const shieldAuraTex = texLoader.load('/pickups/shield-aura.webp');
shieldAuraTex.colorSpace = THREE.SRGBColorSpace;

const boostGlowByWorld = {
  tokyo: new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(57,243,255,0.95)', 'rgba(57,243,255,0)'),
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }),
  mumbai: new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(57,255,136,0.95)', 'rgba(57,255,136,0)'),
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }),
  paris: new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(255,210,106,0.95)', 'rgba(255,170,90,0)'),
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }),
  sf: new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(56,232,255,0.95)', 'rgba(224,79,38,0)'),
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }),
};
const magnetGlowMat = new THREE.SpriteMaterial({
  map: makeGlowTexture('rgba(195,255,65,0.88)', 'rgba(255,50,50,0)'),
  blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
});
const doubleGlowMat = new THREE.SpriteMaterial({
  map: makeGlowTexture('rgba(255,210,58,0.9)', 'rgba(255,160,0,0)'),
  blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
});
const shieldGlowMat = new THREE.SpriteMaterial({
  map: makeGlowTexture('rgba(125,255,176,0.9)', 'rgba(63,240,255,0)'),
  blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
});

const mats = {
  roof: surface(0xffffff, { map: tokyoRoofTex }),
  roofLine: new THREE.MeshBasicMaterial({ color: 0x2b2740 }),
  edgeCyan: new THREE.MeshBasicMaterial({ color: 0x3ff0ff, toneMapped: false }),
  edgePink: new THREE.MeshBasicMaterial({ color: 0xff3d8b, toneMapped: false }),
  ac: surface(0xa9b2c6, { roughness: 0.5, metalness: 0.35 }),
  acFront: surface(0xffffff, { map: acTex, roughness: 0.5, metalness: 0.2 }),
  hazard: new THREE.MeshBasicMaterial({ color: 0xffb02e, toneMapped: false }),
  pole: surface(0x2a2838, { roughness: 0.55, metalness: 0.5 }),
  tank: surface(0xdfe6f0, { roughness: 0.42, metalness: 0.3 }),
  tankBand: surface(0x3a7bd5, { roughness: 0.5 }),
  coin: new THREE.MeshStandardMaterial({ color: 0xffc93a, emissive: 0xff9a00, emissiveIntensity: 0.3, metalness: 0.7, roughness: 0.3 }),
  boost: new THREE.MeshBasicMaterial({ color: 0x39f3ff, toneMapped: false }),
  magnetCard: new THREE.MeshBasicMaterial({
    map: magnetTex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, toneMapped: false,
  }),
  double: new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false }),
  shield: new THREE.MeshBasicMaterial({
    map: shieldAuraTex, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }),
  cable: new THREE.MeshBasicMaterial({ color: 0xffe14d, toneMapped: false }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
  vent: surface(0x6d6880, { roughness: 0.55, metalness: 0.4 }),
};
// Neon light falling on the concrete beside Tokyo's glowing edges.
const spillMat = new THREE.MeshBasicMaterial({
  color: 0x3ff0ff, map: makeSpillTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
});
const acBodyMats = [mats.ac, mats.ac, mats.ac, mats.ac, mats.acFront, mats.ac];

const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.1, 8);
const chevGeo = new THREE.BoxGeometry(0.18, 0.03, 1.3);

const geos = {
  unit: unitBoxGeo,
  spill: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  acBody: new THREE.BoxGeometry(1.7, 1.0, 1.1),
  hazardStrip: new THREE.BoxGeometry(1.72, 0.08, 1.12),
  board: new THREE.BoxGeometry(2.3, 1.15, 0.14),
  tank: new THREE.CylinderGeometry(1.0, 1.0, 2.3, 16),
  tankBand: new THREE.CylinderGeometry(1.02, 1.02, 0.18, 16),
  coin: new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16).rotateX(Math.PI / 2),
  boost: new THREE.OctahedronGeometry(0.42),
  boostRing: new THREE.TorusGeometry(0.62, 0.05, 8, 24),
  magnetCard: new THREE.PlaneGeometry(1.22, 1.22),
  doubleGem: new THREE.OctahedronGeometry(0.46),
  shieldOrb: new THREE.PlaneGeometry(1.18, 1.18),
  vent: new THREE.BoxGeometry(0.6, 0.5, 0.6),
  sign: new THREE.PlaneGeometry(1, 1),
  cable: new THREE.CylinderGeometry(0.05, 0.05, 1, 6),
  finishBanner: new THREE.PlaneGeometry(9.2, 1.7),
  tankLegs: mergeParts([
    [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6],
  ].map(([lx, lz]) => ({ geo: unitBoxGeo, p: [lx, 0.6, lz], s: [0.14, 1.2, 0.14] }))),
  signPoles: mergeParts([
    { geo: poleGeo, p: [-1.1, 1.55, 0] },
    { geo: poleGeo, p: [1.1, 1.55, 0] },
  ]),
  finishPosts: mergeParts([
    { geo: unitBoxGeo, p: [-4.6, 2.7, 0], s: [0.3, 5.4, 0.3] },
    { geo: unitBoxGeo, p: [4.6, 2.7, 0], s: [0.3, 5.4, 0.3] },
  ]),
  zipGantry: mergeParts([
    { geo: unitBoxGeo, p: [-4.7, 2.1, 0], s: [0.2, 4.2, 0.2] },
    { geo: unitBoxGeo, p: [4.7, 2.1, 0], s: [0.2, 4.2, 0.2] },
    { geo: unitBoxGeo, p: [0, 4.1, 0], s: [9.6, 0.2, 0.2] },
  ]),
  zipChevrons: mergeParts([0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((s) => ({
    geo: chevGeo, p: [s * 0.38, 0.02, 2.6 + i * 2.5], r: [0, s * 0.6, 0],
  })))),
};
poleGeo.dispose();
chevGeo.dispose();

const ROOF_BLD_H = 90;
const roofPresets = [45, 65, 85].map((len) => ({ len, geo: buildingGeometry(ROOF_W, ROOF_BLD_H, len) }));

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
    buildingMats.push(surface(color, { roughness: 0.5, metalness: 0.2, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6 }));
  }
}

// Per-world bilingual signage (Tokyo JP+EN & Mumbai Hindi+EN!)
const worldSignAssets = {};
function signsFor(wid) {
  if (worldSignAssets[wid]) return worldSignAssets[wid];
  const w = WORLDS[wid];
  const sTex = w.signs.map(([nat, en, col]) => makeSignTexture(nat, en, col));
  const sMats = sTex.map((map) => {
    const m = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, side: THREE.DoubleSide });
    m.userData.aspect = map.userData.aspect;
    return m;
  });
  const bTex = w.banners.map(([nat, en, col]) => makeBannerTexture(nat, en, col, { slideTip: true }));
  const bMats = bTex.map((map) => new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  const [fNat, fEn, fCol] = w.finish;
  const fTex = makeBannerTexture(fNat, fEn, fCol, { w: 1024, h: 192, size: 74, slideTip: false });
  const fMat = new THREE.MeshBasicMaterial({ map: fTex, toneMapped: false, side: THREE.DoubleSide });
  worldSignAssets[wid] = { sTex, sMats, bTex, bMats, fTex, fMat };
  // Redraw once the sign fonts have arrived.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => redrawSigns(wid));
  return worldSignAssets[wid];
}

function redrawSigns(wid) {
  const w = WORLDS[wid];
  const a = worldSignAssets[wid];
  for (let i = 0; i < a.sTex.length; i++) {
    const [nat, en, col] = w.signs[i];
    redrawSignTexture(a.sTex[i], nat, en, col);
  }
  for (let i = 0; i < a.bTex.length; i++) {
    const [nat, en, col] = w.banners[i];
    redrawBannerTexture(a.bTex[i], nat, en, col, { slideTip: true });
  }
  const [fNat, fEn, fCol] = w.finish;
  redrawBannerTexture(a.fTex, fNat, fEn, fCol, { w: 1024, h: 192, size: 74, slideTip: false });
}

const wetnessMap = makeWetnessTexture();
// Tokyo and San Francisco roofs have damp patches; Mumbai is dry and Paris is dull metal.
const ROOF_FINISH = {
  tokyo: { roughness: 0.8, metalness: 0.05, bump: 2, damp: true },
  mumbai: { roughness: 0.9, metalness: 0, bump: 2 },
  paris: { roughness: 0.55, metalness: 0.35, bump: 2.5 },
  sf: { roughness: 0.95, metalness: 0, bump: 2, damp: true },
};

function tintCourier() {
  if (courier.isSprite) courier.card.material.color.copy(courier.tint).multiply(runnerLight);
}

function applyWorldTheme(worldId) {
  const wid = WORLDS[worldId] ? worldId : 'tokyo';
  activeWorldId = wid;
  useCityKit(wid);
  const w = WORLDS[wid];
  activeSkyKeys = skyKeysByWorld[wid];
  lastTodP = -1;
  mats.roof.map = roofTextureFor(wid);
  const finish = ROOF_FINISH[wid];
  mats.roof.roughness = finish.roughness;
  mats.roof.metalness = finish.metalness;
  mats.roof.roughnessMap = finish.damp ? wetnessMap : null;
  setBump(mats.roof, mats.roof.map, finish.bump);
  mats.roof.needsUpdate = true;
  applyTimeOfDay(0.35); // reflections use this city's sky at mid-sunset
  lastTodP = -1;
  scene.environment = reflectionsFor(wid);
  mats.edgeCyan.color.setHex(w.edgeA);
  spillMat.color.setHex(w.edgeA);
  mats.edgePink.color.setHex(w.edgeB);
  mats.tank.color.setHex(w.tankColor);
  mats.tankBand.color.setHex(w.tankBandColor);
  mats.boost.color.setHex(w.boostHex);
  tokyoTower.visible = w.landmark === 'tokyo-tower';
  seaLink.visible = w.landmark === 'sea-link';
  eiffelTower.visible = w.landmark === 'eiffel-tower';
  goldenGate.visible = w.landmark === 'golden-gate';
  // Swap distant instanced city buildings across Tokyo, Mumbai, Paris & San Francisco!
  const facades = facadesFor(wid);
  for (let k = 0; k < cityInsts.length; k++) cityInsts[k].material = facades[k % facades.length];
  preloadCity(wid).then(() => {
    if (activeWorldId !== wid || state.mode !== 'menu') return;
    if (useCityKit(wid)) lastTodP = -1;
    resetRun(DEMO);
  });
  if (courier && courier.phoneBadge) courier.phoneBadge.visible = wid === 'sf';
  sfx.setTrack(w.bgm);
  DEMO.world = wid;
  $('title-kicker').textContent = w.kicker;
  $('title-tagline').textContent = w.tagline;
  document.querySelectorAll('.world-tab').forEach((btn) => {
    btn.toggleAttribute('data-active', btn.dataset.world === wid);
  });
}

// ---------------------------------------------------------------- instanced city & coin pools
const scenery = createBatcher(scene);
const dummy = new THREE.Object3D();
const cityInsts = [];
const cityDirty = [];
const city = [];

const coinInst = new THREE.InstancedMesh(geos.coin, mats.coin, COIN_POOL);
coinInst.frustumCulled = false;
coinInst.castShadow = true;
coinInst.matrixAutoUpdate = false;
const coinFreeSlots = [];
const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = COIN_POOL - 1; i >= 0; i--) {
  coinFreeSlots.push(i);
  coinInst.setMatrixAt(i, zeroMatrix);
}
coinInst.instanceMatrix.needsUpdate = true;
scene.add(coinInst);
let coinRotY = 0;

function placeCityBuilding(b, dPos) {
  const near = Math.random() < 0.55;
  const kit = cityKit(activeWorldId);
  const clear = kit && kit.building ? 9.5 : 8.5; // room for a kit's balconies and rooftop rooms
  const x = b.side * (near ? rand(clear + b.w / 2, 22) : rand(26, 95));
  const top = near ? rand(-14, 6) : rand(-6, 42);
  b.d = dPos;
  if (b.signSlots) { scenery.remove(b.signSlots); b.signSlots = null; }
  if (b.slots) { scenery.remove(b.slots); b.slots = null; }
  if (b.order >= CITY_COUNT * QUALITY[quality.level].cityShare) {
    cityInsts[b.groupIdx].setMatrixAt(b.slot, zeroMatrix);
    cityDirty[b.groupIdx] = true;
    return;
  }
  const by = top - b.h / 2;
  const bz = -dPos;
  dummy.position.set(x, by, bz);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  if (kit && kit.building) {
    const model = kit.building(b.groupIdx, near);
    model.position.copy(dummy.position);
    b.slots = scenery.add(model);
  }
  cityInsts[b.groupIdx].setMatrixAt(b.slot, b.slots ? zeroMatrix : dummy.matrix);
  cityDirty[b.groupIdx] = true;

  if (near && Math.random() < 0.6) {
    const m = pick(signsFor(activeWorldId).sMats);
    b.sign.material = m;
    const w = 1.9;
    b.sign.scale.set(w, w / m.userData.aspect, 1);
    b.sign.position.set(
      x - b.side * (b.w / 2 + 0.7),
      by + b.h / 2 - rand(3, 9),
      bz + rand(-b.dep / 3, b.dep / 3),
    );
    b.sign.rotation.set(0, b.side < 0 ? Math.PI / 4 : -Math.PI / 4, 0);
    b.signSlots = scenery.add(b.sign);
  }
}

function flushCityInstances() {
  for (let i = 0; i < cityInsts.length; i++) {
    if (cityDirty[i]) {
      cityInsts[i].instanceMatrix.needsUpdate = true;
      cityDirty[i] = false;
    }
  }
}

function initCity() {
  const perGroup = Math.ceil(CITY_COUNT / cityPresets.length);
  for (let k = 0; k < cityPresets.length; k++) {
    const inst = new THREE.InstancedMesh(cityPresets[k].geo, buildingMats[k % buildingMats.length], perGroup);
    inst.frustumCulled = false;
    inst.matrixAutoUpdate = false;
    for (let s = 0; s < perGroup; s++) inst.setMatrixAt(s, zeroMatrix);
    scene.add(inst);
    cityInsts.push(inst);
    cityDirty.push(true);
  }
  const slotCounters = new Array(cityPresets.length).fill(0);
  for (let i = 0; i < CITY_COUNT; i++) {
    const side = i % 2 ? 1 : -1;
    const groupIdx = i % cityPresets.length;
    const preset = cityPresets[groupIdx];
    const slot = slotCounters[groupIdx]++;
    const sign = new THREE.Mesh(geos.sign); // only positions the sign; the batcher draws it
    const b = { order: i, groupIdx, slot, side, w: preset.w, h: preset.h, dep: preset.dep, d: 0, sign, signSlots: null, slots: null };
    placeCityBuilding(b, rand(-40, CITY_SPAN - 40));
    city.push(b);
  }
  flushCityInstances();
}

function recycleCity() {
  for (const b of city) if (b.d < state.dist - 40) placeCityBuilding(b, b.d + CITY_SPAN);
  flushCityInstances();
}

function resetCity() {
  for (const b of city) placeCityBuilding(b, state.dist + rand(-40, CITY_SPAN - 40));
  flushCityInstances();
}

// ---------------------------------------------------------------- dynamic player courier (3D or Sprite!)
let courier = null;
function getCharDef(id) {
  return avatarData.characters.find((c) => c.id === id) || avatarData.characters[0];
}
function getOutfitDef(id) {
  return avatarData.outfits.find((o) => o.id === id) || avatarData.outfits[0];
}

// Low graphics keeps the flat picture of Ren; so does a slow or failed download.
const wantsModel = (ch) => ch.id === 'ren' && quality.level !== 'low';
const playerDef = () => getCharDef(store.load().selectedChar);
function preloadPlayer() {
  return wantsModel(playerDef()) ? preloadRen() : Promise.resolve();
}
// Swaps between the picture and the 3D model when the one on screen is no longer the right one.
function refreshCourier() {
  const model = wantsModel(playerDef()) && renReady();
  if (Boolean(courier.isModel) !== model) rebuildPlayerCourier();
}

function rebuildPlayerCourier() {
  const p = store.load();
  const ch = getCharDef(p.selectedChar);
  const outfit = getOutfitDef(p.selectedOutfit);
  const useOutfit = outfit.charId === ch.id ? outfit : getOutfitDef(ch.defaultOutfit);
  if (courier) scene.remove(courier.group);
  if (wantsModel(ch) && renReady()) {
    courier = makeRen(useOutfit.palette);
  } else if (ch.rig === 'sprite') {
    preloadPlayer().then(() => { if (state.mode === 'menu') refreshCourier(); });
    courier = makeSpriteCourier(ch.atlas, useOutfit.tint || '#ffffff');
  } else {
    const colors = { ...ch.palette, ...useOutfit.palette };
    const isMumbai = activeWorldId === 'mumbai';
    if (isMumbai && !useOutfit.palette?.bag) {
      colors.bag = '#f59e0b';
    }
    courier = makeCourier(colors, {
      hairStyle: ch.hairStyle,
      accessory: ch.accessory,
      badgeTop: isMumbai ? 'वडा पाव' : (ch.badgeTop || '配達'),
      badgeBottom: isMumbai ? 'EXPRESS' : (ch.badgeBottom || 'RUSH'),
    });
  }
  if (courier.phoneBadge) courier.phoneBadge.visible = activeWorldId === 'sf';
  scene.add(courier.group);
  tintCourier();
  renderer.compile(scene, camera);
}

const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), mats.shadow);
shadow.rotation.x = -Math.PI / 2;
scene.add(shadow);

// ---------------------------------------------------------------- state
const state = {
  mode: 'menu', prevMode: null, level: DEMO, dist: 0, speed: 0, elapsed: 0,
  lane: 1, x: 0, y: 0, vy: 0, grounded: true, coyote: 0, jumpBufT: 0,
  slideT: 0, slideQueued: false,
  boostT: 0, magnetT: 0, doubleT: 0,
  crashVelZ: 0,
  shieldT: 0, stumbleLeft: 0, invulnT: 0,
  combo: 1, comboT: 0, nearMisses: 0,
  zip: null, falling: false, coins: 0, coinsTotal: 0, endT: 0, outcome: null,
  order: null, pendingLevel: null, pendingDaily: null,
  anim: 0, shake: 0, cd: 0, goHideT: 0, hintT: 0, popT: 0, seen: new Set(), timeOfDay: 0.3,
  shopCharId: 'ren',
};
let segments = [], obstacles = [], pickups = [], flocks = [], finishObj = null;
let genD = 0, finishPlaced = false, nextBoostD = 0, nextPowerD = 0;

// ---------------------------------------------------------------- world generation
function addRoof(d0, len, opts = {}) {
  const d1 = d0 + len;
  const group = new THREE.Group();
  group.position.z = -(d0 + len / 2);

  let preset = roofPresets[0];
  for (const p of roofPresets) {
    if (Math.abs(p.len - len) < Math.abs(preset.len - len)) preset = p;
  }
  const kit = cityKit(activeWorldId);
  const bld = kit && kit.roofBlock
    ? kit.roofBlock(preset.len)
    : new THREE.Mesh(preset.geo, pick(facadesFor(activeWorldId)));
  bld.traverse((o) => { o.userData.noShadow = true; });
  bld.scale.z = len / preset.len;
  bld.position.y = -0.4 - ROOF_BLD_H / 2;
  group.add(bld);

  const slab = new THREE.Mesh(geos.unit, (kit && kit.mats.roof) || mats.roof);
  slab.userData.noShadow = true;
  slab.scale.set(ROOF_W + 0.3, 0.4, len);
  slab.position.y = -0.2;
  group.add(slab);

  // Needs the Blender ridge, so there are none until the city's files have arrived.
  const ridge = kit && kit.pigeon && !opts.empty && !opts.finish ? planRidge(state.level, len) : null;
  if (kit) {
    kit.dress(group, len, ROOF_W, kit.mats, rand, {
      signs: signsFor(activeWorldId).sMats, edge: mats.edgeCyan, lip: mats.edgePink, spill: spillMat, ridge,
    });
  } else {
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(geos.unit, mats.edgeCyan);
      e.scale.set(0.12, 0.12, len);
      e.position.set(s * (ROOF_W / 2 + 0.1), 0.02, 0);
      group.add(e);
      const spill = new THREE.Mesh(geos.spill, spillMat);
      spill.scale.set(2.4, 1, len);
      if (s < 0) spill.rotation.y = Math.PI;
      spill.position.set(s * (ROOF_W / 2 - 1.1), 0.015, 0);
      group.add(spill);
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
  }
  segments.push({ type: 'roof', d0, d1, ridge: ridge === null ? null : d0 + ridge, slots: scenery.add(group, true) });
  genD = d1;
  const endMargin = Math.max(12, (state.level.s1 || 14) * 0.95);
  const last = opts.finish ? state.level.distance - 24 : d1 - endMargin;
  if (ridge !== null) {
    populate(d0 + 14, d0 + ridge - 6);
    addRidgeRun(d0 + ridge, last);
  } else if (!opts.empty) populate(d0 + 14, last);
  if (opts.finish) addFinish(state.level.distance);
}

// What a ridge hides: the row behind it, the pigeons that give it away and coins down the slide.
function addRidgeRun(r0, last) {
  const L = state.level;
  const foot = r0 + RIDGE_LEN;
  const d = foot + Math.max(10, L.s1 * SLIDE_BOOST * 0.7);
  let to = randInt(0, 2);
  if (d < last) {
    const row = planHiddenRow(L);
    placePattern(d, row);
    const used = row.placed.map(([ln]) => ln);
    const free = [0, 1, 2].filter((l) => !used.includes(l));
    if (free.length) to = pick(free);
    for (const [ln, type] of row.placed) if (type === 'block') addFlock(r0 + RIDGE.climb + 1, ln);
    populate(d + patternStep(L, state.speed, state.boostT > 0), last);
  }
  const from = randInt(0, 2);
  for (let t = RIDGE.climb + RIDGE.top + 1; t < RIDGE_LEN; t += 2) {
    addPickup(r0 + t, t < RIDGE_LEN - 9 ? from : to, ridgeHeight(t) + 0.55, 'coin');
  }
}

// Pigeons sit in a lane that is blocked further on, and fly up when the runner gets close.
function addFlock(d, lane) {
  const kit = cityKit(activeWorldId);
  const birds = [-0.55, 0.05, 0.6].map((dx, i) => {
    const mesh = kit.pigeon();
    mesh.scale.setScalar(1.5);
    mesh.position.set(LANES[lane] + dx, RIDGE.rise, -d + (i % 2) * 0.5 - 0.2);
    mesh.rotation.y = rand(-2.5, 2.5);
    return { mesh, slots: scenery.add(mesh, true), vx: dx * 4 + rand(-1, 1), vy: rand(4, 6), vz: -rand(8, 11) };
  });
  flocks.push({ d, lane, birds, t: 0 });
}

function updateFlocks(dt) {
  for (const f of flocks) {
    if (f.t === 0) {
      if (f.d - state.dist > 11) continue;
      sfx.flutter();
    }
    f.t += dt;
    for (const b of f.birds) {
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      b.mesh.rotation.y += (Math.atan2(-b.vx, -b.vz) - b.mesh.rotation.y) * Math.min(1, dt * 8);
      b.mesh.userData.flap(Math.sin(f.t * 38 + b.vy) * 0.9);
      scenery.move(b.slots, b.mesh);
    }
  }
  compactInPlace(flocks, (f) => (f.t > 2.5 ? (removeFlock(f), false) : true));
}
function removeFlock(f) {
  for (const b of f.birds) scenery.remove(b.slots);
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
  for (const dz of [d0 - 1.5, d1 + 1.5]) {
    const gantry = new THREE.Mesh(geos.zipGantry, mats.pole);
    gantry.position.set(0, 0, -dz);
    group.add(gantry);
  }
  const chevrons = new THREE.Mesh(geos.zipChevrons, mats.cable);
  chevrons.position.set(x, 0, -d0);
  group.add(chevrons);
  segments.push({ type: 'zip', d0, d1, lane, x, y0, y1, slots: scenery.add(group, true) });
  genD = d1;
}

function cableY(z, d) {
  const t = clamp((d - (z.d0 - 1.5)) / (z.d1 - z.d0 + 3), 0, 1);
  return z.y0 + (z.y1 - z.y0) * t;
}

function addFinish(d) {
  const g = new THREE.Group();
  g.position.z = -d;
  g.add(new THREE.Mesh(geos.finishPosts, mats.edgeCyan));
  const banner = new THREE.Mesh(geos.finishBanner, signsFor(activeWorldId).fMat);
  banner.position.set(0, 5.2, 0);
  g.add(banner);
  const pad = new THREE.Mesh(geos.unit, mats.cable);
  pad.scale.set(ROOF_W - 0.5, 0.04, 0.4);
  pad.position.y = 0.02;
  g.add(pad);
  const slots = scenery.add(g, true);
  g.clear(); // the batcher draws the gate; the group now only carries the customer
  const npcColors = activeWorldId === 'mumbai'
    ? { jacket: '#f59e0b', hair: '#1f1618', skin: '#c98b5b', band: '#ff2e7a' }
    : activeWorldId === 'paris'
      ? { jacket: '#9e2629', hair: '#3d2820', skin: '#f2ccb0', band: '#ffd26a' }
      : activeWorldId === 'sf'
        ? { jacket: '#1f3b5b', hair: '#26201f', skin: '#ecc3a5', band: '#38e8ff' }
        : { jacket: '#3a7bd5', hair: '#ff7ab8', band: '#ff3d8b' };
  const npc = makeCourier(npcColors, {
    isNpc: true,
    hairStyle: activeWorldId === 'mumbai' ? 'spiky' : activeWorldId === 'paris' ? 'bun' : activeWorldId === 'sf' ? 'hood' : 'bob',
    accessory: activeWorldId === 'mumbai' ? 'bandana' : activeWorldId === 'paris' ? 'beret' : 'visor',
  });
  npc.group.position.set(0, 0, -9);
  npc.group.rotation.y = Math.PI;
  g.add(npc.group);
  scene.add(g);
  finishObj = { group: g, npc, slots };
}

function populate(from, to) {
  if (state.level.demo) return;
  const L = state.level;
  let d = from + rand(0, 4);
  while (d < to) {
    placePattern(d);
    d += patternStep(L, state.speed, state.boostT > 0);
  }
}

function placePattern(d, row = planPattern(state.level)) {
  const L = state.level;
  const { kind, placed } = row;
  // Moving washing only hangs on its own, so it never sweeps across another obstacle.
  const moves = kind === 'single' && placed[0][1] === 'high' && L.swing && Math.random() < L.swing;
  for (const [ln, t] of placed) addObstacle(d, ln, t, moves);

  const used = new Set(placed.map((p) => p[0]));
  const free = [0, 1, 2].filter((l) => !used.has(l));
  const boostStep = L.daily && L.daily.mod.boostBonus ? 75 : 135;
  if (free.length) {
    const ln = pick(free);
    if (d >= nextBoostD) {
      addPickup(d, ln, 1.0, 'boost');
      nextBoostD = d + rand(boostStep, boostStep + 45);
    } else if (d >= nextPowerD) {
      addPickup(d, ln, 1.08, pick(['magnet', 'magnet', 'double', 'shield']));
      nextPowerD = d + rand(80, 125);
    } else {
      const coinStep = L.daily && L.daily.mod.id === 'coin-rain' ? 1.5 : 2;
      for (let k = d - 6; k <= d + 4; k += coinStep) addPickup(k, ln, 0.9, 'coin');
    }
  } else if (kind === 'rowLow') {
    const ln = randInt(0, 2);
    for (let k = -3; k <= 3; k += 1.5) addPickup(d + k, ln, 1.0 + 1.0 * (1 - (k / 3) ** 2), 'coin');
  } else if (kind === 'rowHigh') {
    const ln = randInt(0, 2);
    for (let k = -3; k <= 3; k += 1.5) addPickup(d + k, ln, 0.45, 'coin');
  }
}

function addObstacle(d, lane, type, moves = false) {
  const x = LANES[lane];
  const mesh = new THREE.Group();
  const kit = cityKit(activeWorldId);
  const { bMats } = signsFor(activeWorldId);
  const moving = moves && Boolean(kit && kit.line);
  let hit = kit ? kit.obstacle(type, mesh, kit.mats, pick, bMats, moving) : null;
  if (!hit) {
    if (type === 'low') {
      const b = new THREE.Mesh(geos.acBody, acBodyMats);
      b.position.y = 0.5;
      mesh.add(b);
      const s = new THREE.Mesh(geos.hazardStrip, mats.hazard);
      s.position.y = 1.0;
      mesh.add(s);
      hit = { y0: 0, y1: 1.0, depth: 1.1, halfW: 0.85 };
    } else if (type === 'high') {
      mesh.add(new THREE.Mesh(geos.signPoles, mats.pole));
      const bm = pick(bMats);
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
      mesh.add(new THREE.Mesh(geos.tankLegs, mats.pole));
      hit = { y0: 0, y1: 3.6, depth: 2.0, halfW: 1.0 };
    }
  }
  mesh.position.set(x, 0, -d);
  const o = { d, x, lane, type, slots: scenery.add(mesh, true), nearAwarded: false, ...hit };
  if (moving) {
    const posts = new THREE.Group();
    kit.line(posts);
    posts.position.z = -d;
    Object.assign(o, { swing: planSwing(lane), mesh, lineSlots: scenery.add(posts, true) });
  }
  obstacles.push(o);
}

function releaseCoinSlot(slot) {
  if (slot < 0) return;
  coinInst.setMatrixAt(slot, zeroMatrix);
  coinInst.instanceMatrix.needsUpdate = true;
  coinFreeSlots.push(slot);
}

function buildPickupMesh(type) {
  const mesh = new THREE.Group();
  if (type === 'boost') {
    mesh.add(new THREE.Mesh(geos.boost, mats.boost));
    mesh.add(new THREE.Mesh(geos.boostRing, mats.boost));
    const glow = new THREE.Sprite(boostGlowByWorld[activeWorldId] || boostGlowByWorld.tokyo);
    glow.scale.set(2.3, 2.3, 1);
    mesh.add(glow);
  } else if (type === 'magnet') {
    // Custom glossy red & lime-green U-magnet sprite!
    mesh.add(new THREE.Mesh(geos.magnetCard, mats.magnetCard));
    const glow = new THREE.Sprite(magnetGlowMat);
    glow.scale.set(2.3, 2.3, 1);
    mesh.add(glow);
  } else if (type === 'double') {
    mesh.add(new THREE.Mesh(geos.doubleGem, mats.double));
    mesh.add(new THREE.Mesh(geos.boostRing, mats.double));
    const glow = new THREE.Sprite(doubleGlowMat);
    glow.scale.set(2.1, 2.1, 1);
    mesh.add(glow);
  } else if (type === 'shield') {
    mesh.add(new THREE.Mesh(geos.shieldOrb, mats.shield));
    const glow = new THREE.Sprite(shieldGlowMat);
    glow.scale.set(2.2, 2.2, 1);
    mesh.add(glow);
  }
  return mesh;
}

// Power-up models are kept after use and handed out again.
const pickupPool = {};
function takePickupMesh(type) {
  const key = type === 'boost' ? `boost:${activeWorldId}` : type;
  const free = pickupPool[key] || (pickupPool[key] = []);
  const mesh = free.pop() || buildPickupMesh(type);
  mesh.userData.free = free;
  mesh.rotation.set(0, 0, 0);
  scene.add(mesh);
  return mesh;
}
function returnPickupMesh(mesh) {
  scene.remove(mesh);
  mesh.userData.free.push(mesh);
}

function addPickup(d, lane, y, type) {
  const x = LANES[lane];
  if (type === 'coin') {
    if (!coinFreeSlots.length) return;
    const slot = coinFreeSlots.pop();
    state.coinsTotal++;
    dummy.position.set(x, y, -d);
    dummy.rotation.set(0, coinRotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    coinInst.setMatrixAt(slot, dummy.matrix);
    coinInst.instanceMatrix.needsUpdate = true;
    pickups.push({ d, x, y, type, slot, mesh: null, taken: false });
  } else {
    const mesh = takePickupMesh(type);
    mesh.position.set(x, y, -d);
    pickups.push({ d, x, y, type, slot: -1, mesh, taken: false });
  }
}

function ensureGenerated() {
  const L = state.level;
  let guard = 0;
  while (!finishPlaced && genD < state.dist + 180 && guard++ < 40) {
    for (const s of planSections(L, genD)) {
      if (s.type === 'zip') addZip(s.d0, s.len, s.lane);
      else if (s.type === 'gap') addGap(s.d0, s.len);
      else addRoof(s.d0, s.len, { finish: s.finish });
      if (s.finish) finishPlaced = true;
    }
  }
}

function disposeSeg(s) {
  if (s.slots) scenery.remove(s.slots);
  if (s.group) scene.remove(s.group);
}

function removeObstacle(o) {
  scenery.remove(o.slots);
  if (o.lineSlots) scenery.remove(o.lineSlots);
}

function cleanup() {
  const cut = state.dist - 25;
  compactInPlace(segments, (s) => (s.d1 < cut ? (disposeSeg(s), false) : true));
  compactInPlace(obstacles, (o) => (o.d < cut ? (removeObstacle(o), false) : true));
  compactInPlace(pickups, (p) => {
    if (p.d >= cut) return true;
    if (p.type === 'coin') {
      if (!p.taken) releaseCoinSlot(p.slot);
    } else if (!p.taken) {
      returnPickupMesh(p.mesh);
    }
    return false;
  });
}

function clearWorld() {
  segments.forEach(disposeSeg);
  obstacles.forEach(removeObstacle);
  flocks.forEach(removeFlock);
  for (const p of pickups) {
    if (p.type === 'coin') {
      if (!p.taken) releaseCoinSlot(p.slot);
    } else if (!p.taken) {
      returnPickupMesh(p.mesh);
    }
  }
  if (finishObj) { disposeSeg(finishObj); finishObj = null; }
  segments = []; obstacles = []; pickups = []; flocks = [];
}

// Height of the roof at `d`, or null over a gap.
function groundAt(d) {
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (s.type === 'roof' && d >= s.d0 - 0.3 && d <= s.d1 + 0.3) return s.ridge === null ? 0 : ridgeHeight(d - s.ridge);
  }
  return null;
}
function slidingAt(d) {
  return segments.some((s) => s.type === 'roof' && s.ridge !== null && onSlide(d - s.ridge));
}
function zipAt(d) {
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (s.type === 'zip' && d >= s.d0 - 0.6 && d <= s.d1) return s;
  }
  return null;
}

function resetRun(level) {
  if (level.world && level.world !== activeWorldId) applyWorldTheme(level.world);
  clearWorld();
  const diff = level.diff || DIFFICULTIES.medium;
  Object.assign(state, {
    level, dist: 0, speed: level.s0, elapsed: 0, lane: 1, x: 0, y: 0, vy: 0, grounded: true,
    coyote: 0, jumpBufT: 0, slideT: 0, slideQueued: false,
    boostT: 0, magnetT: level.daily ? level.daily.mod.magnetStart : 0, doubleT: 0,
    crashVelZ: 0,
    shieldT: (!level.demo && diff.freeShield > 0) ? 4.5 : 0,
    stumbleLeft: level.demo ? 0 : diff.stumbleBuffer,
    invulnT: 0, combo: 1, comboT: 0, nearMisses: 0, skidT: 0, rain: 0, ridden: false,
    zip: null, falling: false,
    coins: 0, coinsTotal: 0, endT: 0, outcome: null, shake: 0, hintT: 0, popT: 0, goHideT: 0,
  });
  weather.wet.value = 0;
  nextBoostD = 95;
  nextPowerD = 72;
  finishPlaced = false;
  lastTodP = -1;
  addRoof(-25, 70, { empty: true });
  ensureGenerated();
  resetCity();
  courier.group.rotation.set(0, 0, 0);
  courier.group.visible = true;
  if (courier.shield) courier.shield.visible = state.shieldT > 0;
}

// ---------------------------------------------------------------- input
function doJump() {
  state.vy = JUMP_V;
  state.grounded = false;
  state.coyote = 0;
  state.jumpBufT = 0;
  state.slideT = 0;
  sfx.jump();
}

function act(a) {
  if (state.mode !== 'run') return;
  if (state.falling) return;
  if (a === 'left' || a === 'right') {
    if (state.zip) return;
    const nl = clamp(state.lane + (a === 'left' ? -1 : 1), 0, 2);
    if (nl !== state.lane) state.lane = nl;
  } else if (a === 'jump') {
    if (state.zip) return;
    if (state.grounded || state.coyote > 0) doJump();
    else state.jumpBufT = JUMP_BUFFER;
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

function starsHtml(n, total = 5) {
  let s = '';
  for (let i = 0; i < total; i++) s += i < n ? '★' : '<span class="off">★</span>';
  return s;
}

function starKeyFor(worldId, levelId) {
  return worldId === 'tokyo' ? String(levelId) : `${worldId}-${levelId}`;
}

function syncWallets() {
  const p = store.load();
  $('title-coins').textContent = String(p.coins);
  $('levels-coins').textContent = String(p.coins);
  $('shop-coins').textContent = String(p.coins);
  const st = $('title-streak');
  if (p.streak.count > 0) {
    st.textContent = `🔥 ${p.streak.count} day streak`;
    st.hidden = false;
  } else {
    st.hidden = true;
  }
}

function showPop(text) {
  const el = $('hud-pop');
  el.textContent = text;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  state.popT = 0.78;
}

function switchWorld(worldId) {
  const wid = WORLDS[worldId] ? worldId : 'tokyo';
  store.update((s) => { s.world = wid; });
  applyWorldTheme(wid);
  rebuildPlayerCourier();
  if (state.mode === 'menu') resetRun(DEMO);
}

function renderLevels() {
  const prog = store.load();
  const wid = prog.world || 'tokyo';
  if (wid !== activeWorldId) switchWorld(wid);
  const w = WORLDS[wid];
  const worldLevels = getWorldLevels(wid);
  const unlocked = (prog.unlockedByWorld && prog.unlockedByWorld[wid]) || 1;
  syncWallets();
  $('levels-heading').textContent = `Choose a district · ${w.name}`;

  const daily = getDailyChallenge(todayKey(), wid);
  const dailyDone = prog.dailyDoneDay === `${daily.dateStr}:${wid}` || prog.dailyDoneDay === daily.dateStr;
  $('daily-title').textContent = `${daily.district} (${daily.jp}) · ${daily.mod.label}`;
  $('daily-desc').textContent = dailyDone
    ? `Completed today · +${daily.bonusCoins} bonus banked`
    : `${daily.mod.desc} · +${daily.bonusCoins} bonus coins`;
  $('btn-daily').textContent = dailyDone ? 'Replay' : 'Play daily';

  const grid = $('level-grid');
  grid.innerHTML = '';
  for (const L of worldLevels) {
    const locked = L.id > unlocked;
    const stCount = prog.stars[starKeyFor(wid, L.id)] || 0;
    const b = document.createElement('button');
    b.className = 'level-card';
    b.disabled = locked;
    b.innerHTML = `<span class="num">District ${L.id}</span><span class="jp">${L.jp}</span><span class="name">${L.district}</span>
      <span class="lvstars">${starsHtml(stCount)}</span>
      <span class="meta">${locked ? `Deliver in district ${L.id - 1} to unlock` : `${L.distance} m · ${L.time}s base`}</span>`;
    b.addEventListener('click', () => openOrder(L, null));
    grid.appendChild(b);
  }

  const entries = Object.entries(prog.best).filter(([k]) => (wid === 'tokyo' ? !k.includes(':') : k.startsWith(`${wid}:`)));
  const strip = $('best-strip');
  if (entries.length) {
    entries.sort((a, b) => (b[1].coins || 0) - (a[1].coins || 0));
    const [rawKey, rec] = entries[0];
    const cleanKey = rawKey.includes(':') ? rawKey.split(':')[1] : rawKey;
    const [idStr, diffId] = cleanKey.split('-');
    const lv = worldLevels[parseInt(idStr, 10) - 1];
    strip.textContent = lv
      ? `Personal best (${w.name}): ${lv.district} (${diffId}) — ${rec.timeLeft.toFixed(1)}s left · ${rec.coins} coins`
      : '';
  } else {
    strip.textContent = `Finish any ${w.name} district to record your personal best.`;
  }

  show('screen-levels');
  const first = grid.querySelector('.level-card:not(:disabled)');
  if (first && !isTouch) first.focus();
}

function renderShop() {
  const prog = store.load();
  syncWallets();
  if (!avatarData.characters.some((c) => c.id === state.shopCharId)) {
    state.shopCharId = prog.selectedChar;
  }

  const cGrid = $('char-grid');
  cGrid.innerHTML = '';
  for (const ch of avatarData.characters) {
    const owned = prog.ownedChars.includes(ch.id);
    const active = prog.selectedChar === ch.id;
    const viewing = state.shopCharId === ch.id;
    const card = document.createElement('button');
    card.className = `char-card${active ? ' selected' : viewing ? ' viewing' : ''}`;
    card.innerHTML = `<img src="${ch.portrait}" alt="${ch.name}" loading="lazy" width="96" height="96" />
      <b>${ch.name}</b>
      <small>${ch.city} · ${ch.role}</small>
      <span class="char-status ${owned ? 'owned' : 'price'}">${active ? 'Equipped' : owned ? 'Equip' : `${ch.unlock.cost} coins`}</span>`;
    card.addEventListener('click', () => {
      state.shopCharId = ch.id;
      if (owned) {
        store.update((s) => {
          s.selectedChar = ch.id;
          const curOut = getOutfitDef(s.selectedOutfit);
          if (curOut.charId !== ch.id) s.selectedOutfit = ch.defaultOutfit;
        });
        rebuildPlayerCourier();
        sfx.coin();
      } else if (prog.coins >= ch.unlock.cost) {
        store.update((s) => {
          s.coins -= ch.unlock.cost;
          s.ownedChars.push(ch.id);
          s.selectedChar = ch.id;
          s.selectedOutfit = ch.defaultOutfit;
        });
        rebuildPlayerCourier();
        sfx.purchase();
      } else {
        sfx.lose();
      }
      renderShop();
    });
    cGrid.appendChild(card);
  }

  const viewChar = getCharDef(state.shopCharId);
  $('outfit-char-name').textContent = viewChar.name;
  const oGrid = $('outfit-grid');
  oGrid.innerHTML = '';
  const outfits = avatarData.outfits.filter((o) => o.charId === viewChar.id);
  for (const o of outfits) {
    const owned = prog.ownedOutfits.includes(o.id);
    const charOwned = prog.ownedChars.includes(viewChar.id);
    const active = prog.selectedOutfit === o.id && prog.selectedChar === viewChar.id;
    const card = document.createElement('button');
    card.className = `outfit-card${active ? ' selected' : ''}`;
    card.innerHTML = `<div><b>${o.name}</b><br><small class="${owned ? 'owned' : 'price'}">${active ? 'Equipped' : owned ? (charOwned ? 'Equip' : 'Unlock courier') : `${o.unlock.cost} coins`}</small></div>
      <span class="swatches"><i style="background:${o.palette.jacket}"></i><i style="background:${o.palette.bag}"></i><i style="background:${o.palette.band}"></i></span>`;
    card.addEventListener('click', () => {
      if (!charOwned) { sfx.lose(); return; }
      if (owned) {
        store.update((s) => {
          s.selectedChar = viewChar.id;
          s.selectedOutfit = o.id;
        });
        rebuildPlayerCourier();
        sfx.coin();
      } else if (prog.coins >= o.unlock.cost) {
        store.update((s) => {
          s.coins -= o.unlock.cost;
          s.ownedOutfits.push(o.id);
          s.selectedChar = viewChar.id;
          s.selectedOutfit = o.id;
        });
        rebuildPlayerCourier();
        sfx.purchase();
      } else {
        sfx.lose();
      }
      renderShop();
    });
    oGrid.appendChild(card);
  }

  show('screen-shop');
}

function syncDiffPicker() {
  const diffId = store.load().difficulty;
  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.toggleAttribute('data-active', btn.dataset.diff === diffId);
  });
  if (state.pendingBaseLevel) {
    state.pendingLevel = getLevelConfig(state.pendingBaseLevel, diffId, state.pendingDaily);
    $('order-dist').textContent = `${state.pendingLevel.distance} m`;
    $('order-time').textContent = `${state.pendingLevel.time} s`;
  }
}

function openOrder(level, daily = null) {
  sfx.unlock();
  sfx.setDucked(true);
  state.pendingBaseLevel = level;
  state.pendingDaily = daily;
  state.pendingLevel = getLevelConfig(level, store.load().difficulty, daily);
  const wName = (WORLDS[level.world] || WORLDS.tokyo).name;
  $('order-tag').textContent = daily ? `${wName} Daily · ${daily.mod.label}` : `${wName} · District ${level.id}`;
  const order = getOrder(state.pendingLevel);
  state.order = order;
  $('order-customer').textContent = order.customer;
  $('order-item').textContent = order.item;
  $('order-note').textContent = `“${order.note}”`;
  $('order-address').textContent = order.address;
  syncDiffPicker();
  show('screen-order');
  if (!isTouch) $('btn-start').focus();
}

// Give a slow connection a moment to finish the city's props before the run is built.
function startLevel(level) {
  hideScreens();
  const timeout = new Promise((done) => { setTimeout(done, 4000); });
  Promise.race([Promise.all([preloadCity(level.world), preloadPlayer()]), timeout]).then(() => beginLevel(level));
}

function beginLevel(level) {
  sfx.setDucked(false);
  if (useCityKit(activeWorldId)) lastTodP = -1;
  refreshCourier();
  resetRun(level);
  $('hud').hidden = false;
  $('countdown').hidden = true;
  $('hud-pop').hidden = true;
  state.goHideT = 0;
  $('hud-district').textContent = level.district;
  $('hud-levelno').textContent = `District ${level.id} · ${(level.diff || DIFFICULTIES.medium).label}`;
  hudCache = {};
  renderer.compile(scene, camera);
  state.mode = 'countdown';
  state.cd = 3.0;
  state.lastCd = 4;
  if (level.id === 1) showHint(isTouch ? 'Swipe left or right to switch lanes' : 'Use ← → or A D to switch lanes', 3);
}

function startDemo() {
  $('hud').hidden = true;
  $('countdown').hidden = true;
  $('hud-pop').hidden = true;
  state.goHideT = 0;
  state.mode = 'menu';
  sfx.setDucked(true);
  resetRun(DEMO);
  syncWallets();
}

function pauseGame() {
  if (state.mode !== 'run' && state.mode !== 'countdown') return;
  state.prevMode = state.mode;
  state.mode = 'paused';
  sfx.setDucked(true);
  syncMusicToggle();
  show('screen-pause');
  if (!isTouch) $('btn-resume').focus();
}
function resumeGame() {
  if (state.mode !== 'paused') return;
  hideScreens();
  sfx.setDucked(false);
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
function setHidden(id, hide) {
  if (hudCache[id] !== hide) { hudCache[id] = hide; $(id).hidden = hide; }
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

  const base = L.s0 + (L.s1 - L.s0) * clamp(state.elapsed / L.time, 0, 1);
  const projected = state.dist + ((base + L.s1) / 2) * tl;
  const behind = projected < L.distance;
  if (hudCache.behind !== behind) {
    hudCache.behind = behind;
    $('hud-pace').textContent = behind ? 'Behind: grab boosts' : 'On pace';
    $('hud-pace').classList.toggle('behind', behind);
  }

  setHidden('hud-combo', state.combo <= 1);
  if (state.combo > 1) setText('hud-combo', `×${state.combo}`);
  setHidden('pu-shield', state.shieldT <= 0 && state.stumbleLeft <= 0);
  if (state.shieldT > 0) {
    setText('pu-shield-lbl', 'Shield');
    setText('pu-shield-t', `${state.shieldT.toFixed(1)}s`);
    $('pu-shield-bar').style.transform = `scaleX(${clamp(state.shieldT / 4.5, 0, 1)})`;
    $('pu-shield').classList.toggle('low', state.shieldT < 1.2);
  } else if (state.stumbleLeft > 0) {
    setText('pu-shield-lbl', 'Grace');
    setText('pu-shield-t', '');
    $('pu-shield-bar').style.transform = 'scaleX(1)';
    $('pu-shield').classList.remove('low');
  }
  setHidden('pu-magnet', state.magnetT <= 0);
  if (state.magnetT > 0) {
    setText('pu-magnet-t', `${state.magnetT.toFixed(1)}s`);
    $('pu-magnet-bar').style.transform = `scaleX(${clamp(state.magnetT / 7, 0, 1)})`;
    $('pu-magnet').classList.toggle('low', state.magnetT < 1.8);
  }
  setHidden('pu-double', state.doubleT <= 0);
  if (state.doubleT > 0) {
    setText('pu-double-t', `${state.doubleT.toFixed(1)}s`);
    $('pu-double-bar').style.transform = `scaleX(${clamp(state.doubleT / 8, 0, 1)})`;
    $('pu-double').classList.toggle('low', state.doubleT < 1.8);
  }
  setHidden('pu-boost', state.boostT <= 0);
  if (state.boostT > 0) {
    setText('pu-boost-lbl', activeWorldId === 'mumbai' ? 'Chai Turbo' : activeWorldId === 'paris' ? 'Croissant Boost' : activeWorldId === 'sf' ? '5G Turbo' : 'Boost');
    setText('pu-boost-t', `${state.boostT.toFixed(1)}s`);
    $('pu-boost-bar').style.transform = `scaleX(${clamp(state.boostT / 3, 0, 1)})`;
    $('pu-boost').classList.toggle('low', state.boostT < 1.1);
  }
}

// ---------------------------------------------------------------- update
function bumpCombo() {
  state.combo = Math.min(5, state.combo + 1);
  state.comboT = 3.8;
}

function handleObstacleHit(obs) {
  if (state.shieldT > 0) {
    state.shieldT = 0;
    state.invulnT = 1.9;
    state.speed *= 0.72;
    state.shake = 0.35;
    state.combo = 1;
    sfx.shieldBreak();
    showPop('SHIELD SAVED!');
    if (courier.shield) courier.shield.visible = false;
    return false;
  }
  if (state.stumbleLeft > 0 && obs.type !== 'block') {
    state.stumbleLeft--;
    state.invulnT = 1.6;
    state.speed *= 0.7;
    state.shake = 0.3;
    state.combo = 1;
    sfx.shieldBreak();
    showPop('STUMBLED!');
    return false;
  }
  return true;
}

function updateRun(dt) {
  const L = state.level;
  const diff = L.diff || DIFFICULTIES.medium;
  state.elapsed += dt;
  const base = L.s0 + (L.s1 - L.s0) * clamp(state.elapsed / L.time, 0, 1);
  let mult = 1;
  if (state.boostT > 0) { state.boostT -= dt; mult = 1.45; }
  if (state.shieldT > 0) state.shieldT = Math.max(0, state.shieldT - dt);
  if (state.magnetT > 0) state.magnetT -= dt;
  if (state.doubleT > 0) state.doubleT -= dt;
  if (state.invulnT > 0) state.invulnT -= dt;
  if (state.comboT > 0) {
    state.comboT -= dt;
    if (state.comboT <= 0) state.combo = 1;
  }
  if (state.zip) mult = Math.max(mult, 1.3);
  if (state.grounded && slidingAt(state.dist)) {
    mult = Math.max(mult, SLIDE_BOOST);
    if (!state.ridden) {
      sfx.slide();
      showPop('GLISSADE!');
    }
    state.ridden = true;
    state.slideT = Math.max(state.slideT, 0.12);
  } else if (state.grounded) state.ridden = false;
  state.speed += (base * mult - state.speed) * Math.min(1, dt * 3);
  if (state.falling) state.speed *= 1 - dt * 1.5;
  state.dist += state.speed * dt;

  const wasDry = state.rain === 0;
  state.rain = rainAt(L, state.elapsed);
  if (wasDry && state.rain > 0) {
    showPop('MONSOON!');
    if (!state.seen.has('rain')) {
      state.seen.add('rain');
      showHint('Wet roof! You skid when you land', 3.5);
    }
  }
  if (state.skidT > 0) state.skidT -= dt;
  state.x += (LANES[state.lane] - state.x) * Math.min(1, dt * laneGrip(state.skidT));
  if (state.slideT > 0) state.slideT -= dt;
  if (state.jumpBufT > 0) state.jumpBufT -= dt;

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
    // Feet stay on the roof when it slopes away; only a jump or an edge lifts them off.
    const stuck = state.grounded && state.vy <= 0;
    if (ground !== null && !state.falling && (state.y <= ground || stuck) && (state.y > ground - 0.7 || ground > 0)) {
      const wasAir = !state.grounded;
      state.grounded = true;
      state.y = ground;
      state.vy = 0;
      state.coyote = 0.12;
      if (wasAir && state.rain > 0.3) {
        state.skidT = SKID_TIME;
        rain.splash(state.x, -state.dist);
        sfx.splash();
      }
      if (wasAir && state.jumpBufT > 0) {
        doJump();
      } else if (wasAir && state.slideQueued) {
        state.slideQueued = false;
        state.slideT = SLIDE_TIME;
        sfx.slide();
      }
    } else {
      state.grounded = false;
      state.coyote -= dt;
      const zs = zipAt(state.dist);
      if (zs && !state.falling && Math.abs(state.x - zs.x) < diff.zipGrab && state.y > 0.75) {
        state.zip = zs;
        sfx.zip();
      } else if (state.y < -0.7 && !state.falling) {
        state.falling = true;
        sfx.crash();
      }
      if (state.y < -9) return endRun('fell');
    }
  }

  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (!o.swing) continue;
    o.x = o.mesh.position.x = swingX(o.lane, o.swing, state.elapsed);
    scenery.move(o.slots, o.mesh);
  }

  updateFlocks(dt);

  if (!state.falling) {
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.d > state.dist + 10) break;
      if (hitsObstacle(o, state)) {
        if (state.invulnT <= 0 && handleObstacleHit(o)) return crash();
      } else if (!o.nearAwarded && isNearMiss(o, state)) {
        o.nearAwarded = true;
        const bonus = 5 * state.combo;
        state.coins += bonus;
        state.nearMisses++;
        bumpCombo();
        sfx.nearMiss();
        showPop(`+${bonus} NEAR MISS`);
      }
    }
  }

  const cyP = state.y + (state.slideT > 0 ? 0.4 : 0.9);
  const magActive = state.magnetT > 0;
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    if (p.d > state.dist + 10) break;
    if (p.taken) continue;
    const hitMag = magActive && p.type === 'coin' && Math.abs(p.d - state.dist) < 5.5;
    const hitNormal = Math.abs(p.d - state.dist) <= 0.95 && Math.abs(p.x - state.x) <= 0.95 && Math.abs(p.y - cyP) <= 1.25;
    if (!hitMag && !hitNormal) continue;
    p.taken = true;
    if (p.type === 'coin') {
      releaseCoinSlot(p.slot);
      const val = (state.doubleT > 0 ? 2 : 1) * (state.combo >= 4 ? 2 : 1);
      state.coins += val;
      if (state.comboT <= 1.8) bumpCombo(); else state.comboT = 3.8;
      sfx.coin();
    } else {
      returnPickupMesh(p.mesh);
      if (p.type === 'boost') { state.boostT = 3; sfx.boost(); showPop(activeWorldId === 'mumbai' ? 'CHAI TURBO!' : activeWorldId === 'paris' ? 'CROISSANT BOOST!' : activeWorldId === 'sf' ? '5G TURBO!' : 'BOOST!'); }
      else if (p.type === 'magnet') { state.magnetT = 7; sfx.magnet(); showPop('MAGNET!'); }
      else if (p.type === 'double') { state.doubleT = 8; sfx.doubleCoins(); showPop('2× COINS!'); }
      else if (p.type === 'shield') {
        state.shieldT = 4.5;
        if (courier.shield) courier.shield.visible = true;
        sfx.magnet();
        showPop('SHIELD 4.5s!');
      }
    }
  }

  if (L.id === 1 || L.id === 2) tutorialHints();

  if (state.dist >= L.distance) return winRun();
  if (state.elapsed >= L.time) return endRun('late');

  ensureGenerated();
  cleanup();
  recycleCity();
  updateHud();
}

const HINTS = {
  low: ['Jump over rooftop units', 'Swipe up to jump over rooftop units'],
  high: ['Slide under it', 'Swipe down to slide under'],
  swing: ['Blowing washing changes lanes: slide under', 'Blowing washing changes lanes: swipe down'],
  block: ['Water tanks: change lane', 'Water tanks: swipe to change lane'],
  zip: ['Jump up to grab the zipline!', 'Swipe up to grab the zipline!'],
  gap: ['Jump across the gap', 'Swipe up to jump the gap'],
  pigeons: ['Pigeons ahead: a chimney hides in that lane', 'Pigeons ahead: a chimney hides in that lane'],
};
function tutorialHints() {
  const t = isTouch ? 1 : 0;
  if (flocks.length && flocks[0].d - state.dist < 30 && !state.seen.has('pigeons')) {
    state.seen.add('pigeons');
    showHint(HINTS.pigeons[t], 3.5);
    return;
  }
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const ahead = o.d - state.dist;
    const kind = o.swing ? 'swing' : o.type;
    if (ahead > 0 && ahead < 26 && !state.seen.has(kind)) {
      state.seen.add(kind);
      showHint(HINTS[kind][t]);
      return;
    }
  }
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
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
  state.shake = 0.65;
  state.speed = 0;
  state.vy = 6.2;
  state.crashVelZ = 8.4;
  sfx.setDucked(true);
  sfx.crash();
}
function winRun() {
  state.mode = 'ending';
  state.outcome = 'delivered';
  state.endT = 0;
  sfx.setDucked(true);
  sfx.win();
}
function endRun(outcome) {
  state.mode = 'ending';
  state.outcome = outcome;
  state.endT = 0;
  sfx.setDucked(true);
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
  } else if (state.outcome === 'crashed') {
    // Physical backward knockback + bounce onto back behind the obstacle!
    state.dist = Math.max(0, state.dist - state.crashVelZ * dt);
    state.crashVelZ *= Math.max(0, 1 - dt * 3.8);
    state.vy -= GRAVITY * 0.85 * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      state.y = 0;
      state.vy = Math.abs(state.vy) > 2.2 ? -state.vy * 0.34 : 0;
    }
  } else if (state.outcome === 'late') {
    state.speed *= 1 - Math.min(1, dt * 3);
    state.dist += state.speed * dt;
    if (state.grounded) state.y = groundAt(state.dist) || 0;
  } else if (state.outcome === 'fell') {
    state.y -= 10 * dt;
  }
  const wait = state.outcome === 'delivered' ? 1.8 : state.outcome === 'fell' ? 0.4 : 1.4;
  if (state.endT > wait && state.mode === 'ending') showResult();
}

// ---------------------------------------------------------------- results
function showResult() {
  state.mode = 'result';
  $('hud').hidden = true;
  $('countdown').hidden = true;
  $('hud-pop').hidden = true;
  state.goHideT = 0;
  const L = state.level;
  const wid = L.world || 'tokyo';
  const worldLevels = getWorldLevels(wid);
  const wName = (WORLDS[wid] || WORLDS.tokyo).name;
  const diff = L.diff || DIFFICULTIES.medium;
  const o = state.outcome;
  const timeLeft = Math.max(0, L.time - state.elapsed);
  let stars = 0;
  let banked = Math.round(state.coins * diff.coinMult);
  let bonusText = '';

  if (o === 'delivered') {
    stars = starsFor(L, diff, timeLeft, state.coins, state.coinsTotal);

    const today = todayKey();
    const yest = yesterdayKey();
    store.update((prog) => {
      const curU = (prog.unlockedByWorld && prog.unlockedByWorld[wid]) || 1;
      prog.unlockedByWorld[wid] = Math.max(curU, Math.min(worldLevels.length, L.id + 1));
      if (wid === 'tokyo') prog.unlocked = prog.unlockedByWorld.tokyo;
      const sk = starKeyFor(wid, L.id);
      prog.stars[sk] = Math.max(prog.stars[sk] || 0, stars);
      const dailyKey = `${today}:${wid}`;
      if (L.daily) {
        const mult = L.daily.mod.coinMult || 1;
        banked = Math.round(banked * mult);
        if (prog.dailyDoneDay !== dailyKey) {
          banked += L.daily.bonusCoins;
          prog.dailyDoneDay = dailyKey;
          prog.streak.count = prog.streak.lastDay === yest || prog.streak.lastDay === today ? Math.max(1, prog.streak.count + (prog.streak.lastDay === yest ? 1 : 0)) : 1;
          prog.streak.lastDay = today;
          bonusText = `Daily complete! +${L.daily.bonusCoins} coins · 🔥 ${prog.streak.count} day streak`;
        }
      }
      const bKey = wid === 'tokyo' ? `${L.id}-${diff.id}` : `${wid}:${L.id}-${diff.id}`;
      const prev = prog.best[bKey];
      if (!prev || timeLeft > prev.timeLeft || banked > prev.coins) {
        prog.best[bKey] = {
          timeLeft: prev ? Math.max(prev.timeLeft, timeLeft) : timeLeft,
          coins: prev ? Math.max(prev.coins, banked) : banked,
          stars: prev ? Math.max(prev.stars, stars) : stars,
        };
      }
      prog.coins += banked;
    });
    if (!bonusText && state.nearMisses > 0) {
      bonusText = `${diff.label} ×${diff.coinMult} · ${state.nearMisses} near-miss bonus(es)!`;
    }
  } else {
    banked = Math.round(state.coins * 0.5);
    if (banked > 0) store.update((prog) => { prog.coins += banked; });
  }

  const winTitle = wid === 'mumbai'
    ? (L.id === worldLevels.length ? 'Mumbai Vada Pav King!' : 'Hot Vada Pav delivered!')
    : wid === 'paris'
      ? (L.id === worldLevels.length ? 'Paris Croissant Master!' : 'Warm croissants delivered!')
      : wid === 'sf'
        ? (L.id === worldLevels.length ? 'Silicon Valley Legend!' : 'Mobile delivered!')
        : (L.id === worldLevels.length ? 'Tokyo is yours!' : 'Package delivered!');
  const titles = {
    delivered: ['Delivered', winTitle],
    crashed: ['Run over', 'Wiped out'],
    fell: ['Run over', 'Missed the jump'],
    late: ['Run over', 'Too late. It got dark.'],
  };
  $('result-kicker').textContent = `${wName} · ${titles[o][0]} · ${diff.label}`;
  $('result-title').textContent = titles[o][1];
  $('result-stars').innerHTML = o === 'delivered' ? starsHtml(stars, diff.maxStars) : '';
  $('res-dist').textContent = `${Math.floor(Math.min(state.dist, L.distance))} m`;
  $('res-time').textContent = o === 'delivered' ? `${timeLeft.toFixed(1)} s` : '—';
  $('res-coins').textContent = `+${banked}`;
  const bEl = $('res-bonus');
  bEl.hidden = !bonusText;
  bEl.textContent = bonusText;

  $('btn-next').hidden = !(o === 'delivered' && L.id < worldLevels.length && !L.daily);
  $('review-name').textContent = state.order ? state.order.customer : 'Customer';
  const order = state.order || { customer: 'Customer', item: 'a package' };
  const review = getReview(order, L, { outcome: o, stars: Math.max(1, stars), timeLeft });
  $('review-text').textContent = `“${review.text}”`;
  show('screen-result');
  const first = !$('btn-next').hidden ? $('btn-next') : $('btn-retry');
  if (!isTouch) first.focus();
}

// ---------------------------------------------------------------- visuals
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
function updateVisuals(dt) {
  const z = -state.dist;
  courier.group.position.set(state.x, state.y, z);
  courier.group.visible = state.invulnT > 0 ? Math.floor(state.invulnT * 14) % 2 === 0 : true;
  if (courier.shield) {
    courier.shield.visible = state.shieldT > 0;
    if (state.shieldT > 0 && state.shieldT < 1.2) {
      courier.shield.material.opacity = 0.45 + Math.abs(Math.sin(state.anim * 12)) * 0.5;
    } else if (courier.shield.material) {
      courier.shield.material.opacity = 0.92;
    }
  }

  let pose = 'run';
  if (state.mode === 'countdown' || (state.mode === 'paused' && state.prevMode === 'countdown')) pose = 'idle';
  else if (state.mode === 'ending' || state.mode === 'result') {
    pose = state.outcome === 'delivered' ? 'win' : state.outcome === 'crashed' ? 'crash' : state.outcome === 'fell' ? 'fall' : 'idle';
  } else if (state.falling) pose = 'fall';
  else if (state.zip) pose = 'zip';
  else if (state.slideT > 0) pose = 'slide';
  else if (!state.grounded) pose = 'air';
  if (state.mode !== 'paused') {
    poseCourier(courier, pose, state.anim, dt, state.speed, {
      laneDelta: LANES[state.lane] - state.x,
      vy: state.vy,
      safeT: state.invulnT,
    });
  }

  const g = groundAt(state.dist);
  shadow.visible = g !== null && state.y > -0.5;
  const tilt = g !== null && state.grounded && slidingAt(state.dist) ? -Math.atan(RIDGE.rise / RIDGE.down) : 0;
  courier.group.rotation.x += (tilt - courier.group.rotation.x) * Math.min(1, dt * 12);
  shadow.position.set(state.x, (g || 0) + 0.05, z);
  const s = clamp(1 - (state.y - (g || 0)) * 0.2, 0.4, 1);
  shadow.scale.set(s, s, s);
  mats.shadow.opacity = sunLight.castShadow ? 0.22 : 0.35;

  if (finishObj) poseCourier(finishObj.npc, state.outcome === 'delivered' ? 'win' : 'wave', state.anim + 1, dt, 0);

  coinRotY += dt * 3;
  let coinsMoved = false;
  const magOn = state.magnetT > 0;
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    if (p.taken) continue;
    if (p.type === 'coin') {
      let cx = p.x;
      let cy = p.y;
      let cz = -p.d;
      if (magOn && p.d - state.dist < 14 && p.d > state.dist - 2) {
        const pull = clamp(1 - (p.d - state.dist) / 14, 0, 1);
        cx += (state.x - cx) * pull * 0.85;
        cy += (state.y + 1.0 - cy) * pull * 0.85;
        cz += (z - cz) * pull * 0.35;
      }
      dummy.position.set(cx, cy, cz);
      dummy.rotation.set(0, coinRotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      coinInst.setMatrixAt(p.slot, dummy.matrix);
      coinsMoved = true;
    } else if (p.type === 'magnet') {
      // Gentle bob + playful tilt so the red & lime-green U-magnet always reads crisply!
      p.mesh.position.y = p.y + Math.sin(state.anim * 4.2 + p.d) * 0.14;
      p.mesh.rotation.z = Math.sin(state.anim * 3.2 + p.d) * 0.22;
      p.mesh.rotation.y = Math.sin(state.anim * 2.2 + p.d) * 0.38;
    } else {
      p.mesh.rotation.y += dt * 3;
      p.mesh.position.y = p.y + Math.sin(state.anim * 4 + p.d) * 0.12;
    }
  }
  if (coinsMoved) coinInst.instanceMatrix.needsUpdate = true;

  let p;
  if (state.level.demo) p = 0.3 + 0.22 * Math.sin(state.anim * 0.07);
  else p = clamp(state.elapsed / state.level.time, 0, 1);
  state.timeOfDay = p;
  applyTimeOfDay(p, state.rain);
  weather.time.value = state.anim;
  weather.sky.value.copy(skyU.mid.value);
  // Roofs soak quickly and dry slowly.
  const soak = state.rain > weather.wet.value ? 0.5 : 0.12;
  weather.wet.value += clamp(state.rain - weather.wet.value, -soak * dt, soak * dt);
  sfx.setRain(state.mode === 'run' || state.mode === 'ending' ? state.rain : 0);

  const portrait = camera.aspect < 0.8;
  const back = portrait ? 7.6 : 6.6;
  const up = portrait ? 4.0 : 3.4;
  const fy = Math.max(-2, state.y);
  const lift = (g || 0) * 0.5; // on a ridge the camera climbs too
  camPos.set(state.x * 0.55, up + fy * 0.45 + lift, z + back);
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
  camTarget.set(state.x * 0.7, 1.3 + fy * 0.35 + lift, z - 9);
  camera.lookAt(camTarget);

  rain.update(state.mode === 'paused' ? 0 : dt, state.rain, camera, skyU.mid.value);
  sky.position.copy(camera.position);
  skyU.drift.value = state.anim * 0.0006;
  const elev = 0.1 - 0.2 * p;
  sunDisc.position.set(camera.position.x - 150, camera.position.y + elev * 420, camera.position.z - 400);
  sunDisc.lookAt(camera.position);
  sunGlow.position.set(sunDisc.position.x, sunDisc.position.y, sunDisc.position.z - 2);
  sun.follow(z, p);

  const blinkOn = Math.sin(state.anim * 4) > 0;
  if (tokyoTower.visible) {
    tokyoTower.position.set(camera.position.x + 130, -60, camera.position.z - 430);
    tokyoTower.userData.tip.visible = blinkOn;
  }
  if (seaLink.visible) {
    seaLink.position.set(camera.position.x + 95, -52, camera.position.z - 420);
    seaLink.userData.tips[0].visible = blinkOn;
    seaLink.userData.tips[1].visible = !blinkOn;
  }
  if (eiffelTower.visible) {
    eiffelTower.position.set(camera.position.x + 110, -56, camera.position.z - 425);
    eiffelTower.userData.tip.visible = blinkOn;
  }
  if (goldenGate.visible) {
    goldenGate.position.set(camera.position.x + 65, -52, camera.position.z - 430);
    goldenGate.userData.tips[0].visible = blinkOn;
    goldenGate.userData.tips[1].visible = !blinkOn;
  }

  if (state.hintT > 0) {
    state.hintT -= dt;
    if (state.hintT <= 0) $('hud-hint').hidden = true;
  }
  if (state.popT > 0) {
    state.popT -= dt;
    if (state.popT <= 0) $('hud-pop').hidden = true;
  }
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = (now - last) / 1000;
  const dt = Math.min(0.033, elapsed);
  if (state.mode === 'run') quality.sample(elapsed);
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
  if (QUALITY[quality.level].glow) glow.render(0.5 + state.timeOfDay * 0.5);
}

// ---------------------------------------------------------------- wiring
$('btn-play').addEventListener('click', () => { sfx.unlock(); renderLevels(); });
$('btn-shop').addEventListener('click', () => { sfx.unlock(); renderShop(); });
$('btn-levels-shop').addEventListener('click', () => { sfx.unlock(); renderShop(); });
$('btn-shop-back').addEventListener('click', () => { syncWallets(); show('screen-title'); });
$('btn-how').addEventListener('click', () => show('screen-how'));
$('btn-how-back').addEventListener('click', () => show('screen-title'));
$('btn-levels-back').addEventListener('click', () => { syncWallets(); show('screen-title'); });
$('btn-order-back').addEventListener('click', () => { renderLevels(); });
$('btn-start').addEventListener('click', () => startLevel(state.pendingLevel));
$('btn-daily').addEventListener('click', () => {
  const wid = store.load().world || 'tokyo';
  const daily = getDailyChallenge(todayKey(), wid);
  const lvls = getWorldLevels(wid);
  openOrder(lvls[daily.levelId - 1], daily);
});
document.querySelectorAll('.world-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    sfx.unlock();
    switchWorld(btn.dataset.world);
    if ($('screen-levels').hasAttribute('data-active')) renderLevels();
  });
});
document.querySelectorAll('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    store.update((s) => { s.difficulty = btn.dataset.diff; });
    syncDiffPicker();
  });
});

$('btn-pause').addEventListener('click', pauseGame);
$('btn-resume').addEventListener('click', resumeGame);
$('btn-restart').addEventListener('click', () => startLevel(state.level));
$('btn-quit').addEventListener('click', () => { startDemo(); renderLevels(); });
$('btn-retry').addEventListener('click', () => { startLevel(state.level); });
$('btn-next').addEventListener('click', () => {
  const wid = state.level.world || 'tokyo';
  const next = getWorldLevels(wid)[state.level.id];
  startDemo();
  if (next) openOrder(next, null); else renderLevels();
});
$('btn-res-levels').addEventListener('click', () => { startDemo(); renderLevels(); });

function syncMusicToggle() {
  const m = store.load().musicMuted;
  sfx.setMusicMuted(m);
  $('btn-music-toggle').textContent = m ? 'Lo-fi music: Off' : 'Lo-fi music: On';
}
$('btn-music-toggle').addEventListener('click', () => {
  store.update((s) => { s.musicMuted = !s.musicMuted; });
  syncMusicToggle();
});

const QUALITY_LABELS = { auto: 'Auto', low: 'Low', medium: 'Medium', high: 'High' };
function syncQualityButtons() {
  document.querySelectorAll('.btn-quality').forEach((btn) => {
    btn.textContent = `Graphics: ${QUALITY_LABELS[quality.mode]}`;
  });
}
document.querySelectorAll('.btn-quality').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = QUALITY_MODES[(QUALITY_MODES.indexOf(quality.mode) + 1) % QUALITY_MODES.length];
    store.update((s) => { s.quality = next; });
    quality.setMode(next);
    syncQualityButtons();
  });
});
syncQualityButtons();

function syncMute() {
  $('mute-waves').style.display = sfx.muted ? 'none' : '';
  $('mute-x').style.display = sfx.muted ? '' : 'none';
  $('btn-mute').setAttribute('aria-label', sfx.muted ? 'Unmute sound' : 'Mute sound');
}
$('btn-mute').addEventListener('click', () => { sfx.toggle(); syncMute(); });
syncMute();
syncMusicToggle();
syncWallets();

document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

window.__rr = {
  state,
  act,
  WORLDS,
  LEVELS,
  store,
  stats: () => ({ ...renderer.info.render, geometries: renderer.info.memory.geometries }),
};

initCity();
applyWorldTheme(store.load().world || 'tokyo');
rebuildPlayerCourier();
resetRun(DEMO);
sfx.setDucked(true);
renderer.compile(scene, camera);
requestAnimationFrame(frame);
