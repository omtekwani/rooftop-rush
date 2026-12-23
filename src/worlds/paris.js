// Dedicated Parisian Haussmann 3D world module.
// Loads lightweight Blender 5.3 .glb French props and builds wrought-iron balustrades,
// sloped slate-blue zinc Mansard overhangs with limestone dormers, flanking street lamps,
// striped bistro café awnings & warm fairy-light strings!
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  makeParisFacadeTexture,
  makeParisZincRoofTexture,
  makeCafeAwningTexture,
} from '../textures.js';

const loader = new GLTFLoader();
const glbCache = {
  cafeTable: null,
  chimney: null,
  lamp: null,
};
let loadPromise = null;

export function preloadParisAssets() {
  if (loadPromise) return loadPromise;
  const loadOne = (key, url) =>
    new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => {
          gltf.scene.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = false;
              obj.receiveShadow = false;
            }
          });
          glbCache[key] = gltf.scene;
          resolve(gltf.scene);
        },
        undefined,
        () => resolve(null),
      );
    });

  loadPromise = Promise.all([
    loadOne('cafeTable', '/worlds/paris/cafe_table.glb'),
    loadOne('chimney', '/worlds/paris/chimney_stack.glb'),
    loadOne('lamp', '/worlds/paris/street_lamp.glb'),
  ]);
  return loadPromise;
}

export function createParisMaterials(toonGrad) {
  const facadeMats = [
    new THREE.MeshToonMaterial({ color: 0xffffff, map: makeParisFacadeTexture('#dfd3be', '#33485c', '#9e2629'), gradientMap: toonGrad }),
    new THREE.MeshToonMaterial({ color: 0xffffff, map: makeParisFacadeTexture('#d7cab2', '#2f4538', '#223e5c'), gradientMap: toonGrad }),
    new THREE.MeshToonMaterial({ color: 0xffffff, map: makeParisFacadeTexture('#e4d9c8', '#464d59', '#7d2026'), gradientMap: toonGrad }),
    new THREE.MeshToonMaterial({ color: 0xffffff, map: makeParisFacadeTexture('#cbbca4', '#394654', '#1d4d3e'), gradientMap: toonGrad }),
  ];

  const awningRed = new THREE.MeshToonMaterial({ color: 0xffffff, map: makeCafeAwningTexture('#a32428'), gradientMap: toonGrad, side: THREE.DoubleSide });
  const awningNavy = new THREE.MeshToonMaterial({ color: 0xffffff, map: makeCafeAwningTexture('#1f3b5b'), gradientMap: toonGrad, side: THREE.DoubleSide });

  return {
    facadeMats,
    zincRoofTex: makeParisZincRoofTexture(),
    iron: new THREE.MeshToonMaterial({ color: 0x1a2026, gradientMap: toonGrad }),
    stone: new THREE.MeshToonMaterial({ color: 0xd9cdb8, gradientMap: toonGrad }),
    mansard: new THREE.MeshToonMaterial({ color: 0x3b4859, gradientMap: toonGrad }),
    dormerWindow: new THREE.MeshBasicMaterial({ color: 0xffd082, toneMapped: false }),
    awnings: [awningRed, awningNavy],
    rope: new THREE.MeshBasicMaterial({ color: 0x222026 }),
    bulb: new THREE.MeshBasicMaterial({ color: 0xffe4a0, toneMapped: false }),
  };
}

// Shared static geometries (zero runtime alloc inside spawn functions!)
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const mansardGeo = new THREE.BoxGeometry(2.1, 0.22, 6.2);
const dormerGeo = new THREE.BoxGeometry(1.1, 1.15, 1.35);
const dormerWinGeo = new THREE.BoxGeometry(0.55, 0.65, 0.08);
const poleGeo = new THREE.CylinderGeometry(0.055, 0.065, 2.85, 8);
const awningGeo = new THREE.BoxGeometry(2.42, 0.12, 0.95);
const bulbGeo = new THREE.SphereGeometry(0.085, 6, 6);
const slideBarGeo = new THREE.PlaneGeometry(2.26, 0.72);

