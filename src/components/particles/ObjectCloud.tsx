"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { MAX_COVERAGE, type MuseumObject } from "@/data/objects";
import { breath } from "@/lib/breath";
import { cursor } from "@/lib/cursor";
import { getLifted } from "@/lib/detail";
import { cubeGeometry, gather } from "@/lib/gather";
import { intro } from "@/lib/intro";
import { particleParams, subscribeParticleParams } from "@/lib/particle-params";
import { particlesFor } from "@/lib/particle-budget";
import { BlowField, FIELD_EXTENT } from "./blow-field";
import {
  MORPH_ARC,
  MORPH_SECONDS,
  MORPH_STAGGER,
  type Shape,
  type ShapeState,
  convertState,
  prepareShape,
  slotRandom,
  stateAt,
} from "./shape";
import { photoFragment, photoVertex, pointsFragment, pointsVertex } from "./shaders";

type Props = {
  /** Valore di data-particle-anchor del riquadro quadrato da seguire. */
  anchor: string;
  /** Oggetto da mostrare. Con `morph`, cambiarlo fa volare le particelle al nuovo oggetto. */
  object: MuseumObject;
  morph?: boolean;
  /** Solo con `morph`: oggetti da preparare in anticipo, nell'ordine. */
  preload?: MuseumObject[];
  /**
   * Solo durante l'ingresso su telefono: le particelle di un altro oggetto, poche, che
   * girano nel vortice e poi cadono nel riquadro sfumando.
   */
  ghost?: boolean;
};

/**
 * Tieni premuto: particelle di tutte le nuvole sulla tela, per dare agli spigoli del
 * cubo la stessa densità (particelle per pixel di linea) su desktop e su telefono.
 */
const cubeSlots = new Map<string, number>();
const totalCubeSlots = () => [...cubeSlots.values()].reduce((a, b) => a + b, 0);

/** Ingresso su telefono: quota di particelle degli oggetti "fantasma". */
const GHOST_SHARE = 0.25;

type View = {
  shape: Shape;
  points: THREE.BufferGeometry;
  plane: THREE.BufferGeometry;
  photo: THREE.Texture;
};

const SIDE_STEP = 16; // px: il riquadro si rimisura a scatti, per non ricostruire a ogni pixel
const PHOTO_RETURN = 0.35; // s: la foto torna dopo l'atterraggio
/** s: la nuvola sfuma quando il dettaglio "solleva" il suo oggetto, e ricompare al ritorno. */
export const LIFT_FADE = 0.15;

/** Piano con la foto ritagliata sul soggetto: stesse dimensioni locali della nuvola. */
export function makePlane(width: number, height: number, b: MuseumObject["bounds"]) {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    // texture con flipY: v = 1 è il bordo alto dell'immagine
    uv.setXY(i, b.x + uv.getX(i) * b.w, 1 - b.y - (1 - uv.getY(i)) * b.h);
  }
  uv.needsUpdate = true;
  return geo;
}

export function makePoints(to: Shape, from: ShapeState) {
  const g = new THREE.BufferGeometry();
  const n = to.slots;
  const fromShape = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    fromShape[i * 3] = from.edge[i];
    fromShape[i * 3 + 1] = from.outward[i * 2];
    fromShape[i * 3 + 2] = from.outward[i * 2 + 1];
  }
  g.setAttribute("position", new THREE.BufferAttribute(to.position, 3));
  g.setAttribute("aColor", new THREE.BufferAttribute(to.color, 4));
  g.setAttribute("aEdge", new THREE.BufferAttribute(to.edge, 1));
  g.setAttribute("aOutward", new THREE.BufferAttribute(to.outward, 2));
  g.setAttribute("aRandom", new THREE.BufferAttribute(slotRandom(n), 4));
  g.setAttribute("aFrom", new THREE.BufferAttribute(from.position, 3));
  g.setAttribute("aFromColor", new THREE.BufferAttribute(from.color, 4));
  g.setAttribute("aFromShape", new THREE.BufferAttribute(fromShape, 3));
  return g;
}

/** Lato del riquadro in pixel CSS (0 se nascosto), a scatti di SIDE_STEP. */
function useAnchorSide(anchor: string) {
  const [side, setSide] = useState(0);
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(`[data-particle-anchor="${anchor}"]`);
    if (!el) return;
    let timer = 0;
    const measure = () => {
      const w = el.getBoundingClientRect().width;
      setSide(w > 0 ? Math.max(SIDE_STEP, Math.round(w / SIDE_STEP) * SIDE_STEP) : 0);
    };
    measure();
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(measure, 200);
    });
    ro.observe(el);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
    };
  }, [anchor]);
  return side;
}

