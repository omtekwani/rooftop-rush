// Dedicated Paris 3D world module. Its models come from art/paris/build.py.
import * as THREE from 'three';
import { createKit, strip, edgeLight, mastSign } from './kit.js';
import { RIDGE } from '../rules.js';

const kit = createKit('/worlds/paris/');
const { place } = kit;
const bannerGeo = new THREE.PlaneGeometry(2.2, 0.78);

const ANNEXES = ['annex_mansard', 'annex_chimneys', 'annex_studio'];
const SMALL = ['flowers', 'flowers', 'vents', 'skylight'];

// Everything here stays outside the three lanes, which end 4 m from the centre.
// `ridge` is how far into the roof a mansard to climb starts, or null.
function dress(group, len, roofW, mats, rand, { signs, edge, lip, spill, ridge }) {
  const half = roofW / 2;
  const bays = Math.max(1, Math.round(len / 5));
  const bay = len / bays;
  for (const s of [-1, 1]) {
    for (let i = 0; i < bays; i++) {
      const z = -len / 2 + (i + 0.5) * bay;
      place(group, Math.random() < 0.45 ? 'railing' : 'parapet', s * half, 0, z).scale.z = bay / 5;
    }
    strip(group, edge, s * (half - 0.17), 0.30, 0, 0.05, 0.06, len);
    strip(group, lip, 0, 0.03, s * len / 2, roofW + 0.3, 0.1, 0.25);
    edgeLight(group, spill, s, half, len);
  }

  const ridgeLen = RIDGE.climb + RIDGE.top + RIDGE.down;
  const middle = ridge === null ? 0 : len / 2 - ridge - ridgeLen / 2;
  const clear = (z, room) => ridge === null || Math.abs(z - middle) > ridgeLen / 2 + room;
  if (ridge !== null) place(group, 'ridge', 0, 0, middle);

  for (let z = -len / 2 + 5; z < len / 2 - 4; z += rand(6, 10)) {
    const s = Math.random() < 0.5 ? -1 : 1;
    if (clear(z, 1)) place(group, SMALL[Math.floor(Math.random() * SMALL.length)], s * (half - 0.5), 0, z);
  }

  // Attics, chimney walls and painters' studios next door, with street lamps between them.
  let s = Math.random() < 0.5 ? -1 : 1;
  for (let z = len / 2 - rand(8, 14); z > -len / 2 + 5; z -= rand(13, 20)) {
    place(group, ANNEXES[Math.floor(Math.random() * ANNEXES.length)], s * (half + 1.65), 0, z);
    s = -s;
    if (Math.random() < 0.5) {
      place(group, 'sign_mast', s * (half + 0.95), 0, z);
      mastSign(group, signs, s * (half + 0.95), z);
    } else {
      place(group, 'street_lamp', s * (half + 0.5), 0, z);
    }
  }
  const lightsZ = rand(-len * 0.3, len * 0.3);
  if (len >= 35 && clear(lightsZ, 3)) place(group, 'lights', 0, 0, lightsZ).traverse((o) => { o.userData.noShadow = true; });
}

function obstacle(type, mesh, mats, pick, bMats) {
  if (type === 'low') {
    const name = pick(['cafe', 'bakery']);
    place(mesh, name, 0, 0, 0);
    strip(mesh, mats.hazardGlow, 0, name === 'cafe' ? 0.72 : 0.44, 0.47, name === 'cafe' ? 0.9 : 1.66, 0.04, 0.04);
    return { y0: 0, y1: 1.0, depth: 1.1, halfW: 0.85 };
  }
  if (type === 'high') {
    place(mesh, 'awning', 0, 0, 0);
    const banner = new THREE.Mesh(bannerGeo, pick(bMats));
    banner.position.set(0, 1.68, 0.05);
    mesh.add(banner);
    return { y0: 1.2, y1: 3.1, depth: 0.4, halfW: 1.15 };
  }
  place(mesh, pick(['chimney', 'chimney_stone']), 0, 0, 0);
  strip(mesh, mats.hazardGlow, 0, 1.07, 0.91, 1.84, 0.04, 0.05);
  return { y0: 0, y1: 3.6, depth: 2.0, halfW: 1.0 };
}

// One bird: a body and two wings that `flap` turns (0 = spread flat, 1.2 = folded up).
function pigeon() {
  const bird = new THREE.Group();
  place(bird, 'pigeon_body', 0, 0, 0);
  const wings = [-1, 1].map((s) => place(bird, 'pigeon_wing', s * 0.06, 0.22, 0, s < 0 ? Math.PI : 0));
  bird.userData.flap = (a) => wings.forEach((w) => { w.rotation.z = a; });
  bird.userData.flap(1.45);
  return bird;
}

export const paris = { ...kit, create: kit.createMaterials, dress, obstacle, pigeon };
