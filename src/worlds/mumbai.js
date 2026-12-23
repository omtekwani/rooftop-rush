// Dedicated Hitman-2-inspired Mumbai 3D world module.
// Loads lightweight Blender 5.3 .glb Indian props and builds authentic chawl terraces,
// parapet walls, Mangalore tiled sheds, hanging laundry clotheslines, satellite dishes,
// marigold festival bunting, palm trees & yellow-black auto-rickshaws below!
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  makeMumbaiFacadeTexture,
  makeMumbaiTerraceTexture,
  makeTileRoofTexture,
} from '../textures.js';

const loader = new GLTFLoader();
const glbCache = {
  sintex: null,
  thela: null,
  palm: null,
  rickshaw: null,
};
let loadPromise = null;

export function preloadMumbaiAssets() {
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
    loadOne('sintex', '/worlds/mumbai/sintex_tank.glb'),
    loadOne('thela', '/worlds/mumbai/thela_cart.glb'),
    loadOne('palm', '/worlds/mumbai/palm_tree.glb'),
    loadOne('rickshaw', '/worlds/mumbai/auto_rickshaw.glb'),
  ]);
  return loadPromise;
}

export function createMumbaiMaterials(toonGrad) {
  const facadeMats = [
    // Warm ochre/cream plaster + teal trim + rust shutters
    new THREE.MeshToonMaterial({
      color: 0xffffff,
      map: makeMumbaiFacadeTexture('#c99a6b', '#2b6d70', '#8c3b2b'),
      gradientMap: toonGrad,
    }),
    // Faded mustard yellow plaster + deep brown trim + forest green shutters
    new THREE.MeshToonMaterial({
      color: 0xffffff,
      map: makeMumbaiFacadeTexture('#cfa95f', '#543524', '#265c42'),
      gradientMap: toonGrad,
    }),
    // Sun-baked dusty terracotta pink + cream trim + teal shutters
    new THREE.MeshToonMaterial({
      color: 0xffffff,
      map: makeMumbaiFacadeTexture('#b86f5c', '#d8c2a6', '#215f63'),
      gradientMap: toonGrad,
    }),
    // Coastal weathered teal-blue chawl + ochre trim + dark wood shutters
    new THREE.MeshToonMaterial({
      color: 0xffffff,
      map: makeMumbaiFacadeTexture('#4d8084', '#c9934c', '#5e2e20'),
      gradientMap: toonGrad,
    }),
  ];

  const tileRoofTex = makeTileRoofTexture();
  return {
    facadeMats,
    terraceTex: makeMumbaiTerraceTexture(),
    parapet: new THREE.MeshToonMaterial({ color: 0xb98d68, gradientMap: toonGrad }),
    parapetCap: new THREE.MeshToonMaterial({ color: 0x7c3e2b, gradientMap: toonGrad }),
    tileRoof: new THREE.MeshToonMaterial({ color: 0xffffff, map: tileRoofTex, gradientMap: toonGrad }),
    shedPost: new THREE.MeshToonMaterial({ color: 0x452d1d, gradientMap: toonGrad }),
    dish: new THREE.MeshToonMaterial({ color: 0xe6e8ed, gradientMap: toonGrad }),
    rope: new THREE.MeshBasicMaterial({ color: 0x241a15 }),
    clothes: [
      new THREE.MeshToonMaterial({ color: 0xe86b2c, gradientMap: toonGrad }), // saffron/orange
      new THREE.MeshToonMaterial({ color: 0x1e8e8b, gradientMap: toonGrad }), // peacock teal
      new THREE.MeshToonMaterial({ color: 0xf4c430, gradientMap: toonGrad }), // marigold yellow
      new THREE.MeshToonMaterial({ color: 0xf4ede1, gradientMap: toonGrad }), // off-white cotton
      new THREE.MeshToonMaterial({ color: 0xc22b5b, gradientMap: toonGrad }), // magenta saree
    ],
    buntingGold: new THREE.MeshBasicMaterial({ color: 0xffb830, side: THREE.DoubleSide, toneMapped: false }),
    buntingRed: new THREE.MeshBasicMaterial({ color: 0xe6482e, side: THREE.DoubleSide, toneMapped: false }),
    streetGlow: new THREE.MeshBasicMaterial({ color: 0x2b1d18 }),
    shopCyan: new THREE.MeshBasicMaterial({ color: 0x35d9d2, toneMapped: false }),
    shopWarm: new THREE.MeshBasicMaterial({ color: 0xffb44c, toneMapped: false }),
    slideBar: new THREE.MeshBasicMaterial({ color: 0xffaa2b, toneMapped: false }),
  };
}

