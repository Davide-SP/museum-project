"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { objects } from "@/data/objects";
import { flightEase } from "@/lib/easing";
import { intro } from "@/lib/intro";
import { INTRO_KEY } from "@/lib/intro-script";
import { particleParams } from "@/lib/particle-params";
import styles from "./Intro.module.css";

/*
 * Animazione d'ingresso: la parte fatta di testo, sopra la tela delle particelle.
 *
 *  - il contatore "0,0 m³ → 10 m³" al centro, che alla fine vola nella posizione del
 *    logo e lascia il posto al logo vero (stessa altezza delle cifre, stesso punto di
 *    partenza, in dissolvenza mentre volano insieme: il cambio non si vede);
 *  - i dieci verbi che girano lenti attorno al contatore, come in un poster, e alla
 *    fine volano alla loro etichetta;
 *  - un clic, un tocco o un tasto saltano tutto.
 *
 * Le particelle sono quelle vere della gallery (ObjectCloud): girano e volano a casa
 * leggendo lo stesso orologio (src/lib/intro.ts).
 */

const subscribe = (fn: () => void) => intro.subscribe(fn);
const isActive = () => intro.active;
const notActive = () => false;

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function rand(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Il numero del contatore: virgola italiana e una cifra decimale; a 10 solo "10". */
function formatMeters(v: number) {
  const tenths = Math.floor(v * 10 + 1e-6) / 10;
  return tenths >= 10 ? "10" : tenths.toFixed(1).replace(".", ",");
}

type Box = { left: number; top: number; height: number };

/** Trasformazione che porta il riquadro `from` (con l'origine dell'elemento in `origin`) su `to`. */
function mapBox(from: Box, origin: { x: number; y: number }, to: Box) {
  const k = to.height / from.height;
  const tx = to.left - origin.x - k * (from.left - origin.x);
  const ty = to.top - origin.y - k * (from.top - origin.y);
  return `translate(${tx}px, ${ty}px) scale(${k})`;
}

type Word = {
  el: HTMLSpanElement;
  primary: boolean;
  inVortex: boolean;
  slug: string;
  rr: number; // distanza dal centro, in frazione del raggio del vortice
  theta: number;
  speed: number; // rispetto alle particelle
  appear: number; // quota del riempimento a cui compare
  delay: number; // partenza nella composizione
  scale: number; // nel vortice, rispetto alla misura finale
  opacity: number;
  blur: number;
  w: number;
  h: number;
  target: { left: number; top: number; scale: number; opacity: number; visible: boolean } | null;
};

/** L'etichetta di un verbo nella composizione in uso (vetrina o lista). */
function labelOf(slug: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-verb="${slug}"]`)].find((e) => e.getClientRects().length > 0);
}

export default function Intro() {
  const on = useSyncExternalStore(subscribe, isActive, notActive);
  const layer = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLDivElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const mark = useRef<HTMLSpanElement>(null);

  // Alla prima visita senza ingresso (si arriva da un dettaglio) non lo si vedrà più
  useEffect(() => {
    if (intro.state !== "off") return;
    try {
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {}
  }, []);

  useEffect(() => {
    const root = layer.current;
    const box = counter.current;
    const digits = num.current;
    const baseline = mark.current;
    if (!on || !root || !box || !digits || !baseline) return;
    // Il contatore è già nell'HTML (e sta già contando): da qui lo guida l'orologio.
    // Pulito da un eventuale ingresso precedente (Rivedi ingresso).
    box.style.opacity = "";
    box.style.transform = "";

    const html = document.documentElement;
    const logo = document.querySelector<HTMLElement>("[data-intro-logo]");
    const W = window.innerWidth;
    const H = window.innerHeight;
    const unit = Math.min(W, H) / 900; // misure del poster in proporzione allo schermo
    // Il giro dei verbi: un'ellisse attorno al centro dello schermo
    const cx = W / 2;
    const cy = H / 2;
    const rx = W * 0.44;
    const ry = H * 0.4;
    const remPx = parseFloat(getComputedStyle(html).fontSize) || 16;

    // ——— Parole del vortice ———
    const words: Word[] = [];
    const visibleCount = Math.max(0, Math.round(particleParams.introVerbs));
    const r = rand(7);
    for (let i = 0; i < objects.length; i++) {
      const primary = true;
      const o = objects[i];
      const el = document.createElement("span");
      el.className = styles.verb;
      el.textContent = o.verbo;
      el.setAttribute("aria-hidden", "true");
      root.appendChild(el);
      const size = lerp(20, 46, r() ** 1.4) * unit;
      words.push({
        el,
        primary,
        inVortex: i < visibleCount,
        slug: o.slug,
        rr: lerp(0.4, 0.95, r()),
        theta: r() * Math.PI * 2,
        speed: lerp(0.45, 0.8, r()),
        appear: lerp(0.02, 0.8, r()),
        delay: r(),
        scale: size, // in px per ora: diventa un rapporto quando si conosce la misura finale
        // scure e nitide: si leggono sopra l'aria delle particelle
        opacity: lerp(0.85, 1, r()),
        blur: 0,
        w: 0,
        h: 0,
        target: null,
      });
    }

    // Misura finale = quella dell'etichetta; le ripetizioni restano piccole
    const measureWords = () => {
      for (const w of words) {
        if (w.primary) {
          const label = labelOf(w.slug);
          const fs = label ? parseFloat(getComputedStyle(label).fontSize) : 2 * remPx;
          w.el.style.fontSize = `${fs}px`;
          w.scale = w.scale / fs;
        } else {
          w.el.style.fontSize = `${w.scale}px`;
          w.scale = 1;
        }
        w.w = w.el.offsetWidth;
        w.h = w.el.offsetHeight;
      }
    };
    measureWords();

    // Dove atterrano (all'inizio della composizione: la pagina è ferma)
    const measureTargets = () => {
      const list = document.querySelector<HTMLElement>("[data-browse-list]");
      const clip = list && list.getClientRects().length > 0 ? list.getBoundingClientRect() : null;
      for (const w of words) {
        if (!w.primary) continue;
        const label = labelOf(w.slug);
        if (!label) continue;
        const rect = label.getBoundingClientRect();
        // Su telefono la lista mostra solo i primi verbi: gli altri spariscono
        const visible = !clip || (rect.top >= clip.top - 1 && rect.bottom <= clip.bottom + 1);
        // L'etichetta può essere rimpicciolita (lista: i verbi non attivi) o attenuata
        const scale = label.offsetWidth > 0 ? rect.width / label.offsetWidth : 1;
        let opacity = 1;
        for (let a = label.parentElement; a; a = a.parentElement) opacity *= parseFloat(getComputedStyle(a).opacity);
        w.target = { left: rect.left, top: rect.top, scale, opacity, visible };
      }
    };

    // ——— Contatore e logo ———
    let flight: { counter: Box; counterOrigin: { x: number; y: number }; logo: Box; logoOrigin: { x: number; y: number } } | null =
      null;
    const measureFlight = () => {
      if (!logo) return null;
      const svg = logo.querySelector("svg");
      // "10m": tutti i tracciati tranne l'ultimo (il ³), in qualunque ordine siano
      const letters = svg ? [...svg.querySelectorAll("path")].slice(0, -1) : [];
      if (!svg || letters.length === 0) return null;
      // Logo: la sua posizione vera (senza trasformazioni) e l'inchiostro delle cifre
      logo.style.transform = "";
      const lr = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      const k = lr.width / (vb.width || lr.width);
      const boxes = letters.map((p) => p.getBBox());
      const bx = Math.min(...boxes.map((b) => b.x));
      const by = Math.min(...boxes.map((b) => b.y));
      const bb = Math.max(...boxes.map((b) => b.y + b.height));
      const lo = logo.getBoundingClientRect();
      const logoBox = { left: lr.left + (bx - vb.x) * k, top: lr.top + (by - vb.y) * k, height: (bb - by) * k };

      // Contatore: l'inchiostro di "10" misurato sul suo font
      box.style.transform = "";
      const cs = getComputedStyle(digits);
      const ctx = document.createElement("canvas").getContext("2d")!;
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = ctx.measureText(digits.textContent ?? "10");
      const base = baseline.getBoundingClientRect();
      const co = box.getBoundingClientRect();
      const counterBox = {
        left: base.left - m.actualBoundingBoxLeft,
        top: base.bottom - m.actualBoundingBoxAscent,
        height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
      };
      return {
        counter: counterBox,
        counterOrigin: { x: co.left, y: co.top },
        logo: logoBox,
        logoOrigin: { x: lo.left, y: lo.top },
      };
    };

    // ——— Concept in testata ———
    // Le parole si condensano come le particelle: da sfocate e un poco più in basso,
    // una dopo l'altra, mentre il logo atterra; la domanda arriva per ultima, dopo un
    // respiro. Animazioni a sé (non legate all'attributo), così finiscono anche se
    // l'ingresso è già chiuso.
    let textAnims: Animation[] = [];
    const revealText = () => {
      const composeMs = intro.timing.compose * 1000;
      const blocks = [...document.querySelectorAll<HTMLElement>("[data-intro-word]")].filter(
        (e) => e.getClientRects().length > 0,
      );
      let prev: Element | null = null;
      let i = 0;
      let pause = 0;
      for (const el of blocks) {
        const para = el.closest("p");
        if (prev && para !== prev) pause += 380; // la domanda, dopo un respiro
        prev = para;
        const delay = (intro.still ? 0 : composeMs * 0.22) + i * (intro.still ? 0 : 32) + pause;
        const keyframes = intro.still
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              { opacity: 0, filter: "blur(6px)", transform: "translateY(0.35em)" },
              { opacity: 1, filter: "blur(0px)", transform: "none" },
            ];
        textAnims.push(
          el.animate(keyframes, {
            duration: intro.still ? 600 : 1100,
            delay,
            easing: "cubic-bezier(0.25, 0.1, 0.25, 1)",
            fill: "both",
          }),
        );
        i++;
      }
    };
    const settleText = () => {
      // fine o salto: tutto al suo posto e via le animazioni (lo stile torna quello normale)
      for (const a of textAnims) a.cancel();
      textAnims = [];
    };

    let lastText = "";
    let composing = false;

    // Fine (o salto): via le copie e le trasformazioni nello stesso fotogramma in cui
    // compaiono le etichette e il logo veri
    let tornDown = false;
    const teardown = () => {
      if (tornDown) return;
      tornDown = true;
      for (const w of words) w.el.remove();
      // Ingresso saltato: il testo compare subito. Finito da solo: le parole ancora in
      // arrivo completano il loro movimento.
      if (!composing || intro.skipped) settleText();
      else {
        const anims = textAnims;
        Promise.all(anims.map((a) => a.finished))
          .catch(() => undefined)
          .then(() => anims.forEach((a) => a.cancel()));
      }
      box.style.transform = "";
      box.style.opacity = "0";
      if (logo) {
        logo.style.transform = "";
        logo.style.transformOrigin = "";
        logo.style.opacity = "";
      }
    };

    const frame = () => {
      if (intro.state === "off") {
        teardown();
        return;
      }
      if (intro.state !== "run") return;
      const still = intro.still;
      const compose = intro.compose;

      // Contatore
      const text = formatMeters(intro.meters);
      if (text !== lastText) {
        digits.textContent = text;
        digits.toggleAttribute("data-full", text === "10");
        lastText = text;
      }

      if (compose > 0 && !composing) {
        composing = true;
        measureTargets();
        revealText();
        if (!still) flight = measureFlight();
      }

      if (still) {
        box.style.opacity = compose > 0 ? String(1 - smooth(compose / 0.6)) : "";
        return;
      }

      // Il numero parte piano e arriva piano (seno), più dolce della curva del volo
      const e = 0.5 - 0.5 * Math.cos(Math.PI * compose);
      if (flight && compose > 0) {
        const b = {
          left: lerp(flight.counter.left, flight.logo.left, e),
          top: lerp(flight.counter.top, flight.logo.top, e),
          height: lerp(flight.counter.height, flight.logo.height, e),
        };
        const swap = smooth((e - 0.15) / 0.6);
        box.style.transform = mapBox(flight.counter, flight.counterOrigin, b);
        box.style.opacity = String(1 - swap);
        if (logo) {
          logo.style.transform = mapBox(flight.logo, flight.logoOrigin, b);
          logo.style.transformOrigin = "0 0";
          logo.style.opacity = String(swap);
        }
      } else {
        box.style.opacity = "";
      }

      // Parole
      for (const w of words) {
        // Girano lenti attorno al contatore, ognuno con il suo passo, e intanto vagano
        const th = w.theta + intro.angle * w.speed;
        const tt = intro.angle * w.speed * 2.5;
        const wx = Math.sin(tt + w.theta * 3) * 0.08;
        const wy = Math.cos(tt * 1.3 + w.delay * 6.28) * 0.08;
        const vx = cx + (Math.cos(th) * w.rr + wx) * rx - (w.w * w.scale) / 2;
        const vy = cy + (Math.sin(th) * w.rr + wy) * ry - (w.h * w.scale) / 2;
        const appear = w.inVortex ? smooth((intro.fill - w.appear) / 0.12) : 0;
        let x = vx;
        let y = vy;
        let s = w.scale;
        let op = w.opacity * appear;
        let blur = w.blur;

        if (compose > 0) {
          const c = Math.min(1, Math.max(0, compose * 1.35 - w.delay * 0.35));
          const ce = flightEase(c);
          if (w.primary && w.target?.visible) {
            if (w.inVortex) {
              x = lerp(vx, w.target.left, ce);
              y = lerp(vy, w.target.top, ce);
              s = lerp(w.scale, w.target.scale, ce);
              op = lerp(op, w.target.opacity, ce);
              blur = lerp(w.blur, 0, ce);
            } else {
              // non era nel vortice: compare al suo posto
              x = w.target.left;
              y = w.target.top;
              s = w.target.scale;
              op = w.target.opacity * smooth((compose - 0.45) / 0.55);
              blur = 0;
            }
          } else {
            // ripetizioni (e verbi fuori dalla lista): si allontanano appena e spariscono
            const out = smooth(c / 0.6);
            x = lerp(vx, vx + (vx - cx) * 0.15, out);
            y = lerp(vy, vy + (vy - cy) * 0.15, out);
            op *= 1 - out;
          }
        }

        w.el.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
        w.el.style.opacity = String(op);
        w.el.style.filter = blur > 0.05 ? `blur(${blur}px)` : "";
      }
    };

    const unsub = intro.subscribe(frame);

    // Parte subito: il contatore sta già contando dall'<head>, si prosegue da lì
    if (intro.state === "wait") intro.start();

    // Ogni verbo gira lontano dalla sua etichetta, ma tutti insieme restano sparsi
    // attorno al contatore (su telefono le etichette sono tutte a sinistra: "dalla parte
    // opposta" li ammucchierebbe a destra). Il giro è diviso in tanti posti quanti i
    // verbi; ogni verbo prende, tra i posti liberi, quello più lontano dalla sua
    // etichetta (prima le coppie più distanti). Il posto vale al momento in cui parte la
    // composizione: si sa già quanto girerà il vortice fino a lì (a velocità piena fino
    // alla fine del riempimento, poi rallenta nella pausa: in media metà).
    if (intro.state === "run" && !intro.still) {
      const { empty, fill, pause } = intro.timing;
      const spin = intro.angle + particleParams.introSpin * (Math.max(0, empty + fill - intro.t) + pause * 0.5);
      const n = words.length;
      const offset = r() * Math.PI * 2;
      const slots = Array.from({ length: n }, (_, k) => offset + (k / n) * Math.PI * 2);
      const homes = words.map((w) => {
        const label = labelOf(w.slug);
        if (!label) return null;
        const rect = label.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      });
      const pairs: { w: number; s: number; d: number }[] = [];
      words.forEach((w, i) => {
        slots.forEach((a, s) => {
          const h = homes[i];
          const x = cx + Math.cos(a) * w.rr * rx;
          const y = cy + Math.sin(a) * w.rr * ry;
          pairs.push({ w: i, s, d: h ? Math.hypot(x - h.x, y - h.y) : 0 });
        });
      });
      pairs.sort((a, b) => b.d - a.d);
      const taken = new Set<number>();
      const placed = new Set<number>();
      for (const p of pairs) {
        if (placed.has(p.w) || taken.has(p.s)) continue;
        placed.add(p.w);
        taken.add(p.s);
        const w = words[p.w];
        const jitter = (w.delay - 0.5) * ((Math.PI * 2) / n) * 0.5;
        w.theta = slots[p.s] + jitter - spin * w.speed;
      }
    }

    // Un clic, un tocco o un tasto: gallery composta subito. Il clic che salta non
    // deve anche aprire un oggetto.
    let unblock = 0;
    const blockClick = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const skip = (e: Event) => {
      if (intro.state === "off") return;
      if (e.type === "pointerdown") {
        window.addEventListener("click", blockClick, { capture: true, once: true });
        unblock = window.setTimeout(() => window.removeEventListener("click", blockClick, true), 700);
      }
      intro.finish();
    };
    window.addEventListener("pointerdown", skip, true);
    window.addEventListener("keydown", skip, true);

    return () => {
      unsub();
      window.removeEventListener("pointerdown", skip, true);
      window.removeEventListener("keydown", skip, true);
      clearTimeout(unblock);
      teardown();
    };
  }, [on]);

  // Sempre nell'HTML (visibile solo con data-intro, vedi Intro.module.css): così
  // «0,0 m³» c'è dal primo disegno, prima che arrivino React e Three.js.
  return (
    <div ref={layer} className={styles.layer} aria-hidden>
      <div ref={counter} className={styles.counter}>
        <span ref={mark} className={styles.mark} />
        {/* il testo lo aggiorna lo script dell'<head> già prima di React */}
        <span ref={num} className={styles.num} data-intro-num suppressHydrationWarning>
          0,0
        </span>
        <span className={styles.unit}>m</span>
        <span className={styles.cube}>3</span>
      </div>
    </div>
  );
}
