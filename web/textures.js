import * as THREE from 'three';
import { canvasTex, rng } from './util.js';

function grain(g, w, h, r, n, alpha, color) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = color(r());
    g.globalAlpha = alpha * r();
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  g.globalAlpha = 1;
}

/** Wooden planks. vertical=true -> planks run vertically */
export function woodPlanks({ seed = 3, planks = 8, base = [120, 78, 45], vertical = true, gap = 0.012, size = 1024 } = {}) {
  return canvasTex(size, size, (g, w, h) => {
    const r = rng(seed);
    const pw = w / planks;
    for (let i = 0; i < planks; i++) {
      const v = 0.75 + r() * 0.4;
      const [R, G, B] = base.map(c => Math.min(255, c * v));
      g.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`;
      g.fillRect(i * pw, 0, pw, h);
      // grain lines
      for (let k = 0; k < 40; k++) {
        const x = i * pw + r() * pw;
        g.strokeStyle = `rgba(${R * 0.55 | 0},${G * 0.5 | 0},${B * 0.45 | 0},${0.15 + r() * 0.35})`;
        g.lineWidth = 0.5 + r() * 2.2;
        g.beginPath();
        let xx = x;
        g.moveTo(xx, 0);
        for (let y = 0; y <= h; y += 16) { xx += (r() - 0.5) * 2.5; g.lineTo(Math.min(i * pw + pw, Math.max(i * pw, xx)), y); }
        g.stroke();
      }
      // knots
      for (let k = 0; k < 2; k++) if (r() < 0.6) {
        const x = i * pw + pw * (0.25 + r() * 0.5), y = r() * h;
        const gr = g.createRadialGradient(x, y, 1, x, y, 10 + r() * 14);
        gr.addColorStop(0, `rgba(${R * 0.3 | 0},${G * 0.25 | 0},${B * 0.2 | 0},0.9)`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 10, 22, 0, 0, 7); g.fill();
      }
      // gap
      g.fillStyle = 'rgba(20,10,5,0.9)';
      g.fillRect(i * pw, 0, Math.max(2, w * gap), h);
      g.fillStyle = 'rgba(255,230,200,0.08)';
      g.fillRect(i * pw + w * gap + 1, 0, 2, h);
    }
    grain(g, w, h, r, 6000, 0.12, v => v < 0.5 ? '#000' : '#fff');
  }, {});
}
export function rotateTex(tex) { tex.rotation = Math.PI / 2; tex.center.set(0.5, 0.5); return tex; }

export function woodRough(seed = 5) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.15})`;
      g.lineWidth = 1 + r() * 3; const x = r() * w;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 10, h); g.stroke();
    }
  }, { linear: true });
}

export function groundTex(seed = 11) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#3d4a25'; g.fillRect(0, 0, w, h);
    // dirt patches
    for (let i = 0; i < 60; i++) {
      const x = r() * w, y = r() * h, rr = 30 + r() * 120;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, `rgba(${90 + r() * 30 | 0},${70 + r() * 20 | 0},${45},${0.5 + r() * 0.4})`);
      gr.addColorStop(1, 'rgba(90,70,45,0)');
      g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    // grass strokes
    for (let i = 0; i < 26000; i++) {
      const x = r() * w, y = r() * h, l = 3 + r() * 9;
      const gg = 70 + r() * 70;
      g.strokeStyle = `rgba(${gg * 0.55 | 0},${gg | 0},${gg * 0.3 | 0},${0.35 + r() * 0.5})`;
      g.lineWidth = 1 + r();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - l); g.stroke();
    }
    // dry leaves
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h;
      g.fillStyle = `rgba(${120 + r() * 60 | 0},${80 + r() * 40 | 0},${30 + r() * 20 | 0},${0.6 + r() * 0.4})`;
      g.save(); g.translate(x, y); g.rotate(r() * 6.28);
      g.beginPath(); g.ellipse(0, 0, 4 + r() * 5, 1.5 + r() * 2, 0, 0, 7); g.fill(); g.restore();
    }
  });
}

