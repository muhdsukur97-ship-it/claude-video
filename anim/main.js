// 3D animated TikTok ad (9:16, 30s) for the foldable storage box.
// Everything is deterministic: window.renderAt(t) draws the frame at time t (seconds).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const W = 1080, H = 1920, DUR = 30;

// ---------------------------------------------------------------- helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const backOut = (x) => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const D2R = Math.PI / 180;

function rng(seed) { // mulberry32
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// keyframes: [[time, value], ...] where value is a number or array; eased between keys
function kf(t, ks, fn = ease) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 0; i < ks.length - 1; i++) {
    const [t0, a] = ks[i], [t1, b] = ks[i + 1];
    if (t <= t1) {
      const k = fn((t - t0) / (t1 - t0));
      return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], k)) : lerp(a, b, k);
    }
  }
  return ks[ks.length - 1][1];
}
const kv = (t, ks, fn) => { const a = kf(t, ks, fn); return V(a[0], a[1], a[2]); };

function mat(color, rough = 0.6, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
}
function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = receive; return m;
}
const rbox = (w, h, d, r = 0.01, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999);

function canvasTex(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

// ---------------------------------------------------------------- renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('stage').prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f3e9dc');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;

const camera = new THREE.PerspectiveCamera(42, W / H, 0.02, 30);

// lights: warm morning sun through the window on the left wall + soft fill
const sun = new THREE.DirectionalLight('#ffe2b8', 4.2);
sun.position.set(-6.5, 4.2, 0.6);
sun.target.position.set(0.2, 0, -0.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -3.4; sun.shadow.camera.right = 3.4;
sun.shadow.camera.top = 3.4; sun.shadow.camera.bottom = -3.4;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 14;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#fff6ea', '#c8ad92', 0.85);
scene.add(hemi);
const fill = new THREE.PointLight('#fff1e0', 6, 7, 1.6);
fill.position.set(0.6, 2.5, 1.2);
scene.add(fill);

// ---------------------------------------------------------------- textures
const R = rng(7);
const woodTex = canvasTex(1024, 1024, (g, w, h) => {
  const n = 8, pw = w / n;
  for (let i = 0; i < n; i++) {
    let y = -R() * 600;
    while (y < h) {
      const len = 380 + R() * 420, tone = 0.86 + R() * 0.16;
      g.fillStyle = `rgb(${205 * tone | 0},${168 * tone | 0},${126 * tone | 0})`;
      g.fillRect(i * pw, y, pw, len);
      g.globalAlpha = 0.16;
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = R() < 0.5 ? '#8a5f3a' : '#f0d2a8';
        g.lineWidth = 1 + R() * 2; g.beginPath();
        const x0 = i * pw + R() * pw;
        g.moveTo(x0, y); g.bezierCurveTo(x0 + R() * 10 - 5, y + len / 3, x0 + R() * 10 - 5, y + 2 * len / 3, x0 + R() * 8 - 4, y + len);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(70,45,25,0.55)'; g.fillRect(i * pw, y, pw, 2);
      y += len;
    }
    g.fillStyle = 'rgba(70,45,25,0.6)'; g.fillRect(i * pw, 0, 2, h);
  }
}, { repeat: [3, 3] });

// vertical ribs (used both as a color map and a bump map on box panels)
function ribTex(cols, rowsH = 1) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    const p = w / cols;
    for (let i = 0; i < cols; i++) {
      const gr = g.createLinearGradient(i * p, 0, (i + 1) * p, 0);
      gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(0.22, '#ffffff'); gr.addColorStop(0.7, '#e6e6e6'); gr.addColorStop(1, '#8a8a8a');
      g.fillStyle = gr; g.fillRect(i * p, 0, p, h);
    }
  }, { srgb: false });
}
const RIB = ribTex(16);

const quiltTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#f6f0e4'; g.fillRect(0, 0, w, h);
  const n = 4, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const gr = g.createRadialGradient((i + 0.5) * s, (j + 0.45) * s, 4, (i + 0.5) * s, (j + 0.5) * s, s * 0.72);
    gr.addColorStop(0, '#fffdf7'); gr.addColorStop(0.7, '#efe6d6'); gr.addColorStop(1, '#cfc3ae');
    g.fillStyle = gr; g.fillRect(i * s, j * s, s, s);
  }
  g.strokeStyle = 'rgba(150,135,110,.7)'; g.lineWidth = 3;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
});
const stripeTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1d1d22'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 16);
}, { repeat: [2, 2] });
const rugTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#ece3d3'; g.fillRect(0, 0, w, h);
  const r2 = rng(3);
  for (let i = 0; i < 9000; i++) { g.fillStyle = r2() < 0.5 ? 'rgba(255,255,255,.25)' : 'rgba(160,140,110,.12)'; g.fillRect(r2() * w, r2() * h, 2, 2); }
  g.strokeStyle = 'rgba(170,150,120,.5)'; g.lineWidth = 10; g.strokeRect(28, 28, w - 56, h - 56);
});
const artTex = canvasTex(400, 520, (g, w, h) => {
  g.fillStyle = '#f2e6d6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d9a57f'; g.beginPath(); g.arc(150, 300, 120, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#b9c1a8'; g.fillRect(200, 120, 140, 260);
  g.fillStyle = '#e9c9a6'; g.beginPath(); g.ellipse(260, 420, 110, 50, 0, 0, Math.PI * 2); g.fill();
});

// ---------------------------------------------------------------- room
const room = new THREE.Group(); scene.add(room);
const RX = 2.4, RZ = 2.2, RH = 2.8;
const wallM = mat('#efe5d8', 0.92);
const floor = mesh(new THREE.PlaneGeometry(2 * RX, 2 * RZ), mat('#ffffff', 0.55, { map: woodTex }), { cast: false });
floor.rotation.x = -Math.PI / 2; room.add(floor);
const ceil = mesh(new THREE.PlaneGeometry(2 * RX, 2 * RZ), mat('#fbf7f1', 1), { cast: false });
ceil.rotation.x = Math.PI / 2; ceil.position.y = RH; room.add(ceil);
function wallBox(w, h, d, x, y, z, m = wallM) { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); room.add(b); return b; }
wallBox(2 * RX + 0.2, RH, 0.1, 0, RH / 2, -RZ - 0.05);   // back
wallBox(2 * RX + 0.2, RH, 0.1, 0, RH / 2, RZ + 0.05);    // front (wardrobe side)
wallBox(0.1, RH, 2 * RZ, RX + 0.05, RH / 2, 0);          // right
// left wall with a window opening (z from -1.35 to 0.15, y from 0.75 to 2.25)
const WZ0 = -1.35, WZ1 = 0.15, WY0 = 0.75, WY1 = 2.25;
wallBox(0.1, RH, WZ0 + RZ, -RX - 0.05, RH / 2, (-RZ + WZ0) / 2);
wallBox(0.1, RH, RZ - WZ1, -RX - 0.05, RH / 2, (WZ1 + RZ) / 2);
wallBox(0.1, WY0, WZ1 - WZ0, -RX - 0.05, WY0 / 2, (WZ0 + WZ1) / 2);
wallBox(0.1, RH - WY1, WZ1 - WZ0, -RX - 0.05, (RH + WY1) / 2, (WZ0 + WZ1) / 2);
// window frame + bright outside
const frameM = mat('#ffffff', 0.5);
const wc = (WZ0 + WZ1) / 2, wl = WZ1 - WZ0, wh = WY1 - WY0;
[[0.06, wh + 0.12, 0.06, WZ0 - 0.03, (WY0 + WY1) / 2], [0.06, wh + 0.12, 0.06, WZ1 + 0.03, (WY0 + WY1) / 2],
 [0.06, 0.06, wl, wc, WY0 - 0.03], [0.06, 0.06, wl, wc, WY1 + 0.03], [0.04, wh, 0.04, wc, (WY0 + WY1) / 2],
 [0.04, 0.04, wl, wc, WY0 + wh * 0.62]].forEach(([w, h, d, z, y]) => { const b = mesh(new THREE.BoxGeometry(w, h, d), frameM); b.position.set(-RX - 0.02, y, z); room.add(b); });
