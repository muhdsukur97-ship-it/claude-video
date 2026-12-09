// Drive anim/index.html in headless Chromium and write frames / an MP4.
// node anim/render.cjs preview 1.5 5 9 ...   -> out/anim_preview/*.jpg
// node anim/render.cjs video [workers]        -> out/storage_box_tiktok_3d.mp4
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = __dirname, OUT = path.join(ROOT, '..', 'out');
const FPS = 30, DUR = JSON.parse(fs.readFileSync(path.join(__dirname, 'timing.json'), 'utf8')).duration;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(rsp);
    }).listen(0, () => res(srv));
  });
}
async function page(browser, port) {
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  p.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await p.goto(`http://127.0.0.1:${port}/index.html`);
  await p.waitForFunction('window.ready === true', null, { timeout: 120000 });
  return p;
}
async function shot(p, t, file) { await p.evaluate((t) => window.renderAt(t), t); await p.screenshot({ path: file, type: 'jpeg', quality: 93 }); }
(async () => {
  const [mode, ...args] = process.argv.slice(2);
  const srv = await serve(), port = srv.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  if (mode === 'preview') {
    const dir = process.env.PREVIEW_DIR || path.join(OUT, 'anim_preview'); fs.mkdirSync(dir, { recursive: true });
    const p = await page(browser, port);
    for (const t of args.map(Number)) { const t0 = Date.now(); await shot(p, t, path.join(dir, `f_${t.toFixed(2).padStart(5, '0')}.jpg`)); console.log('t', t, Date.now() - t0, 'ms'); }
  } else {
    const workers = Number(args[0] || 4), n = FPS * DUR;
    const dir = path.join(OUT, 'anim_frames'); fs.mkdirSync(dir, { recursive: true });
    let next = 0, done = 0; const t0 = Date.now();
    await Promise.all(Array.from({ length: workers }, async () => {
      const p = await page(browser, port);
      while (next < n) { const i = next++; const f = path.join(dir, `${String(i).padStart(4, '0')}.jpg`);
        if (!fs.existsSync(f)) await shot(p, i / FPS, f);
        if (++done % 30 === 0) console.log(`${done}/${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
    }));
    const mp4 = path.join(OUT, 'storage_box_tiktok_3d.mp4');
    // soundtrack from anim/audio/build_audio.py (voiceover + music); silent track if it has not been built
    const mix = path.join(OUT, 'audio_mix.wav');
    const audioIn = fs.existsSync(mix) ? ['-i', mix] : ['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo'];
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.jpg'),
      ...audioIn, '-map', '0:v', '-map', '1:a', '-t', String(DUR), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', mp4]);
    console.log('wrote', mp4);
  }
  await browser.close(); srv.close();
})();
