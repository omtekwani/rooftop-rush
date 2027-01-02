// One sunset drives everything: sun angle and colour, sky, haze, reflections and window light.
import * as THREE from 'three';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const SUN_SIDE = 0.5; // how far left of straight ahead the sun sits
const SHADOW_AHEAD = 22; // metres in front of the runner that shadows are centred on

function makeNoiseTexture() {
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  let seed = 7;
  for (let i = 0; i < n * n; i++) {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    data.fill((seed >> 16) & 255, i * 4, i * 4 + 4);
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function createSky() {
  const uniforms = {
    top: { value: new THREE.Color() },
    mid: { value: new THREE.Color() },
    bottom: { value: new THREE.Color() },
    sunColor: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 0, -1) },
    stars: { value: 0 },
    dusk: { value: 0 },
    drift: { value: 0 },
    noise: { value: makeNoiseTexture() },
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 top, mid, bottom, sunColor, sunDir; uniform float stars, dusk, drift; uniform sampler2D noise;
        varying vec3 vDir;
        float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){
          vec3 dir = normalize(vDir);
          float h = dir.y;
          vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.55, h)) : mix(mid, bottom, smoothstep(0.0, -0.25, h));
          float toSun = max(dot(dir, sunDir), 0.0);
          float day = 1.0 - dusk * 0.75;
          // Warm band along the horizon, then the haze around the sun itself.
          c += sunColor * day * (0.20 * pow(toSun, 5.0) * exp(-abs(h) * 7.0) + 0.38 * pow(toSun, 48.0));
          if (h > 0.015) {
            vec2 uv = dir.xz / (h + 0.16) * 0.045 + vec2(drift, 0.0);
            float n = texture2D(noise, uv * vec2(0.35, 1.0)).r * 0.62 + texture2D(noise, uv * vec2(0.9, 2.3)).r * 0.38;
            float cloud = smoothstep(0.50, 0.72, n) * smoothstep(0.015, 0.14, h) * (1.0 - smoothstep(0.45, 0.9, h));
            vec3 lit = mix(mix(mid, top, 0.35) * 0.9, sunColor, (0.25 + 0.5 * pow(toSun, 3.0)) * (1.0 - dusk * 0.85)) * (1.0 - dusk * 0.25);
            c = mix(c, lit, cloud * 0.55);
            c += vec3(step(0.9972, hash(floor(dir * 240.0))) * smoothstep(0.06, 0.4, h) * stars * (1.0 - cloud));
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.renderOrder = -2;
  return { mesh, uniforms };
}

// Points towards the sun. `p` runs from 0 (golden hour) to 1 (after sunset).
export function sunDirection(p, out) {
  const height = 0.52 - 0.3 * clamp01(p);
  return out.set(-SUN_SIDE, height, -0.86).normalize();
}

export function createSun(scene) {
  const light = new THREE.DirectionalLight(0xffa070, 2.2);
  const cam = light.shadow.camera;
  cam.left = -25; cam.right = 25; cam.top = 17; cam.bottom = -17; cam.near = 1; cam.far = 130;
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.04;
  scene.add(light, light.target);

  const dir = new THREE.Vector3();
  const center = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  return {
    light,
    setShadowSize(size) {
      light.castShadow = size > 0;
      if (size > 0 && light.shadow.mapSize.x !== size) {
        light.shadow.mapSize.set(size, size);
        if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; }
      }
    },
    follow(z, p) {
      sunDirection(p, dir);
      center.set(0, 0, z - SHADOW_AHEAD);
      if (light.castShadow) {
        // Move in whole shadow pixels so shadow edges don't shimmer while running.
        right.crossVectors(worldUp, dir).normalize();
        up.crossVectors(dir, right);
        const sx = (cam.right - cam.left) / light.shadow.mapSize.x;
        const sy = (cam.top - cam.bottom) / light.shadow.mapSize.y;
        const r = center.dot(right);
        const u = center.dot(up);
        center.addScaledVector(right, Math.round(r / sx) * sx - r);
        center.addScaledVector(up, Math.round(u / sy) * sy - u);
      }
      light.target.position.copy(center);
      light.position.copy(center).addScaledVector(dir, 65);
    },
  };
}

// Soft reflections taken from the game's own sky. Made once per city, so there is no mid-run cost.
export function createReflections(renderer, skyMesh) {
  const generator = new THREE.PMREMGenerator(renderer);
  const cache = {};
  return (key) => {
    if (!cache[key]) {
      const scene = new THREE.Scene();
      const copy = new THREE.Mesh(skyMesh.geometry, skyMesh.material);
      copy.scale.setScalar(0.1);
      scene.add(copy);
      cache[key] = generator.fromScene(scene, 0.03, 0.1, 100, { size: 128 }).texture;
    }
    return cache[key];
  };
}