const sill = mesh(new THREE.BoxGeometry(0.2, 0.04, wl + 0.2), frameM); sill.position.set(-RX + 0.05, WY0 - 0.02, wc); room.add(sill);
const outside = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ color: '#fff8ec' }));
outside.position.set(-RX - 1.5, 1.5, wc); outside.rotation.y = Math.PI / 2; room.add(outside);
// sheer curtains (no shadows so the sun still comes through)
function curtain(z0, z1) {
  const g = new THREE.PlaneGeometry(z1 - z0, 2.35, 40, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 38) * 0.03);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat('#fbf4e8', 0.9, { transparent: true, opacity: 0.78, side: THREE.DoubleSide }));
  m.rotation.y = Math.PI / 2; m.position.set(-RX + 0.12, 1.42, (z0 + z1) / 2); room.add(m);
}
curtain(WZ0 - 0.35, WZ0 + 0.15); curtain(WZ1 - 0.15, WZ1 + 0.35);
const rod = mesh(new THREE.CylinderGeometry(0.012, 0.012, wl + 0.9), mat('#c9a77c', 0.4)); rod.rotation.x = Math.PI / 2; rod.position.set(-RX + 0.12, 2.62, wc); room.add(rod);
// baseboards
const baseM = mat('#ffffff', 0.6);
wallBox(2 * RX, 0.09, 0.02, 0, 0.045, -RZ + 0.01, baseM); wallBox(2 * RX, 0.09, 0.02, 0, 0.045, RZ - 0.01, baseM);
wallBox(0.02, 0.09, 2 * RZ, RX - 0.01, 0.045, 0, baseM);
// rug
const rug = mesh(new THREE.PlaneGeometry(2.4, 1.6), mat('#ffffff', 1, { map: rugTex }), { cast: false });
rug.rotation.x = -Math.PI / 2; rug.position.set(0.2, 0.004, 0.05); room.add(rug);

// bed (head against back wall)
const bed = new THREE.Group(); room.add(bed); bed.position.set(-1.0, 0, -1.15);
const woodM = mat('#c49a6c', 0.55);
const bf = mesh(rbox(1.55, 0.28, 2.0, 0.03), woodM); bf.position.y = 0.17; bed.add(bf);
const hb = mesh(rbox(1.6, 0.95, 0.1, 0.04), mat('#e3d5c2', 0.95)); hb.position.set(0, 0.6, -0.98); bed.add(hb);
const mattress = mesh(rbox(1.45, 0.22, 1.9, 0.06), mat('#faf7f2', 0.9)); mattress.position.y = 0.42; bed.add(mattress);
function sheet(wd, ln, seg, fn, material) {
  const g = new THREE.PlaneGeometry(wd, ln, seg, seg);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = fn(p.getX(i), p.getY(i)); p.setXYZ(i, x, y, z); }
  g.computeVertexNormals();
  return mesh(g, material);
}
const duvetM = mat('#ffffff', 0.95, { map: quiltTex, side: THREE.DoubleSide });
// tidy duvet: flat, folded over the sides
const duvetTidy = sheet(1.7, 1.55, 40, (x, y) => {
  const ax = Math.abs(x), over = Math.max(0, ax - 0.74);
  return [Math.sign(x) * Math.min(ax, 0.76) + Math.sign(x) * over * 0.1, 0.545 - over * 1.4 + Math.sin(y * 9) * 0.004, -y];
}, duvetM);
duvetTidy.position.set(0, 0, 0.18); bed.add(duvetTidy);
// messy duvet: rumpled, half falling off the right side
const rm = rng(11);
const bumps = Array.from({ length: 14 }, () => [rm() * 1.4 - 0.7, rm() * 1.6 - 0.8, 0.03 + rm() * 0.09, 0.12 + rm() * 0.2]);
const duvetMessy = sheet(1.8, 1.7, 48, (x, y) => {
  let h = 0.56;
  for (const [bx, by, a, r] of bumps) h += a * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (r * r));
  let X = x;
  if (x > 0.7) { const o = x - 0.7; X = 0.74 + o * 0.25; h = 0.6 - o * 1.25 + Math.sin(y * 7) * 0.03; }
  if (x < -0.72) { const o = -0.72 - x; X = -0.74 - o * 0.1; h -= o * 1.6; }
  return [X, Math.max(h, 0.02), -y];
}, duvetM);
duvetMessy.position.set(0.05, 0, 0.1); bed.add(duvetMessy);
const pillowM = mat('#fbfaf6', 0.95);
function pillow(w = 0.55, d = 0.36, h = 0.13) {
  const g = rbox(w, h, d, 0.06, 5); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), z = p.getZ(i) / (d / 2); p.setY(i, p.getY(i) * (1 - 0.55 * Math.max(x * x, z * z) ** 2)); }
  g.computeVertexNormals(); return mesh(g, pillowM);
}
const bedPillows = [pillow(), pillow()];
bedPillows[0].position.set(-0.33, 0.6, -0.72); bedPillows[1].position.set(0.33, 0.6, -0.72);
bedPillows.forEach((p) => { p.rotation.x = -0.25; bed.add(p); });

// nightstand + lamp (between bed and window wall)
const ns = new THREE.Group(); room.add(ns); ns.position.set(-2.08, 0, -1.9);
const nsb = mesh(rbox(0.42, 0.5, 0.4, 0.02), woodM); nsb.position.y = 0.25; ns.add(nsb);
const lampBase = mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 24), mat('#e8dccb', 0.4)); lampBase.position.y = 0.65; ns.add(lampBase);
const shade = mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.2, 32, 1, true), mat('#fff5e6', 0.9, { side: THREE.DoubleSide, emissive: '#ffe7c4', emissiveIntensity: 0.25 })); shade.position.y = 0.88; ns.add(shade);
// wall art above bed
const art = mesh(new THREE.BoxGeometry(0.62, 0.8, 0.03), mat('#ffffff', 0.8, { map: artTex })); art.position.set(-1.0, 1.65, -RZ + 0.03); room.add(art);
// door on back wall (right side)
const door = new THREE.Group(); room.add(door); door.position.set(1.75, 0, -RZ + 0.03);
const dfr = mesh(new THREE.BoxGeometry(1.0, 2.15, 0.05), mat('#ffffff', 0.5)); dfr.position.y = 1.075; door.add(dfr);
const dpanel = mesh(new THREE.BoxGeometry(0.86, 2.05, 0.05), mat('#f4efe8', 0.45)); dpanel.position.set(0, 1.025, 0.02); door.add(dpanel);
[0.55, 1.45].forEach((y) => { const p = mesh(new THREE.BoxGeometry(0.66, 0.7, 0.012), mat('#ece6dd', 0.45)); p.position.set(0, y, 0.05); door.add(p); });
const knob = mesh(new THREE.SphereGeometry(0.03, 16, 12), mat('#c8a45c', 0.25, { metalness: 0.8 })); knob.position.set(0.34, 1.0, 0.09); door.add(knob);
// wardrobe on the front wall: full and bursting (almari penuh)
const wd = new THREE.Group(); room.add(wd); wd.position.set(-0.55, 0, RZ - 0.3); wd.rotation.y = Math.PI;
const wdM = mat('#efe6da', 0.6);
const wdb = mesh(new THREE.BoxGeometry(1.3, 2.05, 0.56), wdM); wdb.position.y = 1.025; wd.add(wdb);
const wdIn = mesh(new THREE.BoxGeometry(1.22, 1.95, 0.05), mat('#d8cbb8', 0.8)); wdIn.position.set(0, 1.03, 0.25); wd.add(wdIn);
function clothBlob(color, sx, sy, sz, seed, map = null) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, r2 = rng(seed);
  const ph = [r2() * 6, r2() * 6, r2() * 6];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.18 * Math.sin(x * 5 + ph[0]) * Math.sin(z * 4 + ph[1]) + 0.1 * Math.sin(y * 7 + ph[2]);
    p.setXYZ(i, x * sx * n, y * sy * n, z * sz * n);
  }
  g.computeVertexNormals();
  return mesh(g, mat(color, 0.95, map ? { map } : {}));
}
const CLOTH = ['#c9b79c', '#8e9aa6', '#d9a3a0', '#5a6b5d', '#e8e2d6', '#30343c', '#b5875f'];
const wdStuff = new THREE.Group(); wd.add(wdStuff);
for (let i = 0; i < 16; i++) {
  const b = clothBlob(CLOTH[i % 7], 0.2, 0.08, 0.16, 40 + i, i % 5 === 3 ? stripeTex : null);
  b.position.set(-0.45 + (i % 4) * 0.3, 0.25 + Math.floor(i / 4) * 0.42, 0.33 + (i % 3) * 0.04); b.rotation.set(0.3, i, 0.2); wdStuff.add(b);
}
const doorL = new THREE.Group(); doorL.position.set(-0.65, 0, 0.28); wd.add(doorL);
const dl = mesh(new THREE.BoxGeometry(0.64, 2.0, 0.03), wdM); dl.position.set(0.32, 1.03, 0.015); doorL.add(dl); doorL.rotation.y = -0.55;
const doorR = new THREE.Group(); doorR.position.set(0.65, 0, 0.28); wd.add(doorR);
const dr = mesh(new THREE.BoxGeometry(0.64, 2.0, 0.03), wdM); dr.position.set(-0.32, 1.03, 0.015); doorR.add(dr); doorR.rotation.y = 0.35;
// plants
function plant(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); room.add(g);
  const pot = mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.32, 28), mat('#f2eee8', 0.5)); pot.position.y = 0.16; g.add(pot);
  const leafM = mat('#5f8a4e', 0.7, { side: THREE.DoubleSide }); const r2 = rng(x * 100 + 5 | 0);
  for (let i = 0; i < 22; i++) {
    const lf = mesh(new THREE.SphereGeometry(0.1, 10, 6), leafM);
    lf.scale.set(0.35, 1, 0.08); const a = r2() * Math.PI * 2, h = 0.45 + r2() * 0.6, rr = 0.05 + r2() * 0.18;
    lf.position.set(Math.cos(a) * rr, h, Math.sin(a) * rr); lf.rotation.set(r2() - 0.5, a, (r2() - 0.5) * 1.4); g.add(lf);
  }
  const stem = mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.8), mat('#6b5a3e')); stem.position.y = 0.6; g.add(stem);
}
plant(2.1, 1.85, 1.15); plant(-2.05, 0.55, 0.9);

