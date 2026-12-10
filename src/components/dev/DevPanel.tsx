"use client";

import { useEffect, useRef } from "react";
import { Leva, button, folder, useControls } from "leva";
import { breath } from "@/lib/breath";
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
  verbSeconds: number;
  holdWordOffset: number;
  holdWordLag: number;
  holdCircle: [number, number];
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
    verbSeconds: d.verbSeconds,
    holdWordOffset: d.holdWordOffset,
    holdWordLag: d.holdWordLag,
    holdCircle: [d.holdCircleMin, d.holdCircleMax],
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
    verbSeconds: p.verbSeconds,
    holdWordOffset: p.holdWordOffset,
    holdWordLag: p.holdWordLag,
    holdCircleMin: p.holdCircleMin,
    holdCircleMax: p.holdCircleMax,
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
      flightSeconds: { label: "volo particelle (s)", value: init.flightSeconds, min: 0.2, max: 3, step: 0.05 },
      verbSeconds: { label: "scivolamento verbo (s)", value: init.verbSeconds, min: 0.1, max: 2, step: 0.05 },
    }),
    Trattieni: folder({
      holdWordOffset: { label: "parola: distanza (px)", value: init.holdWordOffset, min: 0, max: 80, step: 1 },
      holdWordLag: { label: "parola: ritardo (s)", value: init.holdWordLag, min: 0, max: 1, step: 0.01 },
      holdCircle: { label: "cerchio: diametro min–max (px)", value: init.holdCircle, min: 4, max: 160, step: 1 },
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
      verbSeconds: v.verbSeconds,
      holdWordOffset: v.holdWordOffset,
      holdWordLag: v.holdWordLag,
      holdCircleMin: v.holdCircle[0],
      holdCircleMax: v.holdCircle[1],
    });
  }, [v]);

  return <Leva collapsed={!isDesktopCount()} titleBar={{ title: "prova" }} />;
}
