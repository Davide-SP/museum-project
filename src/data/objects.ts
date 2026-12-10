export type MuseumObject = {
  id: string;
  slug: string;
  verbo: string;
  immagine: string;
  /**
   * Riquadro dei pixel visibili dentro l'immagine 1600×1600, in frazioni (0–1).
   * Serve a impaginare l'oggetto reale (non il quadrato trasparente) e a tenere
   * identico lo spazio tra oggetto e verbo. Si ricava con:
   *   node scripts/measure-objects.mjs
   */
  bounds: { x: number; y: number; w: number; h: number };
};

export const objects: MuseumObject[] = [
  {
    id: "01",
    slug: "compasso",
    verbo: "inspirare",
    immagine: "/objects/compasso.png",
    bounds: { x: 0.3831, y: 0.175, w: 0.2331, h: 0.65 },
  },
  {
    id: "02",
    slug: "vespa",
    verbo: "soffiare",
    immagine: "/objects/vespa.png",
    bounds: { x: 0.3481, y: 0.2256, w: 0.3031, h: 0.5494 },
  },
  {
    id: "03",
    slug: "simba",
    verbo: "ansimare",
    immagine: "/objects/simba.png",
    bounds: { x: 0.1725, y: 0.1506, w: 0.6544, h: 0.6994 },
  },
];