// mess: clothes & pillows on the floor and bed
const mess = new THREE.Group(); room.add(mess);
[[-0.2, 0.55, 0], [0.45, 0.95, 1], [-0.75, 1.1, 2], [0.9, 0.35, 3], [1.35, 1.2, 4], [-1.4, 0.7, 5], [0.1, 1.55, 6],
 [0.7, 1.7, 0], [-0.4, 1.8, 2], [1.7, 0.5, 5], [-1.1, 1.65, 3]].forEach(([x, z, c], i) => {
  const b = clothBlob(CLOTH[c], 0.2 + (i % 3) * 0.05, 0.035, 0.15 + (i % 2) * 0.05, 70 + i, i === 4 ? stripeTex : null);
  b.position.set(x, 0.03, z); b.rotation.y = i * 1.3; mess.add(b);
});
const fp1 = pillow(); fp1.position.set(0.25, 0.08, 1.25); fp1.rotation.set(0.15, 0.6, 1.25); mess.add(fp1);
const fp2 = pillow(0.5, 0.34, 0.12); fp2.position.set(-0.7, 0.07, 0.35); fp2.rotation.set(0, -0.4, 0); mess.add(fp2);
[[-1.3, 0.75, -0.9, 1], [-0.65, 0.72, -1.25, 6], [-0.95, 0.74, -0.55, 2]].forEach(([x, y, z, c], i) => {
  const b = clothBlob(CLOTH[c], 0.18, 0.04, 0.14, 90 + i); b.position.set(x, y, z); b.rotation.y = i; mess.add(b);
});

// ---------------------------------------------------------------- storage box (modelled after the reference photo)
const BW = 0.54, BD = 0.46, BH = 0.5, BT = 0.016, WH = 0.07;
function makeBox(bodyColor, lidColor, seed) {
  const g = new THREE.Group(); room.add(g);
  const body = new THREE.Group(); body.position.y = WH; g.add(body);
  const bodyM = mat(bodyColor, 0.5);
  const ribM = mat(bodyColor, 0.55, { map: RIB, bumpMap: RIB, bumpScale: 2.2 });
  const darkM = mat(bodyColor === '#1b1b1e' ? '#0b0b0c' : '#d7d7d2', 0.6);
  const lidM = mat(lidColor, 0.5);
  const lidDetailM = mat(new THREE.Color(lidColor).multiplyScalar(0.86), 0.55);

  // panel = pivot group (at its bottom edge) + slab + ribbed insets
  function panel(w, h, insets, handle) {
    const piv = new THREE.Group();
    const slab = mesh(rbox(w, h, BT, 0.006, 2), bodyM); slab.position.y = h / 2; piv.add(slab);
    for (const [y0, y1] of insets) {
      for (const side of [1, -1]) {
        const ins = mesh(new THREE.BoxGeometry(w - 0.07, (y1 - y0) * h, 0.004), ribM);
        ins.position.set(0, ((y0 + y1) / 2) * h, side * (BT / 2 + 0.002)); piv.add(ins);
      }
      if (handle) {
        const hd = mesh(rbox(0.13, 0.022, 0.01, 0.005), darkM);
        hd.position.set(0.08, y1 * h - 0.04, BT / 2 + 0.006); piv.add(hd);
        const lip = mesh(rbox(0.15, 0.012, 0.016, 0.005), bodyM);
        lip.position.set(0.08, y1 * h - 0.025, BT / 2 + 0.01); piv.add(lip);
      }
    }
    return piv;
  }
  const bottom = mesh(new THREE.BoxGeometry(BW, BT, BD), bodyM); bottom.position.y = BT / 2; body.add(bottom);
  const front = panel(BW, BH, [[0.06, 0.47], [0.53, 0.94]], true); front.position.z = BD / 2 - BT / 2; body.add(front);
  const back = panel(BW, BH, [[0.06, 0.94]], false); back.position.z = -BD / 2 + BT / 2; body.add(back);
  const left = panel(BD - 2 * BT, BH, [[0.06, 0.94]], false); left.position.x = -BW / 2 + BT / 2; left.rotation.y = Math.PI / 2; body.add(left);
  const right = panel(BD - 2 * BT, BH, [[0.06, 0.94]], false); right.position.x = BW / 2 - BT / 2; right.rotation.y = -Math.PI / 2; body.add(right);
  // corner hinge strips
  const strips = new THREE.Group(); body.add(strips);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const s = mesh(new THREE.BoxGeometry(0.02, BH * 0.96, 0.02), darkM); s.position.set(sx * (BW / 2 - 0.004), BH / 2, sz * (BD / 2 - 0.004)); strips.add(s);
  }
  // lid: hinge at the back top edge; inner face with the double-diamond emboss and notch row
  const lidPiv = new THREE.Group(); lidPiv.position.set(0, BH, 0); back.add(lidPiv);
  const lid = new THREE.Group(); lidPiv.add(lid);
  const LT = 0.024;
  const lidSlab = mesh(rbox(BW + 0.014, LT, BD + 0.012, 0.008, 2), lidM); lidSlab.position.set(0, LT / 2, (BD + 0.012) / 2 - BT); lid.add(lidSlab);
  const under = new THREE.Group(); under.position.set(0, -0.001, (BD + 0.012) / 2 - BT); lid.add(under);
  for (const off of [-0.055, 0.055]) {
    const dg = new THREE.Group(); dg.position.x = off; dg.rotation.y = Math.PI / 4; under.add(dg);
    const s = 0.2, bar = 0.012;
    [[0, s / 2, s, bar], [0, -s / 2, s, bar], [s / 2, 0, bar, s], [-s / 2, 0, bar, s]].forEach(([x, z, w, d]) => {
      const b = mesh(new THREE.BoxGeometry(w + bar, 0.006, d + bar), lidDetailM, { cast: false }); b.position.set(x, -0.002, z); dg.add(b);
    });
  }
  for (let i = 0; i < 12; i++) { // notches along the front edge
    const n = mesh(new THREE.BoxGeometry(0.018, 0.012, 0.022), lidDetailM, { cast: false });
    n.position.set(-BW / 2 + 0.04 + i * ((BW - 0.08) / 11), -0.005, (BD + 0.012) / 2 - 0.02); under.add(n);
  }
  for (const x of [-0.15, 0.15]) { const tb = mesh(new THREE.BoxGeometry(0.04, 0.03, 0.012), lidDetailM, { cast: false }); tb.position.set(x, -0.015, -(BD + 0.012) / 2 + 0.03); under.add(tb); }
  // top rim
  const rimM = bodyM;
  [[BW, 0.018, 0.02, 0, BD / 2 - 0.01], [BW, 0.018, 0.02, 0, -BD / 2 + 0.01], [0.02, 0.018, BD, BW / 2 - 0.01, 0], [0.02, 0.018, BD, -BW / 2 + 0.01, 0]]
    .forEach(([w, h, d, x, z]) => { const r_ = mesh(new THREE.BoxGeometry(w, h, d), rimM); r_.position.set(x, BH - 0.009, z); strips.add(r_); });
  // wheels: swivel casters at the corners
  const wheels = [], wheelM = mat('#111113', 0.45), hubM = mat('#6d6d72', 0.35, { metalness: 0.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cst = new THREE.Group(); cst.position.set(sx * (BW / 2 - 0.06), WH, sz * (BD / 2 - 0.06)); g.add(cst);
    const plate = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 16), hubM); plate.position.y = -0.004; cst.add(plate);
    const fork = mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), wheelM); fork.position.set(0, -0.02, -0.008); cst.add(fork);
    const wh = new THREE.Group(); wh.position.set(0, -WH + 0.03, -0.012); cst.add(wh);
    const tire = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 24), wheelM); tire.rotation.z = Math.PI / 2; wh.add(tire);
    const hub = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.024, 12), hubM); hub.rotation.z = Math.PI / 2; wh.add(hub);
    const spoke = mesh(new THREE.BoxGeometry(0.024, 0.05, 0.006), hubM); wh.add(spoke);
    wheels.push({ cst, wh });
  }
  // contents (positions in body-local coords)
  const contents = new THREE.Group(); body.add(contents);
  const api = {
    g, body, front, back, left, right, lidPiv, lid, wheels, contents, strips,
    setLid(a) { lidPiv.rotation.x = -a; },   // a = opening angle (rad)
    // fold: 0 = open box, 1 = flat. sides fold in, then front, then back (+lid folded behind it)
    setFold(f) {
      const s = ease(clamp(f / 0.4)), fr = ease(clamp((f - 0.35) / 0.35)), bk = ease(clamp((f - 0.65) / 0.35));
      left.rotation.set(0, Math.PI / 2, 0); right.rotation.set(0, -Math.PI / 2, 0);
      left.position.y = BT * s; right.position.y = 2 * BT * s;
      left.rotateX(s * Math.PI / 2); right.rotateX(s * Math.PI / 2);
      front.position.y = 3 * BT * fr; front.rotation.x = -fr * Math.PI / 2;
      back.position.y = 4 * BT * bk; back.rotation.x = bk * Math.PI / 2;
      strips.visible = f < 0.02;
    },
    roll(dist, yaw) { for (const w of wheels) { w.cst.rotation.y = yaw; w.wh.rotation.x = dist / 0.03; } },
    // swing the lid over the back and let it hang flat against the back's outer face (k: 0..1)
    stowLid(k) { const e = ease(k); lid.rotation.x = -Math.PI * 1.5 * e; lid.position.z = -(BT / 2 + 0.026) * clamp((e - 0.7) / 0.3); },
    reset() {
      g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.visible = true; this.setFold(0); this.setLid(0); this.roll(0, 0);
      lid.rotation.set(0, 0, 0); lid.position.set(0, 0, 0); for (const c of contents.children) c.visible = false;
    },
  };
  return api;
}
const black = makeBox('#1b1b1e', '#b88a5c', 1);
const white = makeBox('#f1f1ee', '#f6f6f3', 2);
const spare = makeBox('#f1f1ee', '#f6f6f3', 3);

