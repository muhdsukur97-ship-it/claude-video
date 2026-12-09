// 2D overlay: TikTok-style captions, comic SFX text, feature call-outs, CTA and end card.
import { clamp, lerp, smooth, easeOut, backOut, elasticOut, prog, window01 } from './util.js';

const YEL = '#FFD21F', ORA = '#FF6A13', NAVY = '#0E1A33';

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function wrapWords(g, words, maxW) {
  const lines = []; let cur = [];
  for (const w of words) {
    const test = [...cur, w].map(x => x.text).join(' ');
    if (g.measureText(test).width > maxW && cur.length) { lines.push(cur); cur = [w]; } else cur.push(w);
  }
  if (cur.length) lines.push(cur);
  return lines;
}

// ------------------------------------------------------------------ icons
const ICON = {
  sun(g, s) { g.beginPath(); g.arc(0, 0, s * 0.22, 0, 7); g.fill(); g.lineWidth = s * 0.07; g.lineCap = 'round'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(Math.cos(a) * s * 0.32, Math.sin(a) * s * 0.32); g.lineTo(Math.cos(a) * s * 0.46, Math.sin(a) * s * 0.46); g.stroke(); } },
  plug(g, s) { rr(g, -s * 0.16, -s * 0.12, s * 0.32, s * 0.36, s * 0.06); g.fill(); g.fillRect(-s * 0.1, -s * 0.34, s * 0.2, s * 0.24); g.fillStyle = NAVY; rr(g, -s * 0.07, -s * 0.3, s * 0.14, s * 0.06, s * 0.03); g.fill(); g.fillStyle = g.strokeStyle; g.lineWidth = s * 0.06; g.beginPath(); g.moveTo(0, s * 0.24); g.quadraticCurveTo(0, s * 0.42, s * 0.2, s * 0.44); g.stroke(); },
  battery(g, s, lvl = 1) { g.lineWidth = s * 0.06; rr(g, -s * 0.38, -s * 0.2, s * 0.7, s * 0.4, s * 0.06); g.stroke(); g.fillRect(s * 0.34, -s * 0.08, s * 0.07, s * 0.16); g.fillRect(-s * 0.32, -s * 0.14, s * 0.58 * lvl, s * 0.28); },
  phone(g, s) { g.lineWidth = s * 0.06; rr(g, -s * 0.18, -s * 0.36, s * 0.36, s * 0.72, s * 0.06); g.stroke(); g.beginPath(); g.moveTo(s * 0.04, -s * 0.18); g.lineTo(-s * 0.08, s * 0.03); g.lineTo(s * 0.02, s * 0.03); g.lineTo(-s * 0.04, s * 0.2); g.lineTo(s * 0.09, -s * 0.02); g.lineTo(-s * 0.01, -s * 0.02); g.closePath(); g.fill(); },
  bulb(g, s) { g.beginPath(); g.arc(0, -s * 0.08, s * 0.24, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(s * 0.1, s * 0.22); g.lineTo(-s * 0.1, s * 0.22); g.closePath(); g.fill(); g.fillRect(-s * 0.1, s * 0.26, s * 0.2, s * 0.05); g.fillRect(-s * 0.08, s * 0.34, s * 0.16, s * 0.05); },
  palette(g, s) { const cs = ['#FFB45A', '#FFF1D6', '#E6F0FF']; cs.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc((i - 1) * s * 0.26, 0, s * 0.15, 0, 7); g.fill(); }); },
  display(g, s) { g.lineWidth = s * 0.06; g.beginPath(); g.arc(0, 0, s * 0.36, 0, 7); g.stroke(); g.font = `900 ${s * 0.3 | 0}px Poppins`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('98', -s * 0.03, s * 0.02); g.font = `700 ${s * 0.12 | 0}px Poppins`; g.fillText('%', s * 0.2, s * 0.08); },
  drop(g, s) { g.beginPath(); g.moveTo(0, -s * 0.38); g.bezierCurveTo(s * 0.3, -s * 0.02, s * 0.3, s * 0.34, 0, s * 0.34); g.bezierCurveTo(-s * 0.3, s * 0.34, -s * 0.3, -s * 0.02, 0, -s * 0.38); g.fill(); },
  clock(g, s) { g.lineWidth = s * 0.07; g.beginPath(); g.arc(0, 0, s * 0.34, 0, 7); g.stroke(); g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.22); g.moveTo(0, 0); g.lineTo(s * 0.15, s * 0.08); g.stroke(); },
  bag(g, s) { // yellow shopping bag
    g.fillStyle = YEL; rr(g, -s * 0.34, -s * 0.18, s * 0.68, s * 0.56, s * 0.08); g.fill();
    g.strokeStyle = YEL; g.lineWidth = s * 0.07; g.beginPath(); g.arc(0, -s * 0.18, s * 0.17, Math.PI, 0); g.stroke();
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(-s * 0.13, -s * 0.06, s * 0.035, 0, 7); g.arc(s * 0.13, -s * 0.06, s * 0.035, 0, 7); g.fill();
  },
};
function iconBadge(g, x, y, s, name, bg = YEL, fg = NAVY, arg) {
  g.save(); g.translate(x, y);
  g.fillStyle = bg; g.beginPath(); g.arc(0, 0, s / 2, 0, 7); g.fill();
  g.fillStyle = fg; g.strokeStyle = fg;
  ICON[name](g, s * 0.82, arg);
  g.restore();
}