// Shared small geometries for Mumbai terrace props (zero runtime alloc!)
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const tileGeo = new THREE.BoxGeometry(2.3, 0.14, 5.2);
const dishGeo = new THREE.CylinderGeometry(0.65, 0.12, 0.22, 12);
dishGeo.rotateX(Math.PI * 0.42);
const dishStemGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.9, 6);
const poleGeo = new THREE.CylinderGeometry(0.06, 0.075, 2.85, 7);
const clothGeo = new THREE.BoxGeometry(0.42, 0.62, 0.04);
const pennantGeo = new THREE.ConeGeometry(0.14, 0.26, 3);
pennantGeo.rotateX(Math.PI);
const slideBarGeo = new THREE.PlaneGeometry(2.26, 0.72);

// Dress a Mumbai rooftop segment so its silhouette, edges & props feel unmistakably Indian!
export function dressMumbaiRoof(group, len, roofW, mMats, rand) {
  // 1. Weathered sandstone/brick low parapet walls (replaces Tokyo's glowing neon rails!)
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(unitBox, mMats.parapet);
    wall.scale.set(0.36, 0.56, len);
    wall.position.set(s * (roofW / 2 + 0.14), 0.28, 0);
    group.add(wall);

    const cap = new THREE.Mesh(unitBox, mMats.parapetCap);
    cap.scale.set(0.46, 0.12, len + 0.1);
    cap.position.set(s * (roofW / 2 + 0.14), 0.58, 0);
    group.add(cap);

    // Front & back terrace terracotta edge coping
    const endCoping = new THREE.Mesh(unitBox, mMats.parapetCap);
    endCoping.scale.set(roofW + 0.5, 0.16, 0.36);
    endCoping.position.set(0, 0.04, s * len / 2);
    group.add(endCoping);
  }

  // 2. Sloped Mangalore clay-tile shed awnings hanging over rooftop sides
  const shedCount = Math.min(4, Math.max(1, Math.floor(len / 18)));
  for (let i = 0; i < shedCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const zPos = -len / 2 + 8 + i * ((len - 16) / Math.max(1, shedCount - 1));
    const shed = new THREE.Mesh(tileGeo, mMats.tileRoof);
    shed.position.set(side * (roofW / 2 + 1.05), 2.1, zPos);
    shed.rotation.z = side * -0.34;
    group.add(shed);

    // Support timber posts
    for (const pz of [-2.0, 2.0]) {
      const post = new THREE.Mesh(unitBox, mMats.shedPost);
      post.scale.set(0.11, 2.15, 0.11);
      post.position.set(side * (roofW / 2 + 0.28), 1.07, zPos + pz);
      group.add(post);
    }
  }

  // 3. Satellite TV dish antenna on rooftop corner
  if (rand(0, 1) < 0.85) {
    const side = rand(0, 1) < 0.5 ? -1 : 1;
    const dishGroup = new THREE.Group();
    const stem = new THREE.Mesh(dishStemGeo, mMats.shedPost);
    stem.position.y = 0.85;
    const bowl = new THREE.Mesh(dishGeo, mMats.dish);
    bowl.position.set(0, 1.38, 0.14);
    dishGroup.add(stem, bowl);
    dishGroup.position.set(side * (roofW / 2 - 0.15), 0.15, rand(-len * 0.35, len * 0.35));
    dishGroup.rotation.y = side < 0 ? 0.5 : -0.5;
    group.add(dishGroup);
  }

  // 4. Overhead golden & red triangle festival bunting (toran) across the roof
  if (len >= 35) {
    const bZ = rand(-len * 0.18, len * 0.18);
    const wire = new THREE.Mesh(unitBox, mMats.rope);
    wire.scale.set(roofW + 0.8, 0.035, 0.035);
    wire.position.set(0, 4.35, bZ);
    group.add(wire);
    for (let k = -5; k <= 5; k++) {
      const p = new THREE.Mesh(pennantGeo, k % 2 === 0 ? mMats.buntingGold : mMats.buntingRed);
      p.position.set(k * 0.88, 4.18, bZ);
      group.add(p);
    }
  }

  // 5. Flanking swaying Blender palm trees rising beside the chawl!
  if (glbCache.palm) {
    const palmCount = Math.min(3, Math.max(1, Math.floor(len / 24)));
    for (let i = 0; i < palmCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const palm = glbCache.palm.clone();
      const sc = rand(0.95, 1.35);
      palm.scale.setScalar(sc);
      palm.position.set(
        side * (roofW / 2 + rand(2.4, 4.8)),
        -4.2,
        rand(-len * 0.4, len * 0.4),
      );
      palm.rotation.y = rand(0, Math.PI * 2);
      group.add(palm);
    }
  }

  // 6. Warm/cyan street-bazaar floor strips + yellow-black auto-rickshaw visible below gaps!
  const bazaarY = -8.2;
  const shopSide = rand(0, 1) < 0.5 ? -1 : 1;
  const strip = new THREE.Mesh(unitBox, rand(0, 1) < 0.4 ? mMats.shopCyan : mMats.shopWarm);
  strip.scale.set(0.35, 1.2, len * 0.65);
  strip.position.set(shopSide * (roofW / 2 + 6.8), bazaarY + 1.8, 0);
  group.add(strip);

  if (glbCache.rickshaw) {
    const auto = glbCache.rickshaw.clone();
    auto.scale.setScalar(1.05);
    auto.position.set(shopSide * (roofW / 2 + 4.4), bazaarY, len / 2 + 2.2);
    auto.rotation.y = shopSide < 0 ? 0.08 : Math.PI - 0.08;
    group.add(auto);
  }
}