// contents: duvet + pillow in the black box, folded clothes in the white box
const fDuvet = mesh(rbox(BW - 0.06, 0.2, BD - 0.06, 0.07, 5), mat('#ffffff', 0.95, { map: quiltTex, bumpMap: quiltTex, bumpScale: 3 }));
black.contents.add(fDuvet);
const fPillow = pillow(0.44, 0.34, 0.12); black.contents.add(fPillow);
const fDuvet2 = mesh(rbox(BW - 0.06, 0.2, BD - 0.06, 0.07, 5), fDuvet.material); black.contents.add(fDuvet2); // lower layer
const clothStacks = [];
const STACK_COLORS = [['#c8b79e', '#8f99a3', '#e8e2d6'], ['#1d1d22', '#c9b8a0', '#9aa39a'], ['#ffffff', '#b9a48a', '#6e7480'], ['#d2c3ad', '#f2efe8', '#30343c']];
STACK_COLORS.forEach((cols, i) => {
  const st = new THREE.Group(); white.contents.add(st);
  cols.forEach((c, j) => {
    const m = mesh(rbox(0.22, 0.045, 0.19, 0.018, 3), mat(c, 0.95, (i + j) % 4 === 1 ? { map: stripeTex } : {}));
    m.position.set((j % 2) * 0.008, 0.024 + j * 0.046, (j % 2) * -0.006); st.add(m);
  });
  clothStacks.push(st);
});
const whiteBase = mesh(new THREE.BoxGeometry(BW - 0.04, 0.24, BD - 0.04), mat('#d9d0c2', 1)); white.contents.add(whiteBase);
const STACK_SLOTS = [[-0.125, -0.1], [0.125, -0.1], [-0.125, 0.1], [0.125, 0.1]];
const STACK_FLOOR = BT + 0.24;

// ---------------------------------------------------------------- character (hands & body from the waist down; no face)
const skinM = mat('#c88f6a', 0.55);
const shirtM = mat('#d7b3ae', 0.85);
const pantsM = mat('#ece3d4', 0.85);
const shoeM = mat('#f5f2ee', 0.7);
const hairM = mat('#2a1c14', 0.6);
const person = new THREE.Group(); scene.add(person);
const torso = new THREE.Group(); person.add(torso); torso.rotation.order = 'YXZ';
const chest = mesh(new THREE.CapsuleGeometry(0.14, 0.24, 6, 20), shirtM); chest.scale.set(1.08, 1, 0.66); chest.position.y = 0.27; torso.add(chest);
const hips = mesh(new THREE.SphereGeometry(0.16, 24, 16), pantsM); hips.scale.set(1.08, 0.75, 0.78); hips.position.y = 0.0; torso.add(hips);
const belt = mesh(new THREE.CylinderGeometry(0.152, 0.16, 0.06, 28), pantsM); belt.scale.set(1.05, 1, 0.72); belt.position.y = 0.08; torso.add(belt);
const headG = new THREE.Group(); headG.position.y = 0.53; torso.add(headG);
const neck = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 16), skinM); neck.position.y = 0.04; headG.add(neck);
const skull = mesh(new THREE.SphereGeometry(0.1, 24, 18), skinM); skull.scale.set(0.92, 1.12, 1); skull.position.y = 0.19; headG.add(skull);
const hair = mesh(new THREE.SphereGeometry(0.112, 28, 20), hairM); hair.scale.set(0.95, 1.12, 1.02); hair.position.set(0, 0.205, -0.012); headG.add(hair);
const bun = mesh(new THREE.SphereGeometry(0.058, 20, 14), hairM); bun.position.set(0, 0.29, -0.09); headG.add(bun);
const hairBack = mesh(new THREE.SphereGeometry(0.1, 20, 14), hairM); hairBack.scale.set(0.95, 0.9, 0.7); hairBack.position.set(0, 0.13, -0.05); headG.add(hairBack);

