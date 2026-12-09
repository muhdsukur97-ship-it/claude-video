import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, canvasTex } from './util.js';
import * as TX from './textures.js';

const shadowAll = (o, cast = true, recv = true) => o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } });
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

// ------------------------------------------------------------------ props
export function buildDurian(seed = 1, scale = 1) {
  const r = rng(seed);
  const geos = [];
  const core = new THREE.SphereGeometry(0.12, 24, 18); core.scale(1, 1.18, 1); geos.push(core);
  const N = 170;
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + 0.5) / N, rad = Math.sqrt(1 - y * y), th = i * 2.39996;
    const dir = new THREE.Vector3(Math.cos(th) * rad, y, Math.sin(th) * rad);
    const h = 0.028 + r() * 0.01;
    const c = new THREE.ConeGeometry(0.014, h, 5); c.translate(0, h / 2, 0);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    c.translate(dir.x * 0.115, dir.y * 0.135, dir.z * 0.115);
    geos.push(c.toNonIndexed());
  }
  const g = mergeGeometries(geos.map(x => x.index ? x.toNonIndexed() : x));
  const mat = new THREE.MeshStandardMaterial({ color: 0x7d8a33, roughness: 0.75, flatShading: true });
  const m = new THREE.Mesh(g, mat);
  const grp = new THREE.Group(); grp.add(m);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.09, 8), new THREE.MeshStandardMaterial({ color: 0x5b4a2c, roughness: 0.8 }));
  stem.position.y = 0.17; grp.add(stem);
  grp.scale.setScalar(scale);
  shadowAll(grp);
  return grp;
}

function leafGeometry(len = 0.22, wid = 0.075) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(wid * 0.9, len * 0.2, wid * 0.7, len * 0.75, 0, len);
  s.bezierCurveTo(-wid * 0.7, len * 0.75, -wid * 0.9, len * 0.2, 0, 0);
  const g = new THREE.ShapeGeometry(s, 4);
  // slight fold along midrib
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.35);
  g.computeVertexNormals();
  return g;
}

export function buildDurianTree(seed = 5) {
  const r = rng(seed);
  const tree = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ map: TX.barkTex(), roughness: 0.95, color: 0xb0a090 });
  bark.map.repeat.set(2, 3);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.34, 7.5, 18, 6), bark);
  trunk.position.y = 3.75; tree.add(trunk);
  // root flares
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + r();
    const rt = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 6), bark);
    rt.position.set(Math.cos(a) * 0.35, 0.18, Math.sin(a) * 0.35); rt.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
    tree.add(rt);
  }
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d4a1e, roughness: 0.55, side: THREE.DoubleSide });
  const leafG = leafGeometry();
  const clusterCenters = [];
  const branches = [];
  for (let i = 0; i < 9; i++) {
    const h = 3.0 + i * 0.45 + r() * 0.3;
    const a = i * 2.4 + r() * 0.6;
    const len = 2.2 - i * 0.12 + r() * 0.5;
    const dir = new THREE.Vector3(Math.cos(a), 0.35 + r() * 0.25, Math.sin(a)).normalize();
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.09, len, 8), bark);
    br.position.set(0, h, 0).add(dir.clone().multiplyScalar(len / 2));
    br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    tree.add(br);
    const tip = new THREE.Vector3(0, h, 0).add(dir.clone().multiplyScalar(len));
    branches.push({ base: new THREE.Vector3(0, h, 0), tip, dir });
    clusterCenters.push(tip.clone().add(new THREE.Vector3(0, 0.35, 0)));
    clusterCenters.push(new THREE.Vector3(0, h, 0).add(dir.clone().multiplyScalar(len * 0.55)).add(new THREE.Vector3(0, 0.45, 0)));
  }
  clusterCenters.push(new THREE.Vector3(0, 8.0, 0), new THREE.Vector3(0.6, 7.4, 0.4), new THREE.Vector3(-0.6, 7.2, -0.4));
  // dark inner volumes
  const blobMat = new THREE.MeshStandardMaterial({ color: 0x1c3313, roughness: 0.9 });
  for (const c of clusterCenters) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75 + r() * 0.35, 1), blobMat);
    b.position.copy(c); b.scale.set(1.2, 0.75, 1.2); tree.add(b);
  }
  // leaves
  const N = 5200;
  const leaves = new THREE.InstancedMesh(leafG, leafMat, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const c = clusterCenters[i % clusterCenters.length];
    const u = r() * 2 - 1, th = r() * 6.283, rad = Math.sqrt(1 - u * u);
    const R = (0.75 + r() * 0.45);
    p.set(c.x + Math.cos(th) * rad * R * 1.35, c.y + u * R * 0.8, c.z + Math.sin(th) * rad * R * 1.35);
    e.set(r() * 6.28, r() * 6.28, r() * 6.28); q.setFromEuler(e);
    const s = 0.8 + r() * 0.6; sc.set(s, s, s);
    m4.compose(p, q, sc); leaves.setMatrixAt(i, m4);
    const v = 0.7 + r() * 0.5;
    col.setRGB(0.18 * v, 0.3 * v, 0.12 * v); if (r() < 0.12) col.setRGB(0.42 * v, 0.33 * v, 0.14 * v);
    leaves.setColorAt(i, col);
  }
  leaves.instanceColor.needsUpdate = true;
  tree.add(leaves);
  // hanging durians
  const hanging = [];
  for (let i = 0; i < 7; i++) {
    const b = branches[i % branches.length];
    const t = 0.45 + r() * 0.45;
    const pt = b.base.clone().lerp(b.tip, t);
    const d = buildDurian(100 + i, 0.95);
    d.position.copy(pt).add(new THREE.Vector3(0, -0.28, 0));
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5), bark);
    string.position.copy(pt).add(new THREE.Vector3(0, -0.1, 0));
    tree.add(d, string); hanging.push(d);
  }
  shadowAll(tree);
  return tree;
}

