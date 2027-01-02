// Monsoon rain: streaks around the camera in one draw call, and a splash under the runner's feet.
import * as THREE from 'three';

const DROPS = 700;

export function createRain(scene, time) {
  const at = new Float32Array(DROPS * 6);
  const end = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) {
    const p = [Math.random(), Math.random(), Math.random()];
    at.set([...p, ...p], i * 6);
    end[i * 2 + 1] = 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geo.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const uniforms = { time, amount: { value: 0 }, eye: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() } };
  const streaks = new THREE.LineSegments(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    // Drops live in a box that wraps around the camera, so the rain stays put as the runner moves through it.
    vertexShader: `
      attribute float end; uniform float time, amount; uniform vec3 eye; varying float fade;
      void main(){
        vec3 size = vec3(22.0, 13.0, 30.0), low = eye + vec3(-11.0, -6.0, -29.0);
        vec3 p = position * size + vec3(-2.5, -21.0 - position.x * 5.0, 0.0) * time;
        p = low + mod(p - low, size);
        p += vec3(0.07, 0.62, 0.0) * end;
        fade = step(fract(position.y * 37.0), amount) * (0.26 + 0.42 * end);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 tint; varying float fade;
      void main(){
        if (fade < 0.01) discard;
        gl_FragColor = vec4(tint, fade);
        #include <colorspace_fragment>
      }`,
  }));
  streaks.frustumCulled = false;
  streaks.visible = false;
  scene.add(streaks);

  const splash = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 1, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xcfe4f2, transparent: true, depthWrite: false }),
  );
  splash.visible = false;
  scene.add(splash);
  const white = new THREE.Color(0xffffff);
  let splashT = 0;

  return {
    splash(x, z) {
      splash.position.set(x, 0.05, z);
      splashT = 0.35;
    },
    update(dt, amount, camera, sky) {
      streaks.visible = amount > 0.01;
      uniforms.amount.value = amount;
      uniforms.eye.value.copy(camera.position);
      uniforms.tint.value.copy(sky).lerp(white, 0.55);
      splashT -= dt;
      splash.visible = splashT > 0;
      if (splash.visible) {
        const t = 1 - splashT / 0.35;
        splash.scale.setScalar(0.35 + t * 1.1);
        splash.material.opacity = 0.55 * (1 - t);
      }
    },
  };
}
