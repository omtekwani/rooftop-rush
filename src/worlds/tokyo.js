// Dedicated Tokyo 3D world module. Its models come from art/tokyo/build.py.
import * as THREE from 'three';
import { createKit, strip, edgeLight, mastSign } from './kit.js';

const kit = createKit('/worlds/tokyo/');
const { place } = kit;
const boardGeo = new THREE.PlaneGeometry(2.28, 1.14);

const ANNEXES = ['annex_stairs', 'annex_ac', 'annex_tank'];

// Everything here stays outside the three lanes, which end 4 m from the centre.
function dress(group, len, roofW, mats, rand, { signs, edge, lip, spill }) {
  const half = roofW / 2;
  const bays = Math.max(1, Math.round(len / 5));
  const bay = len / bays;
  for (const s of [-1, 1]) {
    for (let i = 0; i < bays; i++) {
      const z = -len / 2 + (i + 0.5) * bay;
      place(group, 'parapet', s * half, 0, z).scale.z = bay / 5;
      if (Math.random() < 0.4) place(group, 'railing', s * (half + 0.06), 0.46, z).scale.z = bay / 5;
    }
    // Neon along the parapet, and its light on the concrete.
    strip(group, edge, s * (half - 0.16), 0.36, 0, 0.05, 0.08, len);
    strip(group, lip, 0, 0.03, s * len / 2, roofW + 0.3, 0.1, 0.25);
    edgeLight(group, spill, s, half, len);
  }

  // Small clutter tucked against the parapets.
  const small = ['vent_box', 'vent_round', 'crates', 'vent_round', 'pipes'];
  for (let z = -len / 2 + 5; z < len / 2 - 4; z += rand(6, 10)) {
    const s = Math.random() < 0.5 ? -1 : 1;
    const name = small[Math.floor(Math.random() * small.length)];
    place(group, name, s * (half - 0.5), 0, z, name === 'crates' ? rand(-0.5, 0.5) : 0);
  }

  // Stairwells, air conditioners and water tanks on the neighbouring walls.
  let s = Math.random() < 0.5 ? -1 : 1;
  for (let z = len / 2 - rand(8, 14); z > -len / 2 + 5; z -= rand(13, 20)) {
    place(group, ANNEXES[Math.floor(Math.random() * ANNEXES.length)], s * (half + 1.65), 0, z);
    s = -s;
    if (Math.random() < 0.6) {
      place(group, 'sign_mast', s * (half + 0.95), 0, z);
      mastSign(group, signs, s * (half + 0.95), z);
    } else {
      place(group, 'antenna', s * (half - 0.35), 0, z, rand(-1, 1));
    }
  }
}

function obstacle(type, mesh, mats, pick, bMats) {
  if (type === 'low') {
    place(mesh, pick(['ac_unit', 'ac_unit', 'duct_run']), 0, 0, 0);
    strip(mesh, mats.hazardGlow, 0, 0.985, 0.54, 1.72, 0.04, 0.05);
    return { y0: 0, y1: 1.0, depth: 1.1, halfW: 0.85 };
  }
  if (type === 'high') {
    place(mesh, 'sign_frame', 0, 0, 0);
    const board = new THREE.Mesh(boardGeo, pick(bMats));
    board.position.set(0, 1.85, 0.08);
    mesh.add(board);
    return { y0: 1.2, y1: 3.1, depth: 0.4, halfW: 1.15 };
  }
  const round = pick([true, false]);
  place(mesh, round ? 'tank_round' : 'tank_panel', 0, 0, 0);
  strip(mesh, mats.hazardGlow, 0, round ? 1.2 : 1.03, round ? 0.89 : 0.99, round ? 1.7 : 1.94, 0.04, 0.05);
  return { y0: 0, y1: 3.6, depth: 2.0, halfW: 1.0 };
}

export const tokyo = { ...kit, create: kit.createMaterials, dress, obstacle };