function bananaLeafTex() {
  return canvasTex(256, 1024, (g, w, h) => {
    const r = rng(9);
    g.clearRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, '#3c6b23'); grd.addColorStop(0.5, '#5e8f31'); grd.addColorStop(1, '#3c6b23');
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(w / 2, 0);
    g.bezierCurveTo(w * 1.05, h * 0.1, w * 1.02, h * 0.85, w / 2, h);
    g.bezierCurveTo(-w * 0.02, h * 0.85, -w * 0.05, h * 0.1, w / 2, 0); g.fill();
    g.strokeStyle = 'rgba(30,50,15,0.35)'; g.lineWidth = 1;
    for (let y = 10; y < h; y += 7) { g.beginPath(); g.moveTo(w / 2, y); g.lineTo(0, y + 30); g.moveTo(w / 2, y); g.lineTo(w, y + 30); g.stroke(); }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) { const y = r() * h; const side = r() < 0.5; g.fillRect(side ? 0 : w * 0.55, y, w * 0.45, 2 + r() * 3); }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#b7c98a'; g.fillRect(w / 2 - 3, 0, 6, h);
  }, { clamp: true });
}
export function buildBanana(seed = 2) {
  const r = rng(seed);
  const g = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5d6e34, roughness: 0.8 });
  const h = 2.2 + r() * 0.6;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, h, 12), stemMat); stem.position.y = h / 2; g.add(stem);
  const tex = bananaLeafTex();
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
  for (let i = 0; i < 7; i++) {
    const L = 1.6 + r() * 0.6;
    const geo = new THREE.PlaneGeometry(0.55, L, 4, 16); geo.translate(0, L / 2, 0);
    const p = geo.attributes.position;
    const droop = 0.6 + r() * 0.5;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k), x = p.getX(k);
      const t = y / L;
      p.setXYZ(k, x, y * Math.cos(t * droop * 1.6) * 0.9, y * Math.sin(t * droop * 1.6) * 0.9 + Math.abs(x) * 0.25);
    }
    geo.computeVertexNormals();
    const leaf = new THREE.Mesh(geo, mat);
    leaf.position.y = h - 0.1; leaf.rotation.y = i * 2.2 + r(); leaf.rotation.x = 0.25;
    g.add(leaf);
  }
  shadowAll(g);
  return g;
}

function frondTex() {
  return canvasTex(128, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#3d5e22'; g.lineWidth = 3;
    for (let y = 20; y < h; y += 10) {
      const L = (w / 2) * Math.sin(y / h * Math.PI) * 0.95;
      g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 - L, y + 40); g.moveTo(w / 2, y); g.lineTo(w / 2 + L, y + 40); g.stroke();
    }
    g.fillStyle = '#6b5a33'; g.fillRect(w / 2 - 2, 0, 4, h);
  }, { clamp: true });
}
export function buildCoconut(seed = 3, height = 9) {
  const r = rng(seed);
  const g = new THREE.Group();
  const lean = new THREE.Vector3((r() - 0.5) * 1.5, 0, (r() - 0.5) * 1.5);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean.x * 0.3, height * 0.4, lean.z * 0.3), new THREE.Vector3(lean.x, height, lean.z)]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0x5c5046, roughness: 0.95 }));
  g.add(trunk);
  const mat = new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 });
  const top = new THREE.Vector3(lean.x, height, lean.z);
  for (let i = 0; i < 11; i++) {
    const L = 3.2 + r();
    const geo = new THREE.PlaneGeometry(0.9, L, 2, 12); geo.translate(0, L / 2, 0);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), t = y / L; p.setXYZ(k, p.getX(k), y * Math.cos(t * 2.0) * 0.8, y * Math.sin(t * 2.0) * 0.8); }
    geo.computeVertexNormals();
    const f = new THREE.Mesh(geo, mat); f.position.copy(top); f.rotation.order = 'YXZ'; f.rotation.y = i / 11 * Math.PI * 2 + r() * 0.3; f.rotation.x = 0.6 + r() * 0.3;
    g.add(f);
  }
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0x4f5a22 })); c.position.copy(top).add(new THREE.Vector3(Math.cos(i * 1.6) * 0.2, -0.25, Math.sin(i * 1.6) * 0.2)); g.add(c); }
  shadowAll(g, true, false);
  return g;
}

