"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { cubeGeometry, gather } from "@/lib/gather";
import { HOLD_DELAY } from "@/lib/hold";
import { prefersReducedMotion } from "@/lib/motion";
import { particleParams } from "@/lib/particle-params";
import styles from "./HoldToPause.module.css";

const TOUCH_SLOP = 8; // px: oltre questo spostamento del dito è uno scroll
const RELEASE_MS = 320; // il cerchio si stringe e sfuma
const ZONE_PAD = 24; // px: margine dell'area attorno a oggetto + etichetta
// px: con il dito cerchio e secondi stanno sopra il polpastrello, non sotto (come la
// lente del telefono); mai più in alto di EDGE dal bordo dello schermo
const TOUCH_LIFT = 80;
const EDGE = 40;

// Dove la parola "trattieni" non compare: oggetti (lì c'è il soffio), etichette,
// link, pulsanti, testi e il pannello di prova
const NOT_EMPTY =
  "a, button, input, select, textarea, label, p, h1, h2, h3, li, [data-no-hold], [class*='leva-'], dialog";

type Box = { left: number; top: number; right: number; bottom: number };

/**
 * Aree attorno a ogni oggetto della vetrina: il rettangolo che contiene oggetto visibile
 * ed etichetta ([data-hold-zone-part] dentro [data-hold-zone]), allargato di ZONE_PAD.
 */