const L_UA = 0.28, L_FA = 0.25, L_TH = 0.43, L_SH = 0.42;
function seg(r0, r1, m) { // tapered limb segment with rounded ends, unit length along +y (scaled per frame)
  const g = new THREE.Group();
  const c = mesh(new THREE.CylinderGeometry(r1, r0, 1, 20), m); c.position.y = 0.5; g.add(c);
  const s0 = mesh(new THREE.SphereGeometry(r0, 16, 12), m); g.add(s0);
  const s1 = mesh(new THREE.SphereGeometry(r1, 16, 12), m); s1.position.y = 1; g.add(s1);
  g.userData = { c, s1 };
  person.add(g); return g;
}
function setSeg(g, a, b) {
  const d = b.clone().sub(a), L = d.length();
  g.position.copy(a); g.quaternion.setFromUnitVectors(UP, d.normalize());
  g.userData.c.scale.y = L; g.userData.c.position.y = L / 2; g.userData.s1.position.y = L;
}
function makeHand(mirror) {
  const h = new THREE.Group(); person.add(h);
  const inner = new THREE.Group(); h.add(inner); if (mirror) inner.scale.x = -1;
  const palm = mesh(rbox(0.082, 0.092, 0.03, 0.013, 3), skinM); palm.position.y = 0.05; inner.add(palm);
  const fingers = [];
  [[-0.028, 0.04, 0.9], [-0.009, 0.046, 1], [0.01, 0.044, 0.97], [0.028, 0.036, 0.85]].forEach(([x, l1, s]) => {
    const f0 = new THREE.Group(); f0.position.set(x, 0.094, 0); inner.add(f0);
    const a = mesh(new THREE.CapsuleGeometry(0.0088, l1 * s, 3, 8), skinM); a.position.y = l1 * s / 2; f0.add(a);
    const f1 = new THREE.Group(); f1.position.y = l1 * s; f0.add(f1);
    const b = mesh(new THREE.CapsuleGeometry(0.0082, 0.034 * s, 3, 8), skinM); b.position.y = 0.017 * s; f1.add(b);
    fingers.push([f0, f1]);
  });
  const th0 = new THREE.Group(); th0.position.set(0.042, 0.03, 0.006); inner.add(th0);
  const ta = mesh(new THREE.CapsuleGeometry(0.0105, 0.035, 3, 8), skinM); ta.position.y = 0.018; th0.add(ta);
  const th1 = new THREE.Group(); th1.position.y = 0.036; th0.add(th1);
  const tb = mesh(new THREE.CapsuleGeometry(0.0095, 0.03, 3, 8), skinM); tb.position.y = 0.015; th1.add(tb);
  return { h, fingers, th0, th1 };
}
const arms = [0, 1].map((i) => ({ ua: seg(0.05, 0.043, shirtM), fa: seg(0.036, 0.03, skinM), hand: makeHand(i === 1) }));
const legs = [0, 1].map(() => ({ th: seg(0.078, 0.064, pantsM), sh: seg(0.064, 0.072, pantsM), foot: mesh(rbox(0.09, 0.06, 0.23, 0.03), shoeM) }));
legs.forEach((l) => person.add(l.foot));

function ik(root, target, l1, l2, pole) {
  const d = target.clone().sub(root), dist = d.length(), dir = d.clone().normalize();
  const dd = clamp(dist, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = pole.clone().sub(root); p.sub(dir.clone().multiplyScalar(p.dot(dir)));
  if (p.lengthSq() < 1e-8) p.set(0, 0, 1); p.normalize();
  const joint = root.clone().add(dir.clone().multiplyScalar(a)).add(p.multiplyScalar(h));
  const end = root.clone().add(dir.clone().multiplyScalar(dd));
  return { joint, end };
}

// pose: { pos, yaw, lean, head, hands:[R,L] {p, dir?, palm, curl, thumb}, feet:[R,L] {p, yaw?} }
function applyPose(P) {
  person.visible = P !== null;
  if (!P) return;
  const yaw = P.yaw;
  const fwd = V(Math.sin(yaw), 0, Math.cos(yaw)), right = V(-Math.cos(yaw), 0, Math.sin(yaw));
  torso.position.copy(P.pos); torso.rotation.set(P.lean || 0, yaw, 0);
  torso.updateMatrixWorld(true);
  headG.visible = !!P.head;
  // arms
  [0, 1].forEach((i) => {
    const s = i === 0 ? -1 : 1; // right arm at local -x
    const sh = torso.localToWorld(V(0.185 * s, 0.47, -0.01));
    const hp = P.hands[i];
    const pole = sh.clone().add(right.clone().multiplyScalar(-s * 0.35)).add(V(0, -0.6, 0)).add(fwd.clone().multiplyScalar(-0.35)).add(hp.pole || V());
    const { joint, end } = ik(sh, hp.p, L_UA, L_FA, pole);
    setSeg(arms[i].ua, sh, joint); setSeg(arms[i].fa, joint, end);
    const hand = arms[i].hand;
    const ydir = (hp.dir ? hp.dir.clone() : end.clone().sub(joint)).normalize();
    const z = (hp.palm || V(0, -1, 0)).clone(); z.sub(ydir.clone().multiplyScalar(z.dot(ydir))).normalize();
    const x = ydir.clone().cross(z);
    hand.h.position.copy(end);
    hand.h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, ydir, z));
    const curl = hp.curl ?? 0.25;
    hand.fingers.forEach(([f0, f1], k) => { f0.rotation.set(curl * 1.25 + k * 0.03, 0, (k - 1.5) * 0.06); f1.rotation.x = curl * 1.35; });
    const th = hp.thumb ?? 0.3;
    hand.th0.rotation.set(0.5 + th * 0.6, 0, -0.75 + th * 0.35); hand.th1.rotation.x = 0.3 + th * 0.7;
  });
  // legs
  [0, 1].forEach((i) => {
    const s = i === 0 ? -1 : 1;
    const hip = P.pos.clone().add(right.clone().multiplyScalar(-s * 0.09)).add(V(0, -0.04, 0));
    const fp = P.feet[i].p;
    const ankle = fp.clone().add(V(0, 0.075, 0));
    const pole = hip.clone().add(fwd.clone().multiplyScalar(1)).add(V(0, 0.1, 0));
    const { joint, end } = ik(hip, ankle, L_TH, L_SH, pole);
    setSeg(legs[i].th, hip, joint); setSeg(legs[i].sh, joint, end);
    const fy = P.feet[i].yaw ?? yaw;
    legs[i].foot.position.copy(end).add(V(Math.sin(fy) * 0.06, -0.045, Math.cos(fy) * 0.06));
    legs[i].foot.rotation.set(P.feet[i].pitch || 0, fy, 0);
  });
}

// helpers to build poses
function frame(pos, yaw) {
  const f = V(Math.sin(yaw), 0, Math.cos(yaw)), r = V(-Math.cos(yaw), 0, Math.sin(yaw));
  return (rx, y, fz) => pos.clone().setY(0).add(r.clone().multiplyScalar(rx)).add(f.clone().multiplyScalar(fz)).add(V(0, y, 0));
}
function standFeet(pos, yaw, spread = 0.1) {
  const L = frame(pos, yaw);
  return [{ p: L(spread, 0, 0.02) }, { p: L(-spread, 0, 0.02) }];
}
function walkFeet(pos, yaw, dist, stride = 0.55, spread = 0.1) {
  const L = frame(pos, yaw); const out = [];
  for (let i = 0; i < 2; i++) {
    const ph = (dist / stride + i * 0.5) % 1; // 0..1
    let fz, lift;
    if (ph < 0.6) { fz = lerp(0.2, -0.2, ph / 0.6); lift = 0; } else { const q = (ph - 0.6) / 0.4; fz = lerp(-0.2, 0.2, ease(q)); lift = Math.sin(q * Math.PI) * 0.07; }
    out.push({ p: L(i === 0 ? spread : -spread, lift, fz) });
  }
  return out;
}

