// Dedicated Tokyo 3D world module.
// Every model comes from one Blender file (art/tokyo/build.py) and shares two sheets of worn
// textures: `kit` for rooftop pieces and `wall` for building fronts.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DIR = '/worlds/tokyo/';
const SHEETS = {
  kit: ['color', 'normal', 'orm', 'glow'],
  wall: ['color', 'normal', 'orm', 'glow'],
  roof: ['color', 'normal', 'orm'],
};
const pieces = {}; // name -> Object3D from the Blender file
const tex = {};
let loadPromise = null;
let ready = false;

export const tokyoReady = () => ready;

export function preloadTokyoAssets() {
  if (loadPromise) return loadPromise;
  const images = new THREE.TextureLoader();
  const jobs = [new GLTFLoader().loadAsync(`${DIR}kit.glb`).then((gltf) => {
    for (const piece of gltf.scene.children) pieces[piece.name] = piece;
  })];
  for (const [sheet, kinds] of Object.entries(SHEETS)) {
    for (const kind of kinds) {
      jobs.push(images.loadAsync(`${DIR}${sheet}_${kind}.webp`).then((t) => {
        t.flipY = false; // the way Blender exports texture positions
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 4;
        if (kind === 'color' || kind === 'glow') t.colorSpace = THREE.SRGBColorSpace;
        tex[`${sheet}_${kind}`] = t;
      }));
    }
  }
  // All or nothing: if a file is missing, Tokyo keeps its built-in shapes.
  loadPromise = Promise.all(jobs).then(() => { ready = true; }, () => { loadPromise = null; });
  return loadPromise;
}

function sheetMaterial(sheet, options) {
  return new THREE.MeshStandardMaterial({
    map: tex[`${sheet}_color`],
    normalMap: tex[`${sheet}_normal`],
    roughnessMap: tex[`${sheet}_orm`],
    metalnessMap: tex[`${sheet}_orm`],
    roughness: 1,
    metalness: 1,
    ...options,
  });
}

// Adds code after three.js has worked out where each texture is read.
function afterUv(material, code) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>\n${code}`);
  };
  material.customProgramCacheKey = () => code;
}

export function createTokyoMaterials() {
  const kit = sheetMaterial('kit', { vertexColors: true, emissive: 0xffffff, emissiveMap: tex.kit_glow, emissiveIntensity: 1.6 });
  const wall = sheetMaterial('wall', { vertexColors: true, emissive: 0xffffff, emissiveMap: tex.wall_glow, emissiveIntensity: 0 });
  // Each building gets its own paint shade and its own set of lit windows, worked out from
  // where it stands, so copies of one model don't look alike.
  afterUv(wall, `
    #ifdef USE_INSTANCING
      float pick = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
      vec2 storeys = vec2(0.0, floor(pick * 8.0) / 8.0);
      vMapUv += storeys; vNormalMapUv += storeys; vRoughnessMapUv += storeys;
      vMetalnessMapUv += storeys; vEmissiveMapUv += storeys;
      vColor.rgb *= mix(vec3(0.82, 0.86, 1.0), vec3(1.3, 1.16, 1.0), fract(pick * 7.0));
    #endif`);
  // The roof floor is measured in metres, so stains and lane paint never stretch on long roofs.
  const roof = sheetMaterial('roof', {});
  afterUv(roof, `
    #ifdef USE_INSTANCING
      vec2 metres = (instanceMatrix * vec4(position, 1.0)).xz / 10.0 + vec2(0.5, 0.0);
      vMapUv = metres; vNormalMapUv = metres; vRoughnessMapUv = metres; vMetalnessMapUv = metres;
    #endif`);

  const byName = { kit, wall };
  for (const piece of Object.values(pieces)) {
    piece.traverse((o) => { if (o.isMesh) o.material = byName[o.material.name]; });
  }
  return {
    facadeMats: [wall],
    roof,
    hazardGlow: new THREE.MeshBasicMaterial({ color: 0xffb02e, toneMapped: false }),
  };
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const spillGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const signGeo = new THREE.PlaneGeometry(1, 1);
const boardGeo = new THREE.PlaneGeometry(2.28, 1.14);

function place(group, name, x, y, z, turn = 0) {
  const p = pieces[name].clone();
  p.position.set(x, y, z);
  p.rotation.y = turn;
  group.add(p);
  return p;
}

function strip(group, material, x, y, z, w, h, d) {
  const m = new THREE.Mesh(unitBox, material);
  m.userData.noShadow = true;
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  group.add(m);
}

// The wall below the runner's roof. Lengths match roofPresets in main.js.
export function buildTokyoRoofBlock(len) {
  return pieces[`roof_${len}`].clone();
}

// A city building: full detail beside the run, a simple version further out.
export function buildTokyoBuilding(index, near) {
  return pieces[`${near ? 'near' : 'far'}_${index}`].clone();
}

const ANNEXES = ['annex_stairs', 'annex_ac', 'annex_tank'];

// Everything here stays outside the three lanes, which end 4 m from the centre.
export function dressTokyoRoof(group, len, roofW, mats, rand, { signs, edge, lip, spill }) {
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
    const light = new THREE.Mesh(spillGeo, spill);
    light.scale.set(2.4, 1, len);
    if (s < 0) light.rotation.y = Math.PI;
    light.position.set(s * (half - 1.3), 0.015, 0);
    group.add(light);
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
      const m = signs[Math.floor(Math.random() * signs.length)];
      const sign = new THREE.Mesh(signGeo, m);
      const h = Math.min(3.1, 1.5 / m.userData.aspect);
      sign.scale.set(h * m.userData.aspect, h, 1);
      sign.position.set(s * (half + 0.95), 2.9, z + 0.11);
      group.add(sign);
    } else {
      place(group, 'antenna', s * (half - 0.35), 0, z, rand(-1, 1));
    }
  }
}

export function buildTokyoObstacle(type, mesh, mats, pick, bMats) {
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