// ------------------------------------------------------------------ captions
function captions(g, t, W, H, D) {
  const lines = D.lips.lines;
  for (const id in lines) {
    const L = lines[id];
    for (let i = 0; i < L.segs.length; i++) {
      const [a, b] = L.segs[i];
      const ta = L.start + a, tb = L.start + b;
      const next = L.segs[i + 1] ? L.start + L.segs[i + 1][0] : tb + 0.35;
      if (t < ta - 0.05 || t > Math.min(next, tb + 0.35)) continue;
      const text = L.subs[i];
      const words = text.split(' ').map(w => ({ text: w }));
      // word timing proportional to letters
      const total = words.reduce((s, w) => s + w.text.length + 1, 0);
      let acc = 0;
      for (const w of words) { w.t0 = ta + (tb - ta) * acc / total; acc += w.text.length + 1; w.t1 = ta + (tb - ta) * acc / total; }
      const fs = Math.round(W * 0.058);
      g.font = `900 ${fs}px Poppins`;
      const wl = wrapWords(g, words, W * 0.84);
      const lh = fs * 1.22;
      const y0 = H * 0.735 - (wl.length - 1) * lh / 2;
      const pop = backOut(prog(t, ta - 0.05, ta + 0.12));
      g.save(); g.translate(W / 2, y0); g.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop); g.globalAlpha = clamp(pop * 1.5);
      g.textBaseline = 'middle'; g.lineJoin = 'round';
      wl.forEach((ln, li) => {
        const str = ln.map(w => w.text).join(' ');
        let x = -g.measureText(str).width / 2;
        for (const w of ln) {
          const ww = g.measureText(w.text).width;
          const active = t >= w.t0 && t < w.t1 + 0.05;
          g.lineWidth = fs * 0.2; g.strokeStyle = 'rgba(0,0,0,0.92)';
          g.strokeText(w.text, x, li * lh);
          g.fillStyle = active ? YEL : (t >= w.t1 ? '#ffffff' : '#ffffff');
          g.fillText(w.text, x, li * lh);
          x += ww + g.measureText(' ').width;
        }
      });
      g.restore();
    }
  }
}

// ------------------------------------------------------------------ feature call-out
function callout(g, t, W, H, t0, t1, icon, title, sub, opts = {}) {
  if (t < t0 || t > t1) return;
  const a = easeOut(prog(t, t0, t0 + 0.35)), b = 1 - smooth(prog(t, t1 - 0.25, t1));
  const k = a * b;
  const s = W / 1080;
  g.save();
  g.globalAlpha = k;
  const x = lerp(-W * 0.6, W * 0.07, a), y = H * 0.115;
  g.font = `${Math.round(92 * s)}px Anton`;
  const tw = Math.max(g.measureText(title).width + 170 * s, (opts.minW || 520) * s);
  // panel
  g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 30 * s;
  g.fillStyle = 'rgba(10,18,36,0.82)'; rr(g, x, y, tw, 230 * s, 26 * s); g.fill();
  g.shadowBlur = 0;
  g.fillStyle = ORA; rr(g, x, y, 14 * s, 230 * s, 7 * s); g.fill();
  iconBadge(g, x + 92 * s, y + 80 * s, 110 * s, icon, YEL, NAVY, opts.arg);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.fillText(title, x + 168 * s, y + 118 * s);
  g.font = `700 ${Math.round(38 * s)}px Poppins`; g.fillStyle = YEL;
  g.fillText(sub, x + 40 * s, y + 195 * s);
  if (opts.extra) opts.extra(g, x, y, tw, s);
  g.restore();
}