// ---------------------------------------------------------------- phone (scene 2)
const phone = new THREE.Group(); scene.add(phone);
const phoneBody = mesh(rbox(0.076, 0.158, 0.009, 0.008, 3), mat('#18181b', 0.3)); phone.add(phoneBody);
const screenCanvas = document.createElement('canvas'); screenCanvas.width = 360; screenCanvas.height = 760;
const screenTex = new THREE.CanvasTexture(screenCanvas); screenTex.colorSpace = THREE.SRGBColorSpace;
const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.15), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
screen.position.z = 0.0047; phone.add(screen);
function drawBoxIcon(g, x, y, s, body, lidC) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = lidC; g.beginPath(); g.moveTo(-4, -120); g.lineTo(106, -150); g.lineTo(106, -20); g.lineTo(-4, -4); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.strokeRect(30, -110, 40, 40);
  g.fillStyle = body; g.fillRect(0, 0, 110, 130);
  g.fillStyle = body === '#1b1b1e' ? '#2c2c30' : '#e2e2de';
  for (let i = 0; i < 9; i++) g.fillRect(10 + i * 10.5, 8, 5, 52), g.fillRect(10 + i * 10.5, 70, 5, 52);
  g.fillStyle = '#111'; [[8, 134], [96, 134]].forEach(([a, b]) => { g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill(); });
  g.restore();
}
function drawScreen(lt) {
  const g = screenCanvas.getContext('2d'), w = 360, h = 760;
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const stop = ease(clamp(lt / 1.6));
  const off = lerp(2 * h, 0, stop);
  const posts = [
    (y) => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#f4c6a5'); gr.addColorStop(1, '#a86b52'); g.fillStyle = gr; g.fillRect(0, y, w, h);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(180, y + 330, 90, 0, 7); g.fill(); },
    (y) => { const gr = g.createLinearGradient(0, y, w, y + h); gr.addColorStop(0, '#8fc5d9'); gr.addColorStop(1, '#3d6a8a'); g.fillStyle = gr; g.fillRect(0, y, w, h);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(70, y + 220, 220, 260); },
    (y) => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#f6ede1'); gr.addColorStop(1, '#d9c3a6'); g.fillStyle = gr; g.fillRect(0, y, w, h);
      g.fillStyle = '#c49a6c'; g.fillRect(0, y + 560, w, 200);
      drawBoxIcon(g, 40, y + 400, 1.05, '#1b1b1e', '#b88a5c'); drawBoxIcon(g, 180, y + 410, 1.05, '#f1f1ee', '#ffffff');
      g.fillStyle = '#fff'; g.font = '800 30px Inter'; g.fillText('Foldable Storage Box', 20, y + 650);
      g.font = '600 22px Inter'; g.fillText('Muat selimut, bantal, baju ✨', 20, y + 684);
      g.fillStyle = '#fe2c55'; g.beginPath(); g.roundRect(20, y + 700, 150, 38, 10); g.fill();
      g.fillStyle = '#fff'; g.font = '800 20px Inter'; g.fillText('🛒 Beli sekarang', 30, y + 726); },
  ];
  posts.forEach((p, i) => { const y = off + (i - 2) * h; if (y > -h && y < h) p(y); });
  // right-side icons
  g.fillStyle = 'rgba(255,255,255,.92)';
  [300, 380, 460].forEach((y) => { g.beginPath(); g.arc(318, y, 20, 0, 7); g.fill(); });
  g.font = '700 22px Inter'; g.fillStyle = '#fff'; g.fillText('For You', 140, 46);
  if (lt > 1.75 && lt < 2.5) { // tap ripple
    const k = (lt - 1.75) / 0.75; g.strokeStyle = `rgba(255,255,255,${1 - k})`; g.lineWidth = 6;
    g.beginPath(); g.arc(150, 700, 20 + k * 50, 0, 7); g.stroke();
  }
  screenTex.needsUpdate = true;
}

// ---------------------------------------------------------------- scene state + timeline
function setMessy(m) { mess.visible = m; duvetMessy.visible = m; duvetTidy.visible = !m; wdStuff.visible = true; doorL.rotation.y = m ? -0.55 : 0; doorR.rotation.y = m ? 0.35 : 0; }
function resetAll() {
  black.reset(); white.reset(); spare.reset(); spare.g.visible = false;
  phone.visible = false; setMessy(true); bedPillows.forEach((p) => (p.visible = true));
}
function setCam(pos, target, fov = 42) {
  camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(target);
}
// box contents helpers
function duvetIn(k) { // 0 = in hands above, 1 = inside
  fDuvet2.visible = true; fDuvet2.position.set(0, BT + 0.12, 0);
  fDuvet.visible = true; fDuvet.position.set(0, lerp(0.62, BT + 0.31, ease(k)), lerp(0.12, 0, ease(k)));
}
function pillowIn(k) { fPillow.visible = k > 0; fPillow.position.set(0, lerp(0.66, BT + 0.43, ease(k)), lerp(0.1, 0.0, ease(k))); fPillow.rotation.set(0, 0, 0); }
function fillBlack() { duvetIn(1); pillowIn(1); }
function fillWhite(ks = [1, 1, 1, 1]) {
  whiteBase.visible = true; whiteBase.position.y = BT + 0.12;
  clothStacks.forEach((s, i) => { const k = ks[i]; s.visible = k > 0; const [x, z] = STACK_SLOTS[i]; s.position.set(lerp(x + 0.5, x, easeOut(k * 1.6)), lerp(0.75, STACK_FLOOR, ease(clamp(k * 1.6 - 0.6))), z); });
}
const bodyY = (b) => b.g.position.y + WH;

const SCENES = [
  { s: 0, e: 4, f: scene1 }, { s: 4, e: 6.3, f: scene2a }, { s: 6.3, e: 8, f: scene2b },
  { s: 8, e: 10.3, f: scene3a }, { s: 10.3, e: 12.6, f: scene3b }, { s: 12.6, e: 15, f: scene3c },
  { s: 15, e: 18.2, f: scene4a }, { s: 18.2, e: 20.3, f: scene4b }, { s: 20.3, e: 21, f: scene4c },
  { s: 21, e: 28, f: scene5 }, { s: 28, e: 30.01, f: scene6 },
];

