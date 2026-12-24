// Dedicated San Francisco 3D world module.
// Loads lightweight Blender 5.3 .glb SF props + Nano Banana Painted Ladies Victorian facade,
// builds white-trimmed Victorian parapets with International Orange rails, projecting bay-window
// cornices, flanking Muni trolley poles & crisscrossing overhead cable-car wires!
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  makeSfVictorianFacadeTexture,
  makeSfRoofTexture,
} from '../textures.js';

const loader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const glbCache = {
  crates: null,
  tower: null,
  pole: null,
};
let loadPromise = null;

export function preloadSfAssets() {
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
    loadOne('crates', '/worlds/sf/tech_crates.glb'),
    loadOne('tower', '/worlds/sf/sf_water_tower.glb'),
    loadOne('pole', '/worlds/sf/trolley_pole.glb'),
  ]);
  return loadPromise;
}

export function createSfMaterials(toonGrad) {
  const facadeMats = [
    new THREE.MeshToonMaterial({ color: 0xffffff, map: makeSfVictorianFacadeTexture('#b8685a', '#f7f1e6', '#d8b79a'), gradientMap: toonGrad }), // dusty terracotta coral
    new THREE.MeshToonMaterial({ color: 0xffffff, map: makeSfVictorianFacadeTexture('#8ca692', '#f5efe6', '#d9c3a3'), gradientMap: toonGrad }), // Painted Ladies sage green
    new THREE.MeshToonMaterial({ color: 0xffffff, map: makeSfVictorianFacadeTexture('#d19c5a', '#f5efe6', '#b86852'), gradientMap: toonGrad }), // mustard gold
    new THREE.MeshToonMaterial({ color: 0xffffff, map: makeSfVictorianFacadeTexture('#527c8c', '#f5efe6', '#cfb391'), gradientMap: toonGrad }), // coastal teal-blue
  ];

  return {
    facadeMats,
    roofTex: makeSfRoofTexture(),
    whiteTrim: new THREE.MeshToonMaterial({ color: 0xf2ece1, gradientMap: toonGrad }),
    intlOrange: new THREE.MeshToonMaterial({ color: 0xe04f26, gradientMap: toonGrad }),
    bayBody: new THREE.MeshToonMaterial({ color: 0x73948c, gradientMap: toonGrad }),
    bayWin: new THREE.MeshBasicMaterial({ color: 0xffd699, toneMapped: false }),
    muniGreen: new THREE.MeshToonMaterial({ color: 0x1c4235, gradientMap: toonGrad }),
    wire: new THREE.MeshBasicMaterial({ color: 0x1f252e }),
    techGlow: new THREE.MeshBasicMaterial({ color: 0x38e8ff, toneMapped: false }),
  };
}

// Shared static geometries (zero runtime alloc inside spawn functions!)
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const bayGeo = new THREE.BoxGeometry(1.5, 1.85, 3.4);
const bayWinGeo = new THREE.BoxGeometry(0.14, 1.0, 2.2);
const poleGeo = new THREE.CylinderGeometry(0.06, 0.07, 2.95, 8);
const slideBarGeo = new THREE.PlaneGeometry(2.26, 0.72);