// ------------------------------------------------------------------ main
export function drawOverlay(g, t, W, H, D) {
  const s = W / 1080;
  // title card (hook)
  if (t < 1.75) {
    const k = smooth(prog(t, 0.25, 0.7)) * (1 - smooth(prog(t, 1.45, 1.75)));
    g.save(); g.globalAlpha = k; g.textAlign = 'center';
    g.font = `${Math.round(64 * s)}px Anton`; g.lineWidth = 12 * s; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineJoin = 'round';
    g.strokeText('OMAR MENCARI DURIAN', W / 2, H * 0.12); g.fillStyle = '#fff'; g.fillText('OMAR MENCARI DURIAN', W / 2, H * 0.12);
    g.font = `${Math.round(88 * s)}px Anton`; g.strokeText('TENGAH MALAM 🌙'.replace(' 🌙', ''), W / 2, H * 0.12 + 98 * s); g.fillStyle = YEL; g.fillText('TENGAH MALAM', W / 2, H * 0.12 + 98 * s);
    g.restore();
  }
  // DUSSS!
  if (t > 1.8 && t < 2.9) {
    const k = elasticOut(prog(t, 1.8, 2.15)), out = 1 - smooth(prog(t, 2.6, 2.9));
    g.save(); g.translate(W * 0.3 + Math.sin(t * 90) * 8 * s * (1 - prog(t, 1.8, 2.3)), H * 0.27); g.rotate(-0.15); g.scale(k, k); g.globalAlpha = out;
    // burst
    g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = (i % 2 ? 150 : 230) * s; g.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 0.85); } g.closePath();
    g.fillStyle = YEL; g.fill(); g.lineWidth = 8 * s; g.strokeStyle = '#111'; g.stroke();
    g.font = `${Math.round(150 * s)}px Anton`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 16 * s; g.strokeStyle = '#111'; g.strokeText('DUSSS!', 0, 6 * s); g.fillStyle = ORA; g.fillText('DUSSS!', 0, 6 * s);
    g.restore();
  }
  // "12 – 14 JAM" badge
  if (t > 35.6 && t < 40.1) {
    const k = backOut(prog(t, 35.6, 36.0)) * (1 - smooth(prog(t, 39.8, 40.1)));
    g.save(); g.translate(W * 0.72, H * 0.2); g.rotate(0.06); g.scale(k, k);
    g.fillStyle = ORA; g.beginPath(); g.arc(0, 0, 170 * s, 0, 7); g.fill(); g.lineWidth = 8 * s; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `${Math.round(92 * s)}px Anton`; g.fillText('12–14', 0, 10 * s);
    g.font = `900 ${Math.round(52 * s)}px Poppins`; g.fillText('JAM', 0, 72 * s);
    g.font = `700 ${Math.round(26 * s)}px Poppins`; g.fillText('TAHAN LAMA', 0, -82 * s);
    g.restore();
  }
  // scene 5 call-outs
  callout(g, t, W, H, 41.95, 43.95, 'sun', 'CAS SOLAR', 'Guna tenaga matahari');
  callout(g, t, W, H, 44.05, 46.55, 'plug', 'USB TYPE-C', 'Cas mudah guna kabel');
  callout(g, t, W, H, 46.65, 51.05, 'battery', '4800mAh', 'Bateri kapasiti besar', { arg: 1 });
  callout(g, t, W, H, 51.15, 54.55, 'phone', 'POWER BANK', 'Boleh cas telefon');
  callout(g, t, W, H, 57.05, 58.5, 'bulb', '4 MOD', 'Mod pencahayaan', { minW: 640,
    extra(g, x, y, tw, s) { const m = D.state.mode ?? 0; for (let i = 0; i < 4; i++) { const on = (m === 0 ? 0 : m - 1) === i; g.fillStyle = on ? YEL : 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(x + 420 * s + i * 52 * s, y + 85 * s, (on ? 20 : 15) * s, 0, 7); g.fill(); } } });
  callout(g, t, W, H, 58.6, 59.75, 'palette', '3 WARNA', 'Warm • Neutral • White');
  if (t > 58.6 && t < 59.8) { // colour temperature chips (as on the product sheet)
    const names = [['WARM', '3000K', '#F2B35C'], ['NEUTRAL', '4000K', '#EDE6D6'], ['WHITE', '6500K', '#DDE7F5']];
    const ci = D.state.colorIdx ?? 0;
    const k = easeOut(prog(t, 58.7, 59.0)) * (1 - smooth(prog(t, 59.55, 59.8)));
    g.save(); g.globalAlpha = k;
    names.forEach(([n, kv, c], i) => {
      const x = W * 0.06 + i * W * 0.3, y = H * 0.79, w = W * 0.27, h = 130 * s;
      g.fillStyle = c; rr(g, x, y, w, h, 18 * s); g.fill();
      if (i === ci) { g.lineWidth = 8 * s; g.strokeStyle = ORA; g.stroke(); }
      g.fillStyle = NAVY; g.textAlign = 'center'; g.font = `900 ${Math.round(40 * s)}px Poppins`; g.fillText(n, x + w / 2, y + 58 * s);
      g.font = `700 ${Math.round(32 * s)}px Poppins`; g.fillText(kv, x + w / 2, y + 102 * s);
    });
    g.restore();
  }
  callout(g, t, W, H, 59.85, 61.6, 'display', 'PAPARAN DIGITAL', 'Pantau bateri dengan mudah');
  callout(g, t, W, H, 61.7, 65.5, 'drop', 'IP65', 'Kalis air & tahan lasak');
  // CTA in scene 6
  if (t > 75.0 && t < 82.0) {
    const k = backOut(prog(t, 75.0, 75.45)) * (1 - smooth(prog(t, 81.7, 82.0)));
    const bob = Math.sin(t * 6) * 10 * s;
    g.save(); g.translate(W * 0.2, H * 0.88 + bob); g.scale(k, k);
    g.shadowColor = 'rgba(255,210,31,0.8)'; g.shadowBlur = 40 * s;
    g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 92 * s, 0, 7); g.fill(); g.shadowBlur = 0;
    ICON.bag(g, 120 * s);
    g.restore();
    // arrow + label
    g.save(); g.globalAlpha = k;
    g.fillStyle = YEL; g.strokeStyle = '#111'; g.lineWidth = 10 * s; g.lineJoin = 'round';
    g.font = `${Math.round(66 * s)}px Anton`; g.textAlign = 'left';
    const lx = W * 0.32, ly = H * 0.875 + bob * 0.5;
    g.strokeText('TEKAN BEG KUNING', lx, ly); g.fillText('TEKAN BEG KUNING', lx, ly);
    g.font = `900 ${Math.round(34 * s)}px Poppins`; g.fillStyle = '#fff'; g.strokeText('untuk dapatkan sekarang!', lx, ly + 52 * s); g.fillText('untuk dapatkan sekarang!', lx, ly + 52 * s);
    // animated arrow pointing at the bag
    const ax = W * 0.31 - 20 * s + Math.sin(t * 8) * 12 * s, ay = H * 0.86;
    g.fillStyle = ORA; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + 40 * s, ay - 26 * s); g.lineTo(ax + 40 * s, ay + 26 * s); g.closePath(); g.fill();
    g.restore();
  }
  const s6b = D.lips.lines.s6b, tStamp = s6b ? s6b.start + s6b.segs[2][0] : 78.4;
  if (t > tStamp && t < 82.0) { // HARGA MURAH stamp
    const k = elasticOut(prog(t, tStamp, tStamp + 0.5)) * (1 - smooth(prog(t, 81.7, 82.0)));
    g.save(); g.translate(W * 0.8, H * 0.075); g.rotate(-0.1); g.scale(k * 0.8, k * 0.8);
    g.fillStyle = '#E3262B'; rr(g, -230 * s, -85 * s, 460 * s, 170 * s, 24 * s); g.fill(); g.lineWidth = 8 * s; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `${Math.round(54 * s)}px Anton`; g.fillText('HARGA', 0, -12 * s);
    g.fillStyle = YEL; g.font = `${Math.round(78 * s)}px Anton`; g.fillText('MURAH!', 0, 66 * s);
    g.restore();
  }
  if (false) {
    const k = backOut(prog(t, 80.4, 80.7)) * (1 - smooth(prog(t, 81.75, 82.0)));
    g.save(); g.translate(W / 2, H * 0.61); g.scale(k, k); g.textAlign = 'center';
    g.font = `${Math.round(70 * s)}px Anton`; g.lineWidth = 12 * s; g.strokeStyle = '#111'; g.lineJoin = 'round';
    g.strokeText('JANGAN LEPASKAN PELUANG!', 0, 0); g.fillStyle = YEL; g.fillText('JANGAN LEPASKAN PELUANG!', 0, 0);
    g.restore();
  }
  captions(g, t, W, H, D);
  // end card
  if (t >= 82.0) {
    const k = easeOut(prog(t, 82.1, 82.6));
    g.save(); g.globalAlpha = k; g.textAlign = 'center';
    g.font = `${Math.round(110 * s)}px Anton`; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 20 * s;
    g.fillText('LAMPU SOLAR', W / 2, H * 0.12);
    g.fillStyle = ORA; g.font = `${Math.round(120 * s)}px Anton`; g.fillText('LED FLOODLIGHT', W / 2, H * 0.12 + 125 * s);
    g.shadowBlur = 0;
    g.font = `900 ${Math.round(40 * s)}px Poppins`; g.fillStyle = '#fff'; g.fillText('CERAH  •  JIMAT  •  TAHAN LAMA', W / 2, H * 0.12 + 200 * s);
    g.restore();
    // feature row
    const feats = [['sun', 'SOLAR'], ['plug', 'TYPE-C'], ['battery', '4800mAh'], ['phone', 'POWER BANK'], ['drop', 'IP65']];
    feats.forEach(([ic, lb], i) => {
      const kk = backOut(prog(t, 82.4 + i * 0.1, 82.8 + i * 0.1));
      const x = W * (0.1 + i * 0.2), y = H * 0.7;
      g.save(); g.globalAlpha = clamp(kk); g.translate(x, y); g.scale(kk, kk);
      iconBadge(g, 0, 0, 120 * s, ic, YEL, NAVY, 1);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 ${Math.round(28 * s)}px Poppins`; g.fillText(lb, 0, 100 * s);
      g.restore();
    });
    // CTA button
    const kb = backOut(prog(t, 83.0, 83.4)); const pulse = 1 + Math.sin(t * 7) * 0.03;
    g.save(); g.translate(W / 2, H * 0.84); g.scale(kb * pulse, kb * pulse);
    g.fillStyle = YEL; rr(g, -420 * s, -75 * s, 840 * s, 150 * s, 75 * s); g.fill();
    g.save(); g.translate(-320 * s, 0); ICON.bag(g, 0); g.fillStyle = NAVY; g.beginPath(); g.arc(0, 0, 52 * s, 0, 7); g.fill(); g.translate(0, -6 * s); ICON.bag(g, 80 * s); g.restore();
    g.fillStyle = NAVY; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.round(64 * s)}px Anton`; g.fillText('BELI DI BEG KUNING', 40 * s, 4 * s);
    g.restore();
    g.save(); g.globalAlpha = smooth(prog(t, 83.3, 83.7)); g.textAlign = 'center'; g.font = `700 ${Math.round(36 * s)}px Poppins`; g.fillStyle = '#fff';
    g.fillText('Harga promosi • Stok terhad!', W / 2, H * 0.84 + 125 * s); g.restore();
  }
}
