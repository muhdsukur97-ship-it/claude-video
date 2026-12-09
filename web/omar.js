// Omar: stylised-realistic 3D Malay man (~30), short messy black hair,
// dark-blue T-shirt, long trousers, average build. Fully procedural rig so the
// same model (identity) is reused unchanged in every scene.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, lerp, clamp } from './util.js';

const SKIN = 0x9a6343;
function mats() {
  return {
    skin: new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.58, sheen: 0.5, sheenColor: new THREE.Color(0.9, 0.45, 0.35), sheenRoughness: 0.6, clearcoat: 0.08 }),
    ear: new THREE.MeshStandardMaterial({ color: 0xa36a48, roughness: 0.6, emissive: 0x2a1208, emissiveIntensity: 0.6 }),
    skinDark: new THREE.MeshStandardMaterial({ color: 0x8a5638, roughness: 0.65 }),
    shirt: new THREE.MeshStandardMaterial({ color: 0x1c2c58, roughness: 0.92 }),
    shirtTrim: new THREE.MeshStandardMaterial({ color: 0x16234a, roughness: 0.95 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x6e6250, roughness: 0.9 }),
    hair: new THREE.MeshPhysicalMaterial({ color: 0x0b0908, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(0.16, 0.14, 0.13), sheenRoughness: 0.5 }),
    eyeWhite: new THREE.MeshPhysicalMaterial({ color: 0xd9d2c6, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
    iris: new THREE.MeshPhysicalMaterial({ color: 0x2e1a0e, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.2 }),
    pupil: new THREE.MeshBasicMaterial({ color: 0x050302 }),
    spec: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    brow: new THREE.MeshStandardMaterial({ color: 0x0d0a08, roughness: 0.8 }),
    lip: new THREE.MeshStandardMaterial({ color: 0x8a5040, roughness: 0.45 }),
    mouth: new THREE.MeshBasicMaterial({ color: 0x2a0c0a, side: THREE.DoubleSide }),
    teeth: new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.3, side: THREE.DoubleSide }),
    tongue: new THREE.MeshStandardMaterial({ color: 0xa8484a, roughness: 0.5, side: THREE.DoubleSide }),
    sole: new THREE.MeshStandardMaterial({ color: 0x1f2633, roughness: 0.8 }),
    strap: new THREE.MeshStandardMaterial({ color: 0x2b55a5, roughness: 0.6 }),
  };
}

const capsule = (r, l, m) => { const g = new THREE.CapsuleGeometry(r, l, 6, 16); return new THREE.Mesh(g, m); };
function taper(r0, r1, l, m, seg = 20) { const g = new THREE.CylinderGeometry(r1, r0, l, seg, 1); g.translate(0, -l / 2, 0); return new THREE.Mesh(g, m); }

function buildHand(side, M) {
  // side: +1 left hand (+x), -1 right hand (-x). Hand hangs along -y, palm faces -side*x (towards body)
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.085, 0.075, 3, 0.013), M.skin);
  palm.position.y = -0.045; hand.add(palm);
  const fingers = [];
  const fl = [0.07, 0.078, 0.074, 0.06];
  for (let i = 0; i < 4; i++) {
    const knuckle = new THREE.Group();
    knuckle.position.set(0, -0.085, 0.028 - i * 0.0185);
    const seg1 = new THREE.Group(); knuckle.add(seg1);
    const p1 = capsule(0.0085, fl[i] * 0.5, M.skin); p1.position.y = -fl[i] * 0.27; seg1.add(p1);
    const seg2 = new THREE.Group(); seg2.position.y = -fl[i] * 0.52; seg1.add(seg2);
    const p2 = capsule(0.0078, fl[i] * 0.4, M.skin); p2.position.y = -fl[i] * 0.22; seg2.add(p2);
    hand.add(knuckle);
    fingers.push({ knuckle, seg1, seg2 });
  }
  const thumbBase = new THREE.Group(); thumbBase.position.set(-side * 0.012, -0.03, 0.035);
  const thumb1 = new THREE.Group(); thumbBase.add(thumb1);
  const t1 = capsule(0.0105, 0.035, M.skin); t1.position.y = -0.025; thumb1.add(t1);
  const thumb2 = new THREE.Group(); thumb2.position.y = -0.05; thumb1.add(thumb2);
  const t2 = capsule(0.0095, 0.022, M.skin); t2.position.y = -0.016; thumb2.add(t2);
  hand.add(thumbBase);
  const socket = new THREE.Object3D(); socket.position.set(-side * 0.03, -0.07, 0.0); hand.add(socket);
  // curl: fingers bend towards palm side (-side*x) => rotate about z
  function pose({ curl = 0.25, index = null, thumb = 0.3, spread = 0 }) {
    fingers.forEach((f, i) => {
      const c = i === 0 && index !== null ? index : curl;
      f.seg1.rotation.z = -side * c * 1.4; f.seg2.rotation.z = -side * c * 1.5;
      f.knuckle.rotation.x = (i - 1.5) * spread * 0.12;
    });
    thumbBase.rotation.set(0.6, 0, -side * (0.35 + thumb * 0.5));
    thumb1.rotation.z = -side * thumb * 0.6; thumb2.rotation.z = -side * thumb * 0.8;
  }
  pose({});
  return { hand, socket, pose };
}

