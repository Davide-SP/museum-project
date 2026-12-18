/**
 * Orologio del respiro: unico e condiviso da tutta la pagina.
 *
 * - `value` va da 0 a 1: 0 = fine espirazione, 1 = polmoni pieni (oggetto ricomposto).
 * - Un ciclo dura 60 / bpm secondi ed è fatto di:
 *     inspirazione (40% del tempo di respiro) → pausa a polmoni pieni → espirazione (60%).
 *   La pausa è compresa nel ciclo, così i respiri al minuto restano quelli impostati.
 * - Inspirazione ed espirazione seguono una curva sinusoidale (velocità nulla agli estremi).
 * - "Indugio": vicino ai polmoni pieni la curva rallenta ancora di più, così l'oggetto
 *   resta nitido a lungo anche senza una pausa vera. 0 = sinusoide pura.
 * - Il tempo avanza a passi, così pausa e ripresa ripartono dallo stesso punto senza scatti.
 * - Si ferma da solo quando la scheda non è visibile.
 */

import { DEFAULTS } from "./particle-params";

// "user": il pulsante di pausa in basso a destra (l'unico modo di fermare il movimento)
export type PauseReason = "user" | "hidden" | "detail" | "intro";

type Listener = () => void;

const MAX_STEP = 0.1; // secondi: oltre, consideriamo il frame "perso" (es. tab congelata)
const MIN_BREATHING = 0.5; // secondi minimi di respiro vero e proprio, pausa esclusa

class BreathClock {
  /** Respiri al minuto. */
  bpm: number = DEFAULTS.bpm;
  /** Secondi di pausa a polmoni pieni. */
  holdSeconds: number = DEFAULTS.holdSeconds;
  /** Quanto il respiro indugia vicino ai polmoni pieni (0 = sinusoide pura). */
  dwell: number = DEFAULTS.dwell;
  /** Quota del tempo di respiro (pausa esclusa) dedicata all'inspirazione. */
  inhaleRatio = 0.4;

  private phase: number; // posizione nel ciclo, 0–1
  private elapsed = 0; // secondi di respiro trascorsi (fermi in pausa)
  private last: number | null = null;
  private raf = 0;
  private reasons = new Set<PauseReason>();
  private listeners = new Set<Listener>();

  constructor() {
    // Si parte all'inizio della pausa a polmoni pieni: oggetto subito nitido.
    this.phase = this.timing().inhale / this.timing().period;

    if (typeof document !== "undefined") {
      const sync = () =>
        document.visibilityState === "hidden" ? this.pause("hidden") : this.resume("hidden");
      document.addEventListener("visibilitychange", sync);
      sync();
    }
  }

  private timing() {
    const period = 60 / this.bpm;
    const hold = Math.min(Math.max(this.holdSeconds, 0), Math.max(period - MIN_BREATHING, 0));
    const breathing = period - hold;
    const inhale = breathing * this.inhaleRatio;
    return { period, hold, inhale, exhale: breathing - inhale };
  }

  /** 0 = fine espirazione, 1 = polmoni pieni. */
  get value(): number {
    return this.valueAt(this.phase);
  }

  /** Posizione nel ciclo, 0–1. */
  get cycle(): number {
    return this.phase;
  }

  /** Durata di un ciclo, in secondi. */
  get period(): number {
    return this.timing().period;
  }

  /**
   * La stessa curva del respiro in un punto qualsiasi del ciclo (0–1): per ciò che deve
   * continuare a respirare mentre l'orologio è fermo (il cerchio del "trattieni").
   */
  valueAt(cycle: number): number {
    const { period, hold, inhale, exhale } = this.timing();
    const t = (((cycle % 1) + 1) % 1) * period;
    let v: number;
    if (t < inhale) v = 0.5 - 0.5 * Math.cos(Math.PI * (t / inhale));
    else if (t < inhale + hold) v = 1;
    else v = 0.5 + 0.5 * Math.cos(Math.PI * ((t - inhale - hold) / exhale));
    // Indugio: 1 - (1 - v)^k appiattisce la cima (più tempo vicino a 1) senza fermarla.
    return 1 - Math.pow(1 - v, 1 + Math.max(this.dwell, 0));
  }

  /** Secondi di respiro trascorsi: per i movimenti secondari che devono fermarsi con la pausa. */
  get time(): number {
    return this.elapsed;
  }

  get paused(): boolean {
    return this.reasons.size > 0;
  }

  pausedBy(reason: PauseReason): boolean {
    return this.reasons.has(reason);
  }

  pause(reason: PauseReason) {
    if (this.reasons.has(reason)) return;
    this.reasons.add(reason);
    this.stopLoop();
    this.emit();
  }

  resume(reason: PauseReason) {
    if (!this.reasons.delete(reason)) return;
    this.startLoop();
    this.emit();
  }

  /** All'inizio della pausa a polmoni pieni: oggetto nitido (per rivedere l'ingresso). */
  toFullLungs() {
    this.phase = this.timing().inhale / this.timing().period;
    this.emit();
  }

  /** Chiamato a ogni passo dell'orologio (e a ogni pausa/ripresa). Restituisce la funzione per disiscriversi. */
  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    this.startLoop();
    return () => {
      this.listeners.delete(fn);
      if (this.listeners.size === 0) this.stopLoop();
    };
  }

  private startLoop() {
    if (this.raf || this.paused || this.listeners.size === 0 || typeof window === "undefined") return;
    this.last = null;
    this.raf = requestAnimationFrame(this.tick);
  }

  private stopLoop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.last = null;
  }

  private tick = (now: number) => {
    if (this.last !== null) {
      const dt = Math.min((now - this.last) / 1000, MAX_STEP);
      this.elapsed += dt;
      this.phase = (this.phase + dt / this.timing().period) % 1;
    }
    this.last = now;
    this.emit();
    this.raf = requestAnimationFrame(this.tick);
  };

  private emit() {
    this.listeners.forEach((fn) => fn());
  }
}

export const breath = new BreathClock();
