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
 * così nessun riquadro esce dai margini.
 */

export type ShowcaseSpot = { x: number; y: number; label?: "left" | "right" };

export const SQUARE_COLUMNS = 2;
export const LABEL_LEFT_FROM = 80;

export const showcase: Record<string, ShowcaseSpot> = {
  ventolin: { x: 10, y: 24 },
  gabbiano: { x: 31, y: 36 },
  compasso: { x: 51, y: 20 },
  vespa: { x: 71, y: 33 },
  simba: { x: 89, y: 22 },
  valigia: { x: 13, y: 70 },
  hadot: { x: 33, y: 80 },
  lego: { x: 53, y: 64 },
  pesce: { x: 73, y: 79 },
  daruma: { x: 90, y: 67 },
};
