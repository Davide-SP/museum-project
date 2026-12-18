/**
 * Orologio dell'animazione d'ingresso: unico e condiviso da tela, testi e pannello.
 *
 * Fasi (durate nel pannello di prova, in secondi):
 *   vuoto       solo lo sfondo;
 *   riempimento il contatore sale da 0,0 a 10 m³ (veloce all'inizio, lento alla fine) e
 *               le particelle compaiono in proporzione, girando in un vortice;
 *   pausa       a 10 m³ il vortice rallenta fino a fermarsi;
 *   composizione contatore → logo, particelle → oggetti, verbi → etichette.
 * Poi la foto nitida torna al suo posto e riparte il respiro.
 *
 * Parte solo alla prima visita della sessione, e solo sulla home: lo decide uno script
 * nell'<head> (prima del primo disegno, così la gallery composta non lampeggia) mettendo
 * data-intro sull'<html>. Questo modulo legge quell'attributo.
 */

import { breath } from "./breath";
import { particleParams } from "./particle-params";
import { INTRO_KEY, STILL } from "./intro-script";
import { prefersReducedMotion } from "./motion";

/** "wait": deciso ma non ancora partito; "run": in corso; "off": gallery normale. */
export type IntroState = "off" | "wait" | "run";

type Listener = () => void;

/** Dopo la composizione la foto nitida torna in questo tempo, poi è finita. */
const PHOTO_RETURN = 0.35;

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

class IntroClock {
  state: IntroState = "off";
  /** Secondi dall'inizio. */
  t = 0;
  /** Angolo del vortice (radianti): accumulato, così rallentare non lo fa saltare. */
  angle = 0;
  /** Senza movimento: niente vortice né voli. Deciso alla partenza. */
  still = false;

  private raf = 0;
  private last: number | null = null;
  private listeners = new Set<Listener>();

  constructor() {
    if (typeof document !== "undefined" && document.documentElement.dataset.intro !== undefined) {
      this.state = "wait";
      breath.pause("intro");
    }
  }

  /** Durate in uso. */
  get timing() {
    if (this.still) return STILL;
    const p = particleParams;
    return { empty: p.introEmpty, fill: p.introFill, pause: p.introPause, compose: p.introCompose };
  }

  /** Vero finché la gallery deve mostrare l'ingresso (anche prima della partenza). */
  get active() {
    return this.state !== "off";
  }

  /** Avanzamento del riempimento, già con la sua curva: 0 → 1. */
  get fill(): number {
    if (this.state !== "run") return 0;
    const { empty, fill } = this.timing;
    const u = clamp01((this.t - empty) / Math.max(fill, 1e-3));
    return 1 - (1 - u) ** 3; // ease-out: veloce all'inizio, lento alla fine
  }

  /** Il valore del contatore, 0–10. */
  get meters(): number {
    return 10 * this.fill;
  }

  /** Composizione: 0 = vortice, 1 = gallery composta. */
  get compose(): number {
    if (this.state !== "run") return 0;
    const { empty, fill, pause, compose } = this.timing;
    return clamp01((this.t - empty - fill - pause) / Math.max(compose, 1e-3));
  }

  /** La foto nitida degli oggetti: torna dopo la composizione. */
  get photo(): number {
    if (this.state !== "run") return 0;
    const { empty, fill, pause, compose } = this.timing;
    return clamp01((this.t - empty - fill - pause - compose) / PHOTO_RETURN);
  }

  /** Quanto gira il vortice rispetto alla sua velocità piena: si ferma nella pausa. */
  private spinFactor(): number {
    const { empty, fill, pause } = this.timing;
    const u = clamp01((this.t - empty - fill) / Math.max(pause, 1e-3));
    return 1 - smooth(u);
  }

  /** In quale fase siamo, per i CSS (data-intro sull'<html>). */
  get phase(): "wait" | "fill" | "compose" {
    if (this.state !== "run") return "wait";
    const { empty, fill, pause } = this.timing;
    return this.t >= empty + fill + pause ? "compose" : "fill";
  }

  /** Parte (dalla fase "wait"). */
  start() {
    if (this.state !== "wait") return;
    this.still = prefersReducedMotion();
    this.state = "run";
    // Il contatore è partito già nell'<head>, prima di React: si riprende da lì
    const html = document.documentElement;
    const origin = Number(html.dataset.introT0);
    delete html.dataset.introT0;
    this.t = origin > 0 ? Math.max(0, (performance.now() - origin) / 1000) : 0;
    this.angle = 0;
    this.last = null;
    try {
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {}
    this.raf = requestAnimationFrame(this.tick);
    this.emit();
  }

  /** Saltato con un clic o un tasto (non finito da solo). */
  skipped = false;

  /** Salta o chiude: gallery composta subito, respiro che riparte. */
  finish(skipped = true) {
    if (this.state === "off") return;
    this.skipped = skipped;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.state = "off";
    try {
      sessionStorage.setItem(INTRO_KEY, "1");
    } catch {}
    delete document.documentElement.dataset.intro;
    delete document.documentElement.dataset.introT0;
    breath.resume("intro");
    this.emit();
  }

  /** Pannello di prova: rivedi l'ingresso da capo. */
  replay() {
    if (this.state === "run") {
      // prima si chiude quello in corso (e la pagina lo vede), poi si riparte
      this.finish();
      requestAnimationFrame(() => this.replay());
      return;
    }
    breath.pause("intro");
    breath.toFullLungs();
    document.documentElement.dataset.intro = "wait";
    this.state = "wait";
    this.skipped = false;
    this.t = 0;
    this.angle = 0;
    this.emit();
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private tick = (now: number) => {
    if (this.last !== null) {
      const dt = Math.min((now - this.last) / 1000, 0.1);
      this.t += dt;
      if (!this.still) this.angle += dt * particleParams.introSpin * this.spinFactor();
    }
    this.last = now;

    const phase = this.phase;
    if (document.documentElement.dataset.intro !== phase) document.documentElement.dataset.intro = phase;

    const { empty, fill, pause, compose } = this.timing;
    const end = empty + fill + pause + compose + (this.still ? 0 : PHOTO_RETURN);
    if (this.t >= end) {
      this.finish(false);
      return;
    }
    this.emit();
    this.raf = requestAnimationFrame(this.tick);
  };

  private emit() {
    this.listeners.forEach((fn) => fn());
  }
}

export const intro = new IntroClock();
