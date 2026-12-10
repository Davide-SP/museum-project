import { MAX_COVERAGE } from "@/data/objects";
import { MAX_PARTICLES, isDesktopCount } from "./particle-params";

/**
 * Quante particelle dare a un oggetto, in base a quanto è grande sullo schermo.
 *
 * Il valore "particelle / oggetto" del pannello vale per l'oggetto più grande quando
 * il suo riquadro (il quadrato 1600×1600) misura REF_SIDE pixel. Gli altri casi sono
 * in proporzione alla superficie reale sullo schermo: stessa finezza per gli oggetti
 * piccoli della vetrina e per quello grande del telefono.
 *
 * REF_SIDE è la misura del riquadro con cui sono stati scelti i valori predefiniti
 * (50.000 su desktop, 25.000 su mobile): con questi riferimenti le due densità sono
 * praticamente uguali.
 */
const REF_SIDE_DESKTOP = 500;
const REF_SIDE_MOBILE = 360;
const MIN_PARTICLES = 300;

export function particlesFor(coverage: number, count: number, side: number) {
  const ref = isDesktopCount() ? REF_SIDE_DESKTOP : REF_SIDE_MOBILE;
  const n = Math.min(count, MAX_PARTICLES) * (coverage / MAX_COVERAGE) * (side / ref) ** 2;
  return Math.round(Math.min(MAX_PARTICLES, Math.max(MIN_PARTICLES, n)));
}
