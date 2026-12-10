import { objects } from "@/data/objects";
import { DEFAULTS } from "./particle-params";

/**
 * Quanto possono allontanarsi le particelle dall'oggetto, in frazioni del riquadro:
 * dispersione dei bordi + deriva in alto + soffio, sul lato maggiore dell'oggetto più grande.
 * Le composizioni lasciano questo spazio libero tra gli oggetti e i testi.
 */
export const DISPERSION =
  (DEFAULTS.edgeSpread + DEFAULTS.drift + DEFAULTS.blowStrength) *
  Math.max(...objects.map((o) => Math.max(o.bounds.w, o.bounds.h)));
