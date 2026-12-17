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

/** In ordine cronologico: è anche l'ordine di lettura della pagina. */
export const objects: MuseumObject[] = [
  {
    id: "01",
    slug: "ventolin",
    verbo: "respirare",
    nome: "Ventolin",
    anno: "1993",
    luogo: "Alessandria",
    storia: `Sono nato a Bordighera, in Liguria, ma fino a sei anni ho vissuto ad Alessandria, in Piemonte, e per me respirare bene non era scontato. Avevo un’asma forte, e questo inalatore era sempre a portata di mano: uno spruzzo, e l’aria tornava.

Su consiglio dei medici siamo tornati in Liguria, vicino al mare. Da lì è cominciato un nuovo capitolo, per me e per la mia famiglia.

È il primo oggetto del museo e l’inizio del filo che lega tutti gli altri. Rappresenta il primo grande cambiamento della mia vita: aria nuova, in tutti i sensi.`,
    immagine: "/objects/ventolin.png",
    bounds: { x: 0.325, y: 0.225, w: 0.3494, h: 0.55 },
    coverage: 0.0963,
  },
  {
    id: "02",
    slug: "gabbiano",
    verbo: "aspirare",
    nome: "Il gabbiano Jonathan Livingston",
    anno: "circa 2001",
    luogo: "Liguria",
    storia: `Alle elementari, quando gli insegnanti ci chiedevano di leggere un libro, sceglievo sempre questo. Il motivo era semplice, e un po’ furbo: era corto, e mi lasciava il tempo per fare altro. Era il libro che riuscivo a finire tutto d’un fiato.

Poi, senza accorgermene, mi è rimasto dentro un gabbiano che non voleva volare solo per trovare da mangiare, ma per il piacere di volare, e per migliorarsi ogni volta un po’.

Non sono arrivato dove pensavo, o non ancora. Ma aspirare non vuol dire arrivare: vuol dire continuare a tirare dentro l’aria, verso qualcosa. Il libro è ancora nella mia libreria, come per ricordarmelo.`,
    immagine: "/objects/gabbiano.png",
    bounds: { x: 0.2825, y: 0.15, w: 0.435, h: 0.7 },
    coverage: 0.3003,
  },
  {
    id: "03",
    slug: "compasso",
    verbo: "inspirare",
    nome: "Compasso",
    anno: "circa 2005",
    luogo: "Liguria",
    storia: `Un semplice compasso Staedtler. Già alle scuole medie guardavo le opere di grandi architetti come Renzo Piano e ne rimanevo affascinato: sapevo che avrei studiato al Politecnico di Torino. Il compasso mi ha portato alla scuola per geometri, e da lì al design.

Mi ha accompagnato in innumerevoli tavole di disegno tecnico, un raggio alla volta. Si apre e si chiude, come un polmone che prende l’aria che serve per cominciare.

È lì che è nato l’amore per i dettagli. Quella passione me la porto dentro ancora oggi, in ogni progetto.`,
    immagine: "/objects/compasso.png",
    bounds: { x: 0.3831, y: 0.175, w: 0.2331, h: 0.65 },
    coverage: 0.0387,
  },
  {
    id: "04",
    slug: "simba",
    verbo: "ansimare",
    nome: "Collare di Simba",
    anno: "2012",
    luogo: "Liguria",
    storia: `Simba è il golden retriever della casa dei miei genitori, in Liguria. È arrivato quando avevo da poco compiuto diciotto anni, proprio quando cominciavo ad andare via di casa per frequentare l’università.

Così è diventato quello che mi aspetta. Ricordo quando tornavo e mi correva incontro per saltarmi addosso, con il fiato corto e la coda che non si fermava. Ora è più vecchiotto, ed è il contrario: sono io che corro da lui.

Questo è il suo primo collare. La targhetta a osso, consumata dagli anni, racconta il suo respiro più felice: quello di chi ti rivede.`,
    immagine: "/objects/simba.png",
    bounds: { x: 0.1725, y: 0.1506, w: 0.6544, h: 0.6994 },
    coverage: 0.1209,
  },
  {
    id: "05",
    slug: "valigia",
    verbo: "espirare",
    nome: "Valigia",
    anno: "dal 2012",
    luogo: "Torino",
    storia: `Con gli anni di Torino, tra studio e lavoro, è cominciata la mia vita in viaggio. Prima i treni: centinaia di andate e ritorni con la Liguria sul regionale, 281 chilometri e quasi cinque ore. La prima valigia non ce l’ha fatta, si è distrutta a forza di partenze.

Questa l’ha sostituita, e da allora ha visto la Danimarca, la Colombia, la Croazia, la Svezia, Malta, il Portogallo. Ma il viaggio che ricordo di più è il Brasile: il primo davvero lontano da casa, per scoprire il posto dove è cresciuta Juliana, così diverso da tutto quello che conoscevo.

Immagina un ragazzo di provincia davanti a São Paulo!`,
    immagine: "/objects/valigia.png",
    bounds: { x: 0.3013, y: 0.1, w: 0.3969, h: 0.7994 },
    coverage: 0.1917,
  },
  {
    id: "06",
    slug: "hadot",
    verbo: "ispirare",
    nome: "Esercizi spirituali e filosofia antica",
    anno: "2020",
    luogo: "Torino",
    storia: `Ho sempre ammirato chi sa pensare bene. Venendo da un istituto tecnico non ho mai studiato filosofia, e forse è meglio così: leggere senza voti è più soddisfacente. Volevo solo allargare i miei orizzonti oltre il design.

È stato il mio primo libro di filosofia. Hadot racconta che per gli antichi la filosofia era un esercizio quotidiano, un modo di vivere. In latino spiritus vuol dire soffio: da qui viene ispirare.

Da lì ho scoperto lo stoicismo, ed Epitteto: «Non sono le cose in sé a turbare gli uomini, ma i giudizi che gli uomini formulano su di esse». Sembra semplice, non sempre facile da applicare, ma funziona ogni volta.`,
    immagine: "/objects/hadot.png",
    bounds: { x: 0.2894, y: 0.15, w: 0.4213, h: 0.7 },
    coverage: 0.2822,
  },
  {
    id: "07",
    slug: "chiavi",
    verbo: "soffiare",
    nome: "Chiavi della Vespa",
    anno: "2023",
    luogo: "Liguria",
    storia: `Vivo all’estero, ma in Liguria la Vespa mi aspetta. Queste sono le sue chiavi, con il cornetto rosso appeso. Non sono superstizioso: si abbinava alla carrozzeria!

Ogni volta che torno, la prima cosa che faccio è rimetterla in moto e prendere la strada lunga, quella lungo la costa, per vedere il mare. Ora la ama anche Juliana, e in due è ancora più bello.

Con il vento che soffia in faccia, è come tornare ragazzino.`,
    immagine: "/objects/vespa.png",
    bounds: { x: 0.3481, y: 0.2256, w: 0.3031, h: 0.5494 },
    coverage: 0.0672,
  },
  {
    id: "08",
    slug: "lego",
    verbo: "cospirare",
    nome: "Set Lego del primo appuntamento",
    anno: "2024",
    luogo: "Torino → Vejle",
    storia: `Uno dei nostri primi appuntamenti è stato a Torino, da Affini: un nome promettente. Anni dopo, in Danimarca, Juliana l’ha ricostruito al lavoro con i mattoncini: il tendone a righe, i due bicchieri sul tavolo, il piccione sul tetto, una Vespa rossa parcheggiata.

Il Lego è stato anche il mio gioco preferito da bambino, e a volte mi sembra incredibile ritrovarmelo così vicino, da adulto, qui in Danimarca.

Cospirare vuol dire, alla lettera, respirare insieme. È uno dei posti dove abbiamo cominciato.`,
    immagine: "/objects/lego.png",
    bounds: { x: 0.1, y: 0.1194, w: 0.7994, h: 0.76 },
    coverage: 0.3764,
  },
  {
    id: "09",
    slug: "pesce",
    verbo: "sospirare",
    nome: "Pesce di Portofino",
    anno: "2025",
    luogo: "Portofino → Vejle",
    storia: `L’ho preso a Portofino, alla fine di un viaggio in Vespa di ore da Sanremo, con Juliana. Poi l’ho portato con me in Danimarca. Non è un oggetto antico né raro: è un pesce di ceramica blu da negozio di souvenir, come tanti.

Ma adesso “vive” appeso nella nostra casa a Vejle, lontano dal mare dove ho imparato a respirare. Ogni volta che lo guardo, sospiro un po’.

È la nostalgia: un respiro che va verso qualcosa di lontano.`,
    immagine: "/objects/pesce.png",
    bounds: { x: 0.1506, y: 0.3131, w: 0.6988, h: 0.3738 },
    coverage: 0.0624,
  },
  {
    id: "10",
    slug: "daruma",
    verbo: "trattenere",
    nome: "Daruma",
    anno: "2026",
    luogo: "Vejle",
    storia: `Il daruma è una bambola giapponese legata ai desideri e alle promesse. Quando se ne fa una si dipinge il primo occhio; il secondo si dipinge solo quando si realizza.

Io e Juliana ne abbiamo uno con un occhio solo. Cosa ci siamo promessi resta tra noi.

È l’ultimo oggetto del museo perché è l’unico che guarda avanti: un respiro trattenuto, in attesa di quello che il futuro ci riserva.`,
    immagine: "/objects/daruma.png",
    bounds: { x: 0.245, y: 0.1906, w: 0.5094, h: 0.6188 },
    coverage: 0.2515,
  },
];

/** Superficie dell'oggetto più grande: riceve il numero pieno di particelle. */
export const MAX_COVERAGE = Math.max(...objects.map((o) => o.coverage));
