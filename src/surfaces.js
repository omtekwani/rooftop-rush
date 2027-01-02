// Realistic scenery materials. The colour texture doubles as a bump map, so seams, window
// recesses and cornices catch the light without downloading extra textures.
import * as THREE from 'three';

export function surface(color, { map = null, bump = 1.5, roughness = 0.85, metalness = 0, ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, map, roughness, metalness, ...rest });
  if (map && bump) setBump(m, map, bump);
  return m;
}

export function setBump(material, map, scale) {
  if (!map.userData.bump) {
    const b = new THREE.CanvasTexture(map.image);
    b.wrapS = map.wrapS;
    b.wrapT = map.wrapT;
    b.repeat.copy(map.repeat);
    map.userData.bump = b;
  }
  material.bumpMap = map.userData.bump;
  material.bumpScale = scale;
}

// A building front whose lit windows brighten as the sun goes down.
export function facade(map, options = {}) {
  return surface(0xffffff, {
    map, roughness: 0.82, bump: 2.5,
    emissive: 0xffffff, emissiveMap: map.userData.litWindows, emissiveIntensity: 0,
    ...options,
  });
}
