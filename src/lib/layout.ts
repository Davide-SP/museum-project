import { useSyncExternalStore } from "react";

/**
 * Quale composizione è attiva.
 *  - vetrina: tutti gli oggetti in una schermata (desktop e tablet orizzontale)
 *  - sfoglia: un oggetto alla volta con la lista dei verbi (telefono e tablet verticale)
 * Deve coincidere con la media query scritta nei CSS di Showcase e Browser.
 */
export const SHOWCASE_QUERY = "(min-width: 768px) and (orientation: landscape)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(SHOWCASE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** true = vetrina, false = sfoglia, null = lato server (ancora non si sa). */
export function useShowcaseLayout(): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(SHOWCASE_QUERY).matches,
    () => null
  );
}