export function barkTex(seed = 21) {
  return canvasTex(512, 1024, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#4b3a2b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      const x = r() * w; const v = 40 + r() * 60;
      g.strokeStyle = `rgba(${v + 20 | 0},${v | 0},${v * 0.7 | 0},${0.3 + r() * 0.5})`;
      g.lineWidth = 2 + r() * 6;
      g.beginPath(); let xx = x; g.moveTo(xx, 0);
      for (let y = 0; y < h; y += 30) { xx += (r() - 0.5) * 10; g.lineTo(xx, y); }
      g.stroke();
    }
    for (let i = 0; i < 120; i++) { // lichen
      g.fillStyle = `rgba(${110 + r() * 40 | 0},${120 + r() * 40 | 0},${90},${0.15 + r() * 0.2})`;
      g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 14, 0, 7); g.fill();
    }
  });
}

export function leafClusterTex(seed = 31, hue = [40, 85, 30]) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 380; i++) {
      const a = r() * 6.28, d = Math.pow(r(), 0.6) * w * 0.46;
      const x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d;
      const v = 0.55 + r() * 0.7;
      g.fillStyle = `rgb(${hue[0] * v | 0},${hue[1] * v | 0},${hue[2] * v | 0})`;
      g.save(); g.translate(x, y); g.rotate(r() * 6.28);
      g.beginPath(); g.ellipse(0, 0, 18 + r() * 14, 6 + r() * 4, 0, 0, 7); g.fill();
      g.strokeStyle = `rgba(0,0,0,0.25)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.stroke();
      g.restore();
    }
  }, { clamp: true });
}

export function zincTex(seed = 41) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed);
    const ribs = 16;
    for (let x = 0; x < w; x++) {
      const v = 0.5 + 0.5 * Math.sin(x / w * ribs * Math.PI * 2);
      const c = 90 + v * 70;
      g.fillStyle = `rgb(${c | 0},${c * 0.98 | 0},${c * 0.95 | 0})`; g.fillRect(x, 0, 1, h);
    }
    for (let i = 0; i < 70; i++) { // rust streaks
      const x = r() * w, y = r() * h * 0.6, l = 40 + r() * 200;
      const gr = g.createLinearGradient(x, y, x, y + l);
      gr.addColorStop(0, `rgba(${130 + r() * 40 | 0},${60 + r() * 20 | 0},20,${0.3 + r() * 0.4})`);
      gr.addColorStop(1, 'rgba(120,60,20,0)');
      g.fillStyle = gr; g.fillRect(x, y, 6 + r() * 20, l);
    }
  });
}

export function matTex(seed = 51) { // tikar mengkuang weave
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed); const s = 16;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      const ia = ((x / s + y / s) % 2) === 0;
      const v = 0.8 + r() * 0.3;
      const band = Math.floor(y / 128) % 2 === 0 && Math.floor(x / 128) % 3 === 1;
      const base = band ? [150, 40, 50] : [205, 175, 115];
      g.fillStyle = `rgb(${base[0] * v | 0},${base[1] * v | 0},${base[2] * v | 0})`;
      g.fillRect(x, y, s, s);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      if (ia) g.fillRect(x, y, s, 2); else g.fillRect(x, y, 2, s);
    }
  });
}

export function batikTex(seed = 61) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#7a2e1f'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 128) for (let x = 0; x < w; x += 128) {
      const cx = x + 64 + ((y / 128) % 2) * 64, cy = y + 64;
      for (let k = 0; k < 8; k++) {
        g.save(); g.translate(cx % w, cy); g.rotate(k * Math.PI / 4);
        g.fillStyle = '#d9a441'; g.beginPath(); g.ellipse(0, -26, 10, 24, 0, 0, 7); g.fill();
        g.fillStyle = '#2f5d50'; g.beginPath(); g.ellipse(0, -26, 4, 12, 0, 0, 7); g.fill();
        g.restore();
      }
      g.fillStyle = '#f1e0b0'; g.beginPath(); g.arc(cx % w, cy, 9, 0, 7); g.fill();
    }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * w, r() * h, 2, 2); }
  });
}

export function nightSkyTex(seed = 71) {
  return canvasTex(2048, 1024, (g, w, h) => {
    const r = rng(seed);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#02040c'); gr.addColorStop(0.35, '#06102a'); gr.addColorStop(0.5, '#0e2244'); gr.addColorStop(0.52, '#0d1a30'); gr.addColorStop(1, '#05070c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      const y = Math.pow(r(), 1.4) * h * 0.5;
      g.fillStyle = `rgba(255,255,${220 + r() * 35 | 0},${r() * r() * 0.9})`;
      const s = r() < 0.03 ? 2.2 : 1.1; g.fillRect(r() * w, y, s, s);
    }
    for (let i = 0; i < 18; i++) { // wispy clouds
      const x = r() * w, y = h * (0.2 + r() * 0.25);
      const gg = g.createRadialGradient(x, y, 0, x, y, 160);
      gg.addColorStop(0, 'rgba(70,90,130,0.18)'); gg.addColorStop(1, 'rgba(70,90,130,0)');
      g.save(); g.translate(x, y); g.scale(3, 0.5); g.translate(-x, -y);
      g.fillStyle = gg; g.fillRect(x - 160, y - 160, 320, 320); g.restore();
    }
  });
}

export function glowTex(color = '255,240,210') {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, `rgba(${color},1)`); gr.addColorStop(0.15, `rgba(${color},0.6)`);
    gr.addColorStop(0.45, `rgba(${color},0.12)`); gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { clamp: true });
}

export function moonTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(81);
    const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.28, 'rgba(250,245,225,1)');
    gr.addColorStop(0.3, 'rgba(200,215,255,0.5)'); gr.addColorStop(0.5, 'rgba(120,150,220,0.12)'); gr.addColorStop(1, 'rgba(80,100,180,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const a = r() * 6.28, d = r() * 55;
      g.fillStyle = `rgba(180,175,160,${0.25 + r() * 0.3})`;
      g.beginPath(); g.arc(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 6 + r() * 16, 0, 7); g.fill();
    }
  }, { clamp: true });
}

// ---------- product textures ----------
export function ledPanelTex() {
  return canvasTex(1024, 720, (g, w, h) => {
    g.fillStyle = '#ecebe4'; g.fillRect(0, 0, w, h);
    const cols = 20, rows = 12;
    const mx = 42, my = 40;
    const dx = (w - 2 * mx) / (cols - 1), dy = (h - 2 * my) / (rows - 1);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = mx + i * dx, y = my + j * dy;
      g.fillStyle = '#d8d6cd'; g.fillRect(x - 13, y - 10, 26, 20);
      g.fillStyle = '#f6e9a6'; g.fillRect(x - 10, y - 7, 20, 14);
      g.fillStyle = '#ffe680'; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill();
    }
  }, { clamp: true });
}
export function ledEmissiveTex() {
  return canvasTex(1024, 720, (g, w, h) => {
    g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, h);
    const cols = 20, rows = 12, mx = 42, my = 40;
    const dx = (w - 2 * mx) / (cols - 1), dy = (h - 2 * my) / (rows - 1);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = mx + i * dx, y = my + j * dy;
      const gr = g.createRadialGradient(x, y, 0, x, y, 22);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, '#f0f0f0'); gr.addColorStop(1, 'rgba(160,160,160,0.0)');
      g.fillStyle = gr; g.fillRect(x - 24, y - 24, 48, 48);
    }
  }, { clamp: true });
}
/** prismatic reflector frame (outer ring with diamond texture, hole is covered by LED board) */
export function prismTex() {
  return canvasTex(1024, 820, (g, w, h) => {
    g.fillStyle = '#9da2a8'; g.fillRect(0, 0, w, h);
    const s = 17;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      const v = 150 + ((x * 7 + y * 13) % 60);
      g.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      g.beginPath(); g.moveTo(x + s / 2, y); g.lineTo(x + s, y + s / 2); g.lineTo(x + s / 2, y + s); g.lineTo(x, y + s / 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath(); g.moveTo(x + s / 2, y + 2); g.lineTo(x + s - 3, y + s / 2); g.lineTo(x + s / 2, y + s / 2); g.fill();
      g.fillStyle = 'rgba(40,45,55,0.35)';
      g.beginPath(); g.moveTo(x + s / 2, y + s - 2); g.lineTo(x + 3, y + s / 2); g.lineTo(x + s / 2, y + s / 2); g.fill();
    }
  }, { clamp: true });
}
export function ribbedTex() {
  return canvasTex(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y++) {
      const v = 128 + 110 * Math.sin(y / h * Math.PI * 2 * 24);
      g.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; g.fillRect(0, y, w, 1);
    }
  }, { linear: true });
}
/** circular display face with seven-segment percentage */
export function drawDisplay(g, w, h, pct, color = '#ffffff', charging = false) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#050506'; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.fill();
  g.strokeStyle = '#3a3a40'; g.lineWidth = w * 0.035; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - w * 0.02, 0, 7); g.stroke();
  const txt = String(Math.round(pct));
  const segW = w * 0.2, segH = w * 0.36;
  const totalW = txt.length * (segW + w * 0.06);
  let x0 = w / 2 - totalW / 2 - w * 0.06, y0 = h / 2 - segH / 2;
  for (const ch of txt) { sevenSeg(g, x0, y0, segW, segH, +ch, color); x0 += segW + w * 0.07; }
  g.fillStyle = color; g.font = `700 ${w * 0.13 | 0}px Poppins, sans-serif`; g.textBaseline = 'alphabetic';
  g.fillText('%', x0 - w * 0.02, y0 + segH);
  if (charging) {
    g.fillStyle = '#5dff7a';
    g.beginPath(); const cx = w / 2, cy = h * 0.84, s = w * 0.05;
    g.moveTo(cx + s * 0.2, cy - s * 1.2); g.lineTo(cx - s * 0.7, cy + s * 0.15); g.lineTo(cx, cy + s * 0.15);
    g.lineTo(cx - s * 0.2, cy + s * 1.2); g.lineTo(cx + s * 0.7, cy - s * 0.15); g.lineTo(cx, cy - s * 0.15); g.closePath(); g.fill();
  }
}
function sevenSeg(g, x, y, w, h, d, color) {
  const on = [
    [1, 1, 1, 1, 1, 1, 0], [0, 1, 1, 0, 0, 0, 0], [1, 1, 0, 1, 1, 0, 1], [1, 1, 1, 1, 0, 0, 1], [0, 1, 1, 0, 0, 1, 1],
    [1, 0, 1, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1, 1], [1, 1, 1, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 0, 1, 1]][d];
  const t = w * 0.2, sk = w * 0.12; // thickness, skew
  const P = (px, py) => [x + px + sk * (1 - py / h), y + py];
  const seg = (ax, ay, bx, by) => {
    g.beginPath();
    if (ay === by) { // horizontal
      const a = P(ax + t * 0.6, ay), b = P(bx - t * 0.6, by);
      g.moveTo(a[0], a[1]); g.lineTo(a[0] + t * 0.5, a[1] - t / 2); g.lineTo(b[0] - t * 0.5, b[1] - t / 2);
      g.lineTo(b[0], b[1]); g.lineTo(b[0] - t * 0.5, b[1] + t / 2); g.lineTo(a[0] + t * 0.5, a[1] + t / 2);
    } else {
      const a = P(ax, ay + t * 0.6), b = P(bx, by - t * 0.6);
      g.moveTo(a[0], a[1]); g.lineTo(a[0] + t / 2, a[1] + t * 0.5); g.lineTo(b[0] + t / 2, b[1] - t * 0.5);
      g.lineTo(b[0], b[1]); g.lineTo(b[0] - t / 2, b[1] - t * 0.5); g.lineTo(a[0] - t / 2, a[1] + t * 0.5);
    }
    g.closePath(); g.fill();
  };
  const S = [[0, 0, w, 0], [w, 0, w, h / 2], [w, h / 2, w, h], [0, h, w, h], [0, h / 2, 0, h], [0, 0, 0, h / 2], [0, h / 2, w, h / 2]];
  g.shadowColor = color; g.shadowBlur = w * 0.15;
  for (let i = 0; i < 7; i++) {
    g.fillStyle = on[i] ? color : 'rgba(255,255,255,0.045)';
    seg(...S[i]);
  }
  g.shadowBlur = 0;
}

export function solarCellTex() {
  return canvasTex(512, 768, (g, w, h) => {
    g.fillStyle = '#c9ccd2'; g.fillRect(0, 0, w, h);
    const cx = 4, cy = 6, m = 14; const cw = (w - m * 2) / cx, ch = (h - m * 2) / cy;
    for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
      const x = m + i * cw + 2, y = m + j * ch + 2;
      const gr = g.createLinearGradient(x, y, x + cw, y + ch);
      gr.addColorStop(0, '#1b2b55'); gr.addColorStop(0.5, '#0f1a3a'); gr.addColorStop(1, '#1c3068');
      g.fillStyle = gr; g.fillRect(x, y, cw - 4, ch - 4);
      g.strokeStyle = 'rgba(200,210,230,0.55)'; g.lineWidth = 1.2;
      for (let k = 1; k < 3; k++) { g.beginPath(); g.moveTo(x + (cw - 4) * k / 3, y); g.lineTo(x + (cw - 4) * k / 3, y + ch - 4); g.stroke(); }
      g.strokeStyle = 'rgba(200,210,230,0.18)'; g.lineWidth = 0.6;
      for (let k = 1; k < 12; k++) { g.beginPath(); g.moveTo(x, y + (ch - 4) * k / 12); g.lineTo(x + cw - 4, y + (ch - 4) * k / 12); g.stroke(); }
    }
  }, { clamp: true });
}

export function phoneScreenTex() {
  return canvasTex(360, 760, (g, w, h) => {
    g.fillStyle = '#05060a'; g.fillRect(0, 0, w, h);
  }, { clamp: true });
}
export function drawPhone(g, w, h, pct, t) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#0d1b3a'); gr.addColorStop(1, '#122a22');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // battery icon
  const bx = w * 0.27, by = h * 0.32, bw = w * 0.46, bh = h * 0.3;
  g.strokeStyle = '#e8ffe8'; g.lineWidth = 10; g.strokeRect(bx, by, bw, bh);
  g.fillStyle = '#e8ffe8'; g.fillRect(bx + bw * 0.32, by - 22, bw * 0.36, 16);
  const lvl = pct / 100;
  g.fillStyle = '#3ddc63'; g.fillRect(bx + 14, by + 14 + (bh - 28) * (1 - lvl), bw - 28, (bh - 28) * lvl);
  // bolt
  g.fillStyle = '#ffffff';
  const cx = w / 2, cy = by + bh / 2, s = 36;
  g.beginPath(); g.moveTo(cx + s * 0.25, cy - s * 1.3); g.lineTo(cx - s * 0.8, cy + s * 0.15); g.lineTo(cx - s * 0.05, cy + s * 0.15);
  g.lineTo(cx - s * 0.25, cy + s * 1.3); g.lineTo(cx + s * 0.8, cy - s * 0.15); g.lineTo(cx + s * 0.05, cy - s * 0.15); g.closePath(); g.fill();
  g.fillStyle = '#ffffff'; g.font = '700 64px Poppins, sans-serif'; g.textAlign = 'center';
  g.fillText(Math.round(pct) + '%', w / 2, h * 0.75);
  g.textAlign = 'left';
}
