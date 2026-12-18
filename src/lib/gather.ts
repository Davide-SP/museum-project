/**
 * "Tieni premuto": il museo inspira. Tutta l'aria (le particelle di tutti gli oggetti)
 * vola al centro dello schermo e forma un cubo; al rilascio torna a ogni oggetto.
 *
 * Un solo orologio, in tempo reale (la gallery intanto continua a respirare):
 * - `value` 0–1: 0 = particelle a casa, 1 = cubo completo. Sale in gatherIn secondi
 *   mentre si preme, scende in gatherOut secondi dopo il rilascio.
 * - `bounce`: il rilascio è arrivato a cubo completo, quindi l'espirazione "si apre come
 *   un soffio" (le particelle vanno un poco oltre casa e tornano). Se il rilascio arriva
 *   prima, tornano indietro dal punto in cui sono, senza rimbalzo.
 * - `pulse()`: la curva del respiro dall'istante della pressione, per il cerchio sotto
 *   il dito e per il cubo (respirano insieme, anche a gallery in pausa).
 */

import { breath } from "./breath";
import { SHOWCASE_QUERY } from "./layout";
import { particleParams } from "./particle-params";

type Listener = () => void;

class Gather {
  pressing = false;
  value = 0;
  bounce = false;
  /** Il cubo è stato completo durante questa pressione (contatore e frase). */
  complete = false;
  /** performance.now() della pressione e del ritorno a casa. */
  pressedAt = 0;
  settledAt = -Infinity;

  private cycleAtStart = 0;
  private last: number | null = null;
  private raf = 0;
  private listeners = new Set<Listener>();

  /** In corso: premuto, oppure le particelle non sono ancora tornate. */
  get active() {
    return this.pressing || this.value > 0;
  }

  /** Secondi dalla pressione. */
  held(now = performance.now()) {
    return Math.max(0, (now - this.pressedAt) / 1000);
  }

  /** 0–1, la curva del respiro ripartita dall'istante della pressione. */
  pulse(now = performance.now()) {
    return breath.valueAt(this.cycleAtStart + this.held(now) / breath.period);
  }

  press() {
    if (this.pressing) return;
    this.pressing = true;
    this.bounce = false;
    this.complete = false;
    this.pressedAt = performance.now();
    this.cycleAtStart = breath.cycle;
    this.start();
  }

  release() {
    if (!this.pressing) return;
    this.pressing = false;
    this.bounce = this.value >= 1;
    this.start();
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private start() {
    this.emit();
    if (this.raf || typeof window === "undefined") return;
    this.last = null;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    const dt = this.last === null ? 0 : Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    const p = particleParams;
    if (this.pressing) {
      this.value = Math.min(1, this.value + dt / Math.max(p.gatherIn, 0.05));
      if (this.value >= 1) this.complete = true;
    } else {
      this.value = Math.max(0, this.value - dt / Math.max(p.gatherOut, 0.05));
      if (this.value === 0) {
        this.bounce = false;
        this.settledAt = now;
        this.last = null;
        this.emit();
        return; // fermo fino alla prossima pressione
      }
    }
    this.emit();
    this.raf = requestAnimationFrame(this.tick);
  };

  private emit() {
    this.listeners.forEach((fn) => fn());
  }
}

export const gather = new Gather();

/**
 * Il cubo sullo schermo, in pixel CSS: centro (centro della finestra) e raggio
 * dell'esagono che lo contiene (larghezza = R·√3). È fermo (si muovono solo le sue
 * particelle); con `breathing` respirerebbe appena, insieme al cerchio sotto il dito.
 */
export function cubeGeometry(breathing = false) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const desktop = window.matchMedia(SHOWCASE_QUERY).matches;
  const width = W * (desktop ? particleParams.cubeDesktop : particleParams.cubeMobile);
  const pulse = breathing ? 1 + 0.035 * (gather.pulse() * 2 - 1) : 1;
  return { x: W / 2, y: H / 2, r: (width / Math.sqrt(3)) * pulse };
}
