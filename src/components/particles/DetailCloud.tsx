"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { MAX_COVERAGE, type MuseumObject } from "@/data/objects";
import { breath } from "@/lib/breath";
import { flightEase, flightEaseInverse } from "@/lib/easing";
import { setLifted } from "@/lib/detail";
import { particlesFor } from "@/lib/particle-budget";
import { SHOWCASE_QUERY } from "@/lib/layout";
import { MAX_DPR, particleParams } from "@/lib/particle-params";
import { BlowField, FIELD_EXTENT } from "./blow-field";
import { LIFT_FADE, makePlane, makePoints } from "./ObjectCloud";
import { MORPH_ARC, MORPH_STAGGER, type Shape, type ShapeState, convertState, prepareShape, slotRandom, stateAt } from "./shape";
import { photoFragment, photoVertex, pointsFragment, pointsVertex } from "./shaders";

/*
 * Le particelle dell'oggetto aperto nel dettaglio, su una tela sopra il vetro appannato.
 *
 *  - apertura: partono dal riquadro della gallery (stesso respiro in cui erano), si
 *    sciolgono un po' in volo e si ricompongono sul riquadro grande; all'arrivo sono la
 *    foto nitida e la pagina mostra al loro posto l'immagine vera (onArrive);
 *  - chiusura: il percorso inverso, fino a tornare identiche alla nuvola della gallery,
 *    che ricompare mentre questa sfuma (onReturned);
 *  - cambio oggetto: le particelle si staccano e volano a comporre il nuovo oggetto.
 *
 * Il tempo è quello reale (il respiro della gallery è fermo mentre il dettaglio è aperto).
 */

export type CloudMode = "open" | "close";

type Props = {
  object: MuseumObject;
  mode: CloudMode;
  /** data-particle-anchor del riquadro nella gallery (da dove parte, dove torna). */
  srcAnchor: string;
  /** Il riquadro quadrato dell'immagine nel dettaglio. */
  dst: RefObject<HTMLElement | null>;
  /** Il volo di apertura parte (la forma è pronta): titolo e testi partono con lui. */
  onLaunch?: () => void;
  /** Cambiando oggetto, il volo verso quello nuovo parte: i testi nuovi si regolano su di lui. */
  onMorph?: () => void;
  /** Le particelle prendono il posto dell'immagine vera: va nascosta. */
  onDepart: () => void;
  /** Le particelle sono diventate la foto nitida al suo posto: va mostrata l'immagine vera. */
  onArrive: () => void;
  onReturned: () => void;
};

const SIDE_STEP = 16;

/**
 * Lato del riquadro grande del dettaglio (stessa misura del CSS), per il numero di
 * particelle: uguale per tutti gli oggetti, così il volo tra oggetti usa gli stessi posti.
 */
function detailSide() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const px = window.matchMedia(SHOWCASE_QUERY).matches
    ? Math.min(0.45 * w - 4 * rem, h - 4 * rem)
    : Math.min(w - 3 * rem, 0.34 * h);
  return Math.max(SIDE_STEP, Math.round(px / SIDE_STEP) * SIDE_STEP);
}

/**
 * Prepara in anticipo le forme di tutti gli oggetti alla misura del dettaglio, una alla
 * volta nei momenti liberi: così al clic il volo parte subito, insieme al titolo.
 * Restituisce la funzione per interrompere.
 */
export function preloadDetailShapes(list: MuseumObject[]): () => void {
  let cancelled = false;
  let handle = 0;
  const side = detailSide();
  const slots = particlesFor(MAX_COVERAGE, particleParams.count, side);
  // Safari non ha requestIdleCallback: lì un attimo di pausa tra un oggetto e l'altro
  const hasIdle = typeof window.requestIdleCallback === "function";
  const idle = (fn: () => void) => (hasIdle ? window.requestIdleCallback(fn, { timeout: 1500 }) : window.setTimeout(fn, 200));
  let i = 0;
  const next = () => {
    if (cancelled || i >= list.length) return;
    const o = list[i++];
    prepareShape(o, particlesFor(o.coverage, particleParams.count, side), slots).finally(() => {
      if (!cancelled) handle = idle(next);
    });
  };
  handle = idle(next);
  return () => {
    cancelled = true;
    if (hasIdle) window.cancelIdleCallback(handle);
    else clearTimeout(handle);
  };
}

type View = {
  shape: Shape;
  points: THREE.BufferGeometry;
  plane: THREE.BufferGeometry;
  photo: THREE.Texture;
};

