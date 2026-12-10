#!/usr/bin/env node
// Guna: node scripts/new.mjs <nama-projek>  -> salin projects/_template ke projects/<nama-projek>
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const name = process.argv[2];
if (!name || !/^[a-z0-9-_]+$/i.test(name)) {
  console.error("Guna: node scripts/new.mjs <nama-projek>  (huruf, nombor, - atau _ sahaja)");
  process.exit(1);
}
const dest = path.join(ROOT, "projects", name);
if (fs.existsSync(dest)) {
  console.error(`Projek ${name} sudah wujud: ${dest}`);
  process.exit(1);
}
fs.cpSync(path.join(ROOT, "projects", "_template"), dest, { recursive: true });
console.log(`✅ Projek baru: ${dest}\n   Letak gambar dalam ${path.join(dest, "img")}, edit script.json, kemudian:\n   npm run render -- projects/${name}`);