// S1: sitting on the bed's foot end, hands gripping her head (seen from behind), pan to the messy room
function scene1(lt) {
  black.g.visible = white.g.visible = false;
  const pos = V(-1.0, 0.58, -0.32), yaw = 0, L = frame(pos, yaw);
  const rub = Math.sin(lt * 4.2) * 0.012;
  applyPose({ pos, yaw, lean: 0.12 + Math.sin(lt * 2) * 0.02, head: true,
    hands: [{ p: L(0.115, 1.17 + rub, 0.06), dir: V(0.2, 1, 0.15), palm: V(1, 0, 0.1), curl: 0.55, pole: V(0, 0, -0.2) },
            { p: L(-0.115, 1.17 - rub, 0.06), dir: V(-0.2, 1, 0.15), palm: V(-1, 0, 0.1), curl: 0.55, pole: V(0, 0, -0.2) }],
    feet: [{ p: L(0.13, 0, 0.38) }, { p: L(-0.13, 0, 0.36) }] });
  // camera: over her shoulder, then a slow pan across the mess
  const cp = kv(lt, [[0, [-0.72, 1.52, -1.3]], [1.3, [-0.7, 1.55, -1.25]], [4, [0.15, 1.75, -0.95]]]);
  const ct = kv(lt, [[0, [-1.0, 1.0, 0.5]], [1.3, [-0.9, 0.9, 0.6]], [4, [0.2, 0.15, 1.3]]]);
  setCam(cp, ct, kf(lt, [[0, 58], [4, 64]]));
}
// S2a: phone in her lap, over-the-shoulder; feed stops on the box
function scene2a(lt) {
  black.g.visible = white.g.visible = false;
  const pos = V(-1.0, 0.58, -0.32), yaw = 0, L = frame(pos, yaw);
  phone.visible = true; drawScreen(lt);
  const pp = L(0, 0.86, 0.3);
  phone.position.copy(pp); phone.rotation.set(0.95, Math.PI, 0); // screen tilted up toward her
  phone.updateMatrixWorld(true);
  const pl = (x, y, z) => phone.localToWorld(V(x, y, z));
  const tap = lt > 1.6 && lt < 2.0 ? Math.sin((lt - 1.6) / 0.4 * Math.PI) : 0;
  const scroll = lt < 1.6 ? Math.sin(lt * 9) * 0.5 + 0.5 : 0;
  const grip = (x, curl, thumb) => { const p = pl(x, -0.07, -0.035); return { p, dir: pl(x * 0.7, 0.03, -0.03).sub(p), palm: pl(-x * 0.6, 0, 0.04).sub(pl(0, 0, 0)), curl, thumb }; };
  applyPose({ pos, yaw, lean: 0.28, head: true,
    hands: [grip(0.04, 0.2, 0.2 + tap * 0.6 + scroll * 0.4), grip(-0.04, 0.25, 0.4)],
    feet: [{ p: L(0.13, 0, 0.38) }, { p: L(-0.13, 0, 0.36) }] });
  setCam(kv(lt, [[0, [-0.7, 1.42, -0.2]], [2.3, [-0.74, 1.36, -0.16]]]), kv(lt, [[0, [-1.0, 0.84, 0.0]], [2.3, [-1.0, 0.85, 0.0]]]), kf(lt, [[0, 44], [2.3, 36]]));
}
// S2b: the parcel arrives at the door, black + white boxes standing side by side
function scene2b(lt) {
  phone.visible = false;
  black.g.position.set(1.45, 0, -1.62); white.g.position.set(2.05, 0, -1.62); white.g.rotation.y = -0.08; black.g.rotation.y = 0.06;
  black.setLid(kf(lt, [[0.6, 0], [1.6, 1.85]]));
  person.visible = false; applyPose(null);
  setCam(kv(lt, [[0, [1.65, 1.2, 0.55]], [1.7, [1.7, 1.1, 0.15]]]), kv(lt, [[0, [1.74, 0.5, -1.65]], [1.7, [1.74, 0.45, -1.65]]]), 56);
}
// S3a: black box (brown lid open), hands lower a thick duvet then a pillow
const SPOT_B = V(0.4, 0, -0.95), SPOT_W = V(1.05, 0, -0.95);
function scene3a(lt) {
  black.g.position.copy(SPOT_B); white.g.position.copy(SPOT_W);
  black.setLid(1.85); white.setLid(1.85);
  const kd = clamp((lt - 0.1) / 1.0), kp = clamp((lt - 1.25) / 0.8);
  duvetIn(kd); pillowIn(kp);
  fillWhite([0, 0, 0, 0]); whiteBase.visible = true;
  const bx = (x, y, z) => black.body.localToWorld(V(x, y, z));
  black.g.updateMatrixWorld(true);
  const pos = V(0.4, 0.72, -0.5), yaw = Math.PI;
  // hands rest on top of the item being placed, then rise away
  let hy, hz, hw;
  if (lt < 1.2) { hy = fDuvet.position.y + 0.11; hz = fDuvet.position.z + 0.06; hw = 0.15; }
  else { hy = fPillow.position.y + 0.07; hz = fPillow.position.z + 0.05; hw = 0.13; if (lt > 2.05) hy += (lt - 2.05) * 0.8; }
  if (lt > 1.1 && lt < 1.3) hy += Math.sin((lt - 1.1) / 0.2 * Math.PI) * 0.12;
  applyPose({ pos, yaw, lean: 0.65,
    hands: [{ p: bx(hw, hy, hz), dir: V(-0.1, -0.5, -1), palm: V(0, -1, 0), curl: 0.2 },
            { p: bx(-hw, hy, hz), dir: V(0.1, -0.5, -1), palm: V(0, -1, 0), curl: 0.2 }],
    feet: standFeet(pos, yaw, 0.12) });
  setCam(kv(lt, [[0, [-0.5, 1.3, -0.45]], [2.3, [-0.4, 1.25, -0.55]]]), kv(lt, [[0, [0.45, 0.4, -0.95]], [2.3, [0.45, 0.38, -0.95]]]), 54);
}
// S3b: white box, folded clothes stacks go in one by one
function scene3b(lt) {
  black.g.position.copy(SPOT_B); white.g.position.copy(SPOT_W);
  black.setLid(1.85); white.setLid(1.85); fillBlack();
  const ks = [0, 1, 2, 3].map((i) => clamp((lt - 0.05 - i * 0.5) / 0.6));
  fillWhite(ks);
  white.g.updateMatrixWorld(true);
  const wx = (x, y, z) => white.body.localToWorld(V(x, y, z));
  const cur = Math.min(3, Math.floor(clamp(lt - 0.05, 0, 2.29) / 0.5));
  const st = clothStacks[cur].position;
  const pos = V(1.05, 0.8, -0.45), yaw = Math.PI, L = frame(pos, yaw);
  const top = st.y + 0.075;
  applyPose({ pos, yaw, lean: 0.48,
    hands: [{ p: wx(st.x + 0.13, top, st.z), dir: V(-0.2, -1, 0), palm: V(-1, -0.2, 0), curl: 0.3 },
            { p: wx(st.x - 0.13, top, st.z), dir: V(0.2, -1, 0), palm: V(1, -0.2, 0), curl: 0.3 }],
    feet: standFeet(pos, yaw, 0.12) });
  setCam(kv(lt, [[0, [1.95, 1.32, -0.45]], [2.3, [1.88, 1.26, -0.55]]]), kv(lt, [[0, [1.0, 0.36, -0.97]], [2.3, [1.02, 0.34, -0.97]]]), 52);
}
// S3c: low angle on the wheels while she pushes the black box
function scene3c(lt) {
  white.g.position.set(1.15, 0, -1.85); white.setLid(0); fillWhite();
  black.setLid(0); fillBlack();
  const x = kf(lt, [[0, 0.75], [2.4, 0.15]], (k) => k);
  black.g.position.set(x, 0, -0.95);
  black.roll(0.75 - x, Math.PI / 2);
  const pos = V(x + 0.52, 0.76, -0.95), yaw = -Math.PI / 2;
  applyPose({ pos, yaw, lean: 0.5,
    hands: [{ p: V(x + 0.25, 0.66, -1.07), dir: V(-1, -0.2, 0), palm: V(0, -1, 0), curl: 0.15 }, { p: V(x + 0.25, 0.66, -0.83), dir: V(-1, -0.2, 0), palm: V(0, -1, 0), curl: 0.15 }],
    feet: walkFeet(pos, yaw, 0.75 - x, 0.45, 0.11) });
  setCam(kv(lt, [[0, [0.0, 0.13, 0.1]], [2.4, [-0.05, 0.12, 0.05]]]), kv(lt, [[0, [0.55, 0.17, -0.95]], [2.4, [0.3, 0.17, -0.95]]]), 60);
}
// S4a: tracking shot, she pushes the full, closed black box across the floor (silent wheels)
function scene4a(lt) {
  setMessy(false);
  white.g.position.set(0.85, 0, -1.85); white.setLid(0); fillWhite();
  black.setLid(0); fillBlack();
  const z = kf(lt, [[0, 0.45], [3.2, -1.82]], (k) => lerp(k, ease(k), 0.5));
  black.g.position.set(0.22, 0, z); black.roll(0.45 - z, 0);
  const pos = V(0.22, 0.78, z + 0.52), yaw = Math.PI;
  applyPose({ pos, yaw, lean: 0.48,
    hands: [{ p: V(0.36, 0.665, z + 0.22), dir: V(0, -0.3, -1), palm: V(0, -1, 0), curl: 0.15 }, { p: V(0.08, 0.665, z + 0.22), dir: V(0, -0.3, -1), palm: V(0, -1, 0), curl: 0.15 }],
    feet: walkFeet(pos, yaw, 0.45 - z, 0.5, 0.11) });
  setCam(V(1.65, 0.62, z + 0.55), V(0.2, 0.42, z + 0.1), 60);
}
// S4b: top-down, she folds the empty spare white box flat
function scene4b(lt) {
  setMessy(false);
  black.g.position.set(0.22, 0, -1.82); white.g.position.set(0.85, 0, -1.85); fillBlack(); fillWhite();
  spare.g.visible = true; spare.g.position.set(-0.45, 0, -0.15); spare.setLid(0);
  const f = clamp((lt - 0.15) / 1.7);
  spare.setFold(f);
  spare.stowLid(clamp(lt / 0.5)); // lid swings behind the back panel first
  spare.g.updateMatrixWorld(true);
  const pos = V(-0.45, 0.52, 0.42), yaw = Math.PI, L = frame(pos, yaw);
  // hands press the panel currently folding
  const s = ease(clamp(f / 0.4)), fr = ease(clamp((f - 0.35) / 0.35)), bk = ease(clamp((f - 0.65) / 0.35));
  let hr, hl;
  if (f < 0.38) { hr = spare.right.localToWorld(V(0, BH * 0.95, 0)); hl = spare.left.localToWorld(V(0, BH * 0.95, 0)); }
  else if (f < 0.68) { hr = spare.front.localToWorld(V(-0.15, BH * 0.9, 0.02)); hl = spare.front.localToWorld(V(0.15, BH * 0.9, 0.02)); }
  else { hr = spare.back.localToWorld(V(-0.15, BH * 0.55, -0.03)); hl = spare.back.localToWorld(V(0.15, BH * 0.55, -0.03)); }
  hr.y += 0.035; hl.y += 0.035;
  applyPose({ pos, yaw, lean: 0.62,
    hands: [{ p: hr, dir: V(0, -0.5, -1), palm: V(0, -1, 0), curl: 0.15 }, { p: hl, dir: V(0, -0.5, -1), palm: V(0, -1, 0), curl: 0.15 }],
    feet: [{ p: L(0.12, 0, -0.08), pitch: 0 }, { p: L(-0.12, 0, -0.08) }] });
  // kneeling: override legs so knees rest on the floor and feet go back
  [0, 1].forEach((i) => {
    const sgn = i === 0 ? 1 : -1;
    const hip = L(sgn * 0.09, 0.48, 0), knee = L(sgn * 0.11, 0.07, 0.36), ank = L(sgn * 0.11, 0.07, 0.78);
    setSeg(legs[i].th, hip, knee); setSeg(legs[i].sh, knee, ank);
    legs[i].foot.position.copy(ank).add(V(0, -0.03, 0.06)); legs[i].foot.rotation.set(-1.2, yaw, 0);
  });
  setCam(kv(lt, [[0, [-1.45, 1.35, -0.2]], [2.1, [-1.38, 1.28, -0.18]]]), kv(lt, [[0, [-0.42, 0.18, -0.05]], [2.1, [-0.42, 0.12, -0.08]]]), 56);
}
// S4c: wide shot of the tidy room
function scene4c(lt) {
  setMessy(false); applyPose(null);
  black.g.position.set(0.22, 0, -1.82); white.g.position.set(0.85, 0, -1.85); fillBlack(); fillWhite();
  spare.g.visible = true; spare.setFold(1); spare.stowLid(1);
  spare.g.position.set(2.05, 0.3, 0.9); spare.g.rotation.set(0, -Math.PI / 2, -Math.PI / 2 + 0.12); // leaned against the wall
  setCam(kv(lt, [[0, [2.0, 1.65, 1.9]], [0.7, [1.95, 1.7, 2.0]]]), V(-0.1, 0.55, -1.3), 72);
}
// S5: close-up of both full, closed boxes; her hand taps the lid twice (satisfied)
function scene5(lt) {
  setMessy(false);
  black.g.position.set(0.22, 0, -1.82); white.g.position.set(0.85, 0, -1.85); fillBlack(); fillWhite();
  const top = WH + BH + 0.024;
  const pos = V(-0.15, 0.7, -1.42), yaw = Math.PI / 2 + 0.55;
  const tap = (lt > 0.6 && lt < 1.6) ? Math.abs(Math.sin((lt - 0.6) / 0.5 * Math.PI)) * 0.05 : 0;
  const away = clamp((lt - 1.9) / 0.6);
  const hp = V(lerp(0.26, -0.3, ease(away)), top + 0.045 + tap + away * 0.25, -1.74);
  applyPose({ pos, yaw, lean: 0.6,
    hands: [{ p: hp, dir: V(1, -0.15, -0.2), palm: V(0, -1, 0), curl: 0.12 }, { p: V(-0.5, 0.75, -1.45), palm: V(1, 0, 0), curl: 0.3 }],
    feet: standFeet(pos, yaw, 0.1) });
  if (lt > 2.6) applyPose(null);
  setCam(kv(lt, [[0, [0.6, 1.2, 0.05]], [7, [0.55, 1.08, -0.3]]]), kv(lt, [[0, [0.53, 0.38, -1.82]], [7, [0.53, 0.4, -1.83]]]), 60);
}
// S6: hero product shot, lids open showing the contents
function scene6(lt) {
  setMessy(false); applyPose(null);
  black.g.position.set(0.22, 0, -1.82); white.g.position.set(0.85, 0, -1.85); fillBlack(); fillWhite();
  black.setLid(1.85); white.setLid(1.85);
  setCam(kv(lt, [[0, [0.55, 1.4, 0.1]], [2, [0.54, 1.33, -0.05]]]), V(0.53, 0.42, -1.82), 60);
}