export function buildCar() {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x8c1d1d, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0e14, metalness: 0.2, roughness: 0.05, clearcoat: 1 });
  const blackTrim = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.6 });
  // side profile along x (length 4.0), y up; extrude along z (width 1.66)
  const s = new THREE.Shape();
  s.moveTo(-2.0, 0.32); s.lineTo(-2.02, 0.62); s.quadraticCurveTo(-2.0, 0.82, -1.7, 0.86); s.lineTo(-0.95, 0.92);
  s.lineTo(1.75, 0.9); s.quadraticCurveTo(2.02, 0.86, 2.02, 0.62); s.lineTo(2.0, 0.32); s.closePath();
  const bodyG = new THREE.ExtrudeGeometry(s, { depth: 1.62, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4, curveSegments: 12 });
  bodyG.translate(0, 0, -0.81);
  const body = new THREE.Mesh(bodyG, paint); car.add(body);
  const cab = new THREE.Shape();
  cab.moveTo(-1.62, 0.9); cab.quadraticCurveTo(-1.35, 1.36, -0.85, 1.38); cab.lineTo(0.55, 1.38); cab.quadraticCurveTo(0.9, 1.36, 1.35, 0.9); cab.closePath();
  const cabG = new THREE.ExtrudeGeometry(cab, { depth: 1.38, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3 });
  cabG.translate(0, 0, -0.69);
  const cabM = new THREE.Mesh(cabG, glass); car.add(cabM);
  // roof + pillars in paint
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.05, 1.4, 2, 0.02), paint); roof.position.set(-0.15, 1.41, 0); car.add(roof);
  for (const x of [-0.25, 0.55]) for (const z of [-0.72, 0.72]) { const pl = box(0.07, 0.5, 0.03, paint, x, 1.15, z); car.add(pl); }
  // wheels
  const tire = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.9, roughness: 0.25 });
  for (const x of [-1.3, 1.3]) for (const z of [-0.82, 0.82]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 28), tire); w.rotation.x = Math.PI / 2; w.position.set(x, 0.31, z); car.add(w);
    const rm = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.225, 10), rim); rm.rotation.x = Math.PI / 2; rm.position.set(x, 0.31, z); car.add(rm);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 8, 20, Math.PI), blackTrim); arch.position.set(x, 0.33, z > 0 ? 0.86 : -0.86); car.add(arch);
  }
  // lights
  const hl = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, emissive: 0x111111, roughness: 0.1, metalness: 0.5 });
  const tl = new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0x200000, roughness: 0.2 });
  for (const z of [-0.6, 0.6]) { car.add(box(0.06, 0.12, 0.35, hl, 2.05, 0.72, z)); car.add(box(0.06, 0.14, 0.3, tl, -2.05, 0.72, z)); }
  car.add(box(0.08, 0.14, 1.5, blackTrim, 2.06, 0.42, 0)); car.add(box(0.08, 0.14, 1.5, blackTrim, -2.06, 0.42, 0));
  // door seams + handles (+z side)
  for (const x of [-0.95, 0.35, 1.45]) car.add(box(0.012, 0.56, 0.005, blackTrim, x, 0.62, 0.862));
  // rear door (+z side) – pivots at its front edge x=0.35
  const doorPivot = new THREE.Group(); doorPivot.position.set(0.35, 0, 0.865); car.add(doorPivot);
  const dShape = new THREE.Shape();
  dShape.moveTo(0, 0.34); dShape.lineTo(-1.28, 0.34); dShape.lineTo(-1.28, 0.9); dShape.lineTo(0, 0.92); dShape.closePath();
  const door = new THREE.Mesh(new THREE.ExtrudeGeometry(dShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }), paint);
  doorPivot.add(door);
  const dWin = new THREE.Shape(); dWin.moveTo(0, 0.92); dWin.lineTo(-1.25, 0.92); dWin.quadraticCurveTo(-1.18, 1.25, -0.9, 1.34); dWin.lineTo(0, 1.34); dWin.closePath();
  const dw = new THREE.Mesh(new THREE.ExtrudeGeometry(dWin, { depth: 0.015, bevelEnabled: false }), glass); dw.position.z = 0.012; doorPivot.add(dw);
  const handle = box(0.16, 0.03, 0.03, blackTrim, -0.25, 0.78, 0.05); doorPivot.add(handle);
  // dark interior visible when door opens
  const cavity = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.95), new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 1 }));
  cavity.position.set(-0.29, 0.86, 0.858); car.add(cavity);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.18, 0.5, 2, 0.05), new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.9 })); seat.position.set(-0.4, 0.62, 0.45); car.add(seat);
  car.add(box(0.3, 0.004, 0.6, blackTrim, 0.25, 0.012, 0));
  shadowAll(car);
  return { car, doorPivot };
}

function stairs(mat, n = 5, w = 0.9) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.28), mat);
    st.position.set(0, 0.2 * (i + 1) - 0.02, -0.25 * i); g.add(st);
  }
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 1.65), mat);
    side.position.set(s * (w / 2 + 0.03), 0.55, -0.5); side.rotation.x = Math.atan2(0.8, 1.25) * 1.0; g.add(side);
  }
  return g;
}

