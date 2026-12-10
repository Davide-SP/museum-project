// Misura il riquadro dei pixel visibili (alpha > soglia) di ogni PNG in public/objects.
// Uso: node scripts/measure-objects.mjs
// Supporta PNG RGBA 8 bit non interlacciati (il formato degli oggetti scontornati).
import { readFileSync, readdirSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { join } from "node:path";

const DIR = join(import.meta.dirname, "..", "public", "objects");
const ALPHA_THRESHOLD = 8;

function decodeAlpha(buf) {
  let pos = 8;
  let width = 0, height = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) {
        throw new Error("Serve un PNG RGBA 8 bit non interlacciato");
      }
    } else if (type === "IDAT") idat.push(data);
    pos += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const bpp = 4, stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const r = raw[src + x];
      const a = x >= bpp ? out[dst + x - bpp] : 0;
      const b = y > 0 ? out[dst - stride + x] : 0;
      const c = x >= bpp && y > 0 ? out[dst - stride + x - bpp] : 0;
      let v;
      switch (filter) {
        case 0: v = r; break;
        case 1: v = r + a; break;
        case 2: v = r + b; break;
        case 3: v = r + ((a + b) >> 1); break;
        case 4: {
          const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
          v = r + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
          break;
        }
        default: throw new Error(`Filtro PNG sconosciuto ${filter}`);
      }
      out[dst + x] = v & 255;
    }
  }
  return { width, height, rgba: out };
}

for (const file of readdirSync(DIR).filter((f) => f.endsWith(".png")).sort()) {
  const { width, height, rgba } = decodeAlpha(readFileSync(join(DIR, file)));
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  let area = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const alpha = rgba[(y * width + x) * 4 + 3];
      if (alpha > ALPHA_THRESHOLD) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      // stessa soglia del campionamento delle particelle (ALPHA_MIN in sample-image.ts)
      if (alpha >= 24) area += alpha / 255;
    }
  const r = (v) => Math.round(v * 10000) / 10000;
  console.log(
    `${file}: bounds { x: ${r(x0 / width)}, y: ${r(y0 / height)}, w: ${r((x1 - x0 + 1) / width)}, h: ${r((y1 - y0 + 1) / height)} }, coverage: ${r(area / (width * height))}`
  );
}
