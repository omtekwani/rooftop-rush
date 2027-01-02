// Loads and draws a city kit: one Blender file plus three sets of worn textures.
// `kit` paints rooftop pieces, `wall` building fronts and `roof` the floor the runner uses.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SHEETS = {
  kit: ['color', 'normal', 'orm', 'glow'],
  wall: ['color', 'normal', 'orm', 'glow'],
  roof: ['color', 'normal', 'orm'],
};

// Shared by every city: seconds for cloth in the wind, how wet the roofs are (0..1), and the
// colour of the horizon, which puddles mirror.
export const weather = { time: { value: 0 }, wet: { value: 0 }, sky: { value: new THREE.Color() } };

// Adds code after three.js has worked out where each texture is read.
function afterUv(material, code) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>\n${code}`);
  };
  material.customProgramCacheKey = () => code;
}

export function createKit(dir) {
  const pieces = {}; // name -> Object3D from the Blender file
  const tex = {};
  let loadPromise = null;
  let ready = false;

  function preload() {
    if (loadPromise) return loadPromise;
    const images = new THREE.TextureLoader();
    const jobs = [new GLTFLoader().loadAsync(`${dir}kit.glb`).then((gltf) => {
      for (const piece of gltf.scene.children) pieces[piece.name] = piece;
    })];
    for (const [sheet, kinds] of Object.entries(SHEETS)) {
      for (const kind of kinds) {
        jobs.push(images.loadAsync(`${dir}${sheet}_${kind}.webp`).then((t) => {
          t.flipY = false; // the way Blender exports texture positions
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = 4;
          if (kind === 'color' || kind === 'glow') t.colorSpace = THREE.SRGBColorSpace;
          tex[`${sheet}_${kind}`] = t;
        }));
      }
    }
    // All or nothing: if a file is missing, the city keeps the built-in shapes.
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

  function createMaterials() {
    const kitOptions = { vertexColors: true, emissive: 0xffffff, emissiveMap: tex.kit_glow, emissiveIntensity: 1.6 };
    const kit = sheetMaterial('kit', kitOptions);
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
    // Cloth hangs from the top of its texture tile, so it swings more the lower it is.
    const cloth = sheetMaterial('kit', { ...kitOptions, side: THREE.DoubleSide });
    cloth.onBeforeCompile = (shader) => {
      shader.uniforms.time = weather.time;
      shader.vertexShader = `uniform float time;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        float hang = fract(uv.y * 4.0);
        float gust = position.x * 1.7;
        #ifdef USE_INSTANCING
          gust += instanceMatrix[3].z;
        #endif
        transformed.z += hang * hang * (0.16 * sin(time * 3.1 + gust) + 0.05 * sin(time * 7.3 + gust * 2.0));`);
    };

    const byName = { kit, wall, cloth };
    for (const piece of Object.values(pieces)) {
      piece.traverse((o) => { if (o.isMesh) o.material = byName[o.material.name]; });
    }
    return {
      facadeMats: [wall],
      roof,
      hazardGlow: new THREE.MeshBasicMaterial({ color: 0xffb02e, toneMapped: false }),
    };
  }

  return {
    preload,
    ready: () => ready,
    createMaterials,
    place(group, name, x, y, z, turn = 0) {
      const p = pieces[name].clone();
      p.position.set(x, y, z);
      p.rotation.y = turn;
      group.add(p);
      return p;
    },
    // The wall below the runner's roof. Lengths match roofPresets in main.js.
    roofBlock: (len) => pieces[`roof_${len}`].clone(),
    // A city building: full detail beside the run, a simple version further out.
    building: (index, near) => pieces[`${near ? 'near' : 'far'}_${index}`].clone(),
  };
}

// Roofs whose texture carries a puddle map: the lowest spots fill first and shine.
export function collectPuddles(roof) {
  const placeTextures = roof.onBeforeCompile;
  const key = roof.customProgramCacheKey();
  roof.onBeforeCompile = (shader) => {
    placeTextures(shader);
    shader.uniforms.wet = weather.wet;
    shader.uniforms.sky = weather.sky;
    shader.fragmentShader = `uniform float wet;\nuniform vec3 sky;\n${shader.fragmentShader}`
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float puddle = wet * smoothstep(0.90 - wet * 0.26, 1.0 - wet * 0.22, texelRoughness.r);
        roughnessFactor = mix(mix(roughnessFactor, 0.5, wet * 0.8), 0.07, puddle);
        diffuseColor.rgb *= 1.0 - wet * 0.32 - puddle * 0.3;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, puddle));
        float glance = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
        totalEmissiveRadiance += sky * (puddle * 0.5 + wet * 0.08) * glance;`);
  };
  roof.customProgramCacheKey = () => `${key}puddles`;
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const spillGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const signGeo = new THREE.PlaneGeometry(1, 1);

export function strip(group, material, x, y, z, w, h, d) {
  const m = new THREE.Mesh(unitBox, material);
  m.userData.noShadow = true;
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  group.add(m);
}

// Coloured light from the roof edge, lying on the floor.
export function edgeLight(group, material, side, half, len) {
  const light = new THREE.Mesh(spillGeo, material);
  light.scale.set(2.4, 1, len);
  if (side < 0) light.rotation.y = Math.PI;
  light.position.set(side * (half - 1.3), 0.015, 0);
  group.add(light);
}

// A tall lit sign held by the kit's `sign_mast`.
export function mastSign(group, signs, x, z) {
  const m = signs[Math.floor(Math.random() * signs.length)];
  const sign = new THREE.Mesh(signGeo, m);
  const h = Math.min(3.1, 1.5 / m.userData.aspect);
  sign.scale.set(h * m.userData.aspect, h, 1);
  sign.position.set(x, 2.9, z + 0.11);
  group.add(sign);
}
