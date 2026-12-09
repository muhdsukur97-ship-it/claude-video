// Shot-by-shot direction of "Omar Mencari Durian Tengah Malam".
// Everything is a pure function of time t so frames can be rendered in any order.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildOmar, walkPose } from './omar.js';
import { buildLamp, buildSolarPanel, buildPhone, cableGeometry, COLOR_TEMPS } from './product.js';
import { buildInterior, buildExterior, buildStudio, buildDurian } from './world.js';
import { glowTex, drawPhone } from './textures.js';
import { clamp, lerp, smooth, smoother, easeInOut, easeOut, backOut, elasticOut, prog, window01, noise1, fbm1, keys, rng } from './util.js';
import { drawOverlay } from './overlay.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4();

// ----------------------------------------------------------------- helpers
function blinkAt(t, seed = 0) {
  // deterministic blinks roughly every 2.5–4.5 s
  let b = 0; const r = rng(91 + seed);
  let tb = 0.7;
  while (tb < 90) { const d = Math.abs(t - tb); if (d < 0.09) b = Math.max(b, 1 - d / 0.09); tb += 2.4 + r() * 2.2; }
  return b;
}
function lerpPose(a, b, u) {
  if (u <= 0) return a; if (u >= 1) return b;
  const out = {};
  const keysAll = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keysAll) {
    const va = a[k], vb = b[k];
    if (typeof va === 'object' || typeof vb === 'object') out[k] = lerpPose(va || {}, vb || {}, u);
    else if (va === null || vb === null) out[k] = u < 0.5 ? va : vb;
    else out[k] = lerp(va ?? DEFAULTS[k] ?? 0, vb ?? DEFAULTS[k] ?? 0, u);
  }
  return out;
}
const DEFAULTS = { hipY: 0.93, out: 0.08, elbow: 0.15, curl: 0.3, thumb: 0.3, lid: 0.25, width: 1, spineX: 0.02 };
/** blend a list of [time, pose] keyframes with smooth easing */
function poseTrack(t, track) {
  if (t <= track[0][0]) return track[0][1];
  for (let i = 0; i < track.length - 1; i++) {
    const [ta, pa, ea] = track[i], [tb, pb] = track[i + 1];
    if (t <= tb) return lerpPose(pa, pb, (ea || easeInOut)((t - ta) / (tb - ta)));
  }
  return track[track.length - 1][1];
}
function merge(...ps) {
  const out = {};
  for (const p of ps) for (const k in p) {
    if (p[k] && typeof p[k] === 'object') out[k] = merge(out[k] || {}, p[k]); else out[k] = p[k];
  }
  return out;
}
function addPose(base, add) { // additive merge (numbers summed)
  const out = { ...base };
  for (const k in add) {
    if (add[k] && typeof add[k] === 'object') out[k] = addPose(base[k] || {}, add[k]);
    else out[k] = (base[k] ?? DEFAULTS[k] ?? 0) + add[k];
  }
  return out;
}

// ----------------------------------------------------------------- Director
export class Director {
  constructor({ renderer, envTex, W, H }) {
    this.renderer = renderer; this.envTex = envTex; this.W = W; this.H = H;
    this.camera = new THREE.PerspectiveCamera(40, W / H, 0.02, 200);
    this.scene = new THREE.Scene();
  }

