import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Director } from './director.js';

const qs = new URLSearchParams(location.search);
const W = +qs.get('w') || 540, H = +qs.get('h') || 960;

const glCanvas = document.createElement('canvas');
glCanvas.id = 'gl';
document.body.appendChild(glCanvas);
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const out = document.getElementById('out');
out.width = W; out.height = H;
const ctx = out.getContext('2d');

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

// colour grade + vignette + film grain
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.35 }, grain: { value: 0.035 }, time: { value: 0 }, lift: { value: new THREE.Vector3(0, 0, 0) }, sat: { value: 1.05 }, fade: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vignette, grain, time, sat, fade; uniform vec3 lift; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.7) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
      c.rgb = mix(vec3(l), c.rgb, sat);
      c.rgb += lift * (1.0 - l);
      vec2 d = vUv - 0.5; d.x *= 0.75;
      c.rgb *= 1.0 - vignette * smoothstep(0.25, 0.85, length(d) * 1.4);
      c.rgb += (h(vUv * 1000.0) - 0.5) * grain;
      c.rgb *= 1.0 - fade;
      gl_FragColor = c; }`,
};

const director = new Director({ renderer, envTex, W, H });
const composer = new EffectComposer(renderer);
composer.setPixelRatio(1);
composer.setSize(W, H);
const renderPass = new RenderPass(director.scene, director.camera);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.55, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass(GradeShader);
composer.addPass(grade);

window.renderAt = (t) => {
  const post = director.update(t);
  renderPass.scene = director.scene;
  renderPass.camera = director.camera;
  bloom.strength = post.bloom ?? 0.6;
  bloom.radius = post.bloomRadius ?? 0.55;
  bloom.threshold = post.bloomThreshold ?? 0.82;
  renderer.toneMappingExposure = post.exposure ?? 1.0;
  grade.uniforms.time.value = t;
  grade.uniforms.vignette.value = post.vignette ?? 0.35;
  grade.uniforms.fade.value = post.fade ?? 0;
  grade.uniforms.sat.value = post.sat ?? 1.05;
  grade.uniforms.lift.value.set(...(post.lift ?? [0, 0, 0]));
  composer.render();
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(glCanvas, 0, 0, W, H);
  director.overlay(ctx, t, W, H);
  return out.toDataURL('image/jpeg', 0.93).split(',')[1];
};

(async () => {
  await document.fonts.load('900 40px Poppins');
  await document.fonts.load('700 40px Poppins');
  await document.fonts.load('40px Anton');
  await director.init();
  // warm up shaders
  for (const t of director.warmupTimes()) { director.update(t); composer.render(); }
  window.__ready = true;
  console.log('[omar] ready');
})();