function buildArm(side, M) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.205, 0.425, -0.005);
  const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 14), M.shirt); deltoid.scale.set(1, 0.9, 0.95); shoulder.add(deltoid);
  const upper = taper(0.052, 0.044, 0.28, M.skin); shoulder.add(upper);
  const sleeve = taper(0.07, 0.066, 0.15, M.shirt); sleeve.position.y = 0.01; shoulder.add(sleeve);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.006, 8, 24), M.shirtTrim); hem.rotation.x = Math.PI / 2; hem.position.y = -0.138; shoulder.add(hem);
  const elbow = new THREE.Group(); elbow.position.y = -0.28; shoulder.add(elbow);
  const ej = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 12), M.skin); elbow.add(ej);
  const fore = taper(0.043, 0.032, 0.25, M.skin); elbow.add(fore);
  const wrist = new THREE.Group(); wrist.position.y = -0.25; elbow.add(wrist);
  const h = buildHand(side, M); wrist.add(h.hand);
  return { shoulder, elbow, wrist, ...h };
}

function buildLeg(side, M) {
  const hip = new THREE.Group(); hip.position.set(side * 0.095, -0.02, 0);
  const thigh = taper(0.088, 0.066, 0.45, M.pants); hip.add(thigh);
  const knee = new THREE.Group(); knee.position.y = -0.45; hip.add(knee);
  const kj = new THREE.Mesh(new THREE.SphereGeometry(0.066, 16, 12), M.pants); knee.add(kj);
  const shin = taper(0.064, 0.056, 0.4, M.pants); knee.add(shin);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 20), M.pants); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.4; knee.add(cuff);
  const ankle = new THREE.Group(); ankle.position.y = -0.425; knee.add(ankle);
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.038, 0.05, 14), M.skin); a.position.y = 0.012; ankle.add(a);
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), M.skin); foot.scale.set(0.95, 0.55, 2.1); foot.position.set(0, -0.022, 0.055); ankle.add(foot);
  const sole = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.018, 0.27, 2, 0.008), M.sole); sole.position.set(0, -0.043, 0.055); ankle.add(sole);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 16, Math.PI), M.strap); strap.position.set(0, -0.035, 0.09); strap.scale.set(1.1, 0.7, 1); ankle.add(strap);
  return { hip, knee, ankle };
}

