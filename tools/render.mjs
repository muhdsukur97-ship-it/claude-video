// Deterministic frame renderer: serves the project over HTTP, opens web/index.html
// in headless Chromium (SwiftShader WebGL), calls window.renderAt(t) for every
// frame and pipes the JPEG frames straight into ffmpeg.
//
// usage: node tools/render.mjs <out.mp4> [startFrame] [endFrame] [--scale 0.5]
//        node tools/render.mjs --still <t> <out.jpg> [--scale 0.5]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/timeline.json'), 'utf8'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav' };

const args = process.argv.slice(2);
let scale = 1;
const si = args.indexOf('--scale');
if (si >= 0) { scale = parseFloat(args[si + 1]); args.splice(si, 2); }

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const W = Math.round(TL.width * scale), H = Math.round(TL.height * scale);
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('[omar]')) console.log('[page]', m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/web/index.html?w=${W}&h=${H}${process.env.Q ? "&" + process.env.Q : ""}`);
await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });

async function frame(t) {
  const b64 = await page.evaluate(tt => window.renderAt(tt), t);
  return Buffer.from(b64, 'base64');
}

if (args[0] === '--stills') {
  for (const ts of args[1].split(',')) {
    const t0 = Date.now();
    fs.writeFileSync(path.join(args[2], `s_${ts}.jpg`), await frame(parseFloat(ts)));
    console.log('still', ts, 'ms', Date.now() - t0);
  }
} else if (args[0] === '--still') {
  const t = parseFloat(args[1]);
  const t0 = Date.now();
  fs.writeFileSync(args[2], await frame(t));
  console.log('still', t, 'ms', Date.now() - t0);
} else {
  const out = args[0];
  const total = Math.round(TL.duration * TL.fps);
  const f0 = parseInt(args[1] ?? '0'), f1 = Math.min(parseInt(args[2] ?? String(total)), total);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(TL.fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const buf = await frame(f / TL.fps);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - f0) % 30 === 0) {
      const el = (Date.now() - t0) / 1000, done = f - f0 + 1;
      console.log(`frame ${f}/${f1}  ${(el / done).toFixed(2)}s/f  eta ${((f1 - f) * el / done / 60).toFixed(1)}min`);
    }
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
}
await browser.close();
server.close();