// Dress a Parisian rooftop segment with wrought-iron balustrades, slate Mansard overhangs,
// limestone dormers, ornate green street lamps & warm fairy-light strings!
export function dressParisRoof(group, len, roofW, pMats, rand) {
  // 1. Wrought-iron balustrade railings + limestone corner pedestals
  for (const s of [-1, 1]) {
    // Bottom curb
    const curb = new THREE.Mesh(unitBox, pMats.stone);
    curb.scale.set(0.32, 0.24, len);
    curb.position.set(s * (roofW / 2 + 0.12), 0.12, 0);
    group.add(curb);

    // Top iron handrail
    const rail = new THREE.Mesh(unitBox, pMats.iron);
    rail.scale.set(0.10, 0.08, len);
    rail.position.set(s * (roofW / 2 + 0.12), 0.72, 0);
    group.add(rail);

    // Vertical balusters spaced neatly
    const postCount = Math.min(12, Math.max(4, Math.floor(len / 5.5)));
    for (let i = 0; i <= postCount; i++) {
      const z = -len / 2 + (i / postCount) * len;
      const post = new THREE.Mesh(unitBox, pMats.iron);
      post.scale.set(0.06, 0.56, 0.06);
      post.position.set(s * (roofW / 2 + 0.12), 0.44, z);
      group.add(post);
    }

    // Front & back stone coping
    const endCap = new THREE.Mesh(unitBox, pMats.stone);
    endCap.scale.set(roofW + 0.45, 0.18, 0.34);
    endCap.position.set(0, 0.04, s * len / 2);
    group.add(endCap);
  }

  // 2. Sloped slate-blue zinc Mansard overhangs with warm lit limestone dormer windows
  const sideCount = Math.min(4, Math.max(1, Math.floor(len / 18)));
  for (let i = 0; i < sideCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const zPos = -len / 2 + 9 + i * ((len - 18) / Math.max(1, sideCount - 1));
    const slope = new THREE.Mesh(mansardGeo, pMats.mansard);
    slope.position.set(side * (roofW / 2 + 1.0), 1.65, zPos);
    slope.rotation.z = side * -0.58;
    group.add(slope);

    const dormer = new THREE.Mesh(dormerGeo, pMats.stone);
    dormer.position.set(side * (roofW / 2 + 1.15), 1.95, zPos);
    group.add(dormer);

    const dWin = new THREE.Mesh(dormerWinGeo, pMats.dormerWindow);
    dWin.position.set(side * (roofW / 2 + 1.15), 1.95, zPos + 0.70);
    group.add(dWin);
  }

  // 3. Flanking ornate dark-green Blender street lamps with warm lanterns
  if (glbCache.lamp) {
    const lampCount = Math.min(3, Math.max(1, Math.floor(len / 22)));
    for (let i = 0; i < lampCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const zPos = -len / 2 + 10 + i * ((len - 20) / Math.max(1, lampCount - 1));
      const lamp = glbCache.lamp.clone();
      lamp.scale.setScalar(0.95);
      lamp.position.set(side * (roofW / 2 + 0.45), 0.0, zPos);
      group.add(lamp);
    }
  }

  // 4. Overhead warm café fairy-light string across long rooftops
  if (len >= 34) {
    const lZ = rand(-len * 0.16, len * 0.16);
    const wire = new THREE.Mesh(unitBox, pMats.rope);
    wire.scale.set(roofW + 0.6, 0.03, 0.03);
    wire.position.set(0, 4.45, lZ);
    group.add(wire);
    for (let k = -4; k <= 4; k++) {
      const bulb = new THREE.Mesh(bulbGeo, pMats.bulb);
      const sag = (1 - (k / 4) ** 2) * 0.28;
      bulb.position.set(k * 1.05, 4.35 - sag, lZ);
      group.add(bulb);
    }
  }
}

// Build an authentic Parisian obstacle mesh (returns hitbox if handled!).
export function buildParisObstacle(type, mesh, pMats, pick, bMats) {
  if (type === 'low' && glbCache.cafeTable) {
    const table = glbCache.cafeTable.clone();
    table.scale.set(1.02, 1.0, 1.02);
    table.position.y = 0;
    mesh.add(table);
    return { y0: 0, y1: 1.0, depth: 1.15, halfW: 0.88 };
  }

  if (type === 'block' && glbCache.chimney) {
    const stack = glbCache.chimney.clone();
    stack.scale.set(1.04, 1.02, 1.04);
    stack.position.y = 0;
    mesh.add(stack);
    return { y0: 0, y1: 3.55, depth: 1.85, halfW: 0.96 };
  }

  if (type === 'high') {
    // Ornate wrought-iron posts + sloped striped Parisian café awning + warm bulbs + clear ▼ SLIDE ▼ strip
    for (const px of [-1.15, 1.15]) {
      const pole = new THREE.Mesh(poleGeo, pMats.iron);
      pole.position.set(px, 1.42, 0);
      mesh.add(pole);
    }
    const awning = new THREE.Mesh(awningGeo, pick(pMats.awnings));
    awning.position.set(0, 2.38, 0.08);
    awning.rotation.x = 0.28;
    mesh.add(awning);

    for (let k = -3; k <= 3; k++) {
      const bulb = new THREE.Mesh(bulbGeo, pMats.bulb);
      bulb.position.set(k * 0.32, 2.15, 0.44);
      mesh.add(bulb);
    }

    const bm = pick(bMats);
    const bar = new THREE.Mesh(slideBarGeo, bm);
    bar.position.set(0, 1.66, 0.14);
    mesh.add(bar);

    return { y0: 1.2, y1: 3.1, depth: 0.4, halfW: 1.15 };
  }

  return null;
}
