// Compresses item pictures into small WebP files the app can ship.
//
// Usage: node scripts/optimize-images.mjs <agencyId> <sourceDir>
//   e.g. node scripts/optimize-images.mjs bssa ~/Pictures/bssa
//
// Source files must be named after the item: `signal-7A.jpg`, `code-28B.png`, ... (jpg, jpeg, png, webp, avif, tiff).
// Output goes to src/agencies/<agencyId>/images/<name>.webp, replacing any existing picture for that item.
import { mkdir, readdir, stat } from 'node:fs/promises';
import { extname, basename, join, resolve } from 'node:path';
import sharp from 'sharp';

const WIDTH = 480;
const HEIGHT = 360;
const QUALITY = 58;
const NAME = /^(signal|code)-\d+[A-Z]?$/i;
const EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tif', '.tiff']);

const [agencyId, sourceDir] = process.argv.slice(2);
if (!agencyId || !sourceDir) {
  console.error('Usage: node scripts/optimize-images.mjs <agencyId> <sourceDir>');
  process.exit(1);
}

const outDir = resolve('src/agencies', agencyId, 'images');
await mkdir(outDir, { recursive: true });

let count = 0;
let bytes = 0;
for (const file of (await readdir(sourceDir)).sort()) {
  const ext = extname(file).toLowerCase();
  if (!EXTS.has(ext)) continue;
  const raw = basename(file, extname(file));
  if (!NAME.test(raw)) {
    console.warn(`skip ${file}: name must look like signal-7A or code-28B`);
    continue;
  }
  const [kind, number] = raw.split('-');
  const name = `${kind.toLowerCase()}-${number.toUpperCase()}`;
  const out = join(outDir, `${name}.webp`);
  await sharp(join(sourceDir, file))
    .rotate()
    .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'attention' })
    .webp({ quality: QUALITY, effort: 6 })
    .toFile(out);
  const size = (await stat(out)).size;
  bytes += size;
  count++;
  console.log(`${name}.webp  ${(size / 1024).toFixed(1)} KB`);
}
console.log(`\n${count} images, ${(bytes / 1024).toFixed(0)} KB total, in ${outDir}`);