function buildHair(M) {
  const r = rng(1977);
  const geos = [];
  // scalp cap following the head shape, hairline above forehead
  const cap = new THREE.SphereGeometry(1, 48, 32, 0, Math.PI * 2, 0, 1.3);
  cap.rotateX(-0.42);
  const pos = cap.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    pos.setXYZ(i, x * 0.128, y * 0.146 + 0.006, z * 0.134 - 0.004);
  }
  cap.computeVertexNormals();
  geos.push(cap);
  for (const s of [-1, 1]) { // sideburns
    void s; // (no sideburns: they read as dark marks at this scale)
  }
  // short tousled clumps lying along the scalp, a few lifted (slightly messy)
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 1300; i++) {
    const th = Math.acos(1 - r() * 0.74);          // polar angle from top
    const ph = r() * Math.PI * 2;
    const dir = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
    dir.applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.42);
    const p = new THREE.Vector3(dir.x * 0.13, dir.y * 0.148 + 0.006, dir.z * 0.136 - 0.004);
    const n = dir.clone().normalize();
    // comb direction: forward & down from crown, with randomness
    let comb = new THREE.Vector3(0, -0.15, 1).add(new THREE.Vector3((r() - 0.5) * 1.6, (r() - 0.5) * 0.8, (r() - 0.5) * 1.2));
    comb.sub(n.clone().multiplyScalar(comb.dot(n))).normalize();
    const lift = (r() < 0.12 ? 0.45 + r() * 0.45 : 0.05 + r() * 0.2);
    const axis = comb.clone().multiplyScalar(Math.cos(lift)).add(n.clone().multiplyScalar(Math.sin(lift))).normalize();
    const L = 0.013 + r() * 0.016;
    const g = new THREE.SphereGeometry(1, 8, 6);
    g.scale(0.0048 + r() * 0.003, L, 0.0028 + r() * 0.0015);
    g.translate(0, L * 0.6, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(up, axis);
    g.applyQuaternion(q);
    g.translate(p.x, p.y, p.z);
    geos.push(g);
  }
  const merged = mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g));
  return new THREE.Mesh(merged, M.hair);
}

const gauss = (a, b) => Math.exp(-(a * a + b * b));
const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
/** single smooth sculpted head mesh */
function buildHeadGeometry() {
  const g = new THREE.SphereGeometry(1, 128, 96);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i), v = pos.getY(i), w = pos.getZ(i);
    let x = u * 0.118, y = v * 0.136, z = w * 0.124;
    const front = sstep(0.0, 0.5, w);
    const au = Math.abs(u);
    // jaw narrowing and chin
    const low = sstep(-0.05, -0.95, v);
    x *= 1 - 0.2 * low;
    z *= 1 - 0.08 * low * (w < 0 ? 1 : 0);
    // back of skull fuller
    z -= 0.012 * Math.max(0, -w) * Math.max(0, v + 0.3);
    // face features (pushed along +z, only on the front)
    let dz = 0;
    dz += 0.034 * gauss(u / 0.085, (v + 0.17) / 0.085);            // nose tip
    dz += 0.018 * gauss(u / 0.055, (v - 0.0) / 0.15);              // nose bridge
    dz += 0.011 * gauss((au - 0.1) / 0.05, (v + 0.2) / 0.05);       // nostril wings
    dz -= 0.014 * gauss((au - 0.38) / 0.13, (v - 0.15) / 0.1);      // eye sockets
    dz += 0.008 * gauss((au - 0.36) / 0.22, (v - 0.33) / 0.07);     // brow ridge
    dz += 0.012 * gauss(u / 0.33, (v + 0.47) / 0.17);              // muzzle
    dz += 0.012 * gauss(u / 0.2, (v + 0.82) / 0.12);               // chin
    dz -= 0.004 * gauss(u / 0.03, (v + 0.33) / 0.04);              // philtrum groove
    z += dz * front;
    // cheekbones (radial)
    const cb = 0.07 * gauss((au - 0.55) / 0.18, (v + 0.05) / 0.15) * front;
    x *= 1 + cb; z *= 1 + cb * 0.5;
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function buildFace(head, M, skull) {
  const face = {};
  const rc = new THREE.Raycaster();
  const probe = new THREE.Mesh(skull.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); probe.updateMatrixWorld(true);
  const surf = (x, y) => { rc.set(new THREE.Vector3(x, y, 0.5), new THREE.Vector3(0, 0, -1)); const h = rc.intersectObject(probe)[0]; return h ? h.point.z : 0.1; };
  face.surf = surf;
  face.eyes = [];
  for (const s of [-1, 1]) {
    const ex = s * 0.044, ey = 0.02;
    const socket = new THREE.Group(); socket.position.set(ex, ey, surf(ex, ey) - 0.009); head.add(socket);
    const ball = new THREE.Group(); socket.add(ball);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.0245, 28, 20), M.eyeWhite); ball.add(white);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 24, 16), M.iris); iris.scale.set(1, 1, 0.45); iris.position.z = 0.0203; ball.add(iris);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 16, 12), M.pupil); pupil.scale.set(1, 1, 0.4); pupil.position.z = 0.0248; ball.add(pupil);
    const spec = new THREE.Mesh(new THREE.SphereGeometry(0.0017, 8, 6), M.spec); spec.position.set(0.0055, 0.0065, 0.0258); socket.add(spec);
    const lidU = new THREE.Mesh(new THREE.SphereGeometry(0.0262, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.skin);
    socket.add(lidU);
    const lidL = new THREE.Mesh(new THREE.SphereGeometry(0.0258, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.skin);
    lidL.rotation.x = Math.PI; socket.add(lidL);
    // lash line
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.0263, 0.0016, 6, 24, Math.PI), M.brow);
    lash.rotation.set(0, 0, 0); lidU.add(lash); lash.rotation.x = Math.PI / 2; lash.rotation.z = Math.PI;
    // brow
    const bx = s * 0.047, by = 0.064;
    const browG = new THREE.Group(); browG.position.set(bx, by, surf(bx, by) + 0.001); head.add(browG);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-s * 0.026, -0.003, -0.002), new THREE.Vector3(-s * 0.008, 0.004, 0.003), new THREE.Vector3(s * 0.012, 0.004, 0.001), new THREE.Vector3(s * 0.028, -0.004, -0.008)]);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0055, 8), M.brow); brow.scale.set(1, 1.3, 1);
    browG.add(brow);
    face.eyes.push({ s, socket, ball, lidU, lidL, browG, spec });
  }
  for (const s of [-1, 1]) {
    const nos = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 6), M.pupil); nos.position.set(s * 0.0095, -0.034, surf(s * 0.0095, -0.034) - 0.003); nos.scale.set(1.4, 0.6, 1); head.add(nos);
    const ear = new THREE.Group(); ear.position.set(s * 0.116, 0.002, -0.008); ear.rotation.y = s * 0.75; head.add(ear);
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.034, 20, 14), M.ear); e1.scale.set(0.42, 1, 0.62); ear.add(e1);
    const e2 = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0045, 8, 16, 4.2), M.ear); e2.rotation.set(0, s * Math.PI / 2, 1.2); e2.position.set(s * 0.008, 0.002, 0.0); e2.scale.set(1, 1.35, 1); ear.add(e2);
  }
  face.cheekL = new THREE.Object3D(); face.cheekR = new THREE.Object3D();
  const mouth = new THREE.Group(); mouth.position.set(0, -0.07, surf(0, -0.07) - 0.002); head.add(mouth);
  face.mouth = mouth;
  face.mouthMeshes = [];
  return face;
}

