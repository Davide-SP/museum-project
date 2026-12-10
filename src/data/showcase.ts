/**
 * Vetrina (desktop e tablet orizzontale): dove sta ogni oggetto.
 *
 * x, y = centro del riquadro dell'oggetto, in percentuale della larghezza e
 * dell'altezza dell'area della vetrina (l'area è la schermata meno i margini).
 * label = lato dell'etichetta. Se manca, si decide da solo: a sinistra per gli oggetti
 * oltre LABEL_LEFT_FROM, altrimenti a destra.
 *
 * Il riquadro è uguale per tutti (SQUARE_COLUMNS colonne su 12) e si rimpicciolisce
 * da solo se la finestra è troppo bassa o se un oggetto è troppo vicino al bordo,
 * così nessun oggetto esce dai margini (conta la parte visibile, non il quadrato
 * trasparente intorno).
 */

export type ShowcaseSpot = { x: number; y: number; label?: "left" | "right" };

export const SQUARE_COLUMNS = 2.5;
export const LABEL_LEFT_FROM = 80;

/** In ordine di lettura (01 → 10): prima fila in alto, seconda in basso. */
export const showcase: Record<string, ShowcaseSpot> = {
  ventolin: { x: 6, y: 33 },
  gabbiano: { x: 27, y: 38 },
  compasso: { x: 48, y: 15 },
  simba: { x: 70, y: 33 },
  valigia: { x: 93, y: 17 },
  hadot: { x: 7, y: 72 },
  chiavi: { x: 24, y: 86 },
  lego: { x: 46, y: 65 },
  pesce: { x: 66, y: 72 },
  daruma: { x: 92, y: 90 },
};
