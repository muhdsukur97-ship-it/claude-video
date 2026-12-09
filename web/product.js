// Solar LED Floodlight, modelled from the reference photo:
// black square body, recessed bezel, prismatic silver reflector around a large
// LED board, a lower ribbed band with a round digital battery display,
// side tilt knobs and a black U-bracket on a flat base plate.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ledPanelTex, ledEmissiveTex, prismTex, ribbedTex, drawDisplay, solarCellTex, glowTex } from './textures.js';

export const COLOR_TEMPS = {
  warm: new THREE.Color(1.0, 0.72, 0.42),
  neutral: new THREE.Color(1.0, 0.92, 0.8),
  white: new THREE.Color(0.9, 0.95, 1.0),
};

function gearShape(rOut, rIn, teeth) {
  const s = new THREE.Shape();
  const n = teeth * 2;
  for (let i = 0; i <= n * 4; i++) {
    const a = i / (n * 4) * Math.PI * 2;
    const ph = (i % 8) / 8;
    const r = ph < 0.5 ? rOut : rIn;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  return s;
}

export function buildLamp({ castShadow = true, withLight = true } = {}) {
  const root = new THREE.Group(); root.name = 'lamp';
  const body = new THREE.Group(); root.add(body); // tilts on knobs

  const black = new THREE.MeshPhysicalMaterial({ color: 0x0e0f12, roughness: 0.42, metalness: 0.0, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const blackMatte = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.7 });
  const W = 0.30, H = 0.315, D = 0.048;
  // main housing
  const housing = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 5, 0.018), black);
  body.add(housing);
  // front bezel frame (slightly raised, glossy)
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(W - 0.018, 0.232, 0.006, 3, 0.006),
    new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.25, clearcoat: 0.8 }));
  bezel.position.set(0, 0.032, D / 2 + 0.001); body.add(bezel);
  // reflector
  const prismMat = new THREE.MeshStandardMaterial({ map: prismTex(), metalness: 0.85, roughness: 0.28, emissive: 0xffffff, emissiveIntensity: 0, envMapIntensity: 1.3 });
  const refl = new THREE.Mesh(new THREE.PlaneGeometry(0.252, 0.2), prismMat);
  refl.position.set(0, 0.032, D / 2 + 0.0045); body.add(refl);
  prismMat.emissiveMap = prismMat.map;
  // LED board
  const ledMat = new THREE.MeshStandardMaterial({ map: ledPanelTex(), emissiveMap: ledEmissiveTex(), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.5 });
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.135), ledMat);
  led.position.set(0, 0.032, D / 2 + 0.0055); body.add(led);
  // glass cover
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.255, 0.203),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.12, metalness: 0, clearcoat: 1 }));
  glass.position.set(0, 0.032, D / 2 + 0.0068); body.add(glass);
  // lower ribbed band
  const rib = ribbedTex(); rib.repeat.set(1, 1);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x101013, roughness: 0.55, bumpMap: rib, bumpScale: 1.2 });
  const band = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.03, 0.062), ribMat);
  band.position.set(0, -0.118, D / 2 + 0.0012); body.add(band);
  // round display
  const dispCanvas = document.createElement('canvas'); dispCanvas.width = dispCanvas.height = 512;
  const dispTex = new THREE.CanvasTexture(dispCanvas); dispTex.colorSpace = THREE.SRGBColorSpace;
  const dispMat = new THREE.MeshStandardMaterial({ map: dispTex, emissiveMap: dispTex, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.2, metalness: 0 });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.037, 0.006, 48), new THREE.MeshStandardMaterial({ color: 0x2a2b30, metalness: 0.7, roughness: 0.3 }));
  ring.rotation.x = Math.PI / 2; ring.position.set(0, -0.118, D / 2 + 0.003); body.add(ring);
  const disp = new THREE.Mesh(new THREE.CircleGeometry(0.0335, 48), dispMat);
  disp.position.set(0, -0.118, D / 2 + 0.0062); body.add(disp);
  const dispGlass = new THREE.Mesh(new THREE.CircleGeometry(0.0335, 48), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.18, roughness: 0.02, clearcoat: 1, color: 0xffffff }));
  dispGlass.position.set(0, -0.118, D / 2 + 0.0066); body.add(dispGlass);
  // side ports (right side): USB-C + USB-A under a rubber flap
  const portGroup = new THREE.Group(); portGroup.position.set(W / 2 + 0.0005, 0.075, 0); body.add(portGroup);
  const portPlate = new THREE.Mesh(new RoundedBoxGeometry(0.004, 0.05, 0.03, 2, 0.0015), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 }));
  portGroup.add(portPlate);
  const usbc = new THREE.Mesh(new RoundedBoxGeometry(0.003, 0.0035, 0.0095, 2, 0.0015), new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.3 }));
  usbc.position.set(0.0015, 0.012, 0); portGroup.add(usbc);
  const usbcIn = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.0008, 0.0065), new THREE.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 1, roughness: 0.3 }));
  usbcIn.position.set(0.0018, 0.012, 0); portGroup.add(usbcIn);
  const usba = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.0055, 0.0135), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.3 }));
  usba.position.set(0.0015, -0.008, 0); portGroup.add(usba);
  const usbaTongue = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.0018, 0.012), new THREE.MeshStandardMaterial({ color: 0x1e5bd8, roughness: 0.4 }));
  usbaTongue.position.set(0.0019, -0.0072, 0); portGroup.add(usbaTongue);
  const flap = new THREE.Mesh(new RoundedBoxGeometry(0.004, 0.048, 0.028, 2, 0.002), new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.85 }));
  const flapPivot = new THREE.Group(); flapPivot.position.set(0.0035, 0.024, 0); portGroup.add(flapPivot);
  flap.position.set(0, -0.024, 0); flapPivot.add(flap);
  // power button on top edge
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 24), new THREE.MeshStandardMaterial({ color: 0x202024, roughness: 0.4 }));
  btn.position.set(0.09, H / 2 + 0.001, 0); body.add(btn);

  // knobs (body pivots here)
  const knobGeo = new THREE.ExtrudeGeometry(gearShape(0.024, 0.021, 10), { depth: 0.018, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 });
  knobGeo.translate(0, 0, -0.009);
  for (const s of [-1, 1]) {
    const k = new THREE.Mesh(knobGeo, blackMatte);
    k.rotation.y = Math.PI / 2; k.position.set(s * (W / 2 + 0.026), 0, 0);
    root.add(k);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 24), new THREE.MeshStandardMaterial({ color: 0x1d1d21, roughness: 0.3, metalness: 0.4 }));
    cap.rotation.z = Math.PI / 2; cap.position.set(s * (W / 2 + 0.038), 0, 0); root.add(cap);
  }
  // U bracket: flat black bars, side arms from knobs down to a bottom bar
  const bracketMat = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.35, clearcoat: 0.4 });
  const armH = 0.2;
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.008, armH, 0.03, 2, 0.003), bracketMat);
    arm.position.set(s * (W / 2 + 0.012), -armH / 2, 0); root.add(arm);
    const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 16, 1, false, 0, Math.PI / 2), bracketMat);
    elbow.rotation.x = Math.PI / 2; elbow.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI; elbow.position.set(s * (W / 2 + 0.001), -armH, 0);
    root.add(elbow);
  }
  const bar = new THREE.Mesh(new RoundedBoxGeometry(W + 0.002, 0.008, 0.03, 2, 0.003), bracketMat);
  bar.position.set(0, -armH - 0.011, 0); root.add(bar);
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.23, 0.01, 0.1, 2, 0.004), bracketMat);
  base.position.set(0, -armH - 0.02, 0.0); root.add(base);
  for (const s of [-1, 1]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.002, 0.012), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    slot.position.set(s * 0.07, -armH - 0.0145, 0.02); root.add(slot);
  }
  body.traverse(o => { if (o.isMesh) { o.castShadow = castShadow; o.receiveShadow = true; } });
  root.traverse(o => { if (o.isMesh) { o.castShadow = castShadow; } });

  // emitted light
  let spot = null, glowSprite = null;
  const lightTarget = new THREE.Object3D(); lightTarget.position.set(0, -0.6, 4); body.add(lightTarget);
  if (withLight) {
    spot = new THREE.SpotLight(0xffffff, 0, 40, THREE.MathUtils.degToRad(62), 0.75, 1.0);
    spot.position.set(0, 0.032, D / 2 + 0.03);
    spot.target = lightTarget;
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 0.2; spot.shadow.camera.far = 30; spot.shadow.bias = -0.0005; spot.shadow.normalBias = 0.02;
    body.add(spot);
  }
  const gm = new THREE.SpriteMaterial({ map: glowTex('255,255,255'), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  glowSprite = new THREE.Sprite(gm); glowSprite.scale.set(0.55, 0.55, 1); glowSprite.position.set(0, 0.032, D / 2 + 0.03); body.add(glowSprite);
  glowSprite.renderOrder = 10;

  let lastDisp = '';
  const api = {
    root, body, spot, glow: glowSprite, flapPivot, portGroup, dispMat,
    /** level 0..1 brightness, color THREE.Color, pct display */
    set({ level = 0, color = COLOR_TEMPS.white, pct = 98, display = 1, charging = false, spotScale = 1, glow = 1 }) {
      ledMat.emissive.copy(color);
      ledMat.emissiveIntensity = level * 1.15;
      prismMat.emissive.copy(color);
      prismMat.emissiveIntensity = level * 0.35;
      if (spot) { spot.color.copy(color); spot.intensity = level * 30 * spotScale; spot.visible = level > 0.001; }
      gm.color.copy(color); gm.opacity = Math.min(1, level * 0.7) * glow;
      glowSprite.visible = gm.opacity > 0.001;
      dispMat.emissiveIntensity = display * 1.4;
      const key = `${Math.round(pct)}|${charging}|${display > 0.05}`;
      if (key !== lastDisp) {
        lastDisp = key;
        const g = dispCanvas.getContext('2d');
        if (display > 0.05) drawDisplay(g, 512, 512, pct, '#ffffff', charging);
        else { g.fillStyle = '#050506'; g.fillRect(0, 0, 512, 512); }
        dispTex.needsUpdate = true;
      }
    },
  };
  api.set({ level: 0, display: 0 });
  return api;
}

export function buildSolarPanel() {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.34, 0.018, 2, 0.004), new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.4, metalness: 0.4 }));
  g.add(frame);
  const cells = new THREE.Mesh(new THREE.PlaneGeometry(0.225, 0.325), new THREE.MeshPhysicalMaterial({ map: solarCellTex(), roughness: 0.15, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }));
  cells.position.z = 0.0095; g.add(cells);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.25, 0.01), new THREE.MeshStandardMaterial({ color: 0x111111 }));
  leg.position.set(0, -0.06, -0.08); leg.rotation.x = -0.6; g.add(leg);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** simple flexible cable from a to b sagging */
export function cableGeometry(a, b, sag = 0.1, radius = 0.003) {
  const mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= sag;
  const curve = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).setY(a.y - sag * 0.6), mid, b.clone().lerp(mid, 0.5).setY(b.y - sag * 0.6), b]);
  return new THREE.TubeGeometry(curve, 48, radius, 8, false);
}

export function buildPhone() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.152, 0.008, 4, 0.006), new THREE.MeshPhysicalMaterial({ color: 0x22252b, metalness: 0.6, roughness: 0.25, clearcoat: 1 }));
  g.add(body);
  const c = document.createElement('canvas'); c.width = 360; c.height = 760;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.144), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.1 }));
  scr.position.z = 0.0042; g.add(scr);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { group: g, canvas: c, tex };
}