function curvePts(fn, n = 24) { const pts = []; for (let i = 0; i <= n; i++) { const u = -1 + 2 * i / n; pts.push(fn(u)); } return pts; }
function wrap(p) { return new THREE.Vector3(p.x, p.y, -p.x * p.x * 7.5); }

export function buildOmar() {
  const M = mats();
  const root = new THREE.Group(); root.name = 'omar';
  const hips = new THREE.Group(); hips.position.y = 0.93; root.add(hips);
  // pelvis / pants top
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.175, 28, 18), M.pants); pelvis.scale.set(0.98, 0.62, 0.72); pelvis.position.y = -0.04; hips.add(pelvis);
  const spine = new THREE.Group(); hips.add(spine);
  const prof = [[0.0, -0.13], [0.172, -0.125], [0.18, -0.04], [0.178, 0.02], [0.176, 0.12], [0.178, 0.22], [0.188, 0.32], [0.192, 0.39], [0.17, 0.45], [0.11, 0.495], [0.06, 0.51], [0.0, 0.512]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const torsoG = new THREE.LatheGeometry(prof, 40); torsoG.scale(1, 1, 0.7);
  const torso = new THREE.Mesh(torsoG, M.shirt); spine.add(torso);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 16), M.shirt); belly.scale.set(1.0, 1.0, 0.7); belly.position.set(0, 0.06, 0.02); spine.add(belly);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.007, 8, 40), M.shirtTrim); hem.scale.set(1.0, 0.71, 1); hem.rotation.x = Math.PI / 2; hem.position.y = -0.122; spine.add(hem);
  const chest = new THREE.Group(); chest.position.y = 0.0; spine.add(chest);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 10, 32), M.shirtTrim); collar.rotation.x = Math.PI / 2 - 0.25; collar.position.set(0, 0.5, 0.008); chest.add(collar);
  const neck = new THREE.Group(); neck.position.set(0, 0.5, 0.0); chest.add(neck);
  const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.12, 20), M.skin); neckM.position.y = 0.04; neck.add(neckM);
  const headPivot = new THREE.Group(); headPivot.position.y = 0.09; neck.add(headPivot);
  const head = new THREE.Group(); head.position.set(0, 0.125, 0.01); headPivot.add(head);
  const skull = new THREE.Mesh(buildHeadGeometry(), M.skin); head.add(skull);
  head.updateMatrixWorld(true);
  const hair = buildHair(M); head.add(hair);
  const face = buildFace(head, M, skull);

  const armL = buildArm(1, M), armR = buildArm(-1, M);
  chest.add(armL.shoulder, armR.shoulder);
  const legL = buildLeg(1, M), legR = buildLeg(-1, M);
  hips.add(legL.hip, legR.hip);

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // eye spec dots should not cast shadow
  face.eyes.forEach(e => { e.spec.castShadow = false; });

  // --------- mouth builder ----------
  function buildMouth({ open = 0, smile = 0, width = 1, frown = 0 }) {
    for (const m of face.mouthMeshes) { face.mouth.remove(m); m.geometry.dispose(); }
    face.mouthMeshes = [];
    const hw = 0.028 * width * (1 + smile * 0.18 - open * 0.12);
    const corner = smile * 0.011 - frown * 0.01;
    const op = open * 0.034;
    const up = u => new THREE.Vector2(u * hw, corner * u * u + (1 - u * u) * (0.0035 + op * 0.12));
    const lo = u => new THREE.Vector2(u * hw, corner * u * u - (1 - u * u) * (0.0012 + op) - smile * 0.006 * (1 - u * u) * (open > 0.05 ? 1 : 0.3));
    const U = curvePts(up), L = curvePts(lo);
    const add = (geo, mat, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.z = z; face.mouth.add(m); face.mouthMeshes.push(m); };
    const shapeMesh = (top, bot, zoff) => {
      // triangle strip between two polylines, wrapped to face curvature
      const pos = [];
      for (let i = 0; i < top.length - 1; i++) {
        const a = wrap(top[i]), b = wrap(top[i + 1]), c = wrap(bot[i]), d = wrap(bot[i + 1]);
        pos.push(a.x, a.y, a.z + zoff, c.x, c.y, c.z + zoff, b.x, b.y, b.z + zoff, b.x, b.y, b.z + zoff, c.x, c.y, c.z + zoff, d.x, d.y, d.z + zoff);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    };
    if (open > 0.02 || smile > 0.3) {
      add(shapeMesh(U, L, -0.002), M.mouth);
      const T = U.map((p, i) => new THREE.Vector2(p.x, Math.max(L[i].y, p.y - 0.008 - smile * 0.003)));
      add(shapeMesh(U, T, -0.001), M.teeth);
      if (open > 0.25) {
        const TL = L.map(p => new THREE.Vector2(p.x * 0.7, p.y + 0.004));
        const TT = L.map((p, i) => new THREE.Vector2(p.x * 0.7, Math.min(U[i].y - 0.01, p.y + 0.012)));
        add(shapeMesh(TT, TL, -0.0015), M.tongue);
      }
    }
    const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(wrap)), 24, r, 8, false);
    add(tube(U, 0.0036), M.lip, 0.0);
    add(tube(L, 0.0046), M.lip, 0.0);
  }

  // --------- pose API ----------
  const state = {};
  function setArm(arm, side, { fwd = 0, out = 0.08, twist = 0, elbow = 0.15, wristX = 0, wristZ = 0, curl = 0.3, index = null, thumb = 0.3 } = {}) {
    arm.shoulder.rotation.set(-fwd, side * twist, side * out);
    arm.elbow.rotation.set(-elbow, 0, 0);
    arm.wrist.rotation.set(wristX, 0, side * wristZ);
    arm.pose({ curl, index, thumb });
  }
  function setLeg(leg, { hip = 0, knee = 0, ankle = 0, out = 0 } = {}) {
    leg.hip.rotation.set(-hip, 0, out);
    leg.knee.rotation.set(knee, 0, 0);
    leg.ankle.rotation.set(ankle, 0, 0);
  }

  const api = {
    root, hips, spine, chest, neck, headPivot, head, face, armL, armR, legL, legR, materials: M,
    /** full pose set; every field optional */
    pose(p = {}) {
      hips.position.y = p.hipY ?? 0.93;
      hips.position.z = p.hipZ ?? 0;
      hips.rotation.set(p.hipRx ?? 0, p.hipRy ?? 0, p.hipRz ?? 0);
      spine.rotation.set(p.spineX ?? 0.02, p.spineY ?? 0, p.spineZ ?? 0);
      neck.rotation.set(p.neckX ?? 0, p.neckY ?? 0, p.neckZ ?? 0);
      headPivot.rotation.set(p.headX ?? 0, p.headY ?? 0, p.headZ ?? 0);
      setArm(armL, 1, p.armL); setArm(armR, -1, p.armR);
      setLeg(legL, p.legL); setLeg(legR, p.legR);
    },
    /** facial expression */
    expr({ open = 0, smile = 0, width = 1, frown = 0, browUp = 0, browIn = 0, browL = 0, browR = 0, lid = 0.25, squint = 0, gazeX = 0, gazeY = 0, blink = 0 } = {}) {
      buildMouth({ open, smile, width, frown });
      for (const e of face.eyes) {
        // gaze
        e.ball.rotation.set(-gazeY * 0.45, gazeX * 0.55, 0);
        // upper lid: angle where -0.75 = wide open, 1.55 = closed
        const lidOpen = clamp(lid, -0.5, 1);
        const upper = lerp(-0.62, -0.05, clamp(1 - lidOpen)) ;
        const a = lerp(lerp(-0.2, -0.85, clamp(lidOpen * 1.0 + 0.25)), 1.58, clamp(blink));
        e.lidU.rotation.set(a + squint * 0.35, 0, 0);
        e.lidL.rotation.set(Math.PI + lerp(0.25, 0.55, clamp(squint + smile * 0.35)), 0, 0);
        // brows
        const bu = browUp + (e.s > 0 ? browL : browR);
        e.browG.position.y = 0.062 + bu * 0.012 - browIn * 0.004;
        e.browG.rotation.set(0, 0, e.s * (browIn * 0.32 - browUp * 0.08));
        void upper;
      }
      face.cheekL.position.y = face.cheekR.position.y = -0.035 + smile * 0.008;
      face.cheekL.scale.setScalar(1 + smile * 0.12); face.cheekR.scale.setScalar(1 + smile * 0.12);
    },
  };
  api.pose({}); api.expr({});
  return api;
}