// ---------------------------------------------------------------- overlays
const $ = (id) => document.getElementById(id);
function show(el, a, dy = 0, sc = 1) { el.style.opacity = a; el.style.transform = `translateY(${dy}px) scale(${sc})`; }
const win = (t, t0, t1, fi = 0.3, fo = 0.25) => clamp((t - t0) / fi) * clamp((t1 - t) / fo);
const SUBS = [
  [0.4, 4.0, 'Pakaian, bantal, selimut… semua berselerak. Almari penuh, takde tempat nak simpan.'],
  [4.3, 8.0, 'Sampai aku jumpa box ni… nampak simple je tapi capacity besar.'],
  [8.3, 15.0, 'Muat selimut, bantal, baju… semua masuk. Roda senyap, senang nak tolak.'],
  [15.3, 21.0, 'Tolak je… senyap. Lipat bila tak guna. Bilik terus nampak luas.'],
  [21.2, 24.2, 'Sekarang bilik aku kemas. Korang yang bilik bersepah, cuba box ni. Worth it gila!'],
];
function overlays(t) {
  const a1 = win(t, 0.3, 3.9); show($('o1a'), a1, 0, 0.85 + 0.15 * backOut((t - 0.3) / 0.5));
  const a1b = win(t, 0.8, 3.9); show($('o1b'), a1b, (1 - ease(a1b)) * 30);
  show($('o2'), win(t, 4.3, 7.95), 0, 0.85 + 0.15 * backOut((t - 4.3) / 0.5));
  [8.4, 10.5, 12.8].forEach((s, i) => { const k = backOut((t - s) / 0.45); const a = clamp((t - s) / 0.2) * clamp((14.95 - t) / 0.25); const el = $('c' + i); el.style.opacity = a; el.style.transform = `translateX(${(1 - k) * -500}px)`; });
  const a4 = win(t, 15.4, 20.95); show($('o4'), a4, (1 - ease(a4)) * 40);
  show($('o5'), win(t, 21.3, 27.95), 0, 0.85 + 0.15 * backOut((t - 21.3) / 0.5));
  [24.3, 24.7, 25.1].forEach((s, i) => { const el = $('b' + i); const k = backOut((t - s) / 0.5); el.style.opacity = clamp((t - s) / 0.15) * clamp((27.95 - t) / 0.2); el.style.transform = `scale(${Math.max(0, k)})`; });
  [24.4, 24.9, 25.4].forEach((s, i) => { const el = $('l' + i); const a = clamp((t - s) / 0.3) * clamp((27.95 - t) / 0.2); el.style.opacity = a; el.style.transform = `translateY(${(1 - ease(a)) * 20}px)`; });
  show($('o6a'), clamp((t - 28.05) / 0.25), 0, backOut((t - 28.05) / 0.45));
  const a6 = clamp((t - 28.3) / 0.3); show($('o6b'), a6, 0, 1 + 0.04 * Math.sin(t * 10) * a6);
  const sub = SUBS.find(([s, e]) => t >= s && t < e);
  $('sub').style.opacity = sub ? win(t, sub[0], sub[1], 0.2, 0.2) : 0;
  if (sub) $('subt').textContent = sub[2];
}

// ---------------------------------------------------------------- render
const XF = 0.35;
const fade = $('fade');
function sceneAt(t) { for (let i = SCENES.length - 1; i >= 0; i--) if (t >= SCENES[i].s) return i; return 0; }
function draw(i, t) { resetAll(); SCENES[i].f(t - SCENES[i].s); renderer.render(scene, camera); }
window.renderAt = async (t) => {
  const i = sceneAt(t);
  overlays(t);
  if (i > 0 && t - SCENES[i].s < XF) {
    draw(i - 1, t);
    fade.src = renderer.domElement.toDataURL('image/jpeg', 0.95);
    await fade.decode();
    fade.style.opacity = 1 - ease((t - SCENES[i].s) / XF);
  } else fade.style.opacity = 0;
  draw(i, t);
};
window.DURATION = DUR;
await document.fonts.ready;
window.ready = true;