  async init() {
    this.tl = await (await fetch('./timeline.json')).json();
    this.lips = await (await fetch('./lipsync.json')).json();
    this.IN = buildInterior(this.envTex);
    this.EX = buildExterior(this.envTex);
    this.ST = buildStudio(this.envTex);
    this.omar = buildOmar();
    this.lamp = buildLamp();
    // second (hero) lamp used on the studio podium so the held one keeps its rig
    this.hero = buildLamp();
    this.ST.scene.add(this.hero.root);
    this.solar = buildSolarPanel(); this.ST.scene.add(this.solar);
    this.phone = buildPhone(); this.ST.scene.add(this.phone.group);
    this.cableMat = new THREE.MeshStandardMaterial({ color: 0xe9e9ec, roughness: 0.45 });
    this.cables = new THREE.Group(); this.ST.scene.add(this.cables);
    this.plug = new THREE.Group();
    const plugBody = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.009, 0.014, 2, 0.003), new THREE.MeshStandardMaterial({ color: 0xf0f0f2, roughness: 0.35 }));
    plugBody.position.x = 0.015; this.plug.add(plugBody);
    const plugTip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.0028, 0.0085), new THREE.MeshStandardMaterial({ color: 0xc9c9c9, metalness: 1, roughness: 0.25 }));
    plugTip.position.x = -0.004; this.plug.add(plugTip);
    this.ST.scene.add(this.plug);
    // rain
    const rainG = new THREE.CylinderGeometry(0.0012, 0.0012, 0.09, 4);
    this.rain = new THREE.InstancedMesh(rainG, new THREE.MeshBasicMaterial({ color: 0xcfe3ff, transparent: true, opacity: 0.55 }), 500);
    this.rain.frustumCulled = false; this.ST.scene.add(this.rain);
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 0.0, transparent: true, opacity: 0.45, clearcoat: 1 }), 90);
    this.drops.frustumCulled = false; this.ST.scene.add(this.drops);
    // idea bulb
    this.bulb = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 18), new THREE.MeshStandardMaterial({ color: 0xfff6c8, emissive: 0xffc93a, emissiveIntensity: 1.1, transparent: true, opacity: 0.95 }));
    glass.scale.set(1, 1.1, 1); this.bulb.add(glass);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0xb0b4b8, metalness: 0.9, roughness: 0.3 })); neck.position.y = -0.1; this.bulb.add(neck);
    const bglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('255,220,120'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); bglow.scale.set(0.55, 0.55, 1); bglow.material.opacity = 0.55; this.bulb.add(bglow);
    this.bulbLight = new THREE.PointLight(0xffd070, 0, 3, 2); this.bulb.add(this.bulbLight);
    this.EX.scene.add(this.bulb);
    // durian carried by Omar in scene 6
    this.carryDurian = buildDurian(77, 1.0);
    // face light that follows Omar (keeps him readable in night shots)
    this.faceLight = new THREE.PointLight(0x9fb4ff, 0, 3.5, 2);
    this.faceLight2 = new THREE.PointLight(0xfff0dc, 0, 3, 2);
    this.lens = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('255,245,230'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    // fan blades motion blur disk
    this.state = {};
  }

  warmupTimes() { return [1, 12, 18.5, 30.5, 42.5, 45, 48, 52, 58, 59, 61, 63, 67, 75, 83]; }

  // --------------------------------------------------------------- speech
  speech(t) {
    for (const id in this.lips.lines) {
      const L = this.lips.lines[id];
      const lt = t - L.start;
      if (lt >= -0.05 && lt <= L.dur + 0.1) {
        const f = lt * this.lips.fps;
        const i = Math.floor(f), u = f - i;
        const e = L.env;
        const a = e[clamp(i, 0, e.length - 1)] || 0, b = e[clamp(i + 1, 0, e.length - 1)] || 0;
        const v = lt < 0 || lt > L.dur ? 0 : lerp(a, b, u);
        return { id, open: v, talking: true, lt };
      }
    }
    return { id: null, open: 0, talking: false, lt: 0 };
  }

  /** compose face: base expression + lip sync + blink */
  face(t, base = {}, opts = {}) {
    const sp = this.speech(t);
    const o = sp.open;
    const jitter = noise1(t * 9, 3) * 0.08 * o;
    const e = {
      ...base,
      open: clamp((base.open ?? 0) + o * (opts.talkGain ?? 0.95) + jitter, 0, 1.2),
      width: (base.width ?? 1) - o * 0.12 + noise1(t * 6, 5) * 0.06 * o,
      blink: Math.max(base.blink ?? 0, opts.noBlink ? 0 : blinkAt(t)),
    };
    this.omar.expr(e);
    return sp;
  }
  /** speech-driven head motion */
  talkHead(t, amt = 1) {
    const sp = this.speech(t);
    const o = sp.open;
    return { headX: (noise1(t * 2.2, 11) * 0.05 + o * 0.05) * amt, headY: noise1(t * 1.3, 12) * 0.06 * amt, headZ: noise1(t * 1.7, 13) * 0.04 * amt };
  }

  // --------------------------------------------------------------- arm IK
  /** solve a 2-bone arm so the wrist reaches `target` (world). pole: world dir the elbow points to */
  ik(side, target, pole) {
    const o = this.omar;
    const arm = side > 0 ? o.armL : o.armR;
    const parent = arm.shoulder.parent;
    parent.updateMatrixWorld(true);
    const inv = tmpM.copy(parent.matrixWorld).invert();
    const T = target.clone().applyMatrix4(inv);
    const S = arm.shoulder.position.clone();
    const P = pole.clone().transformDirection(inv).normalize();
    const l1 = 0.28, l2 = 0.25;
    const D = T.clone().sub(S); let d = D.length();
    d = clamp(d, 0.08, (l1 + l2) * 0.995);
    const dir = D.normalize();
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const A = Math.acos(cosA);
    const cosB = clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1);
    const bend = Math.PI - Math.acos(cosB);
    // bend plane
    let n = new THREE.Vector3().crossVectors(dir, P);
    if (n.lengthSq() < 1e-6) n.set(1, 0, 0);
    n.normalize();
    const pdir = new THREE.Vector3().crossVectors(n, dir).normalize(); // towards pole, perpendicular to dir
    const upper = dir.clone().multiplyScalar(Math.cos(A)).add(pdir.clone().multiplyScalar(Math.sin(A))).normalize();
    // shoulder basis: local -Y -> upper, local +Z -> direction the forearm bends to (towards target side)
    const Y = upper.clone().negate();
    const fdir = T.clone().sub(S.clone().add(upper.clone().multiplyScalar(l1))).normalize();
    let Z = fdir.clone().sub(upper.clone().multiplyScalar(fdir.dot(upper)));
    if (Z.lengthSq() < 1e-6) Z = pdir.clone().negate();
    Z.normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
    tmpM.makeBasis(X, Y, Z);
    arm.shoulder.quaternion.setFromRotationMatrix(tmpM);
    arm.elbow.rotation.set(-bend, 0, 0);
  }

  /** place lamp relative to Omar's root and grip it */
  holdLamp(mode, opts = {}) {
    const o = this.omar, L = this.lamp;
    if (L.root.parent !== o.root) o.root.add(L.root);
    L.root.position.copy(opts.pos || V(0, 1.12, 0.36));
    L.root.rotation.set(opts.rx || 0, opts.ry || 0, opts.rz || 0);
    L.body.rotation.set(opts.tilt || 0, 0, 0);
    L.root.scale.setScalar(1);
    o.root.updateMatrixWorld(true);
    const w = p => L.root.localToWorld(p.clone());
    const rootDir = d => d.clone().applyQuaternion(o.root.quaternion);
    if (mode === 'two') {
      this.ik(-1, w(V(-0.2, -0.06, 0.0)), rootDir(V(-1, -1, -0.6)));
      this.ik(1, w(V(0.2, -0.06, 0.0)), rootDir(V(1, -1, -0.6)));
      o.armL.pose({ curl: 0.75, thumb: 0.5 }); o.armR.pose({ curl: 0.75, thumb: 0.5 });
    } else if (mode === 'right') {
      this.ik(-1, w(V(-0.02, -0.17, 0.0)), rootDir(V(-1, -1.2, -0.4)));
      o.armR.pose({ curl: 0.9, thumb: 0.7 });
    }
  }

  // --------------------------------------------------------------- camera
  cam(pos, look, fov = 40, shake = 0.004, t = 0) {
    const c = this.camera;
    c.position.copy(pos);
    if (shake > 0) c.position.add(V(fbm1(t * 0.7, 1) * shake, fbm1(t * 0.6, 2) * shake, fbm1(t * 0.5, 3) * shake * 0.5));
    c.up.set(0, 1, 0);
    c.lookAt(look);
    if (shake > 0) c.rotateZ(fbm1(t * 0.4, 4) * shake * 0.6);
    c.fov = fov; c.updateProjectionMatrix();
  }
  camKeys(t, ks, shake = 0.004, ease = easeInOut) {
    const v = keys(t, ks, ease);
    this.cam(V(v[0], v[1], v[2]), V(v[3], v[4], v[5]), v[6], shake, t);
  }

  setScene(S) {
    this.scene = S.scene;
    if (this.omar.root.parent !== S.scene) S.scene.add(this.omar.root);
    if (this.faceLight.parent !== S.scene) { S.scene.add(this.faceLight); S.scene.add(this.faceLight2); }
  }

  resetProps() {
    const o = this.omar;
    o.root.visible = true;
    this.bulb.visible = false;
    if (this.carryDurian.parent) this.carryDurian.parent.remove(this.carryDurian);
    this.EX.fallenDurian.visible = true;
    this.faceLight.intensity = 0; this.faceLight2.intensity = 0;
    this.EX.bounce.intensity = 0;
    this.EX.carDoor.rotation.y = 0;
    if (this.lamp.root.parent) this.lamp.root.parent.remove(this.lamp.root);
    this.lamp.set({ level: 0, display: 0 });
    this.lamp.flapPivot.rotation.z = 0;
    this.hero.flapPivot.rotation.z = 0;
    o.root.rotation.set(0, 0, 0);
  }

  // --------------------------------------------------------------- update
  update(t) {
    this.resetProps();
    const post = { bloom: 0.55, bloomThreshold: 0.85, bloomRadius: 0.5, exposure: 1.0, vignette: 0.38, sat: 1.05, lift: [0, 0, 0], fade: 0 };
    let r;
    if (t < 9.6) r = this.scene1(t, post);
    else if (t < 17.6) r = this.scene2(t, post);
    else if (t < 27.2) r = this.scene3(t, post);
    else if (t < 40.2) r = this.scene4(t, post);
    else if (t < 65.6) r = this.scene5(t, post);
    else r = this.scene6(t, post);
    // ambient animation shared
    for (const f of this.EX.fireflies) {
      const b = f.userData.base, ph = f.userData.ph;
      f.position.set(b.x + Math.sin(t * 0.5 + ph) * 0.4, b.y + Math.sin(t * 0.8 + ph * 2) * 0.2, b.z + Math.cos(t * 0.4 + ph) * 0.4);
      const on = Math.max(0, Math.sin(t * 1.7 + ph * 3)); f.material.color.setRGB(0.85 * on + 0.05, 1 * on + 0.05, 0.45 * on + 0.02);
      f.visible = on > 0.05;
    }
    // transitions (quick dip at scene cuts)
    for (const c of [9.6, 17.6, 40.2]) post.fade = Math.max(post.fade, 1 - smooth(Math.abs(t - c) / 0.22));
    post.fade = Math.max(post.fade, smooth(prog(t, 85.1, 85.5)), 1 - smooth(prog(t, 0, 0.5)));
    // floodlight glare only when the lamp faces the camera
    for (const L of [this.lamp, this.hero]) {
      if (!L.root.parent || !L.glow.visible) continue;
      L.body.updateMatrixWorld(true);
      const p0 = L.body.localToWorld(V(0, 0.032, 0.05)), f = L.body.localToWorld(V(0, 0.032, 1.05)).sub(p0).normalize();
      const toCam = this.camera.position.clone().sub(p0).normalize();
      L.glow.material.opacity *= Math.pow(Math.max(0, f.dot(toCam)), 3);
    }
    this.post = post;
    return post;
  }

  // =============================================================== SCENE 1
  scene1(t, post) {
    const S = this.IN; this.setScene(S);
    const o = this.omar;
    S.fanBlades.rotation.y = t * 7.5;
    post.exposure = 1.05; post.lift = [0.01, 0.005, 0];
    o.root.position.set(0.2, 0, -0.66);
    // --- body
    const sit = { hipY: 0.53, hipZ: 0.0, spineX: -0.2, headX: -0.08, headZ: 0.05,
      legL: { hip: 1.45, knee: 1.5, out: 0.12 }, legR: { hip: 1.45, knee: 1.5, out: -0.12 },
      armL: { fwd: 0.3, out: 0.15, elbow: 1.2, curl: 0.5, wristX: 0.2 }, armR: { fwd: 0.15, out: 0.45, elbow: 0.9, curl: 0.4 } };
    const startle = { hipY: 0.57, spineX: 0.05, headX: -0.15, armL: { fwd: 0.6, out: 0.5, elbow: 0.6, curl: 0.0 }, armR: { fwd: 0.5, out: 0.7, elbow: 0.7, curl: 0.0 } };
    const look = { neckY: -0.35, headY: -0.75, headX: 0.05, spineY: -0.15 };
    const tell = { neckY: -0.12, headY: -0.15, spineX: 0.12, hipY: 0.53, armL: { fwd: 0.7, out: 0.25, elbow: 1.3, curl: 0.5, wristX: 0.3 }, armR: { fwd: 0.55, out: 0.3, elbow: 1.2, curl: 0.4, wristX: 0.3 } };
    const rub = { neckY: 0, headY: 0.05, spineX: 0.15, armL: { fwd: 0.75, out: 0.05, elbow: 1.7, curl: 0.4, twist: 0.4 }, armR: { fwd: 0.75, out: 0.05, elbow: 1.7, curl: 0.4, twist: 0.4 } };
    const stand = { hipY: 0.93, hipZ: 0.0, spineX: 0.05, legL: { hip: 0, knee: 0 }, legR: { hip: 0, knee: 0 }, armL: { fwd: 0.1, out: 0.12, elbow: 0.4, curl: 0.4 }, armR: { fwd: 0.1, out: 0.12, elbow: 0.4, curl: 0.4 } };
    let p = poseTrack(t, [
      [0, sit], [1.8, sit, easeOut],
      [1.95, merge(sit, startle), easeInOut], [2.15, merge(sit, startle, look)], [2.7, merge(sit, look, { armL: sit.armL, armR: { fwd: 0.2, out: 0.5, elbow: 0.8, curl: 0.3 } })],
      [3.4, merge(sit, look, { armL: sit.armL, armR: { fwd: 0.2, out: 0.5, elbow: 0.8, curl: 0.3 } })],
      [4.0, merge(sit, tell)], [6.2, merge(sit, tell)], [6.6, merge(sit, rub)], [7.9, merge(sit, rub)],
      [8.6, merge(stand, { spineX: 0.3, headX: -0.25 }), easeInOut], [9.0, stand],
    ]);
    // hand rub jitter on "Rezeki malam ni"
    if (t > 6.6 && t < 7.9) { const j = Math.sin(t * 24) * 0.08; p = addPose(p, { armL: { twist: j }, armR: { twist: -j } }); }
    // getting up: move forward a bit
    const rise = smooth(prog(t, 7.9, 8.8));
    p.hipZ = lerp(0, 0.18, rise);
    o.root.position.z = -0.66 + rise * 0.25;
    if (t > 8.95) { // turn and walk towards door (right wall)
      const u = prog(t, 8.95, 9.6);
      o.root.rotation.y = lerp(0, 1.35, smooth(u * 2));
      o.root.position.x = 0.2 + u * 0.7;
      p = merge(p, walkPose(u * 7, smooth(u * 3), 0.6));
    }
    p = addPose(p, this.talkHead(t, 0.8));
    o.pose(p);
    // --- face
    const relaxed = { smile: 0.35, lid: 0.55, browUp: 0, gazeX: 0, gazeY: 0.1 };
    const shocked = { smile: 0, open: 0.65, lid: -0.4, browUp: 1.2, gazeX: -0.4 };
    const curious = { smile: 0.1, lid: 0.0, browUp: 0.7, browL: 0.3, gazeX: -0.9, gazeY: 0.05 };
    const thinking = { smile: 0.3, lid: 0.1, browUp: 0.5, browR: 0.4, gazeX: 0.25, gazeY: 0.2 };
    const greedy = { smile: 1.0, lid: 0.2, squint: 0.4, browUp: 0.7, gazeX: 0.0 };
    const f = poseTrack(t, [[0, relaxed], [1.8, relaxed], [1.92, shocked], [2.4, shocked], [2.8, curious], [3.5, curious], [4.0, thinking], [6.2, thinking], [6.5, greedy], [8.0, greedy], [8.6, { ...greedy, smile: 1.1, lid: 0.0 }]]);
    if (t > 6.5 && t < 8) f.browUp += Math.max(0, Math.sin(t * 14)) * 0.35; // eyebrow wiggle
    this.face(t, f);
    // --- camera
    const shake = t > 1.8 && t < 2.4 ? 0.03 * (1 - prog(t, 1.8, 2.4)) : 0.0035;
    if (t < 2.75) {
      this.camKeys(t, [[0, -0.55, 1.3, 3.1, 0.15, 0.85, -0.5, 42], [2.75, -0.35, 1.22, 2.5, 0.15, 0.95, -0.5, 40]], shake);
    } else if (t < 3.9) { // reverse angle: from the window side, his face turned to us
      this.camKeys(t, [[2.75, -1.45, 1.25, 0.9, 0.12, 1.05, -0.55, 34], [3.9, -1.3, 1.22, 0.75, 0.14, 1.07, -0.55, 32]], 0.004);
    } else { // slow zoom to face
      const hx = o.head.getWorldPosition(tmpV).clone();
      this.camKeys(t, [[3.9, -0.1, 1.22, 1.6, 0.2, 0.98, -0.5, 36], [7.8, 0.05, 1.2, 0.45, hx.x, hx.y - 0.04, hx.z, 30], [8.8, 0.12, 1.6, 0.75, 0.32, 1.55, -0.4, 34], [9.6, 0.0, 1.62, 1.3, 1.2, 1.4, 0.4, 38]], 0.004);
    }
    return post;
  }

  // =============================================================== SCENE 2
  scene2(t, post) {
    const S = this.EX; this.setScene(S);
    const o = this.omar;
    post.exposure = 1.25; post.sat = 0.85; post.lift = [0.0, 0.006, 0.02]; post.vignette = 0.5;
    let pos, head;
    if (t < 11.0) { // down the stairs
      const u = prog(t, 9.6, 11.0);
      const z = lerp(-2.95, -1.35, u);
      const y = clamp((-1.55 - z) / 1.25, 0, 1) * 1.0;
      pos = V(-1.0, y, z); head = 0;
      o.root.position.copy(pos); o.root.rotation.y = head;
      const p = merge(walkPose(u * 8, 1, 0), { spineX: 0.12, headX: 0.15 });
      o.pose(p);
      this.face(t, { smile: 0.6, lid: 0.1, browUp: 0.4, gazeY: -0.3 });
    } else { // slow groping walk across the dark yard
      const u = prog(t, 11.0, 16.4);
      const path = new THREE.CatmullRomCurve3([V(-1.0, 0, -1.35), V(-0.6, 0, 0.0), V(0.1, 0, 1.2), V(0.9, 0, 2.5)]);
      const pu = smoother(u) * 0.92 + u * 0.08;
      pos = path.getPoint(pu); const tan = path.getTangent(pu);
      head = Math.atan2(tan.x, tan.z);
      const look = Math.sin(t * 1.6) * 0.6; // looks left & right
      o.root.position.copy(pos); o.root.rotation.y = head;
      const moving = 1 - smooth(prog(t, 15.6, 16.4));
      let p = walkPose(pu * 14, 0.55 * moving, 0);
      const grope = { spineX: 0.18, armL: { fwd: 1.0, out: 0.2, elbow: 0.35, curl: 0.05, thumb: 0.1 }, armR: { fwd: 0.85, out: 0.25, elbow: 0.45, curl: 0.05, thumb: 0.1 } };
      const pockets = { spineX: 0.1, armL: { fwd: -0.1, out: 0.25, elbow: 0.9, curl: 0.6, twist: -0.3 }, armR: { fwd: -0.1, out: 0.25, elbow: 0.9, curl: 0.6, twist: -0.3 } };
      const shrug = { spineX: 0.05, armL: { fwd: 0.45, out: 0.55, elbow: 1.4, curl: 0.1, wristZ: -0.6 }, armR: { fwd: 0.45, out: 0.55, elbow: 1.4, curl: 0.1, wristZ: -0.6 }, neckX: 0.0 };
      const slump = { spineX: 0.32, headX: 0.35, armL: { fwd: 0.05, out: 0.1, elbow: 0.15, curl: 0.3 }, armR: { fwd: 0.05, out: 0.1, elbow: 0.15, curl: 0.3 } };
      const up = poseTrack(t, [[11.0, grope], [12.5, grope], [12.9, pockets], [14.3, pockets], [14.7, shrug], [16.2, shrug], [16.7, slump]]);
      p = merge(p, up);
      p.neckY = look * (t < 14.6 ? 1 : 0.2); p.headY = look * 0.5 * (t < 14.6 ? 1 : 0.2);
      if (t > 14.6 && t < 16.3) { p.hipY = 0.93 + 0.0; p.chestUp = 1; p.armL.out += Math.sin(t * 2) * 0.03; }
      if (t > 12.9 && t < 14.3) { const pat = Math.abs(Math.sin(t * 10)) * 0.15; p.armL.elbow += pat; p.armR.elbow += pat; }
      p = addPose(p, this.talkHead(t, 0.6));
      o.pose(p);
      const scared = { smile: -0.1, frown: 0.5, lid: -0.15, browUp: 0.9, browIn: 0.3, gazeX: -look * 0.7 };
      const confused = { frown: 0.4, browUp: 0.3, browIn: 0.7, browL: 0.6, browR: -0.2, lid: 0.15, gazeX: 0.2, gazeY: 0.2 };
      const sad = { frown: 0.9, browUp: 0.6, browIn: 0.6, lid: 0.5, gazeY: -0.4 };
      this.face(t, poseTrack(t, [[11.0, scared], [12.6, scared], [13.0, confused], [16.3, confused], [16.8, sad]]));
    }
    // keep him readable in the dark with a soft moon-coloured fill near the camera
    this.faceLight.color.set(0x8ea6ff); this.faceLight.intensity = 1.1;
    // --- camera
    if (t < 11.0) {
      this.camKeys(t, [[9.6, 2.2, 0.55, 3.6, -0.9, 1.3, -2.0, 42], [11.0, 1.6, 0.8, 2.9, -0.9, 0.9, -1.2, 40]], 0.005);
    } else if (t < 13.0) { // tracking in front, walking towards camera
      const hp = o.root.position;
      const fwd = V(Math.sin(o.root.rotation.y), 0, Math.cos(o.root.rotation.y));
      this.cam(hp.clone().add(fwd.clone().multiplyScalar(2.3)).add(V(0.35, 1.45, 0)), hp.clone().add(V(0, 1.35, 0)), 38, 0.008, t);
    } else if (t < 15.9) { // medium close: confused
      const hp = o.root.position.clone();
      const fwd = V(Math.sin(o.root.rotation.y), 0, Math.cos(o.root.rotation.y));
      const side = V(fwd.z, 0, -fwd.x);
      const k = prog(t, 13.0, 15.9);
      this.cam(hp.clone().add(fwd.clone().multiplyScalar(lerp(1.5, 1.15, k))).add(side.multiplyScalar(-0.35)).add(V(0, 1.62, 0)), hp.clone().add(V(0, 1.58, 0)), 36, 0.006, t);
    } else { // wide: how dark the backyard is
      this.camKeys(t, [[15.9, -0.9, 1.75, -0.4, 2.4, 1.0, 6.2, 50], [17.6, -0.7, 1.7, -0.1, 2.4, 1.0, 6.2, 48]], 0.004);
    }
    this.faceLight.position.copy(this.camera.position).add(V(0.3, 0.4, 0));
    return post;
  }

  // =============================================================== SCENE 3
  scene3(t, post) {
    const S = this.EX; this.setScene(S);
    const o = this.omar;
    post.exposure = 1.25; post.sat = 0.9; post.lift = [0.0, 0.006, 0.02]; post.vignette = 0.45;
    const base = V(0.9, 0, 2.5);
    const carDir = Math.atan2(-4.4 - 0.9, 3.0 - 2.5); // heading towards the car
    let p;
    if (t < 25.9) {
      o.root.position.copy(base);
      const turnToCam = smooth(prog(t, 17.6, 18.0)) * 0.0;
      o.root.rotation.y = lerp(0.65, -0.35, smooth(prog(t, 17.6, 18.2))) + turnToCam;
      const stop = { spineX: 0.25, headX: 0.3, armL: { fwd: 0.05, out: 0.1, elbow: 0.15 }, armR: { fwd: 0.05, out: 0.1, elbow: 0.15 } };
      const idea = { spineX: -0.02, headX: -0.12, armL: { fwd: 0.1, out: 0.15, elbow: 0.3, curl: 0.5 }, armR: { fwd: 2.55, out: 0.25, elbow: 0.75, curl: 1.0, index: 0.0, thumb: 0.8, twist: 0.2 } };
      const explain = { spineX: 0.03, headX: -0.08, neckY: 0.1, armL: { fwd: 0.6, out: 0.35, elbow: 1.2, curl: 0.2, wristZ: -0.3 }, armR: { fwd: 0.7, out: 0.3, elbow: 1.3, curl: 0.25, wristZ: -0.4 } };
      const remember = { spineX: 0.0, headX: -0.2, neckY: 0.2, armL: { fwd: 0.4, out: 0.2, elbow: 1.9, curl: 0.6 }, armR: { fwd: 0.95, out: 0.05, elbow: 2.2, curl: 0.5, index: 0.2 } };
      const point = { spineX: 0.05, neckY: -0.55, headY: -0.3, spineY: -0.25, armL: { fwd: 0.1, out: 0.12, elbow: 0.3 }, armR: { fwd: 1.55, out: 1.05, elbow: 0.05, curl: 1.0, index: 0.0, thumb: 0.7 } };
      p = poseTrack(t, [[17.6, stop], [17.75, stop], [17.95, idea, backOut], [19.1, idea], [19.5, explain], [21.0, remember], [22.6, remember], [23.0, explain], [23.8, explain], [24.2, point], [25.6, point]]);
      if (t > 19.5 && t < 21.0) p = addPose(p, { armR: { elbow: Math.sin(t * 5) * 0.15 }, armL: { elbow: Math.sin(t * 5 + 1) * 0.12 } });
      p = addPose(p, this.talkHead(t, 0.8));
      o.pose(p);
    } else { // brisk walk to the car
      const u = prog(t, 25.9, 27.2);
      o.root.rotation.y = lerp(-0.35, carDir, smooth(prog(t, 25.6, 26.2)));
      const d = Math.max(0, u - 0.15) * 1.6;
      o.root.position.copy(base).add(V(Math.sin(carDir) * d, 0, Math.cos(carDir) * d));
      p = walkPose(d / 1.25 * Math.PI * 2, smooth(prog(t, 25.9, 26.2)), 1);
      o.pose(merge(p, { headX: -0.05 }));
    }
    const ideaFace = { smile: 0.85, open: 0.35, lid: -0.45, browUp: 1.3, gazeY: 0.45, gazeX: 0.1 };
    const happyTalk = { smile: 0.7, lid: 0.0, browUp: 0.6, gazeX: 0.05 };
    const rememberF = { smile: 0.5, lid: 0.25, browUp: 0.4, browL: 0.5, gazeX: 0.5, gazeY: 0.5 };
    const eager = { smile: 0.95, lid: -0.2, browUp: 0.9, gazeX: -0.7 };
    this.face(t, poseTrack(t, [[17.6, { frown: 0.6, browIn: 0.5, lid: 0.4, gazeY: -0.3 }], [17.8, { frown: 0.3, lid: 0.0, browUp: 0.5 }], [17.95, ideaFace, backOut], [19.0, ideaFace], [19.4, happyTalk], [20.8, rememberF], [22.6, rememberF], [23.0, happyTalk], [24.0, eager], [27.2, eager]]));
    // idea bulb
    const bu = prog(t, 17.95, 18.35);
    if (t > 17.95 && t < 21.4) {
      this.bulb.visible = true;
      const hp = o.head.getWorldPosition(new THREE.Vector3());
      const s = elasticOut(bu) * (1 - smooth(prog(t, 21.0, 21.4)));
      this.bulb.position.copy(hp).add(V(0.02, 0.34 + Math.sin(t * 3) * 0.015, 0));
      this.bulb.scale.setScalar(Math.max(0.001, s));
      this.bulb.rotation.z = Math.sin(t * 4) * 0.08;
      this.bulbLight.intensity = 1.0 * s * (0.9 + 0.1 * Math.sin(t * 30));
    }
    this.faceLight.color.set(0x8ea6ff); this.faceLight.intensity = 1.1;
    // camera
    if (t < 21.2) {
      this.camKeys(t, [[17.6, 0.3, 1.55, 4.1, 0.85, 1.55, 2.5, 34], [18.1, 0.35, 1.6, 3.95, 0.88, 1.68, 2.5, 33], [21.2, 0.42, 1.62, 3.75, 0.88, 1.66, 2.5, 30]], 0.004);
    } else if (t < 25.9) { // reverse over-the-shoulder towards the car when pointing
      this.camKeys(t, [[21.2, 0.25, 1.65, 3.65, 0.9, 1.6, 2.5, 32], [23.9, 0.3, 1.62, 3.6, 0.88, 1.6, 2.5, 31], [24.3, 1.6, 1.72, 3.25, -3.0, 1.1, 1.6, 44], [25.9, 1.55, 1.7, 3.2, -3.0, 1.1, 1.6, 44]], 0.005);
    } else {
      const hp = o.root.position.clone();
      this.cam(V(-2.6, 1.5, 4.6), hp.clone().add(V(0, 1.0, 0)), 44, 0.008, t);
    }
    this.faceLight.position.copy(this.camera.position).add(V(0.3, 0.4, 0));
    return post;
  }

  // =============================================================== SCENE 4
  scene4(t, post) {
    const S = this.EX; this.setScene(S);
    const o = this.omar, L = this.lamp;
    const lampOn = smooth(prog(t, 29.95, 30.35)) * (t < 30.35 ? (0.6 + 0.4 * Math.abs(Math.sin(t * 60))) : 1);
    post.exposure = lerp(1.25, 1.1, lampOn); post.sat = lerp(0.88, 1.05, lampOn); post.lift = [0, 0.006 * (1 - lampOn), 0.02 * (1 - lampOn)];
    post.bloom = 0.6 + lampOn * 0.25;
    S.bounce.intensity = lampOn * 0.55;
    const doorOpen = smooth(prog(t, 27.6, 28.2));
    S.carDoor.rotation.y = 1.15 * doorOpen;
    const stand = V(-4.55, 0, 2.95);
    let p;
    // where the lamp is: in the car (until 28.9), then in hands
    const inHands = t >= 28.9;
    if (t < 27.75) { // arrive
      const u = prog(t, 27.2, 27.75);
      o.root.position.copy(stand).add(V(1.2 * (1 - u), 0, 0.3 * (1 - u)));
      o.root.rotation.y = lerp(-1.4, Math.PI, smooth(prog(t, 27.4, 27.9)));
      p = merge(walkPose(u * 5, 1 - smooth(u), 0.8), { armR: { fwd: 0.6 * smooth(prog(t, 27.5, 27.75)), out: 0.2, elbow: 0.8 } });
      o.pose(p);
    } else if (t < 28.9) { // lean in and grab
      o.root.position.copy(stand); o.root.rotation.y = Math.PI - 0.15;
      const lean = smooth(prog(t, 27.9, 28.35)) * (1 - smooth(prog(t, 28.55, 28.9)));
      p = { spineX: 0.55 * lean, hipRx: 0.12 * lean, headX: 0.1, legL: { hip: 0.1 * lean, knee: 0.2 * lean }, legR: { hip: -0.05, knee: 0.1 * lean },
        armL: { fwd: 0.4 + 0.8 * lean, out: 0.2, elbow: 0.6 - 0.3 * lean, curl: 0.6 }, armR: { fwd: 0.4 + 0.9 * lean, out: 0.15, elbow: 0.5 - 0.2 * lean, curl: 0.6 } };
      o.pose(p);
      if (t > 28.5) { // lamp emerges from the car with his hands
        if (L.root.parent !== S.scene) S.scene.add(L.root);
        const k = smooth(prog(t, 28.5, 28.9));
        L.root.position.set(-4.5, lerp(0.85, 1.12, k), lerp(2.35, 2.62, k)); L.root.rotation.set(0, Math.PI, 0); L.body.rotation.set(0, 0, 0);
      } else if (L.root.parent) L.root.parent.remove(L.root);
    }
    if (inHands) {
      // turn round to face the yard and hold the lamp
      const turn = smooth(prog(t, 28.9, 29.5));
      o.root.position.copy(stand);
      o.root.rotation.y = lerp(Math.PI - 0.15, 0.55, smooth(prog(t, 28.9, 29.3)));
      let base = { spineX: 0.06, headX: 0.12, armL: { fwd: 0.3, out: 0.2, elbow: 1.0 }, armR: { fwd: 0.3, out: 0.2, elbow: 1.0 } };
      if (t > 31.6) base = { spineX: 0.02, headX: 0.0 };
      base = addPose(base, this.talkHead(t, 0.7));
      if (t > 29.5 && t < 30.0) base.headX = 0.25; // looks down at the switch
      if (t > 33.7 && t < 34.9) { base.neckY = Math.sin((t - 33.7) * 4) * 0.4; } // looks around amazed
      o.pose(merge(walkPose(turn * 3, (1 - Math.abs(turn - 0.5) * 2) * 0.4, 0), base));
      const aimUp = t > 31.0 && t < 35.4 ? 0.0 : 0.0;
      this.holdLamp('two', { pos: V(0, 1.1 - aimUp, 0.38), tilt: 0.05, ry: t > 31.0 && t < 35.3 ? -0.35 : 0 });
      // press switch with left thumb
      if (t > 29.6 && t < 30.1) o.armL.pose({ curl: 0.6, thumb: 0.1 });
      L.set({ level: lampOn, color: COLOR_TEMPS.white, pct: 98, display: smooth(prog(t, 29.95, 30.2)), spotScale: 1.0, glow: t > 35.4 ? 0.35 : 1 });
      this.faceLight2.color.set(0xfff3e4); this.faceLight2.intensity = lampOn * 0.9;
      o.head.getWorldPosition(tmpV); this.faceLight2.position.copy(tmpV).add(V(0, -0.2, 0.45).applyQuaternion(o.root.quaternion));
    } else {
      L.set({ level: 0, display: 0 });
    }
    const faceBase = poseTrack(t, [[27.2, { smile: 0.8, lid: -0.1, browUp: 0.7 }], [28.0, { smile: 0.5, lid: 0.2, browUp: 0.3, gazeY: -0.4 }], [29.3, { smile: 0.7, lid: 0.0, browUp: 0.6, gazeY: -0.35 }],
      [29.95, { smile: 0.2, open: 0.5, lid: -0.5, browUp: 1.2, gazeY: 0.0 }], [30.6, { smile: 1.0, lid: -0.2, browUp: 1.0 }], [31.6, { smile: 0.8, lid: 0.05, browUp: 0.6 }],
      [33.7, { smile: 0.9, lid: -0.3, browUp: 1.1, gazeX: 0.5 }], [34.9, { smile: 0.8, lid: 0.05, browUp: 0.7, browL: 0.4 }], [40.2, { smile: 0.85, lid: 0.05, browUp: 0.6 }]]);
    if (t > 33.7 && t < 34.9) faceBase.gazeX = Math.sin((t - 33.7) * 4) * 0.6;
    this.face(t, faceBase);
    this.faceLight.color.set(0x8ea6ff); this.faceLight.intensity = 1.0 * (1 - lampOn * 0.6);
    // --- camera
    if (t < 28.9) { // 3/4 from the rear of the car
      this.camKeys(t, [[27.2, -2.2, 1.6, 5.6, -4.6, 1.0, 2.4, 42], [28.9, -2.6, 1.5, 5.2, -4.6, 1.0, 2.5, 40]], 0.005);
    } else if (t < 30.0) { // closer on hands/lamp as he switches it on
      this.camKeys(t, [[28.9, -3.45, 1.6, 4.75, -4.5, 1.3, 2.95, 40], [30.0, -3.6, 1.5, 4.5, -4.5, 1.25, 3.0, 36]], 0.004);
    } else if (t < 31.0) { // over-shoulder: the yard floods with light
      this.camKeys(t, [[30.0, -5.6, 1.85, 1.75, -1.0, 0.5, 6.5, 50], [31.0, -5.4, 1.95, 1.95, -0.8, 0.6, 6.5, 50]], 0.006);
    } else if (t < 35.3) { // medium on Omar holding the lamp
      const hp = o.root.position;
      const fwd = V(Math.sin(o.root.rotation.y), 0, Math.cos(o.root.rotation.y));
      const side = V(fwd.z, 0, -fwd.x);
      const k = prog(t, 31.0, 35.3);
      this.cam(hp.clone().add(fwd.clone().multiplyScalar(lerp(2.1, 1.7, k))).add(side.multiplyScalar(0.75)).add(V(0, 1.45, 0)), hp.clone().add(V(0, 1.35, 0)), 38, 0.004, t);
    } else { // close-up of lamp & battery display
      L.root.updateMatrixWorld(true);
      const disp = L.body.localToWorld(V(0, -0.118, 0.03));
      const front = L.body.localToWorld(V(0, -0.05, 0.9)).sub(L.body.localToWorld(V(0, 0, 0))).normalize();
      const sideV = new THREE.Vector3().crossVectors(front, V(0, 1, 0)).normalize();
      const k = smooth(prog(t, 35.3, 39.9));
      const cp = disp.clone().add(front.clone().multiplyScalar(lerp(0.75, 0.42, k))).add(sideV.clone().multiplyScalar(lerp(0.32, 0.18, k))).add(V(0, lerp(0.06, 0.02, k), 0));
      this.cam(cp, disp.clone().add(V(0, 0.05 * (1 - k), 0)), 30, 0.002, t);
      L.set({ level: lampOn, color: COLOR_TEMPS.white, pct: 98, display: 1, glow: 0.25 });
      post.bloomThreshold = 0.9;
    }
    this.faceLight.position.copy(this.camera.position).add(V(0.3, 0.4, 0));
    return post;
  }

  // =============================================================== SCENE 5
  scene5(t, post) {
    // shot list (see timeline): Omar talk / studio solar / studio type-C / 4800mAh / power bank / Omar / modes / colours / display / IP65
    if (t < 41.9) return this.omarTalkShot(t, post, 40.2, 41.9, 'charge');
    if (t < 44.0) return this.studio(t, post, 'solar');
    if (t < 46.6) return this.studio(t, post, 'typec');
    if (t < 51.1) return this.studio(t, post, 'battery');
    if (t < 54.6) return this.studio(t, post, 'powerbank');
    if (t < 57.0) return this.omarTalkShot(t, post, 54.6, 57.0, 'notjust');
    if (t < 58.55) return this.studio(t, post, 'modes');
    if (t < 59.8) return this.studio(t, post, 'colors');
    if (t < 61.65) return this.studio(t, post, 'display');
    return this.studio(t, post, 'ip65');
  }

  omarTalkShot(t, post, t0, t1, kind) {
    const S = this.EX; this.setScene(S);
    const o = this.omar, L = this.lamp;
    post.exposure = 1.1; post.bloom = 0.8; S.bounce.intensity = 0.55;
    o.root.position.set(0.6, 0, 3.2); o.root.rotation.y = 2.75;
    let p = { spineX: 0.02, headX: 0.0 };
    if (kind === 'notjust') {
      p = merge(p, { spineX: -0.02, headZ: 0.08 });
    }
    p = addPose(p, this.talkHead(t, 1.0));
    o.pose(p);
    if (kind === 'charge') {
      this.holdLamp('two', { pos: V(0.0, 1.05, 0.36), tilt: 0.15, ry: -0.55 });
    } else {
      this.holdLamp('right', { pos: V(-0.16, 1.05, 0.36), ry: -0.6, tilt: 0.1 });
      // wagging finger "bukan sekadar lampu biasa"
      const wag = Math.sin(t * 12) * 0.25 * window01(t, 54.8, 56.8, 0.2);
      o.armL.shoulder.rotation.set(-0.95, 0, 0.3); o.armL.elbow.rotation.set(-1.75, 0, 0);
      o.armL.wrist.rotation.set(0, 0, wag);
      o.armL.pose({ curl: 1.0, index: 0.0, thumb: 0.8 });
    }
    L.set({ level: 1, color: COLOR_TEMPS.white, pct: 98, display: 1, glow: 0.4, spotScale: 0.8 });
    this.face(t, kind === 'charge' ? { smile: 0.8, lid: 0.0, browUp: 0.7 } : { smile: 0.9, lid: 0.1, squint: 0.2, browUp: 0.6, browL: 0.6 });
    this.faceLight2.color.set(0xfff3e4); this.faceLight2.intensity = 1.0;
    o.head.getWorldPosition(tmpV); this.faceLight2.position.copy(tmpV).add(V(0.0, -0.2, 0.5).applyQuaternion(o.root.quaternion));
    this.faceLight.color.set(0x8ea6ff); this.faceLight.intensity = 0.6;
    const hp = o.root.position;
    const k = prog(t, t0, t1);
    const fwd = V(Math.sin(o.root.rotation.y), 0, Math.cos(o.root.rotation.y)); const side = V(fwd.z, 0, -fwd.x);
    const camPos = hp.clone().add(fwd.clone().multiplyScalar(lerp(1.55, 1.35, k))).add(side.clone().multiplyScalar(kind === 'charge' ? -0.5 : 0.5)).add(V(0, 1.42, 0));
    this.cam(camPos, hp.clone().add(V(0, 1.38, 0)), 36, 0.004, t);
    this.faceLight.position.copy(this.camera.position).add(V(0.3, 0.4, 0));
    return post;
  }

  studio(t, post, shot) {
    const S = this.ST; this.setScene(S);
    this.omar.root.visible = false;
    const H = this.hero;
    post.exposure = 0.95; post.bloom = 0.32; post.bloomThreshold = 0.92; post.bloomRadius = 0.3; post.vignette = 0.45; post.sat = 1.1;
    // reset studio props
    this.solar.visible = false; this.phone.group.visible = false; this.plug.visible = false; this.rain.visible = false; this.drops.visible = false;
    for (const c of [...this.cables.children]) { this.cables.remove(c); c.geometry.dispose(); }
    for (const b of S.bokeh) { const ph = b.userData.ph; b.position.copy(b.userData.base).add(V(Math.sin(t * 0.3 + ph) * 0.2, Math.sin(t * 0.25 + ph * 2) * 0.15, 0)); }
    H.root.position.set(0, 0.305, 0); H.root.rotation.set(0, 0, 0); H.body.rotation.set(0, 0, 0);
    let level = 0, color = COLOR_TEMPS.white, pct = 98, charging = false;
    S.key.intensity = 30; S.rimL.intensity = 40; S.rimR.intensity = 30;
    S.ringMat.color.set(0xffb02e);
    const cable = (a, b, sag, rad = 0.0035) => { const m = new THREE.Mesh(cableGeometry(a, b, sag, rad), this.cableMat); m.castShadow = true; this.cables.add(m); return m; };
    if (shot === 'solar') {
      const k = prog(t, 41.9, 44.0);
      this.solar.visible = true; this.solar.position.set(0.52, 0.3, -0.25); this.solar.rotation.set(-0.55, -0.6, 0);
      H.root.position.set(-0.12, 0.305, 0.05); H.root.rotation.y = 0.35;
      H.root.updateMatrixWorld(true);
      const port = H.body.localToWorld(V(0.153, 0.087, 0));
      H.flapPivot.rotation.z = 1.3;
      cable(V(0.45, 0.14, -0.15), port, 0.12);
      pct = Math.round(lerp(62, 98, smooth(k))); charging = true; level = 0.0;
      // warm "sun" key light
      S.key.color.set(0xffd28a); S.key.intensity = 45;
      this.camKeys(t, [[41.9, 0.95, 0.75, 1.35, 0.15, 0.3, -0.05, 34], [44.0, 0.55, 0.55, 1.15, 0.12, 0.3, -0.05, 32]], 0.002);
    } else if (shot === 'typec') {
      const k = prog(t, 44.0, 46.6);
      H.root.rotation.y = -0.75;
      H.root.updateMatrixWorld(true);
      H.flapPivot.rotation.z = 1.3;
      const port = H.body.localToWorld(V(0.152, 0.087, 0));
      const out = H.body.localToWorld(V(1, 0, 0)).sub(H.body.localToWorld(V(0, 0, 0))).normalize();
      const fwd = H.body.localToWorld(V(0, 0, 1)).sub(H.body.localToWorld(V(0, 0, 0))).normalize();
      const ins = smooth(prog(t, 44.15, 44.6));
      this.plug.visible = true;
      this.plug.position.copy(port).add(out.clone().multiplyScalar(lerp(0.07, 0.004, ins)));
      this.plug.quaternion.setFromUnitVectors(V(1, 0, 0), out);
      const tail = this.plug.position.clone().add(out.clone().multiplyScalar(0.03));
      cable(tail, tail.clone().add(out.clone().multiplyScalar(0.4)).add(V(0, -0.22, 0.05)), 0.05);
      charging = ins > 0.99; pct = charging ? Math.round(lerp(71, 74, prog(t, 44.6, 46.6))) : 71; level = 0;
      const camP = port.clone().add(out.clone().multiplyScalar(lerp(0.36, 0.26, smooth(k)))).add(fwd.clone().multiplyScalar(0.3)).add(V(0, 0.1, 0));
      this.cam(camP, port.clone().add(fwd.clone().multiplyScalar(0.05)).add(V(0, 0.01, 0)), 30, 0.001, t);
      S.key.position.set(1.0, 1.4, 0.6);
    } else if (shot === 'battery') {
      const k = prog(t, 46.6, 51.1);
      H.root.rotation.y = lerp(-0.6, 0.6, smooth(k));
      level = 0.35;
      this.camKeys(t, [[46.6, 0.0, 0.55, 1.6, 0, 0.32, 0, 30], [51.1, 0.0, 0.42, 1.25, 0, 0.32, 0, 30]], 0.002);
      S.ringMat.color.setHSL(0.1 + 0.05 * Math.sin(t * 2), 1, 0.55);
    } else if (shot === 'powerbank') {
      const k = prog(t, 51.1, 54.6);
      H.root.position.set(-0.1, 0.305, 0); H.root.rotation.y = 0.3;
      H.root.updateMatrixWorld(true);
      H.flapPivot.rotation.z = 1.3;
      this.phone.group.visible = true;
      this.phone.group.position.set(0.28, 0.085, 0.18); this.phone.group.rotation.set(-Math.PI / 2, 0, 0.5);
      const plugIn = smooth(prog(t, 52.3, 52.6));
      const port = H.body.localToWorld(V(0.153, 0.067, 0));
      const out = H.body.localToWorld(V(1, 0, 0)).sub(H.body.localToWorld(V(0, 0, 0))).normalize();
      const pEnd = port.clone().add(out.clone().multiplyScalar(lerp(0.05, 0.004, plugIn)));
      this.plug.visible = true; this.plug.position.copy(pEnd); this.plug.quaternion.setFromUnitVectors(V(1, 0, 0), out);
      const phoneBottom = this.phone.group.localToWorld(V(0, -0.08, 0));
      cable(pEnd.clone().add(out.clone().multiplyScalar(0.03)), phoneBottom, 0.08);
      const ppct = t < 52.6 ? 21 : lerp(21, 64, smooth(prog(t, 52.6, 54.6)));
      const g = this.phone.canvas.getContext('2d');
      drawPhone(g, 360, 760, ppct, t); this.phone.tex.needsUpdate = true;
      S.key.intensity = 22;
      level = 0; pct = Math.round(98 - (ppct - 21) * 0.1);
      this.camKeys(t, [[51.1, 0.2, 0.95, 1.2, 0.1, 0.17, 0.1, 40], [54.6, 0.18, 0.82, 1.05, 0.1, 0.16, 0.1, 38]], 0.002);
    } else if (shot === 'modes') {
      const steps = [57.0, 57.4, 57.75, 58.1, 58.45];
      let m = 0; for (let i = 1; i < steps.length; i++) if (t >= steps[i]) m = i;
      const lv = [1, 1, 0.55, 0.22, 1][m];
      level = lv;
      if (m === 4) level = (Math.floor(t * 8) % 2) ? 1 : 0.05; // flashing / SOS mode
      this.state.mode = m;
      this.camKeys(t, [[57.0, 0.0, 0.45, 1.55, 0, 0.36, 0, 34], [58.55, 0.0, 0.42, 1.35, 0, 0.36, 0, 34]], 0.002);
      S.key.intensity = 8; S.rimL.intensity = 20; S.rimR.intensity = 15;
    } else if (shot === 'colors') {
      const cs = [COLOR_TEMPS.warm, COLOR_TEMPS.neutral, COLOR_TEMPS.white];
      let i = 0; if (t >= 59.2) i = 1; if (t >= 59.7) i = 2;
      if (t < 58.7) i = 2;
      color = cs[i]; level = 1;
      this.state.colorIdx = t < 58.7 ? -1 : i;
      H.root.rotation.y = 0.35;
      this.camKeys(t, [[58.55, 0.7, 0.55, 1.4, 0.0, 0.33, 0, 34], [59.8, 0.55, 0.5, 1.25, 0.0, 0.33, 0, 34]], 0.002);
      S.key.intensity = 8; S.rimL.intensity = 20;
      S.ringMat.color.copy(color);
    } else if (shot === 'display') {
      const k = prog(t, 59.8, 61.65);
      pct = 98; level = 0.4;
      H.root.updateMatrixWorld(true);
      const d = H.body.localToWorld(V(0, -0.118, 0.03));
      this.cam(d.clone().add(V(lerp(0.12, 0.05, k), lerp(0.05, 0.02, k), lerp(0.3, 0.2, smooth(k)))), d, 30, 0.001, t);
    } else if (shot === 'ip65') {
      const k = prog(t, 61.65, 65.6);
      level = 1; H.root.rotation.y = -0.3;
      this.rain.visible = true; this.drops.visible = true;
      const r = rng(5); const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, 0, 0.05)), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
      for (let i = 0; i < 500; i++) {
        const x = (r() - 0.5) * 1.6, z = (r() - 0.5) * 1.4 + 0.1, sp = 3.2 + r() * 1.5, off = r() * 3;
        const y = 1.6 - ((t * sp + off) % 1.7);
        p.set(x + (1.6 - y) * 0.06, y, z); m.compose(p, q, sc); this.rain.setMatrixAt(i, m);
      }
      this.rain.instanceMatrix.needsUpdate = true;
      H.root.updateMatrixWorld(true);
      const r2 = rng(8);
      for (let i = 0; i < 90; i++) {
        let lp;
        if (i < 50) lp = V((r2() - 0.5) * 0.27, 0.157, (r2() - 0.5) * 0.04);           // top edge
        else lp = V((r2() - 0.5) * 0.25, (r2() - 0.5) * 0.28 - 0.0, 0.031);            // front glass
        const grow = smooth(prog(t, 61.8 + r2() * 1.5, 62.4 + r2() * 1.5));
        const s = (0.003 + r2() * 0.004) * grow;
        const slide = i >= 50 ? (t * 0.02 * r2()) % 0.1 : 0;
        lp.y -= slide;
        const wp = H.body.localToWorld(lp);
        m.compose(wp, new THREE.Quaternion(), new THREE.Vector3(s, s * (i >= 50 ? 1.3 : 0.7), s)); this.drops.setMatrixAt(i, m);
      }
      this.drops.instanceMatrix.needsUpdate = true;
      this.camKeys(t, [[61.65, -0.55, 0.62, 1.15, 0.0, 0.32, 0, 34], [65.6, -0.35, 0.5, 0.95, 0.0, 0.32, 0, 32]], 0.002);
      S.rimL.intensity = 70; S.key.intensity = 15;
      post.exposure = 0.95;
    }
    H.set({ level, color, pct, display: 1, charging, glow: 0.12, spotScale: 0.02 });
    return post;
  }

  // =============================================================== SCENE 6
  scene6(t, post) {
    if (t >= 82.0) return this.endShot(t, post);
    const S = this.EX; this.setScene(S);
    const o = this.omar, L = this.lamp;
    post.exposure = 1.1; post.bloom = 0.8; S.bounce.intensity = 0.6;
    const durianPos = S.fallenDurian.position;
    const pickStand = V(2.45, 0, 5.15);
    let p;
    if (t < 68.6) { // walk to the tree, lamp held forward
      const u = prog(t, 65.6, 68.6);
      const start = V(0.2, 0, 2.6);
      const pos = start.clone().lerp(pickStand, smoother(u) * 0.85 + u * 0.15);
      o.root.position.copy(pos); o.root.rotation.y = Math.atan2(pickStand.x - start.x, pickStand.z - start.z);
      p = walkPose(pos.distanceTo(start) / 1.25 * Math.PI * 2, 1 - smooth(prog(t, 68.2, 68.6)), 0);
      p = merge(p, { spineX: 0.08, headX: 0.15, neckY: Math.sin(t * 1.4) * 0.25 });
      o.pose(p);
      this.holdLamp('right', { pos: V(-0.36, 1.15, 0.62), tilt: 0.08, ry: 0.15 });
      this.face(t, { smile: 0.4, lid: 0.0, browUp: 0.5, gazeX: Math.sin(t * 1.4) * 0.5, gazeY: -0.3 });
    } else if (t < 72.6) { // spot, crouch, pick up, hold up
      o.root.position.copy(pickStand); o.root.rotation.y = Math.atan2(durianPos.x - pickStand.x, durianPos.z - pickStand.z);
      const crouch = smooth(prog(t, 68.8, 69.3)) * (1 - smooth(prog(t, 69.9, 70.5)));
      const lift = smooth(prog(t, 70.4, 71.0));
      p = { hipY: 0.93 - crouch * 0.38, hipZ: -crouch * 0.1, spineX: 0.1 + crouch * 0.55, headX: 0.25 - lift * 0.35,
        legL: { hip: crouch * 1.2, knee: crouch * 1.9, ankle: -crouch * 0.6 }, legR: { hip: crouch * 0.7, knee: crouch * 1.5, ankle: -crouch * 0.4 },
        armL: { fwd: lerp(0.2, 0.9, crouch) + lift * 0.45, out: 0.25 + lift * 0.15, elbow: lerp(0.4, 0.2, crouch) + lift * 1.25, curl: 0.9, thumb: 0.8 } };
      p = addPose(p, this.talkHead(t, 0.8));
      o.pose(p);
      this.holdLamp('right', { pos: V(-0.3, 1.1 - crouch * 0.35 - lift * 0.12, 0.45), tilt: 0.2 + crouch * 0.2, ry: 0.15 + lift * 0.3 });
      // durian: on ground until grabbed at 69.25, then in left hand
      if (t > 69.25) {
        S.fallenDurian.visible = false;
        if (this.carryDurian.parent !== o.armL.socket) o.armL.socket.add(this.carryDurian);
        this.carryDurian.position.set(0.11, -0.06, 0.0); this.carryDurian.rotation.set(0, 0, 0.3);
      }
      const wince = window01(t, 69.25, 69.75, 0.08); // ouch, thorny!
      const f = poseTrack(t, [[68.6, { smile: 0.2, lid: -0.4, browUp: 1.2, open: 0.4, gazeY: -0.6 }], [69.0, { smile: 0.9, lid: 0.0, browUp: 0.8, gazeY: -0.6 }], [69.25, { smile: 0.9, gazeY: -0.6 }], [70.3, { smile: 1.0, lid: 0.0, browUp: 0.9, gazeY: 0.2 }], [72.6, { smile: 1.0, lid: 0.05, browUp: 0.7, gazeY: 0.3 }]]);
      if (wince > 0) Object.assign(f, { smile: -0.3 * wince + f.smile * (1 - wince), squint: wince, lid: lerp(f.lid ?? 0.2, 0.9, wince), browIn: wince, frown: wince * 0.6 });
      this.face(t, f);
    } else { // promo to camera
      o.root.position.copy(pickStand); o.root.rotation.y = lerp(Math.atan2(durianPos.x - pickStand.x, durianPos.z - pickStand.z), -2.55, smooth(prog(t, 72.6, 73.2)));
      p = { spineX: 0.0, armL: { fwd: 0.35, out: 0.35, elbow: 1.2, curl: 0.9, thumb: 0.8 } };
      p = addPose(p, this.talkHead(t, 1.0));
      o.pose(p);
      const raise = smooth(prog(t, 73.0, 73.8));
      this.holdLamp('right', { pos: V(lerp(-0.2, -0.24, raise), lerp(1.12, 1.27, raise), lerp(0.42, 0.5, raise)), tilt: lerp(0.2, 0.3, raise), ry: lerp(0.15, -0.35, raise) });
      if (this.carryDurian.parent !== o.armL.socket) o.armL.socket.add(this.carryDurian);
      this.carryDurian.position.set(0.11, -0.06, 0.0);
      S.fallenDurian.visible = false;
      const f = poseTrack(t, [[72.6, { smile: 1.0, lid: 0.0, browUp: 0.8 }], [75.2, { smile: 0.9, lid: 0.05, browUp: 0.9, browL: 0.4 }], [78.4, { smile: 1.0, squint: 0.3, browUp: 0.7 }], [80.4, { smile: 0.95, lid: -0.1, browUp: 1.0 }]]);
      if (t > 78.4 && t < 80.1) f.browUp += Math.max(0, Math.sin(t * 12)) * 0.4;
      this.face(t, f);
      // wink at the end
      if (t > 81.5) { const w = window01(t, 81.5, 81.95, 0.1); o.face.eyes[1].lidU.rotation.x = lerp(o.face.eyes[1].lidU.rotation.x, 1.5, w); }
    }
    L.set({ level: 1, color: COLOR_TEMPS.white, pct: 97, display: 1, glow: t > 73 ? 0.35 : 0.6 });
    this.faceLight2.color.set(0xfff3e4); this.faceLight2.intensity = 1.0;
    o.head.getWorldPosition(tmpV); this.faceLight2.position.copy(tmpV).add(V(0.0, -0.25, 0.45).applyQuaternion(o.root.quaternion));
    this.faceLight.color.set(0x8ea6ff); this.faceLight.intensity = 0.5;
    // --- camera
    if (t < 68.6) {
      const hp = o.root.position.clone();
      this.cam(hp.clone().add(V(-1.6, 1.55, -1.3)), hp.clone().add(V(0.9, 0.7, 1.4)), 46, 0.008, t);
    } else if (t < 69.1) { // low reveal of the durian in the beam
      this.camKeys(t, [[68.6, 1.55, 0.45, 6.55, 2.7, 0.25, 5.75, 40], [69.1, 1.6, 0.47, 6.5, 2.7, 0.26, 5.75, 39]], 0.004);
    } else if (t < 70.4) { // side view: he crouches and grabs it
      this.camKeys(t, [[69.1, 4.05, 0.75, 5.35, 2.55, 0.55, 5.45, 44], [70.4, 3.95, 0.9, 5.3, 2.5, 0.85, 5.35, 46]], 0.004);
    } else if (t < 72.6) { // hero low angle holding durian
      const hp = o.root.position.clone();
      const h = o.root.rotation.y, fw = V(Math.sin(h), 0, Math.cos(h)), lf = V(Math.cos(h), 0, -Math.sin(h));
      const c0 = hp.clone().add(fw.clone().multiplyScalar(1.7)).add(lf.clone().multiplyScalar(0.55)), c1 = hp.clone().add(fw.clone().multiplyScalar(1.45)).add(lf.clone().multiplyScalar(0.45));
      const l0 = hp.clone().add(lf.clone().multiplyScalar(0.12));
      this.camKeys(t, [[70.4, c0.x, 1.0, c0.z, l0.x, 1.42, l0.z, 42], [72.6, c1.x, 1.05, c1.z, l0.x, 1.45, l0.z, 40]], 0.004);
    } else { // promo: facing camera
      const hp = o.root.position.clone();
      const fwd = V(Math.sin(-2.55), 0, Math.cos(-2.55)); const side = V(fwd.z, 0, -fwd.x);
      const k = smooth(prog(t, 73.0, 82.0));
      const cp = hp.clone().add(fwd.clone().multiplyScalar(lerp(1.9, 1.35, k))).add(side.clone().multiplyScalar(lerp(-0.25, -0.1, k))).add(V(0, 1.45, 0));
      this.cam(cp, hp.clone().add(V(0, 1.4, 0)).add(fwd.clone().multiplyScalar(0.1)), 36, 0.004, t);
    }
    this.faceLight.position.copy(this.camera.position).add(V(0.3, 0.4, 0));
    return post;
  }

  endShot(t, post) {
    const S = this.ST; this.setScene(S);
    this.omar.root.visible = false;
    for (const c of [...this.cables.children]) { this.cables.remove(c); c.geometry.dispose(); }
    this.solar.visible = false; this.phone.group.visible = false; this.plug.visible = false; this.rain.visible = false; this.drops.visible = false;
    const H = this.hero;
    H.root.position.set(0, 0.305, 0); H.root.rotation.set(0, Math.sin(t * 0.5) * 0.15, 0); H.body.rotation.set(-0.05, 0, 0);
    H.set({ level: 1, color: COLOR_TEMPS.white, pct: 98, display: 1, glow: 0.18, spotScale: 0.02 });
    S.key.intensity = 18; S.rimL.intensity = 45; S.rimR.intensity = 35;
    S.ringMat.color.set(0xffb02e);
    for (const b of S.bokeh) { const ph = b.userData.ph; b.position.copy(b.userData.base).add(V(Math.sin(t * 0.3 + ph) * 0.2, Math.sin(t * 0.25 + ph * 2) * 0.15, 0)); }
    post.bloom = 0.45; post.bloomThreshold = 0.9; post.bloomRadius = 0.35; post.vignette = 0.5; post.exposure = 0.95;
    this.camKeys(t, [[82.0, 0.0, 0.55, 2.3, 0, 0.36, 0, 34], [85.5, 0.0, 0.5, 1.95, 0, 0.36, 0, 34]], 0.0015);
    return post;
  }

  overlay(ctx, t, W, H) { drawOverlay(ctx, t, W, H, this); }
}
