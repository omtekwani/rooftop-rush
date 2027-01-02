// Neon glow for High quality. It copies the finished picture, keeps only strongly coloured
// bright pixels, blurs them at quarter size and adds them back. Everything else is untouched.
import * as THREE from 'three';

const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function createGlow(renderer) {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const size = new THREE.Vector2();
  let frame = null;
  let a = null;
  let b = null;

  const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra,
  });
  const pick = pass(`
    uniform sampler2D src; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(src, vUv).rgb;
      float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
      float neon = smoothstep(0.75, 0.98, hi) * smoothstep(0.58, 0.8, (hi - lo) / max(hi, 0.001));
      gl_FragColor = vec4(c * neon, 1.0);
    }`, { src: { value: null } });
  const blur = pass(`
    uniform sampler2D src; uniform vec2 stride; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(src, vUv).rgb * 0.227;
      c += (texture2D(src, vUv + stride * 1.385).rgb + texture2D(src, vUv - stride * 1.385).rgb) * 0.316;
      c += (texture2D(src, vUv + stride * 3.231).rgb + texture2D(src, vUv - stride * 3.231).rgb) * 0.0703;
      gl_FragColor = vec4(c, 1.0);
    }`, { src: { value: null }, stride: { value: new THREE.Vector2() } });
  const add = pass(`
    uniform sampler2D src; uniform float strength; varying vec2 vUv;
    void main(){ gl_FragColor = vec4(texture2D(src, vUv).rgb * strength, 1.0); }`,
  { src: { value: null }, strength: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });

  function release() {
    for (const t of [frame, a, b]) if (t) t.dispose();
    frame = a = b = null;
  }

  function draw(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }

  return {
    release,
    render(strength) {
      renderer.getDrawingBufferSize(size);
      if (!frame || frame.image.width !== size.x || frame.image.height !== size.y) {
        release();
        frame = new THREE.FramebufferTexture(size.x, size.y);
        frame.minFilter = frame.magFilter = THREE.LinearFilter;
        const w = Math.max(1, size.x >> 2);
        const h = Math.max(1, size.y >> 2);
        a = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
        b = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
      }
      renderer.copyFramebufferToTexture(frame);
      const autoClear = renderer.autoClear;
      const autoReset = renderer.info.autoReset;
      renderer.autoClear = false;
      renderer.info.autoReset = false;
      pick.uniforms.src.value = frame;
      draw(pick, a);
      for (const spread of [1, 2.4]) {
        blur.uniforms.src.value = a.texture;
        blur.uniforms.stride.value.set(spread / a.width, 0);
        draw(blur, b);
        blur.uniforms.src.value = b.texture;
        blur.uniforms.stride.value.set(0, spread / a.height);
        draw(blur, a);
      }
      add.uniforms.src.value = a.texture;
      add.uniforms.strength.value = strength;
      draw(add, null);
      renderer.autoClear = autoClear;
      renderer.info.autoReset = autoReset;
    },
  };
}