// ------------------------------------------------------------------ exterior
export function buildExterior(envTex) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040a);
  scene.fog = new THREE.FogExp2(0x070d1a, 0.028);
  scene.environment = envTex; scene.environmentIntensity = 0.12;
  const S = {};
  S.scene = scene;
  // sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.MeshBasicMaterial({ map: TX.nightSkyTex(), side: THREE.BackSide, fog: false }));
  sky.rotation.y = 1.2; scene.add(sky);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.moonTex(), fog: false, transparent: true, depthWrite: false }));
  moon.position.set(-30, 38, -55); moon.scale.set(14, 14, 1); scene.add(moon);
  S.moon = moon;
  // lights
  const moonLight = new THREE.DirectionalLight(0x9db4ff, 0.55);
  moonLight.position.set(-12, 18, -14); moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048); const sc = moonLight.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 60;
  moonLight.shadow.bias = -0.0004; moonLight.shadow.normalBias = 0.03;
  scene.add(moonLight); scene.add(moonLight.target);
  S.moonLight = moonLight;
  const hemi = new THREE.HemisphereLight(0x2a3d66, 0x0d0b06, 0.45); scene.add(hemi); S.hemi = hemi;
  // ground
  const gt = TX.groundTex(); gt.repeat.set(14, 14);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120, 64, 64), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95, color: 0xb8b8b8 }));
  { const p = ground.geometry.attributes.position; const r = rng(4); for (let i = 0; i < p.count; i++) p.setZ(i, (Math.sin(p.getX(i) * 0.3) + Math.cos(p.getY(i) * 0.25)) * 0.03 * (Math.hypot(p.getX(i), p.getY(i)) > 6 ? 1 : 0) + r() * 0.01); ground.geometry.computeVertexNormals(); }
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // grass tufts
  const bladeGeos = [];
  for (let i = 0; i < 7; i++) { const b = new THREE.PlaneGeometry(0.025, 0.22, 1, 3); b.translate(0, 0.11, 0); const p = b.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getY(k) / 0.22; p.setX(k, p.getX(k) * (1 - t)); p.setZ(k, t * t * 0.06); } b.rotateY(i / 7 * Math.PI * 2); b.rotateX(0.0); bladeGeos.push(b); }
  const tuftG = mergeGeometries(bladeGeos); tuftG.computeVertexNormals();
  const tuftM = new THREE.MeshStandardMaterial({ color: 0x4a6a2a, roughness: 0.9, side: THREE.DoubleSide });
  const NT = 6000; const tufts = new THREE.InstancedMesh(tuftG, tuftM, NT);
  { const r = rng(12); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    let n = 0;
    while (n < NT) {
      const x = (r() - 0.5) * 34, z = -2 + r() * 24;
      if (x > -7 && x < 3 && z < -1.5) continue;             // house footprint
      if (x > -7.5 && x < -2.2 && z > -0.5 && z < 3.6) continue; // car
      if (Math.hypot(x - 1.2, z - 2.6) < 1.5 && r() < 0.7) continue; // worn path
      p.set(x, 0, z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28); const k = 0.6 + r() * 1.1; s.set(k, k * (0.7 + r() * 0.7), k);
      m.compose(p, q, s); tufts.setMatrixAt(n, m); const v = 0.6 + r() * 0.6; c.setRGB(0.45 * v, 0.62 * v, 0.3 * v); tufts.setColorAt(n, c); n++;
    }
  }
  tufts.receiveShadow = true; scene.add(tufts);

  // ---------- house (rumah panggung), back wall faces +z at z=-3
  const house = new THREE.Group(); scene.add(house);
  const wallT = TX.woodPlanks({ seed: 7, planks: 10, base: [150, 104, 64], vertical: true }); wallT.repeat.set(3, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.85 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x3b2716, roughness: 0.8 });
  const hx0 = -7, hx1 = 2.6, hz0 = -9, hz1 = -3, fy = 1.0, wh = 2.6;
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(hx1 - hx0, wh), wallMat); backWall.position.set((hx0 + hx1) / 2, fy + wh / 2, hz1); house.add(backWall);
  const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(hz1 - hz0, wh), wallMat); sideWall.rotation.y = Math.PI / 2; sideWall.position.set(hx1, fy + wh / 2, (hz0 + hz1) / 2); house.add(sideWall);
  const sideWall2 = sideWall.clone(); sideWall2.rotation.y = -Math.PI / 2; sideWall2.position.x = hx0; house.add(sideWall2);
  house.add(box(hx1 - hx0 + 0.2, 0.18, hz1 - hz0 + 0.2, darkWood, (hx0 + hx1) / 2, fy - 0.09, (hz0 + hz1) / 2)); // floor beam
  // stilts
  for (let x = hx0 + 0.2; x <= hx1; x += 1.6) for (const z of [hz0 + 0.2, (hz0 + hz1) / 2, hz1 - 0.1]) {
    house.add(box(0.16, fy, 0.16, darkWood, x, fy / 2, z));
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0x777066, roughness: 1 })); pad.position.set(x, 0.06, z); house.add(pad);
  }
  // under-house lattice
  const lat = box(hx1 - hx0, 0.02, 0.02, darkWood); for (let y = 0.15; y < fy - 0.1; y += 0.2) { const l = lat.clone(); l.position.set((hx0 + hx1) / 2, y, hz1 - 0.05); house.add(l); }
  // roof (zinc) gable along x
  const zt = TX.zincTex(); zt.repeat.set(6, 1);
  const zinc = new THREE.MeshStandardMaterial({ map: zt, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide });
  const rw = (hz1 - hz0) / 2 + 1.0, rise = 1.7;
  const slope = Math.hypot(rw, rise);
  for (const s of [-1, 1]) {
    const rf = new THREE.Mesh(new THREE.PlaneGeometry(hx1 - hx0 + 1.2, slope), zinc);
    rf.position.set((hx0 + hx1) / 2, fy + wh + rise / 4, (hz0 + hz1) / 2 + s * rw / 2);
    rf.rotation.x = -s * (Math.PI / 2 - Math.atan2(rw, rise)) ; rf.rotation.x = s > 0 ? -Math.atan2(rw, rise) : Math.atan2(rw, rise);
    rf.rotation.x += s > 0 ? 0 : 0;
    house.add(rf);
  }
  // gable triangles
  const tri = new THREE.Shape(); tri.moveTo(-(hz1 - hz0) / 2, 0); tri.lineTo((hz1 - hz0) / 2, 0); tri.lineTo(0, rise * 0.75); tri.closePath();
  for (const x of [hx0, hx1]) { const gm = new THREE.Mesh(new THREE.ShapeGeometry(tri), wallMat); gm.rotation.y = Math.PI / 2; gm.position.set(x, fy + wh, (hz0 + hz1) / 2); house.add(gm); }
  // windows on back wall with warm light inside
  const winGlow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff9a3c, emissiveIntensity: 0.9 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.7 });
  for (const x of [-5.2, -3.2, 1.3]) {
    const wv = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.0), winGlow); wv.position.set(x, fy + 1.45, hz1 + 0.01); house.add(wv);
    for (let k = 0; k < 6; k++) { const louv = box(0.9, 0.035, 0.05, frameMat, x, fy + 1.0 + k * 0.18, hz1 + 0.04); louv.rotation.x = 0.6; house.add(louv); }
    house.add(box(1.04, 0.07, 0.06, frameMat, x, fy + 0.95, hz1 + 0.03), box(1.04, 0.07, 0.06, frameMat, x, fy + 1.97, hz1 + 0.03));
    house.add(box(0.07, 1.04, 0.06, frameMat, x - 0.49, fy + 1.45, hz1 + 0.03), box(0.07, 1.04, 0.06, frameMat, x + 0.49, fy + 1.45, hz1 + 0.03));
    const pl = new THREE.PointLight(0xffa850, 0.5, 4.0, 2); pl.position.set(x, fy + 1.45, hz1 + 0.5); house.add(pl);
  }
  // back door (open, warm light) at x=-1.0
  const doorX = -1.0;
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.95), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff8e3a, emissiveIntensity: 0.75 }));
  doorGlow.position.set(doorX, fy + 0.98, hz1 + 0.01); house.add(doorGlow);
  house.add(box(0.08, 2.05, 0.08, frameMat, doorX - 0.47, fy + 1.02, hz1 + 0.04), box(0.08, 2.05, 0.08, frameMat, doorX + 0.47, fy + 1.02, hz1 + 0.04), box(1.02, 0.08, 0.08, frameMat, doorX, fy + 2.03, hz1 + 0.04));
  const doorLeaf = box(0.85, 1.95, 0.05, new THREE.MeshStandardMaterial({ map: TX.woodPlanks({ seed: 8, planks: 5, base: [110, 70, 40] }), roughness: 0.8 }));
  const dp = new THREE.Group(); dp.position.set(doorX + 0.43, fy + 0.98, hz1 + 0.03); doorLeaf.position.x = -0.425; dp.add(doorLeaf); dp.rotation.y = -1.9; house.add(dp);
  const doorLight = new THREE.PointLight(0xffa04a, 0.9, 6, 1.8); doorLight.position.set(doorX, fy + 1.4, hz1 + 0.6); doorLight.castShadow = false; house.add(doorLight);
  S.doorLight = doorLight;
  const st = stairs(darkWood, 5, 0.95); st.position.set(doorX, 0, hz1 + 1.3); house.add(st);
  // small landing
  house.add(box(1.2, 0.06, 0.5, darkWood, doorX, fy - 0.02, hz1 + 0.25));
  // tempayan (water jar)
  const jarPts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; jarPts.push(new THREE.Vector2(0.12 + Math.sin(t * Math.PI) * 0.26 - (t > 0.9 ? (t - 0.9) * 1.2 : 0), t * 0.75)); }
  const jar = new THREE.Mesh(new THREE.LatheGeometry(jarPts, 28), new THREE.MeshPhysicalMaterial({ color: 0x5a2f1a, roughness: 0.35, clearcoat: 0.6 }));
  jar.position.set(doorX + 1.0, 0, hz1 + 0.9); scene.add(jar);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshPhysicalMaterial({ color: 0x0a1520, roughness: 0.05, metalness: 0.3 })); water.rotation.x = -Math.PI / 2; water.position.set(doorX + 1.0, 0.7, hz1 + 0.9); scene.add(water);
  const dipper = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, 6.3, 0, 1.6), new THREE.MeshStandardMaterial({ color: 0x6b4a2a })); dipper.position.set(doorX + 1.05, 0.73, hz1 + 0.95); scene.add(dipper);
  shadowAll(house);
  S.house = house;

  // ---------- car (side +z faces yard)
  const { car, doorPivot } = buildCar();
  car.position.set(-4.6, 0, 1.4); car.rotation.y = 0.0; scene.add(car);
  S.car = car; S.carDoor = doorPivot;

  // ---------- durian tree & fallen durian
  const tree = buildDurianTree(); tree.position.set(3.6, 0, 7.2); scene.add(tree); S.tree = tree;
  const fallen = buildDurian(77, 1.0); fallen.position.set(2.75, 0.14, 5.85); fallen.rotation.set(0.4, 0.8, 0.3); scene.add(fallen); S.fallenDurian = fallen;
  // leaf litter around the trunk
  { const litterG = leafGeometry(0.16, 0.06); const N = 900; const lm = new THREE.InstancedMesh(litterG, new THREE.MeshStandardMaterial({ color: 0x7a5a2e, roughness: 0.9, side: THREE.DoubleSide }), N); const r = rng(55); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
    for (let i = 0; i < N; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 4.2; p.set(3.6 + Math.cos(a) * d, 0.012, 7.2 + Math.sin(a) * d); e.set(-Math.PI / 2 + (r() - 0.5) * 0.4, 0, r() * 6.28); q.setFromEuler(e); m.compose(p, q, s); lm.setMatrixAt(i, m); const v = 0.6 + r() * 0.6; c.setRGB(0.5 * v, 0.36 * v, 0.18 * v); lm.setColorAt(i, c); }
    lm.receiveShadow = true; scene.add(lm); }
  // pangkin (wooden platform bench) near the tree
  const pangkin = new THREE.Group();
  const plankMat = new THREE.MeshStandardMaterial({ map: TX.woodPlanks({ seed: 15, planks: 6, base: [130, 95, 60] }), roughness: 0.85 });
  pangkin.add(new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.06, 1.0, 2, 0.02), plankMat)); pangkin.children[0].position.y = 0.46;
  for (const x of [-0.85, 0, 0.85]) for (const z of [-0.42, 0.42]) pangkin.add(box(0.08, 0.44, 0.08, darkWood, x, 0.22, z));
  pangkin.position.set(0.9, 0, 6.4); pangkin.rotation.y = 0.25; shadowAll(pangkin); scene.add(pangkin); S.pangkin = pangkin;

  // ---------- vegetation
  const bananas = [[-7.8, 4.5], [-8.6, 6.2], [5.8, 3.2], [6.6, 4.8], [-1.5, 10.5], [7.2, 1.0], [-6.5, 9.0]];
  bananas.forEach(([x, z], i) => { const b = buildBanana(i + 3); b.position.set(x, 0, z); b.rotation.y = i; scene.add(b); });
  const cocos = [[-12, -4, 11], [9, -6, 10], [14, 12, 12], [-15, 14, 9.5], [4, 18, 11], [-4, 20, 10]];
  cocos.forEach(([x, z, h], i) => { const c = buildCoconut(i + 11, h); c.position.set(x, 0, z); scene.add(c); });
  // bushes
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x1f3518, roughness: 0.9, flatShading: true });
  const br = rng(99);
  for (let i = 0; i < 30; i++) {
    const a = br() * 6.28, d = 10 + br() * 8;
    const x = 1 + Math.cos(a) * d, z = 5 + Math.sin(a) * d;
    if (z < -3) continue;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8 + br() * 1.2, 1), bushMat); b.position.set(x, 0.4, z); b.scale.y = 0.7; b.castShadow = true; scene.add(b);
  }
  // distant tree line silhouettes
  const farMat = new THREE.MeshBasicMaterial({ color: 0x03060b });
  for (let i = 0; i < 70; i++) {
    const a = i / 70 * Math.PI * 2, d = 38 + br() * 10;
    const t = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + br() * 5, 1), farMat);
    t.position.set(Math.cos(a) * d, 2 + br() * 4, Math.sin(a) * d); t.scale.y = 0.9 + br(); scene.add(t);
  }
  // fence (bamboo posts + wire) at back of yard
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6e6a4a, roughness: 0.8 });
  for (let x = -10; x <= 10; x += 1.4) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 8), postMat); p.position.set(x, 0.65, 13); p.castShadow = true; scene.add(p); }
  for (const y of [0.5, 0.9, 1.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 20, 4), postMat); w.rotation.z = Math.PI / 2; w.position.set(0, y, 13); scene.add(w); }

  // fireflies
  const ffG = new THREE.SphereGeometry(0.015, 6, 4);
  const ffM = new THREE.MeshBasicMaterial({ color: 0xd8ff7a });
  S.fireflies = [];
  const fr = rng(33);
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(ffG, ffM.clone()); m.userData.base = new THREE.Vector3(-6 + fr() * 14, 0.4 + fr() * 1.6, 3 + fr() * 9); m.userData.ph = fr() * 10; scene.add(m); S.fireflies.push(m);
  }
  // bounce fill that comes up when the floodlight is on
  const bounce = new THREE.HemisphereLight(0xfff1dd, 0x4a5a3a, 0); scene.add(bounce); S.bounce = bounce;
  // generic scene-wide fill used for readability of the character in darkness
  const charFill = new THREE.PointLight(0x7f9cff, 0, 6, 2); scene.add(charFill); S.charFill = charFill;
  return S;
}