/** Il numero del pannello; aspetta che il cursore si fermi prima di ricostruire. */
function useParticleCount() {
  const [count, setCount] = useState(() => particleParams.count);
  useEffect(() => {
    let timer = 0;
    const unsub = subscribeParticleParams(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => setCount(particleParams.count), 200);
    });
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, []);
  return count;
}

export default function ObjectCloud({ anchor, object, morph = false, preload, ghost = false }: Props) {
  const group = useRef<THREE.Group>(null);
  const pointsMat = useRef<THREE.ShaderMaterial>(null);
  const photoMat = useRef<THREE.ShaderMaterial>(null);
  const anchorEl = useRef<HTMLElement | null>(null);
  const [view, setView] = useState<View | null>(null);
  const shown = useRef<View | null>(null); // la stessa scena, leggibile subito dai callback
  const [field] = useState(() => new BlowField());
  const alpha = useRef(1); // 0 mentre l'oggetto è nel dettaglio

  // Volo in corso: da dove e da quando (tempo del respiro: tenendo premuto si ferma
  // anche il volo).
  const flight = useRef({
    from: null as ShapeState | null,
    t0: 0,
    flying: false,
    landedAt: -Infinity,
  });

  const side = useAnchorSide(anchor);
  const count = useParticleCount();
  const n = side ? particlesFor(object.coverage, ghost ? count * GHOST_SHARE : count, side) : 0;
  // In "sfoglia" tutti gli oggetti condividono i posti dell'oggetto più grande
  const slots = morph ? (side ? particlesFor(MAX_COVERAGE, count, side) : 0) : n;

  useEffect(() => {
    if (!n || !slots) return;
    let cancelled = false;
    prepareShape(object, n, slots).then((shape) => {
      if (cancelled) return;
      const prev = shown.current;
      const fl = flight.current;
      let from: ShapeState = shape;
      const wasFlying = fl.flying;
      fl.flying = false;
      if (morph && prev && prev.shape.slots === slots && prev.shape.object !== object && fl.from) {
        // Parte da dove si trovano adesso le particelle (anche a metà di un altro volo)
        const now = breath.time;
        const progress = wasFlying ? Math.min(1, (now - fl.t0) / MORPH_SECONDS) : 1;
        const here = progress >= 1 ? prev.shape : stateAt(fl.from, prev.shape, slotRandom(slots), progress);
        from = convertState(here, prev.shape.object.bounds, object.bounds);
        fl.t0 = now;
        fl.flying = true;
      }
      fl.from = from;

      const photo = new THREE.Texture(shape.image);
      // Colori "grezzi" come per le particelle: nessuna conversione, così coincidono.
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
    });
    return () => {
      cancelled = true;
    };
  }, [object, n, slots, morph]);

  // La scena precedente si libera quando arriva la nuova
  useEffect(
    () => () => {
      view?.points.dispose();
      view?.plane.dispose();
      view?.photo.dispose();
    },
    [view]
  );

  // Prepara in anticipo gli altri oggetti, uno alla volta, così il volo parte subito
  const ready = view !== null;
  useEffect(() => {
    if (!morph || !preload?.length || !slots || !ready) return;
    let cancelled = false;
    let timer = 0;
    let i = 0;
    const next = () => {
      if (cancelled || i >= preload.length) return;
      const o = preload[i++];
      prepareShape(o, particlesFor(o.coverage, count, side), slots).finally(() => {
        if (!cancelled) timer = window.setTimeout(next, 60);
      });
    };
    timer = window.setTimeout(next, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [morph, preload, slots, count, side, ready]);

  useEffect(() => () => field.dispose(), [field]);

  // Conta per gli spigoli del cubo (i fantasmi dell'ingresso no)
  // (le particelle visibili: in sfoglia i posti in più restano trasparenti)
  const cubeSlotCount = ghost || !view ? 0 : n;
  useEffect(() => {
    if (!cubeSlotCount) return;
    cubeSlots.set(anchor, cubeSlotCount);
    return () => {
      cubeSlots.delete(anchor);
    };
  }, [anchor, cubeSlotCount]);

  // Valori iniziali; poi useFrame aggiorna esplicitamente entrambi i materiali a ogni frame.
  // (I due materiali NON condividono oggetti uniform: in sviluppo React/R3F possono
  // rimontarli e la foto resterebbe agganciata a una copia mai aggiornata.)
  const [pointsUniforms] = useState(() => ({
    uPhoto: { value: 0 },
    uBreath: { value: 1 },
    uCrossfade: { value: particleParams.crossfade },
    uField: { value: null as THREE.Texture | null },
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
    uAlpha: { value: 1 },
    uIntroOn: { value: 0 },
    uIntro: { value: 1 },
    uIntroFill: { value: 1 },
    uIntroAngle: { value: 0 },
    uIntroCenter: { value: new THREE.Vector2() },
    uIntroRadius: { value: new THREE.Vector2(1, 1) },
    uIntroInk: { value: 1 },
    uIntroDensity: { value: 1 },
    uGather: { value: 0 },
    uGatherBounce: { value: 0 },
    uCubeFill: { value: morph ? 1 : 0 },
    uBounce: { value: 1 },
    uCubeCenter: { value: new THREE.Vector2() },
    uCubeR: { value: 1 },
    uCubeEdges: { value: 0.3 },
    uGatherTime: { value: 0 },
  }));
  const [photoUniforms] = useState(() => ({
    uPhoto: { value: 0 },
    uBreath: { value: 1 },
    uCrossfade: { value: particleParams.crossfade },
    uField: { value: null as THREE.Texture | null },
    uFieldExtent: { value: FIELD_EXTENT },
    uMap: { value: null as THREE.Texture | null },
    uPhotoHide: { value: 0 },
    uAlpha: { value: 1 },
  }));

  useFrame(({ size, gl, invalidate }, delta) => {
    const g = group.current;
    const pm = pointsMat.current;
    const fm = photoMat.current;
    if (!g || !pm || !fm || !view) return;

    anchorEl.current ??= document.querySelector<HTMLElement>(`[data-particle-anchor="${anchor}"]`);
    const el = anchorEl.current;
    if (!el) return;

    const p = particleParams;
    const fl = flight.current;

    // Oggetto aperto nel dettaglio: qui sfuma (le sue particelle sono sopra il vetro)
    const isLifted = getLifted() === object.slug;
    const target = isLifted ? 0 : 1;
    if (alpha.current !== target) {
      const step = Math.min(delta, 1 / 30) / LIFT_FADE;
      alpha.current = isLifted ? Math.max(0, alpha.current - step) : Math.min(1, alpha.current + step);
      invalidate();
    }
    if (isLifted && fl.flying) {
      // Con il respiro fermo un volo non finirebbe mai: lo chiudiamo qui, non si vede
      fl.flying = false;
      fl.landedAt = -Infinity;
    }

    // La tela è fissa: l'oggetto segue il suo riquadro (il quadrato 1600×1600).
    const rect = el.getBoundingClientRect();
    const S = rect.width;
    const b = view.shape.object.bounds;
    const sideLocal = Math.max(b.w, b.h) * S; // lato maggiore del soggetto, in px
    const margin = sideLocal * (0.5 + p.edgeSpread + p.drift + p.blowStrength + MORPH_ARC);
    const cx = rect.left + (b.x + b.w / 2) * S;
    const cy = rect.top + (b.y + b.h / 2) * S;
    // Si anima solo ciò che è sullo schermo (o appena fuori); nell'ingresso tutto, perché
    // le particelle girano attorno al centro dello schermo
    const inIntro = intro.active;
    // Tieni premuto: tutte le nuvole volano al cubo, anche quelle fuori schermo
    const gathering = gather.active && !inIntro;
    const onScreen = S > 0 && (inIntro || gathering || (cy + margin > 0 && cy - margin < size.height));
    // I fantasmi dell'ingresso cadono nel riquadro sfumando
    const ghostAlpha = ghost ? 1 - Math.min(1, Math.max(0, (intro.compose - 0.25) / 0.45)) : 1;
    g.visible = onScreen && alpha.current > 0 && ghostAlpha > 0;
    if (!g.visible) return;

    g.position.set(cx - size.width / 2, size.height / 2 - cy, 0);
    g.scale.set(sideLocal, sideLocal, 1);

    // Soffio: si ferma insieme a tutto il resto quando l'utente tiene premuto.
    if (!breath.paused) {
      let local: { x: number; y: number } | null = null;
      if (cursor.active) {
        const lx = (cursor.x - cx) / sideLocal;
        const ly = (cy - cursor.y) / sideLocal;
        const reach = FIELD_EXTENT / 2 + p.blowRadius;
        if (Math.abs(lx) < reach && Math.abs(ly) < reach) local = { x: lx, y: ly };
      }
      field.update(Math.min(delta, 0.1), local, p.blowRadius, p.blowReturn);
      if (field.active) invalidate();
    }

    // Volo, poi ritorno della foto
    const now = breath.time;
    let progress = 1;
    if (fl.flying) {
      progress = Math.max(0, (now - fl.t0) / MORPH_SECONDS);
      if (progress >= 1) {
        progress = 1;
        fl.flying = false;
        fl.landedAt = now;
      }
    }
    let photoHide = fl.flying ? 1 : Math.min(1, Math.max(0, 1 - (now - fl.landedAt) / PHOTO_RETURN));
    // Nell'ingresso la foto nitida torna solo alla fine; i fantasmi non ce l'hanno mai
    if (inIntro) photoHide = Math.max(photoHide, 1 - intro.photo);
    if (ghost) photoHide = 1;
    // Tieni premuto: la foto svanisce subito e torna quando le particelle sono a casa
    const sinceSettled = (performance.now() - gather.settledAt) / 1000;
    if (gathering) photoHide = 1;
    else if (sinceSettled < PHOTO_RETURN) {
      photoHide = Math.max(photoHide, 1 - sinceSettled / PHOTO_RETURN);
      invalidate();
    }

    const value = breath.value;
    const photoOn = p.photo ? 1 : 0;
    fm.visible = p.photo; // senza foto il piano non viene nemmeno disegnato

    const f = fm.uniforms;
    f.uPhoto.value = photoOn;
    f.uBreath.value = value;
    f.uCrossfade.value = p.crossfade;
    f.uField.value = field.texture;
    f.uMap.value = view.photo;
    f.uPhotoHide.value = photoHide;
    f.uAlpha.value = alpha.current * ghostAlpha;

    const u = pm.uniforms;
    u.uPhoto.value = photoOn;
    u.uBreath.value = value;
    u.uCrossfade.value = p.crossfade;
    u.uField.value = field.texture;
    u.uTime.value = now;
    u.uEdgeSpread.value = p.edgeSpread;
    u.uInnerSpread.value = p.innerSpread;
    u.uDrift.value = p.drift;
    u.uSizeMin.value = p.sizeMin;
    u.uSizeMax.value = p.sizeMax;
    u.uPixelRatio.value = gl.getPixelRatio();
    u.uOpacityComposed.value = p.opacityComposed;
    u.uOpacityDispersed.value = p.opacityDispersed;
    u.uFarFade.value = p.farFade;
    u.uBlowStrength.value = p.blowStrength;
    u.uMorph.value = progress;
    u.uPhotoHide.value = photoHide;
    u.uAlpha.value = alpha.current * ghostAlpha;
    u.uIntroOn.value = inIntro ? 1 : 0;
    if (inIntro) {
      u.uIntro.value = intro.compose;
      u.uIntroFill.value = intro.fill;
      u.uIntroAngle.value = intro.angle;
      u.uIntroInk.value = p.introInk;
      u.uIntroDensity.value = p.introDensity;
      // centro dello schermo e raggi del vortice, nelle unità locali di questa nuvola
      // (y verso l'alto)
      u.uIntroCenter.value.set((size.width / 2 - cx) / sideLocal, (cy - size.height / 2) / sideLocal);
      // introSpread: 1 = la nuvola arriva quasi ai bordi dello schermo; più basso, più
      // raccolta attorno al contatore (come l'aria nel cubo del "tieni premuto")
      const spread = p.introSpread;
      u.uIntroRadius.value.set((size.width * 0.62 * spread) / sideLocal, (size.height * 0.6 * spread) / sideLocal);
    }
    u.uGather.value = gathering ? gather.value : 0;
    if (gathering) {
      const cube = cubeGeometry();
      u.uGatherBounce.value = gather.bounce ? 1 : 0;
      u.uBounce.value = p.cubeBounce;
      // Quota sugli spigoli: cubeEdges particelle per pixel lungo i nove spigoli
      // (ognuno lungo quanto il raggio dell'esagono), divise fra tutte le nuvole
      u.uCubeEdges.value = Math.min(1, (p.cubeEdges * 9 * cube.r) / Math.max(1, totalCubeSlots()));
      u.uCubeR.value = cube.r / sideLocal;
      u.uGatherTime.value = gather.held();
      u.uCubeCenter.value.set((cube.x - cx) / sideLocal, (cy - cube.y) / sideLocal);
    }
  });

  if (!view) return null;
  return (
    <group ref={group}>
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
      {/* La foto sta sopra: mentre svanisce scopre le particelle già al loro posto */}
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
