#!/usr/bin/env node
// Guna:
//   node scripts/render.mjs projects/<nama>                 -> out/<nama>.mp4 + preview
//   node scripts/render.mjs projects/<nama> --still 3.5     -> out/<nama>-3.5s.png (satu frame)
//   node scripts/render.mjs projects/<nama> --check         -> semak script.json sahaja
//   pilihan: --out fail.mp4  --scale 0.5 (render cepat resolusi rendah)  --no-preview
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const FPS = 30;
const DEFAULT_SEC = 4;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const dirArg = args.find((a, i) => !a.startsWith("--") && !(i > 0 && ["--out", "--still", "--scale"].includes(args[i - 1])));
if (!dirArg) {
  console.error("Guna: node scripts/render.mjs projects/<nama> [--still SAAT] [--check] [--out FAIL] [--scale 0.5]");
  process.exit(1);
}
const dir = path.resolve(process.cwd(), dirArg);
const scriptPath = fs.statSync(dir).isDirectory() ? path.join(dir, "script.json") : dir;
const projDir = path.dirname(scriptPath);
const name = path.basename(projDir);
const script = JSON.parse(fs.readFileSync(scriptPath, "utf8"));

const probe = (f) => {
  try {
    return parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());
  } catch {
    return NaN;
  }
};

// ---- semak & lengkapkan ----
const KNOWN = ["tag", "headline", "fakta", "point", "stat", "quote", "image", "timeline", "vs", "case", "text", "icon", "divider", "spacer", "row", "product", "switcher", "features", "badges", "cta", "battery"];
const problems = [];
const checkAsset = (p, where) => {
  if (!p || /^(https?:|data:)/.test(p)) return;
  if (!fs.existsSync(path.join(projDir, p))) problems.push(`${where}: fail tiada -> ${p}`);
};
checkAsset(script.music?.src, "music");
checkAsset(script.voiceover?.src, "voiceover");
checkAsset(script.sfx?.pop, "sfx.pop");
checkAsset(script.sfx?.whoosh, "sfx.whoosh");
checkAsset(script.brand?.logo, "brand.logo");
const walk = (blocks, where) =>
  blocks.forEach((b, j) => {
    const w = `${where} blok ${j + 1} (${b.type})`;
    if (!KNOWN.includes(b.type)) problems.push(`${w}: jenis blok tak dikenali`);
    if (["image", "product", "switcher"].includes(b.type)) checkAsset(b.src, w);
    if (b.type === "vs") [b.left, b.right].forEach((s) => checkAsset(s?.src, w));
    if (b.type === "row") walk(b.blocks ?? [], w);
    if (b.sfx) checkAsset(b.sfx, w);
  });
script.scenes.forEach((s, i) => {
  const w = `scene ${i + 1}`;
  checkAsset(s.bg, `${w} bg`);
  checkAsset(s.audio, `${w} audio`);
  if (s.duration == null && s.audio && fs.existsSync(path.join(projDir, s.audio))) {
    const d = probe(path.join(projDir, s.audio));
    if (d > 0) s.duration = Math.round((d + 0.5) * 100) / 100;
  }
  if (s.duration == null) s.duration = DEFAULT_SEC;
  walk(s.blocks ?? [], w);
  (s.blocks ?? []).forEach((b, j) => {
    if (b.at != null && b.at >= s.duration) problems.push(`${w} blok ${j + 1}: at=${b.at}s melebihi durasi scene (${s.duration}s)`);
  });
});
const total = script.scenes.reduce((n, s) => n + s.duration, 0);
if (script.voiceover?.src && fs.existsSync(path.join(projDir, script.voiceover.src))) {
  const vo = probe(path.join(projDir, script.voiceover.src));
  if (vo > total + 0.5) problems.push(`voiceover ${vo.toFixed(1)}s lebih panjang dari jumlah scene ${total.toFixed(1)}s — panjangkan scene`);
}
console.log(`📋 ${name}: ${script.scenes.length} scene, ${total.toFixed(1)}s`);
if (problems.length) {
  console.log("⚠️  Masalah:\n  - " + problems.join("\n  - "));
  if (problems.some((p) => p.includes("tiada") || p.includes("tak dikenali"))) process.exit(2);
}
if (flag("--check")) process.exit(0);

// ---- props & browser ----
fs.mkdirSync(path.join(ROOT, ".render"), { recursive: true });
fs.mkdirSync(path.join(ROOT, "out"), { recursive: true });
const propsFile = path.join(ROOT, ".render", `${name}.json`);
fs.writeFileSync(propsFile, JSON.stringify(script, null, 2));

const findBrowser = () => {
  if (process.env.REMOTION_BROWSER_EXECUTABLE) return process.env.REMOTION_BROWSER_EXECUTABLE;
  const base = "/opt/pw-browsers";
  if (!fs.existsSync(base)) return undefined;
  for (const d of fs.readdirSync(base).filter((x) => x.startsWith("chromium_headless_shell-")).sort().reverse()) {
    const p = path.join(base, d, "chrome-headless-shell-linux64", "chrome-headless-shell");
    if (fs.existsSync(p)) return p;
  }
  return undefined;
};
const browser = findBrowser();
const common = [`--props=${propsFile}`, `--public-dir=${projDir}`, ...(browser ? [`--browser-executable=${browser}`] : [])];
if (opt("--scale")) common.push(`--scale=${opt("--scale")}`);

const run = (cmd) => {
  const r = spawnSync("npx", ["remotion", ...cmd], { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (flag("--still")) {
  const sec = parseFloat(opt("--still") ?? "1");
  const out = path.resolve(opt("--out") ?? path.join(ROOT, "out", `${name}-${sec}s.png`));
  run(["still", "src/index.ts", "BedahFakta", out, `--frame=${Math.round(sec * FPS)}`, ...common]);
  console.log(`✅ ${out}`);
  process.exit(0);
}

const out = path.resolve(opt("--out") ?? path.join(ROOT, "out", `${name}.mp4`));
run(["render", "src/index.ts", "BedahFakta", out, ...common]);
console.log(`✅ Video: ${out}`);

// ---- preview: 1 frame setiap scene (diambil hampir hujung scene) ----
if (!flag("--no-preview")) {
  const sheet = out.replace(/\.mp4$/, "-preview.jpg");
  const tmp = path.join(ROOT, ".render", `${name}-frames`);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  let acc = 0;
  script.scenes.forEach((s, i) => {
    const at = acc + s.duration * 0.88;
    acc += s.duration;
    execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", at.toFixed(2), "-i", out, "-frames:v", "1", "-vf", "scale=270:-1", path.join(tmp, `f${String(i).padStart(3, "0")}.jpg`)]);
  });
  const cols = Math.min(6, script.scenes.length);
  const rows = Math.ceil(script.scenes.length / cols);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-pattern_type", "glob", "-i", path.join(tmp, "f*.jpg"), "-vf", `tile=${cols}x${rows}:padding=6:color=0x222222`, "-frames:v", "1", sheet]);
  console.log(`🖼  Preview: ${sheet}`);
}