// ------------------------------------------------------------------ interior
function paintingTex() {
  return canvasTex(512, 360, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, '#f2b468'); sky.addColorStop(1, '#f6dca0');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8803c'; g.beginPath(); g.arc(w * 0.7, h * 0.42, 34, 0, 7); g.fill();
    g.fillStyle = '#5b7a3a'; g.beginPath(); g.moveTo(0, h * 0.55); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * 0.55 - Math.sin(x * 0.02) * 18 - 10); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#8fb44a'; g.fillRect(0, h * 0.68, w, h * 0.32);
    g.strokeStyle = '#6b9a35'; for (let y = h * 0.7; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 4); g.stroke(); }
    g.fillStyle = '#3d2b1a'; g.fillRect(w * 0.2, h * 0.35, 10, h * 0.3);
    g.fillStyle = '#2f4a20'; for (let i = 0; i < 7; i++) { g.save(); g.translate(w * 0.2 + 5, h * 0.35); g.rotate(i * 0.9); g.fillRect(0, -3, 60, 6); g.restore(); }
    g.fillStyle = '#7b4a2a'; g.fillRect(w * 0.45, h * 0.5, 60, 30); g.beginPath(); g.moveTo(w * 0.45 - 10, h * 0.5); g.lineTo(w * 0.45 + 30, h * 0.5 - 26); g.lineTo(w * 0.45 + 70, h * 0.5); g.fill();
  }, { clamp: true });
}
function windowViewTex() {
  return canvasTex(512, 640, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#040814'); sky.addColorStop(0.6, '#0d1d3a'); sky.addColorStop(1, '#050a12');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const r = rng(5); for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(255,255,240,${r() * 0.7})`; g.fillRect(r() * w, r() * h * 0.5, 1.5, 1.5); }
    const mg = g.createRadialGradient(w * 0.3, h * 0.2, 0, w * 0.3, h * 0.2, 90); mg.addColorStop(0, 'rgba(240,240,220,1)'); mg.addColorStop(0.2, 'rgba(220,230,255,0.8)'); mg.addColorStop(0.22, 'rgba(120,150,220,0.25)'); mg.addColorStop(1, 'rgba(60,90,160,0)');
    g.fillStyle = mg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#02050a';
    g.beginPath(); g.moveTo(0, h * 0.75); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.62 - Math.abs(Math.sin(x * 0.03)) * 60 - r() * 10); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    // durian tree silhouette
    g.fillRect(w * 0.62, h * 0.35, 14, h * 0.5);
    for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(w * 0.64 + (r() - 0.5) * 220, h * 0.3 + (r() - 0.5) * 140, 30 + r() * 30, 0, 7); g.fill(); }
  }, { clamp: true });
}
function clockTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f4efe2'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = i % 3 === 0 ? 8 : 4; g.beginPath(); g.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); g.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110); g.stroke(); }
    // 11:58 pm (almost midnight)
    g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(-Math.PI / 2 - 0.06) * 60, 128 + Math.sin(-Math.PI / 2 - 0.06) * 60); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(-Math.PI / 2 - 0.2) * 92, 128 + Math.sin(-Math.PI / 2 - 0.2) * 92); g.stroke();
    g.fillStyle = '#b02020'; g.beginPath(); g.arc(128, 128, 8, 0, 7); g.fill();
  }, { clamp: true });
}

