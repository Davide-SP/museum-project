import type { MuseumObject } from "@/data/objects";
import { analyzeImage, buildCloud } from "@/lib/sample-image";

/**
 * Forma di un oggetto pronta per la tela, con un numero fisso di "posti" (slots).
 *
 * Nella vetrina ogni oggetto ha tanti posti quante particelle. Nella composizione
 * "sfoglia" una sola nuvola passa da un oggetto all'altro: tutti gli oggetti usano lo
 * stesso numero di posti (quelli dell'oggetto più grande) e nei posti in più la
 * particella è trasparente, così la densità resta quella giusta per ogni oggetto.
 * L'ordine dei posti è mescolato: nel volo ogni particella va in un punto qualsiasi
 * del nuovo oggetto, non "scivola" per righe.
 *
 * Coordinate locali dell'oggetto: centro del soggetto, lato maggiore = 1.
 */

export type Shape = {
  object: MuseumObject;
  slots: number;
  position: Float32Array; // xyz
  color: Float32Array; // rgba
  edge: Float32Array;
  outward: Float32Array; // xy
  image: HTMLImageElement;
  width: number;
  height: number;
};

/** Stato di partenza di un volo (stessa forma dei dati della Shape). */
export type ShapeState = Pick<Shape, "position" | "color" | "edge" | "outward">;

/** Volo da un oggetto all'altro. */
export const MORPH_SECONDS = 1;
export const MORPH_STAGGER = 0.35; // quanto le partenze sono scaglionate
export const MORPH_ARC = 0.18; // quanto le traiettorie si incurvano (unità locali)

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

/** Numeri casuali per posto: restano gli stessi da un oggetto all'altro (niente salti). */
const randomCache = new Map<number, Float32Array>();
export function slotRandom(slots: number): Float32Array {
  let r = randomCache.get(slots);
  if (!r) {
    const rand = mulberry32(slots * 2654435761);
    r = new Float32Array(slots * 4);
    for (let i = 0; i < r.length; i++) r[i] = rand();
    randomCache.set(slots, r);
  }
  return r;
}

const shapeCache = new Map<string, Promise<Shape>>();

/** n particelle visibili su `slots` posti. In cache: rifare la stessa forma è gratis. */
export function prepareShape(object: MuseumObject, n: number, slots: number): Promise<Shape> {
  const key = `${object.slug}|${n}|${slots}`;
  let job = shapeCache.get(key);
  if (!job) {
    if (shapeCache.size > 40) shapeCache.clear();
    job = build(object, Math.min(n, slots), slots);
    shapeCache.set(key, job);
    job.catch(() => shapeCache.delete(key));
  }
  return job;
}

async function build(object: MuseumObject, n: number, slots: number): Promise<Shape> {
  const analysis = await analyzeImage(object.immagine, object.bounds);
  const cloud = buildCloud(analysis, n);
  const count = cloud.count;

  const position = new Float32Array(slots * 3);
  const color = new Float32Array(slots * 4);
  const edge = new Float32Array(slots);
  const outward = new Float32Array(slots * 2);

  // ordine mescolato dei posti
  const order = new Uint32Array(slots);
  for (let i = 0; i < slots; i++) order[i] = i;
  const rand = mulberry32(hash(object.slug));
  for (let i = slots - 1; i > 0; i--) {
    const j = (rand() * (i + 1)) | 0;
    const t = order[i];
    order[i] = order[j];
    order[j] = t;
  }

  for (let k = 0; k < slots; k++) {
    const slot = order[k];
    const src = k % Math.max(count, 1); // i posti in più ricopiano una particella esistente…
    position.set(cloud.position.subarray(src * 3, src * 3 + 3), slot * 3);
    color.set(cloud.color.subarray(src * 4, src * 4 + 4), slot * 4);
    if (k >= count) color[slot * 4 + 3] = 0; // …ma restano trasparenti
    edge[slot] = cloud.edge[src];
    outward.set(cloud.outward.subarray(src * 2, src * 2 + 2), slot * 2);
  }

  return { object, slots, position, color, edge, outward, image: cloud.image, width: cloud.width, height: cloud.height };
}

/** Centro del soggetto e lato maggiore, in unità del quadrato 1600×1600 (y verso l'alto). */
function frame(b: MuseumObject["bounds"]) {
  return { cx: b.x + b.w / 2 - 0.5, cy: 0.5 - (b.y + b.h / 2), side: Math.max(b.w, b.h) };
}

/**
 * Dove si trova ogni particella a un certo punto del volo (stessa formula dello shader),
 * nelle unità locali dell'oggetto di arrivo. Serve quando si cambia destinazione a metà.
 */
export function stateAt(from: ShapeState, to: Shape, random: Float32Array, progress: number): ShapeState {
  const n = to.slots;
  const out: ShapeState = {
    position: new Float32Array(n * 3),
    color: new Float32Array(n * 4),
    edge: new Float32Array(n),
    outward: new Float32Array(n * 2),
  };
  for (let i = 0; i < n; i++) {
    const m = Math.min(1, Math.max(0, progress * (1 + MORPH_STAGGER) - random[i * 4 + 2] * MORPH_STAGGER));
    const e = m * m * (3 - 2 * m);
    const arc = Math.sin(Math.PI * m) * MORPH_ARC * (0.4 + 0.6 * random[i * 4]);
    const angle = random[i * 4 + 1] * Math.PI * 2;
    for (let c = 0; c < 3; c++) {
      const a = from.position[i * 3 + c];
      out.position[i * 3 + c] = a + (to.position[i * 3 + c] - a) * e;
    }
    out.position[i * 3] += Math.cos(angle) * arc;
    out.position[i * 3 + 1] += Math.sin(angle) * arc;
    for (let c = 0; c < 4; c++) {
      const a = from.color[i * 4 + c];
      out.color[i * 4 + c] = a + (to.color[i * 4 + c] - a) * e;
    }
    out.edge[i] = from.edge[i] + (to.edge[i] - from.edge[i]) * e;
    for (let c = 0; c < 2; c++) {
      const a = from.outward[i * 2 + c];
      out.outward[i * 2 + c] = a + (to.outward[i * 2 + c] - a) * e;
    }
  }
  return out;
}

/** Porta uno stato dalle unità locali di un oggetto a quelle di un altro. */
export function convertState(state: ShapeState, from: MuseumObject["bounds"], to: MuseumObject["bounds"]): ShapeState {
  const a = frame(from);
  const b = frame(to);
  const position = new Float32Array(state.position.length);
  for (let i = 0; i < position.length; i += 3) {
    position[i] = (state.position[i] * a.side + a.cx - b.cx) / b.side;
    position[i + 1] = (state.position[i + 1] * a.side + a.cy - b.cy) / b.side;
  }
  return { ...state, position };
}
