export type MuseumObject = {
  id: string;
  slug: string;
  verbo: string;
  /** Nome dell'oggetto (sottotitolo nella pagina di dettaglio). */
  nome: string;
  anno: string;
  luogo: string;
  /** Testo della pagina di dettaglio: i paragrafi sono separati da una riga vuota. */
  storia: string;
  immagine: string;
  /**
   * Riquadro dei pixel visibili dentro l'immagine 1600×1600, in frazioni (0–1).
   * Tutti gli oggetti usano la stessa scala (il quadrato 1600×1600 ha la stessa misura
   * per tutti): le differenze di grandezza tra gli oggetti sono volute e restano.
   * Il riquadro serve a impaginare il soggetto reale e a tenere identico lo spazio
   * tra oggetto e verbo. Si ricava con:
   *   node scripts/measure-objects.mjs
   */
  bounds: { x: number; y: number; w: number; h: number };
  /**
   * Superficie occupata dal soggetto, in frazione del quadrato 1600×1600 (pesata per
   * opacità). Le particelle sono proporzionali: oggetti piccoli ne hanno meno, così la
   * densità è la stessa per tutti. Si ricava con lo stesso script.
   */
  coverage: number;
};

// Testi provvisori, uguali per tutti: verranno sostituiti oggetto per oggetto
const ANNO = "0000";
const LUOGO = "Luogo";
const STORIA = `Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.

Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum. Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo. Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit.`;

/** In ordine cronologico: è anche l'ordine di lettura della pagina. */
export const objects: MuseumObject[] = [
  {
    id: "01",
    slug: "ventolin",
    verbo: "respirare",
    nome: "Ventolin",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/ventolin.png",
    bounds: { x: 0.325, y: 0.225, w: 0.3494, h: 0.55 },
    coverage: 0.0963,
  },
  {
    id: "02",
    slug: "gabbiano",
    verbo: "aspirare",
    nome: "Il gabbiano Jonathan Livingston",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/gabbiano.png",
    bounds: { x: 0.2825, y: 0.15, w: 0.435, h: 0.7 },
    coverage: 0.3003,
  },
  {
    id: "03",
    slug: "compasso",
    verbo: "inspirare",
    nome: "Compasso",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/compasso.png",
    bounds: { x: 0.3831, y: 0.175, w: 0.2331, h: 0.65 },
    coverage: 0.0387,
  },
  {
    id: "04",
    slug: "simba",
    verbo: "ansimare",
    nome: "Collare di Simba",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/simba.png",
    bounds: { x: 0.1725, y: 0.1506, w: 0.6544, h: 0.6994 },
    coverage: 0.1209,
  },
  {
    id: "05",
    slug: "valigia",
    verbo: "espirare",
    nome: "Valigia",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/valigia.png",
    bounds: { x: 0.3013, y: 0.1, w: 0.3969, h: 0.7994 },
    coverage: 0.1917,
  },
  {
    id: "06",
    slug: "hadot",
    verbo: "ispirare",
    nome: "Esercizi spirituali e filosofia antica",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/hadot.png",
    bounds: { x: 0.2894, y: 0.15, w: 0.4213, h: 0.7 },
    coverage: 0.2822,
  },
  {
    id: "07",
    slug: "chiavi",
    verbo: "soffiare",
    nome: "Chiavi della Vespa",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/vespa.png",
    bounds: { x: 0.3481, y: 0.2256, w: 0.3031, h: 0.5494 },
    coverage: 0.0672,
  },
  {
    id: "08",
    slug: "lego",
    verbo: "cospirare",
    nome: "Set Lego del primo appuntamento",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/lego.png",
    bounds: { x: 0.1, y: 0.1194, w: 0.7994, h: 0.76 },
    coverage: 0.3764,
  },
  {
    id: "09",
    slug: "pesce",
    verbo: "sospirare",
    nome: "Pesce di Portofino",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/pesce.png",
    bounds: { x: 0.1506, y: 0.3131, w: 0.6988, h: 0.3738 },
    coverage: 0.0624,
  },
  {
    id: "10",
    slug: "daruma",
    verbo: "trattenere",
    nome: "Daruma",
    anno: ANNO,
    luogo: LUOGO,
    storia: STORIA,
    immagine: "/objects/daruma.png",
    bounds: { x: 0.245, y: 0.1906, w: 0.5094, h: 0.6188 },
    coverage: 0.2515,
  },
];

/** Superficie dell'oggetto più grande: riceve il numero pieno di particelle. */
export const MAX_COVERAGE = Math.max(...objects.map((o) => o.coverage));
