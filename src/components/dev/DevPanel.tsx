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
  holdSeconds: number;
  count: number;
  size: [number, number];
  opacityComposed: number;
  opacityDispersed: number;
  farFade: number;
  edgeSpread: number;
  innerSpread: number;
  drift: number;
  crossfade: number;
  blowRadius: number;
  blowStrength: number;
  blowReturn: number;
};

function defaultValues(): Values {
  const d = DEFAULTS;
  return {
    bpm: d.bpm,
    holdSeconds: d.holdSeconds,
    count: defaultCount(),
    size: [d.sizeMin, d.sizeMax],
    opacityComposed: d.opacityComposed,
    opacityDispersed: d.opacityDispersed,
    farFade: d.farFade,
    edgeSpread: d.edgeSpread,
    innerSpread: d.innerSpread,
    drift: d.drift,
    crossfade: d.crossfade,
    blowRadius: d.blowRadius,
    blowStrength: d.blowStrength,
    blowReturn: d.blowReturn,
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
    holdSeconds: breath.holdSeconds,
    sizeMin: p.sizeMin,
    sizeMax: p.sizeMax,
    opacityComposed: p.opacityComposed,
    opacityDispersed: p.opacityDispersed,
    farFade: p.farFade,
    edgeSpread: p.edgeSpread,
    innerSpread: p.innerSpread,
    drift: p.drift,
    crossfade: p.crossfade,
    blowRadius: p.blowRadius,
    blowStrength: p.blowStrength,
    blowReturn: p.blowReturn,
  };
  // Il numero di particelle vale per il tipo di schermo su cui stai provando
  if (isDesktopCount()) out.countDesktop = p.count;
  else out.countMobile = p.count;

  const round = (n: number) => Math.round(n * 1000) / 1000;
  const lines = Object.entries(out).map(([k, n]) => `  ${k}: ${round(n)},`);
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
      holdSeconds: { label: "pausa piena (s)", value: init.holdSeconds, min: 0, max: 3, step: 0.05 },
    }),
    Particelle: folder({
      count: { label: "particelle / oggetto", value: init.count, min: 1000, max: MAX_PARTICLES, step: 500 },
      size: { label: "dimensione min–max (px)", value: init.size, min: 0.5, max: 4, step: 0.05 },
      opacityComposed: { label: "opacità composto", value: init.opacityComposed, min: 0, max: 1, step: 0.01 },
      opacityDispersed: { label: "opacità disperso", value: init.opacityDispersed, min: 0, max: 1, step: 0.01 },
      farFade: { label: "trasparenza lontane", value: init.farFade, min: 0, max: 1, step: 0.01 },
    }),
    Dispersione: folder({
      edgeSpread: { label: "bordi", value: init.edgeSpread, min: 0, max: 1, step: 0.005 },
      innerSpread: { label: "interna", value: init.innerSpread, min: 0, max: 0.3, step: 0.005 },
      drift: { label: "deriva in alto", value: init.drift, min: 0, max: 0.3, step: 0.005 },
      crossfade: { label: "dissolvenza foto", value: init.crossfade, min: 0.01, max: 0.5, step: 0.01 },
    }),
    Soffio: folder({
      blowRadius: { label: "raggio", value: init.blowRadius, min: 0.02, max: 0.4, step: 0.005 },
      blowStrength: { label: "forza", value: init.blowStrength, min: 0, max: 0.15, step: 0.005 },
      blowReturn: { label: "ritorno (s)", value: init.blowReturn, min: 0.1, max: 2, step: 0.05 },
    }),
    "Ripristina predefiniti": button(() => setRef.current?.(defaultValues())),
    "Copia valori": button(() => copyText(toDefaultsSnippet())),
  }));

  useEffect(() => {
    setRef.current = set as (v: Partial<Values>) => void;
  }, [set]);

  useEffect(() => {
    breath.bpm = v.bpm;
    breath.holdSeconds = v.holdSeconds;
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
      crossfade: v.crossfade,
      blowRadius: v.blowRadius,
      blowStrength: v.blowStrength,
      blowReturn: v.blowReturn,
    });
  }, [v]);

  return <Leva collapsed={!isDesktopCount()} titleBar={{ title: "prova" }} />;
}