// Dress a San Francisco rooftop segment with Victorian white/International Orange parapets,
// projecting bay-window cornices, flanking Muni trolley poles & overhead cable-car wires!
export function dressSfRoof(group, len, roofW, sMats, rand) {
  // 1. White Victorian parapet wall topped with International Orange cap rail
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(unitBox, sMats.whiteTrim);
    wall.scale.set(0.32, 0.44, len);
    wall.position.set(s * (roofW / 2 + 0.14), 0.22, 0);
    group.add(wall);

    const cap = new THREE.Mesh(unitBox, sMats.intlOrange);
    cap.scale.set(0.40, 0.12, len + 0.08);
    cap.position.set(s * (roofW / 2 + 0.14), 0.48, 0);
    group.add(cap);

    const endCap = new THREE.Mesh(unitBox, sMats.intlOrange);
    endCap.scale.set(roofW + 0.45, 0.14, 0.30);
    endCap.position.set(0, 0.04, s * len / 2);
    group.add(endCap);
  }

  // 2. Projecting pastel Victorian bay-window boxes along sides
  const bayCount = Math.min(4, Math.max(1, Math.floor(len / 19)));
  for (let i = 0; i < bayCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const zPos = -len / 2 + 9 + i * ((len - 18) / Math.max(1, bayCount - 1));
    const bay = new THREE.Mesh(bayGeo, sMats.bayBody);
    bay.position.set(side * (roofW / 2 + 0.95), -0.35, zPos);
    group.add(bay);

    const win = new THREE.Mesh(bayWinGeo, sMats.bayWin);
    win.position.set(side * (roofW / 2 + 1.68), -0.2, zPos);
    group.add(win);
  }

  // 3. Flanking dark-green Muni trolley poles
  if (glbCache.pole) {
    const poleCount = Math.min(3, Math.max(1, Math.floor(len / 24)));
    for (let i = 0; i < poleCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const zPos = -len / 2 + 11 + i * ((len - 22) / Math.max(1, poleCount - 1));
      const pole = glbCache.pole.clone();
      pole.scale.setScalar(0.95);
      pole.position.set(side * (roofW / 2 + 0.42), 0, zPos);
      group.add(pole);
    }
  }

  // 4. Crisscrossing overhead SF cable-car / trolley wires
  if (len >= 34) {
    for (let w = 0; w < 2; w++) {
      const wire = new THREE.Mesh(unitBox, sMats.wire);
      const wz = rand(-len * 0.22, len * 0.22);
      wire.scale.set(roofW + 3.2, 0.035, 0.035);
      wire.position.set(0, 4.32 + w * 0.35, wz);
      wire.rotation.y = (w === 0 ? 1 : -1) * 0.14;
      group.add(wire);
    }
  }
}

// Build an authentic San Francisco obstacle mesh (returns hitbox if handled!).
export function buildSfObstacle(type, mesh, sMats, pick, bMats) {
  if (type === 'low' && glbCache.crates) {
    const crates = glbCache.crates.clone();
    crates.scale.set(1.02, 1.0, 1.02);
    crates.position.y = 0;
    mesh.add(crates);
    return { y0: 0, y1: 1.0, depth: 1.15, halfW: 0.88 };
  }

  if (type === 'block' && glbCache.tower) {
    const tower = glbCache.tower.clone();
    tower.scale.set(1.04, 1.02, 1.04);
    tower.position.y = 0;
    mesh.add(tower);
    return { y0: 0, y1: 3.55, depth: 1.85, halfW: 0.96 };
  }

  if (type === 'high') {
    // Muni trolley gantries + crisscrossing overhead tension cables + glowing 5G ▼ SLIDE ▼ strip
    for (const px of [-1.15, 1.15]) {
      const pole = new THREE.Mesh(poleGeo, sMats.muniGreen);
      pole.position.set(px, 1.46, 0);
      mesh.add(pole);
    }
    const barTop = new THREE.Mesh(unitBox, sMats.intlOrange);
    barTop.scale.set(2.45, 0.12, 0.12);
    barTop.position.set(0, 2.52, 0);
    mesh.add(barTop);

    for (const wy of [2.15, 2.34]) {
      const wire = new THREE.Mesh(unitBox, sMats.wire);
      wire.scale.set(2.4, 0.035, 0.035);
      wire.position.set(0, wy, 0.06);
      mesh.add(wire);
    }

    const bm = pick(bMats);
    const bar = new THREE.Mesh(slideBarGeo, bm);
    bar.position.set(0, 1.66, 0.12);
    mesh.add(bar);

    return { y0: 1.2, y1: 3.1, depth: 0.4, halfW: 1.15 };
  }

  return null;
}
