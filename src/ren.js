// Ren as a real 3D character. The model, its 12 moves and its folds come from art/ren/build.py.
// One mesh, one material: each part of the clothing reads its colour from a 16-colour strip,
// so an outfit only swaps that strip.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeShield, makePhoneBadge } from './courier.js';

const DIR = '/avatars/ren/';
// Same order as ZONES in art/ren/build.py: [name, roughness, glow]. A little glow keeps Ren's
// colours clear of the roof in shade and after dark.
const ZONES = [
  ['jacket', 0.55, 0.04], ['jacketDark', 0.85, 0], ['pants', 0.85, 0.08], ['pantsDark', 0.9, 0],
  ['skin', 0.55, 0.04], ['hair', 0.42, 0.06], ['bag', 0.5, 0.06], ['bagAccent', 0.5, 0.08],
  ['strap', 0.75, 0], ['band', 0.6, 0.16], ['shoes', 0.5, 0], ['shoeAccent', 0.5, 0],
  ['white', 0.45, 0], ['dark', 0.7, 0], ['iris', 0.3, 0], ['mouth', 0.6, 0],
];
const LOOPS = new Set(['run', 'idle', 'zip', 'slide', 'fall', 'win']);

let files = null;
let loadPromise = null;
let ren = null;

export const renReady = () => files !== null;

export function preloadRen() {
  if (loadPromise) return loadPromise;
  const sheet = (name) => new THREE.TextureLoader().loadAsync(`${DIR}${name}.webp`).then((t) => {
    t.flipY = false; // the way Blender exports texture positions
    t.channel = 1;
    t.anisotropy = 4;
    return t;
  });
  loadPromise = Promise.all([new GLTFLoader().loadAsync(`${DIR}ren.glb`), sheet('ren_normal'), sheet('ren_ao')])
    .then(([gltf, normal, ao]) => { files = { gltf, normal, ao }; }, () => { loadPromise = null; });
  return loadPromise;
}

function strip(colorSpace = THREE.NoColorSpace) {
  const t = new THREE.DataTexture(new Uint8Array(ZONES.length * 4).fill(255), ZONES.length, 1);
  t.colorSpace = colorSpace;
  return t;
}

function paint(colors) {
  const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
  const c = {
    skin: '#e8ad80', hair: '#2c2338', strap: '#16151c', white: '#f1f5f9', dark: '#121117', iris: '#4a2a18', mouth: '#5c1f1f',
    jacketDark: shade(colors.jacket, 0.45), pantsDark: shade(colors.pants, 0.6),
    bagAccent: shade(colors.band, 0.5), shoeAccent: shade(colors.band, 0.5),
    ...colors,
    band: shade(colors.band, 0.62),
  };
  const { color, glow } = ren;
  const one = new THREE.Color();
  ZONES.forEach(([name, , shine], i) => {
    for (const [tex, k] of [[color, 1], [glow, shine]]) {
      one.set(c[name]).multiplyScalar(k).getRGB(one, THREE.SRGBColorSpace);
      tex.image.data.set([one.r * 255, one.g * 255, one.b * 255], i * 4);
    }
  });
  color.needsUpdate = glow.needsUpdate = true;
}

function build() {
  const { gltf, normal, ao } = files;
  const color = strip(THREE.SRGBColorSpace);
  const glow = strip(THREE.SRGBColorSpace);
  const rough = strip();
  ZONES.forEach(([, r], i) => { rough.image.data[i * 4 + 1] = r * 255; });
  rough.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({
    map: color, roughnessMap: rough, roughness: 1, metalness: 0,
    emissive: 0xffffff, emissiveMap: glow, normalMap: normal, normalScale: new THREE.Vector2(1.7, 1.7), aoMap: ao,
  });
  // three.js only uses contact shading against sky light. Darkening the cloth itself keeps folds
  // and seams readable in direct sun too.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float crease = texture2D(aoMap, vAoMapUv).r;
      diffuseColor.rgb *= crease * crease;`);
  };

  const group = new THREE.Group();
  group.add(gltf.scene);
  const bones = {};
  gltf.scene.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (!o.isMesh) return;
    o.material = material;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false; // its bounds don't follow the moves
  });

  const shield = makeShield();
  group.add(shield);
  const phoneBadge = makePhoneBadge();
  phoneBadge.position.set(0, 0.055, 0.392);
  phoneBadge.scale.setScalar(0.8);
  bones.chest.add(phoneBadge);

  const mixer = new THREE.AnimationMixer(gltf.scene);
  const moves = {};
  for (const clip of gltf.animations) {
    // The ribbons are blown about in code, and only the root ever moves or needs a position.
    clip.tracks = clip.tracks.filter((t) => !t.name.startsWith('ribbon')
      && (t.name.endsWith('.quaternion') || t.name === 'root.position'));
    const action = mixer.clipAction(clip);
    if (!LOOPS.has(clip.name)) {
      action.setLoop(THREE.LoopOnce);
      action.clampWhenFinished = true;
    }
    moves[clip.name] = action;
  }
  const ribbons = ['L', 'R'].map((s) => [0, 1, 2].map((k) => bones[`ribbon${s}${k}`]));
  return { isModel: true, group, shield, phoneBadge, mixer, moves, ribbons, color, glow, move: null, stumbleT: 0, safeT: 0, pose: poseRen };
}

// There is only ever one player, so the model is built once and repainted for each outfit.
export function makeRen(colors) {
  if (!ren) ren = build();
  paint(colors);
  return ren;
}

function chooseMove(c, pose, { laneDelta = 0, vy = 0 }) {
  if (pose === 'air') return vy > 2.2 ? 'jump' : 'air';
  if (pose !== 'run') return pose === 'wave' ? 'idle' : pose;
  if (c.stumbleT > 0) return 'stumble';
  if (Math.abs(laneDelta) > 0.55) return laneDelta < 0 ? 'left' : 'right';
  return 'run';
}

function poseRen(pose, t, dt, speed, extra) {
  // Losing the shield or a life starts a moment of safety: that's the cue to stumble.
  const { safeT = 0 } = extra;
  if (safeT > this.safeT + 0.5) this.stumbleT = 0.5;
  this.safeT = safeT;
  this.stumbleT -= dt;

  const move = chooseMove(this, pose, extra);
  if (move !== this.move) {
    const next = this.moves[move];
    const last = this.moves[this.move];
    next.reset().play();
    if (last) next.crossFadeFrom(last, move === 'win' ? 0.3 : 0.12, false);
    this.move = move;
  }
  this.moves.run.timeScale = 1.2 + Math.min(20, speed) * 0.03;
  this.mixer.update(dt);

  const windy = move !== 'idle' && move !== 'win' && move !== 'crash';
  const pace = windy ? 9 + speed * 0.4 : 3;
  const flap = windy ? 0.24 : 0.08;
  const droop = move === 'air' ? -0.15 : windy ? 0.42 : 1.15;
  this.ribbons.forEach((chain, side) => {
    const out = side ? 1 : -1;
    chain.forEach((bone, i) => {
      const wave = t * pace - i * 1.1 + side * 1.3;
      bone.rotation.set(
        (i ? 0.06 : droop) + Math.sin(wave) * flap * (0.6 + i * 0.4),
        (i ? 0 : out * 0.5) + Math.cos(wave * 0.85) * flap * (0.5 + i * 0.3),
        out * 0.25,
      );
    });
  });

  if (this.shield.visible) {
    this.shield.rotation.z = t * 0.9;
    this.shield.scale.setScalar(1 + Math.sin(t * 7.5) * 0.035);
  }
}