export function buildInterior(envTex) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0705);
  scene.environment = envTex; scene.environmentIntensity = 0.18;
  const S = { scene };
  const X0 = -2.6, X1 = 2.6, Z0 = -2.2, Z1 = 3.2, HH = 2.9;
  const wallT = TX.woodPlanks({ seed: 21, planks: 9, base: [168, 120, 76] }); wallT.repeat.set(3, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.78, side: THREE.DoubleSide });
  const floorT = TX.woodPlanks({ seed: 22, planks: 7, base: [110, 66, 38] }); floorT.repeat.set(3, 3); TX.rotateTex(floorT);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.45 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (Z0 + Z1) / 2); floor.receiveShadow = true; scene.add(floor);
  const ceilT = TX.woodPlanks({ seed: 23, planks: 10, base: [190, 160, 120] }); ceilT.repeat.set(3, 3);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ map: ceilT, roughness: 0.9 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, HH, (Z0 + Z1) / 2); scene.add(ceil);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, HH), wallMat); back.position.set(0, HH / 2, Z0); back.receiveShadow = true; scene.add(back);
  // left wall with window opening (window centred at z=0.2, y=1.45, 1.0 x 1.1)
  const lw = new THREE.Group(); scene.add(lw);
  const wz0 = -0.35, wz1 = 0.75, wy0 = 0.95, wy1 = 2.05;
  const seg = (z0, z1, y0, y1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), wallMat); m.rotation.y = Math.PI / 2; m.position.set(X0, (y0 + y1) / 2, (z0 + z1) / 2); m.receiveShadow = true; lw.add(m); };
  seg(Z0, wz0, 0, HH); seg(wz1, Z1, 0, HH); seg(wz0, wz1, 0, wy0); seg(wz0, wz1, wy1, HH);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.8), new THREE.MeshBasicMaterial({ map: windowViewTex() }));
  view.rotation.y = Math.PI / 2; view.position.set(X0 - 0.6, 1.5, 0.2); scene.add(view);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.6 });
  lw.add(box(0.12, 0.08, 1.2, frameMat, X0, wy0, 0.2), box(0.12, 0.08, 1.2, frameMat, X0, wy1, 0.2), box(0.12, 1.2, 0.08, frameMat, X0, 1.5, wz0), box(0.12, 1.2, 0.08, frameMat, X0, 1.5, wz1));
  // open shutters
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(X0 + 0.02, 1.5, s > 0 ? wz1 : wz0);
    for (let k = 0; k < 7; k++) { const l = box(0.04, 0.03, 0.54, frameMat, 0, -0.45 + k * 0.15, s * 0.27); l.rotation.z = 0.5; sh.add(l); }
    sh.add(box(0.04, 1.08, 0.05, frameMat, 0, 0, s * 0.52));
    sh.rotation.y = s * 1.2; lw.add(sh);
  }
  // batik curtains
  const curtMat = new THREE.MeshStandardMaterial({ map: TX.batikTex(), roughness: 0.95, side: THREE.DoubleSide });
  for (const z of [wz0 - 0.3, wz1 + 0.3]) {
    const cg = new THREE.PlaneGeometry(0.45, 1.7, 12, 1); const p = cg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 40) * 0.03);
    cg.computeVertexNormals(); const c = new THREE.Mesh(cg, curtMat); c.rotation.y = Math.PI / 2; c.position.set(X0 + 0.08, 1.35, z); scene.add(c);
  }
  scene.add(box(0.03, 0.03, 2.0, new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.6 }), X0 + 0.1, 2.25, 0.2));
  // right wall
  const rwm = new THREE.Mesh(new THREE.PlaneGeometry(Z1 - Z0, HH), wallMat); rwm.rotation.y = -Math.PI / 2; rwm.position.set(X1, HH / 2, (Z0 + Z1) / 2); scene.add(rwm);
  // doorway in right wall at z=1.5 (open, dark outside)
  const DZ = 1.5;
  const doorHole = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.05), new THREE.MeshBasicMaterial({ color: 0x03050a })); doorHole.rotation.y = -Math.PI / 2; doorHole.position.set(X1 - 0.005, 1.025, DZ); scene.add(doorHole);
  scene.add(box(0.1, 2.12, 0.08, frameMat, X1 - 0.03, 1.06, DZ - 0.49), box(0.1, 2.12, 0.08, frameMat, X1 - 0.03, 1.06, DZ + 0.49), box(0.1, 0.09, 1.06, frameMat, X1 - 0.03, 2.1, DZ));
  const dleaf = box(0.88, 2.0, 0.05, new THREE.MeshStandardMaterial({ map: TX.woodPlanks({ seed: 25, planks: 5, base: [120, 72, 40] }), roughness: 0.7 }));
  const dpiv = new THREE.Group(); dpiv.position.set(X1 - 0.05, 1.0, DZ + 0.45); dleaf.position.x = -0.44; dpiv.add(dleaf); dpiv.rotation.y = Math.PI / 2 + 1.3; scene.add(dpiv);
  // skirting & wall rail
  scene.add(box(X1 - X0, 0.12, 0.03, frameMat, 0, 0.06, Z0 + 0.015), box(X1 - X0, 0.05, 0.04, frameMat, 0, 1.0, Z0 + 0.02));
  // painting + clock
  const pf = box(0.9, 0.66, 0.04, new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.5 }), -0.6, 1.75, Z0 + 0.03); scene.add(pf);
  const pt = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.56), new THREE.MeshStandardMaterial({ map: paintingTex(), roughness: 0.7 })); pt.position.set(-0.6, 1.75, Z0 + 0.055); scene.add(pt);
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 40), [new THREE.MeshStandardMaterial({ color: 0x5a3a1a }), new THREE.MeshStandardMaterial({ map: clockTex(), roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: 0x5a3a1a })]);
  clock.rotation.x = Math.PI / 2; clock.rotation.y = 0; clock.position.set(0.55, 2.15, Z0 + 0.03); clock.rotation.z = 0; scene.add(clock);
  clock.rotation.set(Math.PI / 2, Math.PI, 0);
  // shelf with jars
  scene.add(box(0.8, 0.03, 0.22, frameMat, -1.8, 1.3, Z0 + 0.11));
  [0x8a5a2a, 0x2d5a6a, 0xc8b070].forEach((c, i) => { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 16), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, clearcoat: 1 })); j.position.set(-2.05 + i * 0.22, 1.405, Z0 + 0.11); j.castShadow = true; scene.add(j); });
  // tikar mat
  const mt = TX.matTex(); mt.repeat.set(2, 2);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.95 })); mat.rotation.x = -Math.PI / 2; mat.position.set(0.2, 0.006, 0.6); mat.receiveShadow = true; scene.add(mat);
  // wooden sofa (kerusi kayu) at z=-0.6 facing +z
  const sofa = new THREE.Group(); sofa.position.set(0.2, 0, -0.75);
  const wood = new THREE.MeshPhysicalMaterial({ color: 0x5a3316, roughness: 0.45, clearcoat: 0.5 });
  const cushion = new THREE.MeshStandardMaterial({ map: TX.batikTex(62), roughness: 0.95 });
  sofa.add(new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.08, 0.62, 2, 0.02), wood)); sofa.children[0].position.y = 0.38;
  const cs = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.1, 0.56, 3, 0.04), cushion); cs.position.y = 0.46; sofa.add(cs);
  for (let i = 0; i < 7; i++) sofa.add(box(0.07, 0.5, 0.03, wood, -0.6 + i * 0.2, 0.75, -0.28));
  sofa.add(box(1.55, 0.06, 0.06, wood, 0, 1.02, -0.28), box(1.55, 0.06, 0.06, wood, 0, 0.5, -0.28));
  const bc = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.42, 0.1, 3, 0.05), cushion); bc.position.set(0, 0.74, -0.2); bc.rotation.x = -0.12; sofa.add(bc);
  for (const s of [-1, 1]) { sofa.add(box(0.07, 0.25, 0.6, wood, s * 0.75, 0.62, 0)); sofa.add(box(0.1, 0.05, 0.66, wood, s * 0.75, 0.75, 0.01)); for (const z of [-0.26, 0.26]) sofa.add(box(0.07, 0.38, 0.07, wood, s * 0.72, 0.19, z)); }
  shadowAll(sofa); scene.add(sofa); S.sofa = sofa;
  // coffee table + kopi cup
  const table = new THREE.Group(); table.position.set(0.35, 0, 0.55);
  const top = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.05, 0.55, 2, 0.015), wood); top.position.y = 0.42; table.add(top);
  for (const x of [-0.38, 0.38]) for (const z of [-0.22, 0.22]) table.add(box(0.05, 0.4, 0.05, wood, x, 0.2, z));
  const cupMat = new THREE.MeshPhysicalMaterial({ color: 0xf3f0e8, roughness: 0.15, clearcoat: 1 });
  const cup = new THREE.Group();
  const cupG = new THREE.LatheGeometry([new THREE.Vector2(0.0, 0), new THREE.Vector2(0.03, 0), new THREE.Vector2(0.042, 0.07), new THREE.Vector2(0.045, 0.085), new THREE.Vector2(0.041, 0.085), new THREE.Vector2(0.038, 0.01)], 24);
  cup.add(new THREE.Mesh(cupG, cupMat));
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), new THREE.MeshStandardMaterial({ color: 0x2a160a, roughness: 0.1 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.07; cup.add(coffee);
  const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16), cupMat); hdl.position.set(0.05, 0.045, 0); cup.add(hdl);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.012, 24), cupMat); saucer.position.y = -0.004; cup.add(saucer);
  cup.position.set(-0.15, 0.448, 0.05); table.add(cup);
  // plate of kuih
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.015, 24), cupMat); plate.position.set(0.18, 0.452, -0.02); table.add(plate);
  [0x3e8e41, 0xd94f70, 0x3e8e41, 0xf2c14e].forEach((c, i) => { const k = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.035, 0.04, 2, 0.008), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })); k.position.set(0.14 + (i % 2) * 0.07, 0.475, -0.05 + Math.floor(i / 2) * 0.06); table.add(k); });
  shadowAll(table); scene.add(table); S.table = table; S.cup = cup;
  // ceiling fan
  const fan = new THREE.Group(); fan.position.set(0.2, HH - 0.35, 0.4);
  const fanMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.5 });
  fan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 8), fanMat)); fan.children[0].position.y = 0.17;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.1, 20), fanMat); fan.add(hub);
  const blades = new THREE.Group(); fan.add(blades);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.01, 0.12, 2, 0.004), fanMat); b.position.set(Math.cos(i * 2.094) * 0.38, -0.02, Math.sin(i * 2.094) * 0.38); b.rotation.y = -i * 2.094; b.rotation.x = 0.12; blades.add(b); }
  scene.add(fan); S.fanBlades = blades;
  // pendant bulb (warm)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffc070, emissiveIntensity: 6 }));
  bulb.position.set(-1.3, 2.25, 0.9); scene.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 4), new THREE.MeshBasicMaterial({ color: 0x111111 })); cord.position.set(-1.3, 2.58, 0.9); scene.add(cord);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x2f4f3a, side: THREE.DoubleSide, roughness: 0.6 })); shade.position.set(-1.3, 2.3, 0.9); scene.add(shade);
  const warm = new THREE.PointLight(0xffb469, 7, 9, 1.6); warm.position.set(-1.3, 2.2, 0.9); warm.castShadow = true; warm.shadow.mapSize.set(1024, 1024); warm.shadow.bias = -0.002; warm.shadow.radius = 4; scene.add(warm);
  S.warm = warm;
  const fill = new THREE.PointLight(0xffa860, 1.6, 8, 1.5); fill.position.set(1.8, 1.8, 2.6); scene.add(fill);
  const moonIn = new THREE.SpotLight(0x7f9cff, 6, 8, 0.6, 0.6, 1.2); moonIn.position.set(X0 - 1.2, 2.4, 0.2); moonIn.target.position.set(0.3, 0.6, 0.0); scene.add(moonIn, moonIn.target);
  const hemi = new THREE.HemisphereLight(0x5a4a3a, 0x1a120a, 0.35); scene.add(hemi);
  return S;
}

