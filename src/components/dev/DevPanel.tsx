"use client";

import { useEffect, useRef } from "react";
import { Leva, button, folder, useControls } from "leva";
import { breath } from "@/lib/breath";
import { intro } from "@/lib/intro";
import {
  DEFAULTS,
  type EffectDefaults,
  MAX_PARTICLES,
  defaultCount,
  isDesktopCount,
  particleParams,
  setParticleParams,
} from "@/lib/particle-params";

/** Pannello di prova: solo in sviluppo (vedi DevTools.tsx). */

type Values = {
  bpm: number;
  count: number;
  size: [number, number];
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
  holdCircle: [number, number];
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

function defaultValues(): Values {
  const d = DEFAULTS;
  return {
    bpm: d.bpm,
    count: defaultCount(),
    size: [d.sizeMin, d.sizeMax],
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
    holdCircle: [d.holdCircleMin, d.holdCircleMax],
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

/**
 * Testo da incollare: stessa forma di DEFAULTS in src/lib/particle-params.ts.
 * Legge i valori in uso (orologio e parametri condivisi), non quelli del primo render.
 */
function toDefaultsSnippet(): string {
  const p = particleParams;
  const out: EffectDefaults = {
    ...DEFAULTS,
    bpm: breath.bpm,
    sizeMin: p.sizeMin,
    sizeMax: p.sizeMax,
    opacityComposed: p.opacityComposed,
    opacityDispersed: p.opacityDispersed,
    farFade: p.farFade,
    edgeSpread: p.edgeSpread,
    innerSpread: p.innerSpread,
    drift: p.drift,
    photo: p.photo,
    crossfade: p.crossfade,
    blowRadius: p.blowRadius,
    blowStrength: p.blowStrength,
    blowReturn: p.blowReturn,
    grain: p.grain,
    grainOpacity: p.grainOpacity,
    grainSize: p.grainSize,
    grainTint: p.grainTint,
    grainColor: p.grainColor,
    glassOpacity: p.glassOpacity,
    glassBlur: p.glassBlur,
    glassSeconds: p.glassSeconds,
    flightSeconds: p.flightSeconds,
    holdWordOffset: p.holdWordOffset,
    holdWordLag: p.holdWordLag,
    holdCircleMin: p.holdCircleMin,
    holdCircleMax: p.holdCircleMax,
    cubeDesktop: p.cubeDesktop,
    cubeMobile: p.cubeMobile,
    gatherIn: p.gatherIn,
    gatherOut: p.gatherOut,
    cubeEdges: p.cubeEdges,
    cubeBounce: p.cubeBounce,
    phraseDelay: p.phraseDelay,
    phrase2Delay: p.phrase2Delay,
    introEmpty: p.introEmpty,
    introFill: p.introFill,
    introPause: p.introPause,
    introCompose: p.introCompose,
    introSpin: p.introSpin,
    introSpread: p.introSpread,
    introInk: p.introInk,
    introDensity: p.introDensity,
    introVerbs: p.introVerbs,
  };
  // Il numero di particelle vale per il tipo di schermo su cui stai provando
  if (isDesktopCount()) out.countDesktop = p.count;
  else out.countMobile = p.count;

  const round = (n: number) => Math.round(n * 1000) / 1000;
  const lines = Object.entries(out).map(([k, n]) => `  ${k}: ${typeof n === "number" ? round(n) : typeof n === "string" ? JSON.stringify(n) : n},`);
  return `// Valori dell'effetto particelle (src/lib/particle-params.ts)\nexport const DEFAULTS = {\n${lines.join("\n")}\n};\n`;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  console.info(text);
}

export default function DevPanel() {
  const init = defaultValues();
  // "set" di leva esiste solo dopo la creazione dei controlli: il pulsante lo legge da qui
  const setRef = useRef<((v: Partial<Values>) => void) | null>(null);

  const [v, set] = useControls(() => ({
    Respiro: folder({
      bpm: { label: "respiri / minuto", value: init.bpm, min: 4, max: 30, step: 1 },
    }),
    Particelle: folder({
      count: { label: "particelle (oggetto più grande)", value: init.count, min: 1000, max: MAX_PARTICLES, step: 500 },
      size: { label: "dimensione min–max (px)", value: init.size, min: 0.5, max: 4, step: 0.05 },
      opacityComposed: { label: "opacità composto", value: init.opacityComposed, min: 0, max: 1, step: 0.01 },
      opacityDispersed: { label: "opacità disperso", value: init.opacityDispersed, min: 0, max: 1, step: 0.01 },
      farFade: { label: "trasparenza lontane", value: init.farFade, min: 0, max: 1, step: 0.01 },
    }),
    Dispersione: folder({
      edgeSpread: { label: "bordi", value: init.edgeSpread, min: 0, max: 1, step: 0.005 },
      innerSpread: { label: "interna", value: init.innerSpread, min: 0, max: 0.3, step: 0.005 },
      drift: { label: "deriva in alto", value: init.drift, min: 0, max: 0.3, step: 0.005 },
      photo: { label: "foto nitida al pieno", value: init.photo },
      crossfade: { label: "dissolvenza foto", value: init.crossfade, min: 0.01, max: 0.5, step: 0.01 },
    }),
    Soffio: folder({
      blowRadius: { label: "raggio", value: init.blowRadius, min: 0.02, max: 0.4, step: 0.005 },
      blowStrength: { label: "forza", value: init.blowStrength, min: 0, max: 0.15, step: 0.005 },
      blowReturn: { label: "ritorno (s)", value: init.blowReturn, min: 0.1, max: 2, step: 0.05 },
    }),
    Grana: folder({
      grain: { label: "grana attiva", value: init.grain },
      grainOpacity: { label: "opacità", value: init.grainOpacity, min: 0, max: 0.1, step: 0.005 },
      grainSize: { label: "dimensione (px schermo)", value: init.grainSize, min: 1, max: 4, step: 0.5 },
      grainTint: { label: "colore personalizzato", value: init.grainTint },
      grainColor: {
        label: "colore (hex)",
        value: init.grainColor,
        render: (get) => get("Grana.grainTint"),
      },
    }),
    Dettaglio: folder({
      glassOpacity: { label: "vetro: opacità", value: init.glassOpacity, min: 0, max: 1, step: 0.01 },
      glassBlur: { label: "vetro: sfocatura (px)", value: init.glassBlur, min: 0, max: 80, step: 1 },
      glassSeconds: { label: "condensa (s)", value: init.glassSeconds, min: 0.1, max: 3, step: 0.05 },
      flightSeconds: { label: "volo particelle e titolo (s)", value: init.flightSeconds, min: 0.2, max: 3, step: 0.05 },
    }),
    Trattieni: folder({
      holdWordOffset: { label: "parola: distanza (px)", value: init.holdWordOffset, min: 0, max: 80, step: 1 },
      holdWordLag: { label: "parola: ritardo (s)", value: init.holdWordLag, min: 0, max: 1, step: 0.01 },
      holdCircle: { label: "cerchio: diametro min–max (px)", value: init.holdCircle, min: 4, max: 160, step: 1 },
      cubeDesktop: { label: "cubo: larghezza desktop", value: init.cubeDesktop, min: 0.1, max: 0.6, step: 0.01 },
      cubeMobile: { label: "cubo: larghezza mobile", value: init.cubeMobile, min: 0.2, max: 0.9, step: 0.01 },
      gatherIn: { label: "inspirazione (s)", value: init.gatherIn, min: 0.3, max: 4, step: 0.05 },
      gatherOut: { label: "espirazione (s)", value: init.gatherOut, min: 0.3, max: 4, step: 0.05 },
      cubeEdges: { label: "spigoli: particelle per px", value: init.cubeEdges, min: 0, max: 20, step: 0.5 },
      cubeBounce: { label: "rimbalzo espirazione", value: init.cubeBounce, min: 0, max: 4, step: 0.05 },
      phraseDelay: { label: "ritardo frase (s)", value: init.phraseDelay, min: 0, max: 8, step: 0.1 },
      phrase2Delay: { label: "ritardo seconda riga (s)", value: init.phrase2Delay, min: 0, max: 15, step: 0.1 },
    }),
    Ingresso: folder({
      introEmpty: { label: "vuoto (s)", value: init.introEmpty, min: 0, max: 2, step: 0.05 },
      introFill: { label: "riempimento (s)", value: init.introFill, min: 0.5, max: 8, step: 0.1 },
      introPause: { label: "pausa (s)", value: init.introPause, min: 0, max: 2, step: 0.05 },
      introCompose: { label: "composizione (s)", value: init.introCompose, min: 0.3, max: 4, step: 0.05 },
      introSpin: { label: "velocità vortice (rad/s)", value: init.introSpin, min: 0, max: 3, step: 0.05 },
      introSpread: { label: "ampiezza nuvola", value: init.introSpread, min: 0.2, max: 1.2, step: 0.01 },
      introInk: { label: "opacità nuvola", value: init.introInk, min: 0.05, max: 1, step: 0.01 },
      introDensity: { label: "densità nuvola", value: init.introDensity, min: 0.05, max: 1, step: 0.01 },
      introVerbs: { label: "verbi nel vortice", value: init.introVerbs, min: 0, max: 10, step: 1 },
      "Rivedi ingresso": button(() => {
        // Solo sulla home: da un dettaglio, prima si torna alla gallery
        if (window.location.pathname === "/") intro.replay();
      }),
    }),
    "Ripristina predefiniti": button(() => setRef.current?.(defaultValues())),
    "Copia valori": button(() => copyText(toDefaultsSnippet())),
  }));

  useEffect(() => {
    setRef.current = set as (v: Partial<Values>) => void;
  }, [set]);

  useEffect(() => {
    breath.bpm = v.bpm;
    setParticleParams({
      count: v.count,
      sizeMin: v.size[0],
      sizeMax: v.size[1],
      opacityComposed: v.opacityComposed,
      opacityDispersed: v.opacityDispersed,
      farFade: v.farFade,
      edgeSpread: v.edgeSpread,
      innerSpread: v.innerSpread,
      drift: v.drift,
      photo: v.photo,
      crossfade: v.crossfade,
      blowRadius: v.blowRadius,
      blowStrength: v.blowStrength,
      blowReturn: v.blowReturn,
      grain: v.grain,
      grainOpacity: v.grainOpacity,
      grainSize: v.grainSize,
      grainTint: v.grainTint,
      grainColor: v.grainColor,
      glassOpacity: v.glassOpacity,
      glassBlur: v.glassBlur,
      glassSeconds: v.glassSeconds,
      flightSeconds: v.flightSeconds,
      holdWordOffset: v.holdWordOffset,
      holdWordLag: v.holdWordLag,
      holdCircleMin: v.holdCircle[0],
      holdCircleMax: v.holdCircle[1],
      cubeDesktop: v.cubeDesktop,
      cubeMobile: v.cubeMobile,
      gatherIn: v.gatherIn,
      gatherOut: v.gatherOut,
      cubeEdges: v.cubeEdges,
      cubeBounce: v.cubeBounce,
      phraseDelay: v.phraseDelay,
      phrase2Delay: v.phrase2Delay,
      introEmpty: v.introEmpty,
      introFill: v.introFill,
      introPause: v.introPause,
      introCompose: v.introCompose,
      introSpin: v.introSpin,
      introSpread: v.introSpread,
      introInk: v.introInk,
      introDensity: v.introDensity,
      introVerbs: v.introVerbs,
    });
  }, [v]);

  return <Leva collapsed={!isDesktopCount()} titleBar={{ title: "prova" }} />;
}
