// Shared loader for the Blender .glb props.
// Each prop arrives as many small meshes with plain-colour materials. They are merged here
// into a single mesh, with every material's colour, roughness, metalness and glow stored
// per vertex, so one prop on screen costs one draw call and looks the same.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const loader = new GLTFLoader();

const propMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
propMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec2 surface; attribute vec3 glow; varying vec2 vSurface; varying vec3 vGlow;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vSurface = surface; vGlow = glow;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec2 vSurface; varying vec3 vGlow;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.y;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vGlow;');
};

function fillAttribute(geo, name, values) {
  const count = geo.attributes.position.count;
  const data = new Float32Array(count * values.length);
  for (let i = 0; i < count; i++) data.set(values, i * values.length);
  geo.setAttribute(name, new THREE.BufferAttribute(data, values.length));
}

// Returns one mesh, or the original object if it uses features the merge can't carry over.
export function mergeProp(root) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const mergeable = meshes.length > 0 && meshes.every(({ isSkinnedMesh, material: m, geometry: g }) =>
    !isSkinnedMesh && m.isMeshStandardMaterial && !m.transparent && m.side === THREE.DoubleSide
    && !m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.emissiveMap && !m.aoMap
    && g.index && Object.keys(g.attributes).sort().join() === 'normal,position');
  if (!mergeable) return root;

  const parts = meshes.map(({ geometry, material: m, matrixWorld }) => {
    const g = geometry.clone().applyMatrix4(matrixWorld);
    const glow = m.emissive.clone().multiplyScalar(m.emissiveIntensity);
    fillAttribute(g, 'color', m.color.toArray());
    fillAttribute(g, 'surface', [m.roughness, m.metalness]);
    fillAttribute(g, 'glow', glow.toArray());
    return g;
  });
  const merged = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  return merged ? new THREE.Mesh(merged, propMaterial) : root;
}

// Resolves to null when the file can't be loaded, so callers can fall back to built-in shapes.
export function loadProp(url) {
  return new Promise((resolve) => {
    loader.load(url, (gltf) => resolve(mergeProp(gltf.scene)), undefined, () => resolve(null));
  });
}