type Phase =
  | "wait" // forma in preparazione: ancora nella gallery
  | "open"
  | "idle" // arrivato: al suo posto c'è l'immagine vera
  | "hold" // cambio oggetto chiesto, la nuova forma non è ancora pronta
  | "morph"
  | "close"
  | "done";

const DIP = 0.55; // quanto si sciolgono a metà volo (0 = restano composte)
// Da particelle a oggetto solido: una dissolvenza incrociata che comincia quando
// l'oggetto sta per posarsi e continua dopo l'atterraggio (in secondi)
const SOLIDIFY_LEAD = 0.25; // inizia così prima della fine del volo
const SOLIDIFY = 0.9; // durata complessiva
const smooth = (x: number) => x * x * (3 - 2 * x);
const PHOTO_RETURN = 0.35; // s: dopo un cambio oggetto la foto torna così

const now = () => performance.now() / 1000;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

type Rect = { left: number; top: number; size: number };

function squareOf(el: Element | null): Rect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 ? { left: r.left, top: r.top, size: r.width } : null;
}

function Cloud({ object, mode, srcAnchor, dst, onLaunch, onMorph, onDepart, onArrive, onReturned }: Props) {
  const invalidate = useThree((s) => s.invalidate);
  const group = useRef<THREE.Group>(null);
  const pointsMat = useRef<THREE.ShaderMaterial>(null);
  const photoMat = useRef<THREE.ShaderMaterial>(null);
  const [view, setView] = useState<View | null>(null);
  const shown = useRef<View | null>(null);
  const [field] = useState(() => new BlowField());
  const [side] = useState(detailSide);

  const anim = useRef({
    phase: "wait" as Phase,
    t0: 0,
    v0: 1, // respiro della gallery al momento dell'apertura
    from: null as ShapeState | null, // partenza del volo tra oggetti
    landedAt: -Infinity,
    returnedLift: false,
    departed: false, // l'immagine vera è già stata nascosta
    hide: 1, // quanto la foto è nascosta dalle particelle nell'ultimo fotogramma
    hideAtClose: 0, // lo stesso, al momento della chiusura (si riparte da lì)
    closedAt: 0,
  });

  // Callback sempre aggiornati senza rifare gli effetti
  const cb = useRef({ onLaunch, onMorph, onDepart, onArrive, onReturned });
  useEffect(() => {
    cb.current = { onLaunch, onMorph, onDepart, onArrive, onReturned };
  });

  const n = particlesFor(object.coverage, particleParams.count, side);
  const slots = particlesFor(MAX_COVERAGE, particleParams.count, side);

  // Forma dell'oggetto; se ne arriva una nuova da "fermo" o in volo, si vola verso di lei
  useEffect(() => {
    const a = anim.current;
    if (a.phase === "idle" || a.phase === "morph") {
      a.phase = "hold"; // le particelle prendono il posto dell'immagine finché il volo non parte
      invalidate();
    }
    let cancelled = false;
    prepareShape(object, n, slots).then((shape) => {
      if (cancelled) return;
      const prev = shown.current;
      let from: ShapeState = shape;
      if (a.phase === "hold" && prev && prev.shape.slots === shape.slots && prev.shape.object !== object) {
        const progress = a.from ? clamp01((now() - a.t0) / particleParams.flightSeconds) : 1;
        const here = a.from && progress < 1 ? stateAt(a.from, prev.shape, slotRandom(shape.slots), progress) : prev.shape;
        from = convertState(here, prev.shape.object.bounds, object.bounds);
        a.from = from;
        a.t0 = now();
        a.phase = "morph";
        setLifted(object.slug);
        cb.current.onMorph?.();
      } else if (a.phase === "hold") {
        a.phase = "idle";
        a.departed = false;
        cb.current.onArrive();
      }
      const photo = new THREE.Texture(shape.image);
      photo.colorSpace = THREE.NoColorSpace;
      photo.anisotropy = 4;
      photo.needsUpdate = true;
      const next: View = {
        shape,
        points: makePoints(shape, from),
        plane: makePlane(shape.width, shape.height, object.bounds),
        photo,
      };
      shown.current = next;
      setView(next);
      invalidate();
    });
    return () => {
      cancelled = true;
    };
  }, [object, n, slots, invalidate]);

  useEffect(
    () => () => {
      view?.points.dispose();
      view?.plane.dispose();
      view?.photo.dispose();
    },
    [view]
  );
  useEffect(() => () => field.dispose(), [field]);

  // Apertura appena la forma è pronta; chiusura su richiesta (anche a metà apertura)
  useEffect(() => {
    const a = anim.current;
    if (mode === "open") {
      if (a.phase === "wait" && view) {
        a.phase = "open";
        a.t0 = now();
        a.v0 = breath.value;
        setLifted(object.slug);
        cb.current.onLaunch?.();
      }
    } else if (a.phase !== "close" && a.phase !== "done") {
      const dur = particleParams.flightSeconds;
      // Riparte da dov'è: a metà apertura torna indietro da lì
      const q = a.phase === "open" ? clamp01((now() - a.t0) / dur) : a.phase === "wait" ? 0 : 1;
      if (a.phase === "wait") {
        a.phase = "done";
        cb.current.onReturned();
        return;
      }
      a.hideAtClose = a.phase === "idle" || a.phase === "hold" ? 0 : a.phase === "open" ? a.hide : 1;
      a.phase = "close";
      a.closedAt = now();
      // In chiusura la posizione è 1 - curva(k): si riparte esattamente da dove si è
      a.t0 = now() - flightEaseInverse(1 - flightEase(q)) * dur;
      a.from = null;
      a.returnedLift = false;
    }
    invalidate();
  }, [mode, view, object.slug, invalidate]);

  // Tela smontata: nella gallery torna visibile tutto
  useEffect(() => () => setLifted(null), []);

  const [pointsUniforms] = useState(() => ({
    uPhoto: { value: 1 },
    uBreath: { value: 1 },
    uCrossfade: { value: particleParams.crossfade },
    uField: { value: field.texture as THREE.Texture | null },
    uFieldExtent: { value: FIELD_EXTENT },
    uTime: { value: 0 },
    uEdgeSpread: { value: 0 },
    uInnerSpread: { value: 0 },
    uDrift: { value: 0 },
    uSizeMin: { value: 1 },
    uSizeMax: { value: 1 },
    uPixelRatio: { value: 1 },
    uOpacityComposed: { value: 1 },
    uOpacityDispersed: { value: 1 },
    uFarFade: { value: 0 },
    uBlowStrength: { value: 0 },
    uMorph: { value: 1 },
    uMorphStagger: { value: MORPH_STAGGER },
    uMorphArc: { value: MORPH_ARC },
    uPhotoHide: { value: 0 },
    uAlpha: { value: 0 },
  }));
  const [photoUniforms] = useState(() => ({
    uPhoto: { value: 1 },
    uBreath: { value: 1 },
    uCrossfade: { value: particleParams.crossfade },
    uField: { value: field.texture as THREE.Texture | null },
    uFieldExtent: { value: FIELD_EXTENT },
    uMap: { value: null as THREE.Texture | null },
    uPhotoHide: { value: 0 },
    uAlpha: { value: 0 },
  }));

  useFrame(({ size, gl }) => {
    const g = group.current;
    const pm = pointsMat.current;
    const fm = photoMat.current;
    if (!g || !pm || !fm || !view) return;
    const a = anim.current;
    const p = particleParams;
    const t = now();
    const dur = p.flightSeconds;

    if (a.phase === "wait" || a.phase === "idle" || a.phase === "done") {
      g.visible = false;
      return;
    }

    const target = squareOf(dst.current);
    const source = squareOf(document.querySelector(`[data-particle-anchor="${srcAnchor}"]`)) ?? target;
    if (!target || !source) {
      g.visible = false;
      return;
    }

    let q = 1; // 0 = nella gallery, 1 = nel dettaglio
    let value = 1;
    let alpha = 1;
    let morph = 1;
    let photoHide = 0;

    if (a.phase === "open") {
      const k = clamp01((t - a.t0) / dur);
      q = k;
      alpha = clamp01((t - a.t0) / LIFT_FADE);
      // in volo solo particelle; poi la foto sale piano mentre le particelle svaniscono
      const solid = clamp01((t - a.t0 - (dur - SOLIDIFY_LEAD)) / SOLIDIFY);
      photoHide = 1 - smooth(solid);
      if (solid >= 1) {
        a.phase = "idle";
        a.departed = false;
        cb.current.onArrive(); // l'immagine vera compare: questo è l'ultimo fotogramma della nuvola
      }
    } else if (a.phase === "close") {
      const k = clamp01((t - a.t0) / dur);
      q = 1 - k;
      // lo specchio dell'apertura: l'oggetto solido si scioglie piano in particelle
      // mentre comincia a tornare
      photoHide = a.hideAtClose + (1 - a.hideAtClose) * smooth(clamp01((t - a.closedAt) / SOLIDIFY));
      const left = (1 - k) * dur;
      alpha = clamp01(left / LIFT_FADE);
      if (left <= LIFT_FADE && !a.returnedLift) {
        a.returnedLift = true;
        setLifted(null); // la nuvola della gallery ricompare mentre questa sfuma
      }
      if (k >= 1) {
        a.phase = "done";
        g.visible = false;
        cb.current.onReturned();
        return;
      }
    } else if (a.phase === "morph") {
      morph = clamp01((t - a.t0) / dur);
      if (morph >= 1) {
        if (a.landedAt < a.t0) a.landedAt = t;
        photoHide = clamp01(1 - (t - a.landedAt) / PHOTO_RETURN);
        if (photoHide <= 0) {
          a.phase = "idle";
          a.from = null;
          a.departed = false;
          cb.current.onArrive();
        }
      } else {
        photoHide = 1;
      }
    }

    // Posizione lungo il volo (0 = gallery, 1 = dettaglio). All'andata e al ritorno la
    // stessa curva: parte piano e atterra dolcemente
    const along = a.phase === "open" ? flightEase(q) : a.phase === "close" ? 1 - flightEase(1 - q) : 1;

    if (a.phase === "open" || a.phase === "close") {
      const e = along;
      // a metà volo si sciolgono un po', alle due estremità sono come erano; il seno al
      // quadrato si avvicina alle estremità senza scatti, così la foto si ricompone piano
      const dip = Math.sin(Math.PI * q) ** 2;
      value = clamp01((a.v0 + (1 - a.v0) * e) * (1 - DIP * dip));
    }

    // Riquadro a metà strada tra gallery e dettaglio
    const e = along;
    const rect = {
      left: source.left + (target.left - source.left) * e,
      top: source.top + (target.top - source.top) * e,
      size: source.size + (target.size - source.size) * e,
    };
    // Nello stesso fotogramma in cui la nuvola compare al posto dell'immagine, l'immagine sparisce
    if (!a.departed && (a.phase === "close" || a.phase === "hold" || a.phase === "morph")) {
      a.departed = true;
      cb.current.onDepart();
    }

    const b = view.shape.object.bounds;
    const S = rect.size;
    const sideLocal = Math.max(b.w, b.h) * S;
    const cx = rect.left + (b.x + b.w / 2) * S;
    const cy = rect.top + (b.y + b.h / 2) * S;
    g.visible = true;
    g.position.set(cx - size.width / 2, size.height / 2 - cy, 0);
    g.scale.set(sideLocal, sideLocal, 1);

    a.hide = photoHide;
    const f = fm.uniforms;
    f.uPhoto.value = p.photo ? 1 : 0;
    f.uBreath.value = value;
    f.uCrossfade.value = p.crossfade;
    f.uMap.value = view.photo;
    f.uPhotoHide.value = photoHide;
    f.uAlpha.value = alpha;
    fm.visible = p.photo;

    const u = pm.uniforms;
    u.uPhoto.value = p.photo ? 1 : 0;
    u.uBreath.value = value;
    u.uCrossfade.value = p.crossfade;
    u.uTime.value = breath.time;
    u.uEdgeSpread.value = p.edgeSpread;
    u.uInnerSpread.value = p.innerSpread;
    u.uDrift.value = p.drift;
    u.uSizeMin.value = p.sizeMin;
    u.uSizeMax.value = p.sizeMax;
    u.uPixelRatio.value = gl.getPixelRatio();
    u.uOpacityComposed.value = p.opacityComposed;
    u.uOpacityDispersed.value = p.opacityDispersed;
    u.uFarFade.value = p.farFade;
    u.uMorph.value = morph;
    u.uPhotoHide.value = photoHide;
    u.uAlpha.value = alpha;

    invalidate(); // in movimento: si disegna fino all'arrivo
  });

  if (!view) return null;
  return (
    <group ref={group} visible={false}>
      <points geometry={view.points} frustumCulled={false} renderOrder={0}>
        <shaderMaterial
          ref={pointsMat}
          vertexShader={pointsVertex}
          fragmentShader={pointsFragment}
          uniforms={pointsUniforms}
          transparent
          depthTest={false}
          depthWrite={false}
        />
      </points>
      <mesh geometry={view.plane} frustumCulled={false} renderOrder={1}>
        <shaderMaterial
          ref={photoMat}
          vertexShader={photoVertex}
          fragmentShader={photoFragment}
          uniforms={photoUniforms}
          transparent
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Tela del dettaglio: fissa, a tutto schermo, sopra il vetro e sotto i testi. */
export default function DetailCloud(props: Props & { className?: string }) {
  const { className, ...rest } = props;
  return (
    <Canvas
      className={className}
      orthographic
      camera={{ position: [0, 0, 10], zoom: 1, near: 0.1, far: 100 }}
      dpr={[1, MAX_DPR]}
      frameloop="demand"
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 1 }}
      aria-hidden
    >
      <Cloud {...rest} />
    </Canvas>
  );
}
