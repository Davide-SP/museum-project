"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { objects } from "@/data/objects";
import { useActiveObject } from "@/lib/active-object";
import { breath } from "@/lib/breath";
import { subscribeCursor } from "@/lib/cursor";
import { subscribeLifted } from "@/lib/detail";
import { gather } from "@/lib/gather";
import { intro } from "@/lib/intro";
import { useShowcaseLayout } from "@/lib/layout";
import { usePrefersReducedMotion } from "@/lib/motion";
import { MAX_DPR, subscribeParticleParams } from "@/lib/particle-params";
import ObjectCloud from "./ObjectCloud";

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
    // La nuvola dell'oggetto aperto nel dettaglio sfuma anche a respiro fermo
    const unsubLift = subscribeLifted(() => invalidate());
    // L'ingresso ha il suo orologio (il respiro è fermo finché non finisce)
    const unsubIntro = intro.subscribe(() => invalidate());
    // Tieni premuto: il cubo ha il suo orologio (la gallery può essere in pausa)
    const unsubGather = gather.subscribe(() => invalidate());
    window.addEventListener("scroll", invalidate as () => void, opts);
    window.addEventListener("resize", invalidate as () => void, opts);
    return () => {
      unsubBreath();
      unsubParams();
      unsubCursor();
      unsubLift();
      unsubIntro();
      unsubGather();
      window.removeEventListener("scroll", invalidate as () => void);
      window.removeEventListener("resize", invalidate as () => void);
    };
  }, [invalidate]);
  return null;
}

const subscribeIntro = (fn: () => void) => intro.subscribe(fn);
const introActive = () => intro.active;
const notActive = () => false;

/** Sfoglia: una sola nuvola che vola da un oggetto all'altro. */
function BrowseCloud() {
  const inIntro = useSyncExternalStore(subscribeIntro, introActive, notActive);
  const active = useActiveObject();
  // Prima i vicini (dove è più probabile andare), poi gli altri
  const preload = useMemo(
    () => objects.filter((_, i) => i !== active).sort((a, b) => Math.abs(objects.indexOf(a) - active) - Math.abs(objects.indexOf(b) - active)),
    [active]
  );
  return (
    <>
      <ObjectCloud anchor="stage" object={objects[active]} morph preload={preload} />
      {/* Ingresso: nel vortice girano anche gli altri oggetti, con meno particelle; alla
          fine cadono nel riquadro e sfumano mentre il primo oggetto si compone */}
      {inIntro &&
        objects.map((o, i) => (i === active ? null : <ObjectCloud key={o.id} anchor="stage" object={o} ghost />))}
    </>
  );
}

export default function ParticleField() {
  const reduced = usePrefersReducedMotion();
  const showcase = useShowcaseLayout();
  if (reduced || showcase === null) return null;

  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 10], zoom: 1, near: 0.1, far: 100 }}
      dpr={[1, MAX_DPR]}
      frameloop="demand"
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      // tieni premuto: la tela sale sopra il vetro (globals.css)
      className="particle-canvas"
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
      {showcase ? (
        objects.map((o) => <ObjectCloud key={o.id} anchor={o.slug} object={o} />)
      ) : (
        <BrowseCloud />
      )}
    </Canvas>
  );
}
