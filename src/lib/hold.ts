/** ms: oltre questa pressione è "tieni premuto" (il respiro si ferma), non un clic. */
export const HOLD_DELAY = 250;

/**
 * ms: con il dito un tocco normale dura di più che con il mouse; sotto questa soglia
 * resta un tocco (apre l'oggetto), oltre è "tieni premuto". Vicino ai 500 ms con cui il
 * telefono riconosce la pressione lunga.
 */
export const HOLD_DELAY_TOUCH = 450;

/** La soglia giusta per il puntatore usato. */
export const holdDelay = (pointerType: string) => (pointerType === "mouse" ? HOLD_DELAY : HOLD_DELAY_TOUCH);