// Build an authentic Mumbai obstacle mesh (returns true if handled by Mumbai module!).
export function buildMumbaiObstacle(type, mesh, mMats, pick, bMats) {
  if (type === 'low' && glbCache.thela) {
    const cart = glbCache.thela.clone();
    cart.scale.set(1.04, 1.0, 1.02);
    cart.position.y = 0;
    mesh.add(cart);
    return { y0: 0, y1: 1.02, depth: 1.15, halfW: 0.88 };
  }

  if (type === 'block' && glbCache.sintex) {
    const tank = glbCache.sintex.clone();
    tank.scale.set(1.08, 1.12, 1.08);
    tank.position.y = 0;
    mesh.add(tank);
    return { y0: 0, y1: 3.6, depth: 1.85, halfW: 0.96 };
  }

  if (type === 'high') {
    // Authentic hanging laundry clothesline + marigold festival bunting + clear bilingual sign lip!
    for (const px of [-1.15, 1.15]) {
      const pole = new THREE.Mesh(poleGeo, mMats.shedPost);
      pole.position.set(px, 1.42, 0);
      mesh.add(pole);
    }
    const line = new THREE.Mesh(unitBox, mMats.rope);
    line.scale.set(2.38, 0.04, 0.04);
    line.position.set(0, 2.52, 0);
    mesh.add(line);

    // Colorful hanging kurtas/sarees/towels swaying along the upper wire
    for (let i = -2; i <= 2; i++) {
      const cloth = new THREE.Mesh(clothGeo, pick(mMats.clothes));
      cloth.position.set(i * 0.44, 2.18 - (Math.abs(i) % 2) * 0.06, 0.06);
      cloth.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.06;
      mesh.add(cloth);
    }

    // Triangle festival bunting right across the upper crossbar
    for (let i = -4; i <= 4; i++) {
      const p = new THREE.Mesh(pennantGeo, i % 2 === 0 ? mMats.buntingGold : mMats.buntingRed);
      p.position.set(i * 0.25, 2.40, -0.05);
      mesh.add(p);
    }

    // Clear low-profile Hindi + English ▼ SLIDE ▼ strip right at clearance height
    const bm = pick(bMats);
    const bar = new THREE.Mesh(slideBarGeo, bm);
    bar.position.set(0, 1.66, 0.1);
    mesh.add(bar);

    return { y0: 1.2, y1: 3.1, depth: 0.4, halfW: 1.15 };
  }

  return null;
}

export function isMumbaiAssetsReady() {
  return Boolean(glbCache.sintex && glbCache.thela);
}
