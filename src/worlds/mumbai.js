// Dedicated Mumbai 3D world module. Its models come from art/mumbai/build.py.
import { createKit, collectPuddles, strip, edgeLight, mastSign } from './kit.js';

const kit = createKit('/worlds/mumbai/');
const { place } = kit;

function create() {
  const mats = kit.createMaterials();
  collectPuddles(mats.roof);
  return mats;
}

const ANNEXES = ['annex_house', 'annex_shed', 'annex_tanks'];

// Everything here stays outside the three lanes, which end 4 m from the centre.
function dress(group, len, roofW, mats, rand, { signs, edge, lip, spill }) {
  const half = roofW / 2;
  const bays = Math.max(1, Math.round(len / 5));
  const bay = len / bays;
  for (const s of [-1, 1]) {
    for (let i = 0; i < bays; i++) {
      const z = -len / 2 + (i + 0.5) * bay;
      place(group, Math.random() < 0.3 ? 'railing' : 'parapet', s * half, 0, z).scale.z = bay / 5;
    }
    strip(group, edge, s * (half - 0.16), 0.30, 0, 0.05, 0.07, len);
    strip(group, lip, 0, 0.03, s * len / 2, roofW + 0.3, 0.1, 0.25);
    edgeLight(group, spill, s, half, len);
  }

  const small = ['pots', 'pots', 'baskets', 'pipes'];
  for (let z = -len / 2 + 5; z < len / 2 - 4; z += rand(6, 10)) {
    const s = Math.random() < 0.5 ? -1 : 1;
    const name = small[Math.floor(Math.random() * small.length)];
    place(group, name, s * (half - 0.5), 0, z, name === 'baskets' ? rand(-0.5, 0.5) : 0);
  }

  // Rooftop rooms, tarpaulin sheds and water tanks next door, with palms between them.
  let s = Math.random() < 0.5 ? -1 : 1;
  for (let z = len / 2 - rand(8, 14); z > -len / 2 + 5; z -= rand(13, 20)) {
    place(group, ANNEXES[Math.floor(Math.random() * ANNEXES.length)], s * (half + 1.65), 0, z);
    s = -s;
    const what = Math.random();
    if (what < 0.45) {
      place(group, 'sign_mast', s * (half + 0.95), 0, z);
      mastSign(group, signs, s * (half + 0.95), z);
    } else if (what < 0.8) {
      const palm = place(group, 'palm', s * (half + 2.6), rand(-2.2, -0.6), z);
      palm.rotation.y = s > 0 ? rand(-0.9, 0.9) : Math.PI + rand(-0.9, 0.9);
    } else {
      place(group, 'dish', s * (half - 0.4), 0, z, rand(-1, 1));
    }
  }
  if (len >= 35) place(group, 'bunting', 0, 0, rand(-len * 0.2, len * 0.2)).traverse((o) => { o.userData.noShadow = true; });
}

// `moving` washing is blown along a line that crosses the whole roof; its posts are separate.
function obstacle(type, mesh, mats, pick, bMats, moving) {
  if (type === 'low') {
    const name = pick(['cart', 'cart', 'crates']);
    place(mesh, name, 0, 0, 0);
    strip(mesh, mats.hazardGlow, 0, name === 'cart' ? 0.80 : 0.97, name === 'cart' ? 0.49 : 0.47, 1.68, 0.04, 0.05);
    return { y0: 0, y1: 1.0, depth: 1.1, halfW: 0.85 };
  }
  if (type === 'high') {
    if (!moving) place(mesh, 'line_posts', 0, 0, 0);
    place(mesh, 'clothes', 0, 0, 0);
    strip(mesh, mats.hazardGlow, 0, 2.62, 0.04, 2.2, 0.04, 0.04);
    return { y0: 1.2, y1: 3.1, depth: 0.4, halfW: 1.15 };
  }
  const drum = pick([true, false]);
  place(mesh, drum ? 'tank_drum' : 'tank_brick', 0, 0, 0);
  strip(mesh, mats.hazardGlow, 0, drum ? 1.01 : 0.96, drum ? 0.99 : 0.98, 1.92, 0.04, 0.05);
  return { y0: 0, y1: 3.6, depth: 2.0, halfW: 1.0 };
}

// The posts and rope that moving washing hangs from.
const line = (group) => place(group, 'line_wide', 0, 0, 0);

export const mumbai = { ...kit, create, dress, obstacle, line };
