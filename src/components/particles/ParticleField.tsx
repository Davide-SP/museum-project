"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { objects } from "@/data/objects";
import { breath } from "@/lib/breath";
import { subscribeCursor } from "@/lib/cursor";
import { MAX_DPR, subscribeParticleParams } from "@/lib/particle-params";
import ObjectCloud from "./ObjectCloud";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** Lato server non sappiamo nulla: niente tela finché il client non conferma. */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true
  );
}

/**
 * La tela disegna solo quando serve: a ogni passo dell'orologio del respiro,
 * quando la pagina scorre o cambia dimensione, quando si muove il mouse e quando si
 * toccano i parametri.
 * In pausa, quindi, resta ferma ma continua a seguire lo scroll.
 */
function Invalidator() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const opts = { passive: true } as const;
    const unsubBreath = breath.subscribe(() => invalidate());
    const unsubParams = subscribeParticleParams(() => invalidate());
    // Il soffio va disegnato anche a respiro fermo (es. durante la pausa a polmoni pieni)
    const unsubCursor = subscribeCursor(() => invalidate());
    window.addEventListener("scroll", invalidate as () => void, opts);
    window.addEventListener("resize", invalidate as () => void, opts);
    return () => {
      unsubBreath();
      unsubParams();
      unsubCursor();
      window.removeEventListener("scroll", invalidate as () => void);
      window.removeEventListener("resize", invalidate as () => void);
    };
  }, [invalidate]);
  return null;
}

export default function ParticleField() {
  const reduced = usePrefersReducedMotion();
  if (reduced) return null;

  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 10], zoom: 1, near: 0.1, far: 100 }}
      dpr={[1, MAX_DPR]}
      frameloop="demand"
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        // lvh: la tela non si ridimensiona quando la barra del browser compare/scompare
        height: "100lvh",
        pointerEvents: "none",
        zIndex: 0,
      }}
      aria-hidden
    >
      <Invalidator />
      {objects.map((o) => (
        <ObjectCloud key={o.id} object={o} />
      ))}
    </Canvas>
  );
}
