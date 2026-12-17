/**
 * Curva del volo di apertura del dettaglio: parte piano e atterra molto dolcemente.
 * In chiusura si usa la stessa curva nel verso del ritorno: parte piano e riatterra
 * dolcemente nella gallery, come all'apertura.
 * La stessa curva serve a due mondi: le particelle (funzione JS, a ogni fotogramma) e il
 * titolo che scivola (stringa CSS per le Web Animations), così arrivano insieme.
 */
const P = [0.45, 0, 0.15, 1] as const;

export const FLIGHT_EASE_CSS = `cubic-bezier(${P.join(", ")})`;

/** cubic-bezier(x1, y1, x2, y2) come funzione: x (tempo, 0–1) → y (avanzamento, 0–1). */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const bez = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  const slope = (t: number, a: number, b: number) =>
    3 * a * (1 - t) ** 2 + 6 * (b - a) * t * (1 - t) + 3 * (1 - b) * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // Newton, poi bisezione se la pendenza è troppo piatta
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = bez(t, x1, x2) - x;
      const d = slope(t, x1, x2);
      if (Math.abs(err) < 1e-6) return bez(t, y1, y2);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 30; i++) {
      const v = bez(t, x1, x2);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return bez(t, y1, y2);
  };
}

export const flightEase = cubicBezier(...P);

/** Inversa di flightEase: in che punto del tempo la curva vale y. */
export function flightEaseInverse(y: number): number {
  if (y <= 0) return 0;
  if (y >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (flightEase(mid) < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
