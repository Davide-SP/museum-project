/**
 * Parametri dell'effetto, condivisi tra orologio, tela WebGL e pannello di prova.
 *
 * DEFAULTS è l'unica fonte dei valori predefiniti: il pulsante "Copia valori" del
 * pannello produce un blocco con questa stessa forma, da incollare qui.
 *
 * Distanze (dispersione, deriva, soffio) = frazioni del lato maggiore dell'oggetto.
 */

export const DEFAULTS = {
  bpm: 12,
  holdSeconds: 0.2,
  dwell: 0,
  countDesktop: 50000,
  countMobile: 25000,
  sizeMin: 1,
  sizeMax: 1.5,
  opacityComposed: 1,
  opacityDispersed: 0.5,
  farFade: 0.5,
  edgeSpread: 0.25,
  innerSpread: 0.06,
  drift: 0.05,
  photo: true,
  crossfade: 0.12,
  blowRadius: 0.16,
  blowStrength: 0.04,
  blowReturn: 0.5,
};

export type EffectDefaults = typeof DEFAULTS;

/** Particelle generate per oggetto: il numero visibile si regola sotto questo tetto. */
export const MAX_PARTICLES = 80000;
export const MAX_DPR = 2;

export function isDesktopCount(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
}

export function defaultCount(): number {
  return isDesktopCount() ? DEFAULTS.countDesktop : DEFAULTS.countMobile;
}

export type ParticleParams = {
  count: number;
  sizeMin: number;
  sizeMax: number;
  opacityComposed: number;
  opacityDispersed: number;
  farFade: number;
  edgeSpread: number;
  innerSpread: number;
  drift: number;
  photo: boolean;
  crossfade: number;
  blowRadius: number;
  blowStrength: number;
  blowReturn: number;
};

export function defaultParticleParams(): ParticleParams {
  const d = DEFAULTS;
  return {
    count: defaultCount(),
    sizeMin: d.sizeMin,
    sizeMax: d.sizeMax,
    opacityComposed: d.opacityComposed,
    opacityDispersed: d.opacityDispersed,
    farFade: d.farFade,
    edgeSpread: d.edgeSpread,
    innerSpread: d.innerSpread,
    drift: d.drift,
    photo: d.photo,
    crossfade: d.crossfade,
    blowRadius: d.blowRadius,
    blowStrength: d.blowStrength,
    blowReturn: d.blowReturn,
  };
}

type Listener = () => void;
const listeners = new Set<Listener>();

export const particleParams: ParticleParams = defaultParticleParams();

export function setParticleParams(patch: Partial<ParticleParams>) {
  Object.assign(particleParams, patch);
  listeners.forEach((fn) => fn());
}

export function subscribeParticleParams(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
