/**
 * Trasforma un'immagine scontornata in una nuvola di particelle.
 *
 * Due passi:
 *  1. analyzeImage (una volta per immagine, in cache): legge i pixel del soggetto e
 *     calcola la distanza dal bordo.
 *  2. buildCloud (a ogni cambio del numero di particelle): distribuisce le particelle
 *     su una griglia con scarto casuale, in modo che coprano l'oggetto in modo uniforme.
 *     Con una distribuzione del tutto casuale si formano grumi e buchi, e dai buchi
 *     si vede lo sfondo chiaro (i "puntini bianchi").
 *
 * Per ogni particella:
 *  - posizione di riposo (coordinate locali, il lato maggiore dell'oggetto vale 1)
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

export type ImageAnalysis = {
  src: string;
  image: HTMLImageElement;
  W: number;
  H: number;
  data: Uint8ClampedArray;
  dist: Float32Array;
  width: number;
  height: number;
  /** Area del soggetto in pixel di campionamento, pesata per opacità. */
  area: number;
  candidates: Int32Array;
  weights: Float64Array; // peso cumulato, per i riempimenti casuali
};

const SAMPLE_SIDE = 640; // risoluzione di campionamento (lato maggiore): più alta = colori e dettagli più nitidi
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

const cache = new Map<string, Promise<ImageAnalysis>>();

export function analyzeImage(src: string, bounds: Bounds): Promise<ImageAnalysis> {
  let job = cache.get(src);
  if (!job) {
    job = analyze(src, bounds);
    cache.set(src, job);
    job.catch(() => cache.delete(src));
  }
  return job;
}

async function analyze(src: string, bounds: Bounds): Promise<ImageAnalysis> {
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

  // --- Pixel del soggetto, pesati per opacità
  const cand: number[] = [];
  const wts: number[] = [];
  let total = 0;
  for (let i = 0; i < N; i++) {
    const a = data[i * 4 + 3];
    if (a <= ALPHA_MIN) continue;
    cand.push(i);
    total += a / 255;
    wts.push(total);
  }

  return {
    src,
    image: img,
    W,
    H,
    data,
    dist,
    // Dimensioni locali esatte del ritaglio: le stesse del piano con la foto.
    width: sw >= sh ? 1 : sw / sh,
    height: sh >= sw ? 1 : sh / sw,
    area: total,
    candidates: Int32Array.from(cand),
    weights: Float64Array.from(wts),
  };
}

export function buildCloud(a: ImageAnalysis, count: number): ParticleCloud {
  const { W, H, data, dist, width, height, candidates, weights, area } = a;
  const rand = mulberry32(hash(a.src));

  // --- 1. Griglia con scarto casuale: celle di lato s, una particella per cella,
  //        accettata con probabilità pari all'opacità del pixel (bordi morbidi).
  const s = Math.sqrt(area / Math.max(count, 1));
  const px: number[] = [];
  const py: number[] = [];
  for (let gy = 0; gy < H; gy += s) {
    for (let gx = 0; gx < W; gx += s) {
      const x = gx + rand() * s;
      const y = gy + rand() * s;
      if (x >= W || y >= H) continue;
      const alpha = data[((y | 0) * W + (x | 0)) * 4 + 3];
      if (alpha <= ALPHA_MIN || rand() * 255 > alpha) continue;
      px.push(x);
      py.push(y);
    }
  }

  // --- 2. Numero esatto: se sono troppe ne togliamo a caso (in modo uniforme),
  //        se sono poche aggiungiamo punti casuali pesati per opacità.
  while (px.length > count) {
    const k = (rand() * px.length) | 0;
    px[k] = px[px.length - 1];
    py[k] = py[py.length - 1];
    px.pop();
    py.pop();
  }
  const total = weights[weights.length - 1] ?? 0;
  while (px.length < count && total > 0) {
    const r = rand() * total;
    let lo = 0;
    let hi = weights.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (weights[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    const i = candidates[lo];
    px.push((i % W) + rand());
    py.push(((i / W) | 0) + rand());
  }

  // --- 3. Attributi
  const n = px.length;
  const maxSide = Math.max(W, H);
  const falloff = EDGE_FALLOFF * maxSide * 3; // in unità chamfer
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : dist[y * W + x]);

  const position = new Float32Array(n * 3);
  const color = new Float32Array(n * 4);
  const edge = new Float32Array(n);
  const outward = new Float32Array(n * 2);
  const random = new Float32Array(n * 4);

  for (let p = 0; p < n; p++) {
    const x = px[p] | 0;
    const y = py[p] | 0;
    const i = y * W + x;

    // stesse coordinate del piano con la foto: la particella sta sul suo pixel
    position[p * 3] = (px[p] / W - 0.5) * width;
    position[p * 3 + 1] = (0.5 - py[p] / H) * height;

    color[p * 4] = data[i * 4] / 255;
    color[p * 4 + 1] = data[i * 4 + 1] / 255;
    color[p * 4 + 2] = data[i * 4 + 2] / 255;
    // le particelle sono già distribuite in base all'opacità: qui piene, per non lasciare velature
    color[p * 4 + 3] = 1;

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

  return { count: n, image: a.image, width, height, position, color, edge, outward, random };
}
