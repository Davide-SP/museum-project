/**
 * Trasforma un'immagine scontornata in una nuvola di particelle.
 *
 * Per ogni particella calcola:
 *  - posizione di riposo (coordinate locali, la dimensione maggiore dell'oggetto vale 1)
 *  - colore del pixel da cui nasce (rgba)
 *  - "bordo": 1 sul contorno dell'oggetto, verso 0 andando all'interno
 *  - direzione verso l'esterno dell'oggetto (dove spingere le particelle di bordo)
 *  - quattro numeri casuali stabili (angolo, intensità, fase, dimensione)
 */

export type ParticleCloud = {
  count: number;
  image: HTMLImageElement; // la foto, per il piano nitido
  /** Dimensioni del soggetto in coordinate locali (il lato maggiore vale 1). */
  width: number;
  height: number;
  position: Float32Array; // xyz
  color: Float32Array; // rgba 0–1
  edge: Float32Array; // 0–1
  outward: Float32Array; // xy
  random: Float32Array; // 4 valori 0–1
};

type Bounds = { x: number; y: number; w: number; h: number };

const SAMPLE_SIDE = 480; // risoluzione di campionamento (lato maggiore)
const ALPHA_MIN = 24; // sotto questa opacità il pixel è sfondo
const EDGE_FALLOFF = 0.035; // quanto è "spesso" il bordo, in frazione del lato maggiore

/** Generatore pseudo-casuale con seme: stessa nuvola a ogni caricamento. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  await img.decode();
  return img;
}

export async function sampleImage(src: string, bounds: Bounds, count: number): Promise<ParticleCloud> {
  const img = await loadImage(src);
  const sx = bounds.x * img.naturalWidth;
  const sy = bounds.y * img.naturalHeight;
  const sw = bounds.w * img.naturalWidth;
  const sh = bounds.h * img.naturalHeight;

  const scale = SAMPLE_SIDE / Math.max(sw, sh);
  const W = Math.max(1, Math.round(sw * scale));
  const H = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;

  // --- Distanza dal bordo (chamfer 3-4, due passate). Fuori dall'immagine = sfondo.
  const N = W * H;
  const INF = 1e9;
  const dist = new Float32Array(N);
  for (let i = 0; i < N; i++) dist[i] = data[i * 4 + 3] > ALPHA_MIN ? INF : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : dist[y * W + x]);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (dist[i] === 0) continue;
      dist[i] = Math.min(dist[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (dist[i] === 0) continue;
      dist[i] = Math.min(dist[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
    }

  // --- Pixel candidati, pesati per opacità
  const candidates: number[] = [];
  const weights: number[] = [];
  let total = 0;
  for (let i = 0; i < N; i++) {
    const a = data[i * 4 + 3];
    if (a <= ALPHA_MIN) continue;
    candidates.push(i);
    total += a;
    weights.push(total);
  }

  const rand = mulberry32(hash(src));
  const maxSide = Math.max(W, H);
  const falloff = EDGE_FALLOFF * maxSide * 3; // in unità chamfer
  // Dimensioni locali esatte del ritaglio: le stesse del piano con la foto.
  const width = sw >= sh ? 1 : sw / sh;
  const height = sh >= sw ? 1 : sh / sw;

  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 4);
  const edge = new Float32Array(count);
  const outward = new Float32Array(count * 2);
  const random = new Float32Array(count * 4);

  for (let p = 0; p < count; p++) {
    // ricerca binaria sul peso cumulato
    const r = rand() * total;
    let lo = 0;
    let hi = weights.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (weights[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    const i = candidates[lo];
    const x = i % W;
    const y = (i / W) | 0;

    const px = x + rand();
    const py = y + rand();
    // stesse coordinate del piano con la foto: la particella sta sul suo pixel
    position[p * 3] = (px / W - 0.5) * width;
    position[p * 3 + 1] = (0.5 - py / H) * height;
    position[p * 3 + 2] = 0;

    color[p * 4] = data[i * 4] / 255;
    color[p * 4 + 1] = data[i * 4 + 1] / 255;
    color[p * 4 + 2] = data[i * 4 + 2] / 255;
    color[p * 4 + 3] = data[i * 4 + 3] / 255;

    edge[p] = Math.exp(-dist[i] / falloff);

    // la distanza cresce verso l'interno: l'esterno è il gradiente al contrario
    const gx = at(x + 1, y) - at(x - 1, y);
    const gy = at(x, y + 1) - at(x, y - 1);
    const len = Math.hypot(gx, gy) || 1;
    outward[p * 2] = -gx / len;
    outward[p * 2 + 1] = gy / len; // asse y dell'immagine invertito rispetto a WebGL

    random[p * 4] = rand();
    random[p * 4 + 1] = rand();
    random[p * 4 + 2] = rand();
    random[p * 4 + 3] = rand();
  }

  return { count, image: img, width, height, position, color, edge, outward, random };
}