/** procedural walk cycle pose contribution. phase in radians, amt 0..1, speed 1 normal / 1.6 brisk */
export function walkPose(phase, amt = 1, brisk = 0) {
  const s = Math.sin(phase), c = Math.cos(phase);
  const sw = (0.42 + brisk * 0.12) * amt;
  const kneeL = (0.12 + Math.max(0, Math.sin(phase + 1.3)) * (0.8 + brisk * 0.2)) * amt;
  const kneeR = (0.12 + Math.max(0, Math.sin(phase + Math.PI + 1.3)) * (0.8 + brisk * 0.2)) * amt;
  return {
    hipY: 0.93 - Math.abs(c) * 0.0 + (Math.abs(s) * 0.022 - 0.012) * amt,
    hipRy: s * 0.07 * amt,
    hipRz: c * 0.025 * amt,
    spineX: 0.05 + brisk * 0.08,
    spineY: -s * 0.09 * amt,
    legL: { hip: s * sw, knee: kneeL, ankle: -Math.max(0, -s) * 0.25 * amt + 0.1 * amt * Math.max(0, s) },
    legR: { hip: -s * sw, knee: kneeR, ankle: -Math.max(0, s) * 0.25 * amt + 0.1 * amt * Math.max(0, -s) },
    armL: { fwd: -s * (0.38 + brisk * 0.2) * amt, out: 0.1, elbow: 0.25 + brisk * 0.5 + Math.max(0, -s) * 0.25 * amt, curl: 0.45 },
    armR: { fwd: s * (0.38 + brisk * 0.2) * amt, out: 0.1, elbow: 0.25 + brisk * 0.5 + Math.max(0, s) * 0.25 * amt, curl: 0.45 },
  };
}
