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
  grain: true, // grana sul fondo
  grainOpacity: 0.03, // 0–0.1
  grainSize: 1, // pixel dello schermo per granello
  grainTint: false, // false: granelli chiari e scuri che lasciano il tono del fondo
  grainColor: "#000000", // colore dei granelli quando grainTint è attivo
  glassOpacity: 0.75, // vetro appannato del dettaglio: opacità del colore di fondo
  glassBlur: 28, // px di sfocatura del vetro
  glassSeconds: 1.2, // la condensa compare e si dissolve in questo tempo
  flightSeconds: 1.3, // volo delle particelle e del titolo (apertura, chiusura, cambio oggetto)
  holdWordOffset: 28, // px: distanza della parola "trattieni" sotto il cursore
  holdWordLag: 0.12, // s: ritardo con cui la parola segue il cursore
  holdCircleMin: 24, // px: diametro del cerchio a fine espirazione
  holdCircleMax: 56, // px: diametro del cerchio a polmoni pieni
  cubeDesktop: 0.3, // tieni premuto: larghezza del cubo, frazione della larghezza dello schermo
  cubeMobile: 0.6,
  gatherIn: 1.2, // s: inspirazione, le particelle volano al cubo
  gatherOut: 1.4, // s: espirazione, tornano ai loro oggetti
  cubeEdges: 0, // spigoli: particelle per pixel di linea (il resto è pulviscolo nel volume)
  cubeBounce: 1.2, // quanto le particelle vanno oltre la loro casa prima di tornare
  phraseDelay: 0, // s di pressione prima della frase (0: insieme al logo, a cubo completo)
  phrase2Delay: 3, // s di pressione prima della seconda riga
  introEmpty: 0.3, // s: ingresso, solo lo sfondo
  introFill: 2.7, // s: ingresso, il contatore sale e il vortice si riempie
  introPause: 0.6, // s: ingresso, il vortice rallenta fino a fermarsi
  introCompose: 2.2, // s: ingresso, tutto vola al suo posto
  introSpin: 0.6, // rad/s: velocità del vortice (i verbi girano più lenti)
  introSpread: 0.65, // ampiezza della nuvola d'ingresso (1 = quasi ai bordi dello schermo)
  introInk: 0.75, // opacità massima delle particelle nel vortice (poi variano, e verso il bordo sfumano)
  introDensity: 0.55, // quota delle particelle visibili nel vortice (le altre compaiono volando a casa)
  introVerbs: 10, // verbi nel vortice (al massimo i dieci titoli)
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
  grain: boolean;
  grainOpacity: number;
  grainSize: number;
  grainTint: boolean;
  grainColor: string;
  glassOpacity: number;
  glassBlur: number;
  glassSeconds: number;
  flightSeconds: number;
  holdWordOffset: number;
  holdWordLag: number;
  holdCircleMin: number;
  holdCircleMax: number;
  cubeDesktop: number;
  cubeMobile: number;
  gatherIn: number;
  gatherOut: number;
  cubeEdges: number;
  cubeBounce: number;
  phraseDelay: number;
  phrase2Delay: number;
  introEmpty: number;
  introFill: number;
  introPause: number;
  introCompose: number;
  introSpin: number;
  introSpread: number;
  introInk: number;
  introDensity: number;
  introVerbs: number;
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
    grain: d.grain,
    grainOpacity: d.grainOpacity,
    grainSize: d.grainSize,
    grainTint: d.grainTint,
    grainColor: d.grainColor,
    glassOpacity: d.glassOpacity,
    glassBlur: d.glassBlur,
    glassSeconds: d.glassSeconds,
    flightSeconds: d.flightSeconds,
    holdWordOffset: d.holdWordOffset,
    holdWordLag: d.holdWordLag,
    holdCircleMin: d.holdCircleMin,
    holdCircleMax: d.holdCircleMax,
    cubeDesktop: d.cubeDesktop,
    cubeMobile: d.cubeMobile,
    gatherIn: d.gatherIn,
    gatherOut: d.gatherOut,
    cubeEdges: d.cubeEdges,
    cubeBounce: d.cubeBounce,
    phraseDelay: d.phraseDelay,
    phrase2Delay: d.phrase2Delay,
    introEmpty: d.introEmpty,
    introFill: d.introFill,
    introPause: d.introPause,
    introCompose: d.introCompose,
    introSpin: d.introSpin,
    introSpread: d.introSpread,
    introInk: d.introInk,
    introDensity: d.introDensity,
    introVerbs: d.introVerbs,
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