function holdZones(): Box[] {
  const zones: Box[] = [];
  for (const zone of document.querySelectorAll("[data-hold-zone]")) {
    let box: Box | null = null;
    for (const part of zone.querySelectorAll("[data-hold-zone-part]")) {
      const r = part.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      box = box
        ? {
            left: Math.min(box.left, r.left),
            top: Math.min(box.top, r.top),
            right: Math.max(box.right, r.right),
            bottom: Math.max(box.bottom, r.bottom),
          }
        : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
    if (box)
      zones.push({
        left: box.left - ZONE_PAD,
        top: box.top - ZONE_PAD,
        right: box.right + ZONE_PAD,
        bottom: box.bottom + ZONE_PAD,
      });
  }
  return zones;
}

const touches = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * Tenere premuto (più di 250 ms, con il mouse in un'area vuota o con il dito fermo
 * sull'oggetto) fa inspirare il museo: tutta la sua aria forma un cubo al centro dello
 * schermo (src/lib/gather.ts), sotto il cubo il tempo trattenuto e poi la frase.
 * Rilasciando l'aria torna agli oggetti. La gallery intanto continua a respirare: su
 * desktop la si ferma con il pulsante in basso a sinistra (PauseButton).
 *
 * Con il mouse, nelle aree vuote della gallery, sotto il cursore compare la parola
 * "trattieni". Non compare nell'area attorno a ogni oggetto e alla sua etichetta (né
 * quando la parola stessa ci finirebbe dentro), così non si confonde con l'etichetta. Tenendo premuto la parola sfuma e al suo posto, centrato sul cursore
 * (o sotto il dito), un cerchio sottile continua a respirare con la stessa curva
 * dell'orologio mentre la gallery è ferma; accanto, i secondi trattenuti.
 */
export default function HoldToPause({ mark }: { mark?: ReactNode }) {
  const wordRef = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const circleRef = useRef<HTMLSpanElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const phraseRef = useRef<HTMLParagraphElement>(null);
  const phrase2Ref = useRef<HTMLParagraphElement>(null);
  const lineCubeRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const word = wordRef.current!;
    const ring = ringRef.current!;
    const circle = circleRef.current!;
    const caption = captionRef.current!;
    const time = timeRef.current!;
    const phrase = phraseRef.current!;
    const phrase2 = phrase2Ref.current!;
    const lineCube = lineCubeRef.current!;
    const hasMouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let holding = false;
    let timer = 0;
    let exhaleTimer = 0;
    let pointerId = -1;
    let startX = 0;
    let startY = 0;

    // Cursore (posizione vera) e parola (che lo segue in ritardo)
    let mouseX = 0;
    let mouseY = 0;
    let mouseIn = false;
    let overEmpty = false;
    let wordX = 0;
    let wordY = 0;
    let wordPlaced = false;

    // Cerchio: dove, da quando e da che punto del respiro
    let ringX = 0;
    let ringY = 0;
    let ringShown = false;
    let lift = 0; // 0 col mouse, TOUCH_LIFT con il dito
    let lastSecond = -1;
    let releaseAnim: Animation | null = null;

    let raf = 0;
    let lastFrame = 0;

    // Il cursore, o la parola sotto di lui, è nell'area di un oggetto?
    const nearObject = () => {
      const w = word.offsetWidth;
      const y = mouseY + particleParams.holdWordOffset;
      const self: Box = { left: mouseX - w / 2, top: mouseY, right: mouseX + w / 2, bottom: y + word.offsetHeight };
      return holdZones().some((z) => touches(self, z));
    };

    // Dettaglio aperto o ingresso del sito in corso: niente "trattieni"
    const detailOpen = () => root.classList.contains("detail-open") || root.dataset.intro !== undefined;
    const wordWanted = () => hasMouse && mouseIn && overEmpty && !holding && !detailOpen();

    const diameter = (now: number) => {
      const p = particleParams;
      const min = Math.min(p.holdCircleMin, p.holdCircleMax);
      const max = Math.max(p.holdCircleMin, p.holdCircleMax);
      if (prefersReducedMotion()) return (min + max) / 2;
      return min + (max - min) * gather.pulse(now);
    };

    const drawRing = (now: number) => {
      const d = diameter(now);
      circle.style.width = circle.style.height = `${d}px`;
      const y = lift ? Math.max(ringY - lift, EDGE) : ringY;
      ring.style.transform = `translate3d(${ringX}px, ${y}px, 0)`;
      // "trattenuto N s" accanto al cerchio, che si allarga e si stringe col respiro;
      // a sinistra se a destra uscirebbe dallo schermo
      const gap = d / 2 + 8;
      const right = ringX + gap + time.offsetWidth <= window.innerWidth - 8;
      time.style.transform = right ? `translate(${gap}px, -50%)` : `translate(calc(-100% - ${gap}px), -50%)`;
      const s = Math.floor(gather.held(now));
      if (s !== lastSecond) {
        lastSecond = s;
        time.textContent = `trattenuto ${s} s`;
      }
    };

    // Sotto il cubo: il logo quando è completo, poi la frase
    const drawCaption = (now: number) => {
      const reduced = prefersReducedMotion();
      const done = gather.pressing && (gather.complete || reduced);
      const cube = cubeGeometry();
      caption.style.transform = `translate3d(${cube.x}px, ${cube.y + cube.r + 24}px, 0) translateX(-50%)`;
      caption.dataset.visible = String(done);
      phrase.dataset.visible = String(done && gather.held(now) >= particleParams.phraseDelay);
      phrase2.dataset.visible = String(done && gather.held(now) >= particleParams.phrase2Delay);
      // Con "riduci movimento" niente voli: un cubo disegnato a linea
      const r = cube.r;
      lineCube.style.transform = `translate3d(${cube.x - r}px, ${cube.y - r}px, 0)`;
      lineCube.style.width = lineCube.style.height = `${2 * r}px`;
      lineCube.dataset.visible = String(reduced && gather.pressing);
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 0;
      lastFrame = now;
      let moving = false;

      // Parola: segue il cursore con un ritardo morbido (smorzamento esponenziale)
      const wanted = wordWanted();
      if (wanted && !wordPlaced) {
        wordX = mouseX;
        wordY = mouseY;
        wordPlaced = true;
      } else if (wordPlaced) {
        const lag = Math.max(particleParams.holdWordLag, 0);
        const k = lag > 0 ? 1 - Math.exp(-dt / lag) : 1;
        wordX += (mouseX - wordX) * k;
        wordY += (mouseY - wordY) * k;
        moving = Math.hypot(mouseX - wordX, mouseY - wordY) > 0.1;
      }
      word.style.transform = `translate3d(${wordX}px, ${wordY + particleParams.holdWordOffset}px, 0) translateX(-50%)`;
      word.dataset.visible = String(wanted);

      if (ringShown) drawRing(now);
      const gathering = gather.active;
      if (gathering || caption.dataset.visible === "true" || lineCube.dataset.visible === "true") drawCaption(now);

      if (moving || ringShown || gathering) raf = requestAnimationFrame(frame);
      else lastFrame = 0;
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const showRing = (x: number, y: number) => {
      releaseAnim?.cancel();
      releaseAnim = null;
      ringX = x;
      ringY = y;
      lastSecond = -1;
      ringShown = true;
      drawRing(performance.now());
      ring.dataset.visible = "true";
      if (!prefersReducedMotion())
        circle.animate([{ transform: "scale(0.6)" }, { transform: "none" }], {
          duration: 300,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        });
      kick();
    };

    const hideRing = () => {
      if (!ringShown) return;
      ringShown = false;
      ring.dataset.visible = "false";
      if (!prefersReducedMotion())
        releaseAnim = circle.animate([{ transform: "none" }, { transform: "scale(0.4)" }], {
          duration: RELEASE_MS,
          easing: "ease-in",
          fill: "forwards",
        });
    };

    const begin = () => {
      timer = 0;
      if (holding) return;
      holding = true;
      clearTimeout(exhaleTimer);
      root.classList.remove("is-exhaling");
      root.style.setProperty("--glass-opacity", String(particleParams.glassOpacity));
      root.style.setProperty("--glass-blur", `${particleParams.glassBlur}px`);
      root.classList.add("is-holding", "is-gathering");
      window.getSelection()?.removeAllRanges();
      gather.press();
      showRing(startX, startY);
    };

    const end = () => {
      clearTimeout(timer);
      timer = 0;
      pointerId = -1;
      if (!holding) return;
      holding = false;
      const out = particleParams.gatherOut;
      root.style.setProperty("--exhale", `${out}s`);
      root.classList.add("is-exhaling");
      root.classList.remove("is-holding", "is-gathering");
      exhaleTimer = window.setTimeout(() => root.classList.remove("is-exhaling"), out * 1000);
      gather.release();
      hideRing();
      kick();
    };

    // Il pannello di prova, le zone segnate data-no-hold (la lista dei verbi su mobile)
    // e il dettaglio aperto non mettono in pausa nulla
    const ignored = (e: Event) =>
      detailOpen() ||
      (e.target instanceof Element && e.target.closest("[class*='leva-'], [data-no-hold]") !== null);

    // Dove si può tenere premuto: col mouse nelle aree vuote (dove compare "trattieni");
    // con il dito sull'area dell'oggetto, se la pagina ne ha una (sfoglia), altrimenti
    // nelle aree vuote
    const canHold = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (e.pointerType !== "mouse") {
        const area = document.querySelector("[data-hold-area]");
        if (area && area.getClientRects().length > 0) return target?.closest("[data-hold-area]") != null;
      }
      mouseX = e.clientX;
      mouseY = e.clientY;
      return target?.closest(NOT_EMPTY) == null && !nearObject();
    };

    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || ignored(e) || root.dataset.intro !== undefined) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!canHold(e)) return;
      pointerId = e.pointerId;
      lift = e.pointerType === "mouse" ? 0 : TOUCH_LIFT;
      startX = e.clientX;
      startY = e.clientY;
      clearTimeout(timer);
      timer = window.setTimeout(begin, HOLD_DELAY);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        mouseX = e.clientX;
        mouseY = e.clientY;
        mouseIn = true;
        overEmpty = e.target instanceof Element && e.target.closest(NOT_EMPTY) === null && !nearObject();
        kick();
      }
      if (e.pointerId !== pointerId) return;
      if (holding) {
        // Il cerchio resta centrato sul cursore (o sul dito)
        ringX = e.clientX;
        ringY = e.clientY;
      } else if (e.pointerType === "mouse") {
        startX = e.clientX;
        startY = e.clientY;
      } else if (timer && Math.hypot(e.clientX - startX, e.clientY - startY) > TOUCH_SLOP) {
        clearTimeout(timer);
        timer = 0;
      }
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId === pointerId) end();
    };

    // Con il dito, quando parte lo scroll il browser annulla il puntatore
    const onCancel = onUp;

    const onLeave = () => {
      mouseIn = false;
      kick();
    };

    const onBlur = () => {
      onLeave();
      end();
    };

    const onContextMenu = (e: Event) => {
      if (holding || timer) e.preventDefault();
    };

    // Il dettaglio si apre e si chiude senza che il mouse si muova
    const classes = new MutationObserver(kick);
    classes.observe(root, { attributes: true, attributeFilter: ["class", "data-intro"] });

    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onCancel, { passive: true });
    root.addEventListener("mouseleave", onLeave);
    window.addEventListener("blur", onBlur);
    window.addEventListener("contextmenu", onContextMenu);
    return () => {
      end();
      clearTimeout(exhaleTimer);
      cancelAnimationFrame(raf);
      classes.disconnect();
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      root.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("contextmenu", onContextMenu);
    };
  }, []);

  return (
    <>
    {/* Tieni premuto: lo stesso vetro appannato del dettaglio, fra la home e il cubo */}
    <div className={styles.glass} aria-hidden />
    <div className={styles.layer} aria-hidden>
      <span ref={wordRef} className={styles.word} data-visible="false">
        trattieni
      </span>
      <div ref={ringRef} className={styles.ring} data-visible="false">
        <span ref={circleRef} className={styles.circle} />
        <span ref={timeRef} className={styles.count} />
      </div>
      {/* "riduci movimento": il cubo disegnato a linea sottile (esagono di raggio 1) */}
      <svg ref={lineCubeRef} className={styles.lineCube} viewBox="-1.02 -1.02 2.04 2.04" data-visible="false">
        <path d="M0 -1 L-0.866 -0.5 L-0.866 0.5 L0 1 L0.866 0.5 L0.866 -0.5 Z M0 0 L-0.866 -0.5 M0 0 L0 1 M0 0 L0.866 -0.5" />
      </svg>
      <div ref={captionRef} className={styles.caption} data-visible="false">
        {/* il logo piccolo, fermo (arriva dal layout: lo disegna il server) */}
        {mark}
        <div className={styles.phrases}>
          <p ref={phraseRef} className={styles.phrase} data-visible="false">
            Tutta l&apos;aria del museo.
          </p>
          <p ref={phrase2Ref} className={styles.phrase} data-visible="false">
            La stessa che respiri in un giorno.
          </p>
        </div>
      </div>
    </div>
    </>
  );
}