// ------------------------------------------------------------------ product studio
export function buildStudio(envTex) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05080d);
  scene.environment = envTex; scene.environmentIntensity = 0.55;
  scene.fog = new THREE.Fog(0x05080d, 4, 12);
  const S = { scene };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshPhysicalMaterial({ color: 0x0b0d12, roughness: 0.22, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // round podium
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.08, 64), new THREE.MeshPhysicalMaterial({ color: 0x14171d, roughness: 0.3, metalness: 0.5, clearcoat: 1 }));
  pod.position.y = 0.04; pod.receiveShadow = true; pod.castShadow = true; scene.add(pod);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffb02e });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.006, 8, 96), ringM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; scene.add(ring); S.ring = ring; S.ringMat = ringM;
  // backdrop: gradient wall
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, w * 0.6); gr.addColorStop(0, '#1c2c48'); gr.addColorStop(0.5, '#0b1322'); gr.addColorStop(1, '#04060a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { clamp: true }), fog: false }));
  bg.position.set(0, 2.5, -4); scene.add(bg);
  // bokeh particles
  S.bokeh = [];
  const br = rng(17);
  const bt = TX.glowTex('255,200,120');
  for (let i = 0; i < 40; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bt, transparent: true, opacity: 0.25 + br() * 0.35, depthWrite: false, blending: THREE.AdditiveBlending, color: br() < 0.5 ? 0xffc070 : 0x70a0ff, fog: false }));
    sp.position.set((br() - 0.5) * 7, 0.3 + br() * 3, -1.5 - br() * 2.4); const s = 0.08 + br() * 0.3; sp.scale.set(s, s, 1); sp.userData.ph = br() * 10; sp.userData.base = sp.position.clone();
    scene.add(sp); S.bokeh.push(sp);
  }
  // lights
  const key = new THREE.SpotLight(0xfff2e0, 30, 10, 0.5, 0.6, 1.5); key.position.set(1.8, 2.6, 2.2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key, key.target); S.key = key;
  const rimL = new THREE.SpotLight(0x4f8bff, 40, 10, 0.5, 0.5, 1.5); rimL.position.set(-2.2, 1.6, -1.6); scene.add(rimL, rimL.target); S.rimL = rimL;
  const rimR = new THREE.SpotLight(0xffa040, 30, 10, 0.5, 0.5, 1.5); rimR.position.set(2.4, 1.2, -1.4); scene.add(rimR, rimR.target); S.rimR = rimR;
  const top = new THREE.RectAreaLight ? null : null; void top;
  const amb = new THREE.HemisphereLight(0x324466, 0x080808, 0.5); scene.add(amb);
  return S;
}
