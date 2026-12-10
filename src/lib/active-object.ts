import { useSyncExternalStore } from "react";

/** Oggetto attivo nella composizione "sfoglia" (indice in objects). */

type Listener = () => void;
const listeners = new Set<Listener>();
let active = 0;

export function getActiveObject() {
  return active;
}

export function setActiveObject(index: number) {
  if (index === active) return;
  active = index;
  listeners.forEach((fn) => fn());
}

function subscribe(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useActiveObject() {
  return useSyncExternalStore(subscribe, getActiveObject, () => 0);
}
