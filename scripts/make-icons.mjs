// Renders the app icon PNGs (matching public/favicon.svg) without native dependencies.
// Usage: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [15, 23, 42];
const SHIELD = [30, 58, 138];
const GOLD = [251, 191, 36];

function shieldPolygon() {
  const pts = [[256, 72], [400, 128], [400, 252]];
  const bez = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    return [0, 1].map((i) => u ** 3 * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t ** 3 * p3[i]);
  };
  for (let t = 0.05; t <= 1; t += 0.05) pts.push(bez([400, 252], [400, 340], [340, 404], [256, 440], t));
  for (let t = 0.05; t <= 1; t += 0.05) pts.push(bez([256, 440], [172, 404], [112, 340], [112, 252], t));
  pts.push([112, 128]);
  return pts;
}
const POLY = shieldPolygon();

function inside(x, y) {
  let c = false;
  for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) {
    const [xi, yi] = POLY[i];
    const [xj, yj] = POLY[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function segDist(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
function edgeDist(x, y) {
  let d = Infinity;
  for (let i = 0; i < POLY.length; i++) d = Math.min(d, segDist(x, y, POLY[i], POLY[(i + 1) % POLY.length]));
  return d;
}

// Color at a point in the 512x512 design space; `rounded` controls the background corner radius.
function colorAt(x, y, rounded) {
  if (rounded) {
    const r = 96;
    const cx = Math.max(r, Math.min(512 - r, x));
    const cy = Math.max(r, Math.min(512 - r, y));
    if (Math.hypot(x - cx, y - cy) > r) return null;
  }
  if (segDist(x, y, [176, 196], [336, 196]) <= 20 || segDist(x, y, [256, 196], [256, 352]) <= 20) return GOLD;
  if (edgeDist(x, y) <= 10) return GOLD;
  if (inside(x, y)) return SHIELD;
  return BG;
}

function render(size, rounded) {
  const ss = 4;
  const px = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let pxi = 0; pxi < size; pxi++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const x = ((pxi + (sx + 0.5) / ss) / size) * 512;
          const y = ((py + (sy + 0.5) / ss) / size) * 512;
          const c = colorAt(x, y, rounded);
          if (c) { r += c[0]; g += c[1]; b += c[2]; a += 255; }
        }
      }
      const n = ss * ss;
      const o = (py * size + pxi) * 4;
      const cover = a / 255;
      px[o] = cover ? r / cover : 0;
      px[o + 1] = cover ? g / cover : 0;
      px[o + 2] = cover ? b / cover : 0;
      px[o + 3] = a / n;
    }
  }
  return encodePng(size, size, px);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// iOS applies its own corner mask, so the touch icon and maskable icon are full-bleed squares.
writeFileSync('public/apple-touch-icon.png', render(180, false));
writeFileSync('public/pwa-192.png', render(192, true));
writeFileSync('public/pwa-512.png', render(512, false));
console.log('Icons written to public/');
