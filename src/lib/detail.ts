import { objects, type MuseumObject } from "@/data/objects";

/*
 * Stato condiviso della pagina di dettaglio (overlay sopra la gallery).
 *
 * L'overlay è aperto quando l'indirizzo è /[slug] di un oggetto. Per chiuderlo si torna
 * indietro nella cronologia: così il tasto "indietro" del browser e il pulsante "chiudi"
 * fanno la stessa cosa. Perché funzioni anche aprendo direttamente un indirizzo, sotto
 * all'overlay ci deve essere una voce "/" della gallery (vedi ensureGalleryEntry).
 */

export function objectFromPath(pathname: string | null): MuseumObject | null {
  if (!pathname) return null;
  const slug = pathname.replace(/^\/+|\/+$/g, "");
  return objects.find((o) => o.slug === slug) ?? null;
}

export function neighbours(slug: string) {
  const i = objects.findIndex((o) => o.slug === slug);
  const n = objects.length;
  return { prev: objects[(i - 1 + n) % n], next: objects[(i + 1) % n] };
}

/** C'è una voce "/" della gallery subito sotto quella del dettaglio nella cronologia. */
let galleryEntry = false;

/** L'oggetto da cui si è aperto il dettaglio: alla chiusura il focus torna lì. */
let trigger: string | null = null;

/** Chiamato dai link della gallery: il dettaglio si apre sopra la voce "/". */
export function openedFromGallery(slug: string) {
  galleryEntry = true;
  trigger = slug;
}

export function hasGalleryEntry() {
  return galleryEntry;
}

/**
 * Apertura diretta di un indirizzo (/daruma): la cronologia ha solo quella voce, quindi
 * "indietro" uscirebbe dal sito. La trasformiamo in "/" e ci aggiungiamo sopra il
 * dettaglio: indietro torna alla gallery.
 */
export function ensureGalleryEntry(slug: string) {
  if (galleryEntry) return;
  galleryEntry = true;
  trigger = slug;
  rewriting = true;
  window.history.replaceState(null, "", "/");
  window.history.pushState(null, "", `/${slug}`);
  // L'indirizzo passa per un istante da "/": non è una chiusura
  setTimeout(() => {
    rewriting = false;
  }, 500);
}

let rewriting = false;

/** La cronologia è in riscrittura (apertura diretta): ignorare il passaggio da "/". */
export function isRewritingHistory() {
  return rewriting;
}

export function takeTrigger(): string | null {
  const t = trigger;
  trigger = null;
  return t;
}

/*
 * Oggetto "sollevato": le sue particelle sono passate alla tela del dettaglio, quindi
 * nella gallery la sua nuvola sfuma (e ricompare quando il dettaglio la riporta a posto).
 */
type Listener = () => void;
const liftListeners = new Set<Listener>();
let lifted: string | null = null;

export function getLifted() {
  return lifted;
}

export function setLifted(slug: string | null) {
  if (slug === lifted) return;
  lifted = slug;
  liftListeners.forEach((fn) => fn());
}

export function subscribeLifted(fn: Listener) {
  liftListeners.add(fn);
  return () => {
    liftListeners.delete(fn);
  };
}
