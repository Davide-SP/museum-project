/**
 * Posizione del cursore del mouse (in pixel CSS della finestra), per il "soffio".
 * Solo dispositivi con mouse: su touch `active` resta sempre falso.
 */

type Listener = () => void;

export const cursor = {
  x: 0,
  y: 0,
  active: false,
};

const listeners = new Set<Listener>();
let started = false;
let suspended = false;

/** Con il dettaglio aperto la gallery è ferma: niente soffio. */
export function setCursorSuspended(value: boolean) {
  suspended = value;
  if (value && cursor.active) {
    cursor.active = false;
    emit();
  }
}

function emit() {
  listeners.forEach((fn) => fn());
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse" || suspended) return;
      cursor.x = e.clientX;
      cursor.y = e.clientY;
      cursor.active = true;
      emit();
    },
    { passive: true }
  );
  // Il cursore esce dalla finestra
  document.documentElement.addEventListener("mouseleave", () => {
    cursor.active = false;
    emit();
  });
  window.addEventListener("blur", () => {
    cursor.active = false;
    emit();
  });
}

export function subscribeCursor(fn: Listener): () => void {
  start();
  listeners.add(fn);
  return () => listeners.delete(fn);
}
