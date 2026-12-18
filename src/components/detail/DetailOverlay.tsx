"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import DetailCloud, { preloadDetailShapes } from "@/components/particles/DetailCloud";
import { type MuseumObject, objects } from "@/data/objects";
import { setActiveObject } from "@/lib/active-object";
import { breath } from "@/lib/breath";
import { FLIGHT_EASE_CSS } from "@/lib/easing";
import { setCursorSuspended } from "@/lib/cursor";
import {
  ensureGalleryEntry,
  hasGalleryEntry,
  isRewritingHistory,
  neighbours,
  objectFromPath,
  takeTrigger,
} from "@/lib/detail";
import { useShowcaseLayout } from "@/lib/layout";
import { prefersReducedMotion, usePrefersReducedMotion } from "@/lib/motion";
import { particleParams, subscribeParticleParams } from "@/lib/particle-params";
import styles from "./Detail.module.css";

/*
 * Pagina di dettaglio di un oggetto, in overlay sopra la gallery, dietro un vetro appannato.
 *
 * Vive nel layout della gallery (non nelle pagine della rotta): così resta montata anche
 * mentre si chiude, qualunque sia la strada (chiudi, Esc, clic fuori, indietro del
 * browser, trascinamento) e può fare l'animazione di chiusura.
 *
 * Apertura: la condensa compare, le particelle volano dal riquadro della gallery a quello
 * grande e diventano la foto vera, il verbo scivola dall'etichetta al titolo, poi compaiono
 * gli altri testi. Chiusura: il percorso inverso. Cambio oggetto: le particelle volano
 * all'oggetto nuovo, i testi cambiano con una dissolvenza.
 * Con "riduci movimento": solo dissolvenze.
 */

type Phase = "opening" | "open" | "closing";

type State = {
  path: string | null;
  shown: MuseumObject | null; // oggetto nell'overlay (resta durante la chiusura)
  text: string | null; // oggetto dei testi: cambia a metà della dissolvenza
  phase: Phase;
  session: number; // cresce a ogni apertura: le animazioni di apertura ripartono da qui
};

const PULL_CLOSE = 110; // px di trascinamento oltre i quali si chiude
const PULL_RESIST = 0.6; // il contenuto segue il dito un po' più lentamente
const SWAP_OUT = 300; // ms: cambiando oggetto, i testi se ne vanno in questo tempo
const REVEAL = 700; // ms: comparsa di numero, nome, luogo e navigazione
const STORY_OUT = 220; // ms: in chiusura la descrizione si dissolve per prima
const TEXT_OUT = 400; // ms: in chiusura numero, nome, luogo e navigazione
const LAUNCH_FALLBACK = 3000; // ms: se le particelle non partono, i testi partono lo stesso
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)"; // rallenta alla fine

/** L'etichetta del verbo nella gallery, se è sullo schermo. */
function findVerb(slug: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-verb="${slug}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.bottom > 0 && r.top < window.innerHeight) return el;
  }
  return null;
}

/** Trasformazione che porta il titolo sopra l'etichetta (origine in alto a sinistra). */
const TITLE_MIN = 500; // ms: cambiando oggetto, la messa a fuoco del titolo dura almeno tanto
// Descrizione, uguale all'apertura e cambiando oggetto: parte a metà del volo
// dell'oggetto (WORD_START del volo) ed è tutta nitida dopo WORD_SPREAD + WORD_IN
const WORD_START = 0.45;
const WORD_IN = 480; // ms: ogni parola, da sfocata a nitida
const WORD_SPREAD = 420; // ms: dalla prima all'ultima parola visibile

/**
 * La descrizione compare parola per parola, come il concept all'ingresso: ogni parola
 * da sfocata e un poco più in basso, una dopo l'altra. Conta solo quello che si vede;
 * il resto (da scorrere) arriva con le ultime. Finita, l'animazione si toglie.
 */
function condenseWords(root: HTMLElement, delay: number, spread = WORD_SPREAD, duration = WORD_IN): Animation[] {
  const words = [...root.querySelectorAll<HTMLElement>("[data-word]")];
  const bottom = root.getBoundingClientRect().bottom;
  const visible = Math.max(1, words.filter((w) => w.getBoundingClientRect().top < bottom).length);
  const step = Math.min(14, spread / visible);
  return words.map((w, i) => {
    w.getAnimations().forEach((a) => a.cancel());
    const a = w.animate(
      [
        { opacity: 0, filter: "blur(5px)", transform: "translateY(0.3em)" },
        { opacity: 1, filter: "blur(0px)", transform: "none" },
      ],
      { duration, delay: delay + Math.min(i, visible) * step, easing: "cubic-bezier(0.25, 0.1, 0.25, 1)", fill: "both" }
    );
    a.finished.then(() => a.cancel()).catch(() => undefined);
    return a;
  });
}

function toLabel(label: DOMRect, title: DOMRect) {
  const s = label.height / title.height;
  return `translate(${label.left - title.left}px, ${label.top - title.top}px) scale(${s})`;
}

function onScreen(r: DOMRect) {
  return r.bottom > 0 && r.top < window.innerHeight;
}

export default function DetailOverlay() {
  const pathname = usePathname();
  const router = useRouter();
  const showcase = useShowcaseLayout();
  const reduced = usePrefersReducedMotion();
  const target = objectFromPath(pathname);

  const [state, setState] = useState<State>({ path: null, shown: null, text: null, phase: "opening", session: 0 });

  // L'indirizzo decide cosa mostrare; la chiusura però finisce l'animazione prima di sparire.
  // Un oggetto riaperto mentre l'overlay si sta chiudendo interrompe la chiusura.
  if (pathname !== state.path) {
    let next: State = { ...state, path: pathname };
    if (target && (!state.shown || state.phase === "closing"))
      next = { path: pathname, shown: target, text: target.slug, phase: "opening", session: state.session + 1 };
    else if (target && state.shown) next = { ...next, shown: target };
    else if (!target && state.shown && state.phase !== "closing" && !isRewritingHistory())
      next = { ...next, phase: "closing" };
    setState(next);
  }

  const { shown, phase, session } = state;
  const mounted = shown !== null;
  const textObject = objects.find((o) => o.slug === state.text) ?? shown;

  const dialog = useRef<HTMLDialogElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const images = useRef(new Map<string, HTMLImageElement>());
  const shownRef = useRef<MuseumObject | null>(null);
  const hiddenLabel = useRef<HTMLElement | null>(null);
  const returned = useRef<(() => void) | null>(null);
  const lastSlug = useRef<string | null>(null);
  const swapping = useRef(false);
  const showcaseRef = useRef(showcase);

  // Prima degli altri effetti: l'apertura legge da qui l'oggetto appena montato
  useLayoutEffect(() => {
    shownRef.current = shown;
    if (shown) lastSlug.current = shown.slug;
  }, [shown]);
  useLayoutEffect(() => {
    showcaseRef.current = showcase;
  }, [showcase]);

  // Le forme grandi del dettaglio si preparano mentre si guarda la gallery
  useEffect(() => {
    if (showcase === null || reduced) return;
    let stop = () => {};
    const start = window.setTimeout(() => (stop = preloadDetailShapes(objects)), 1500);
    return () => {
      clearTimeout(start);
      stop();
    };
  }, [showcase, reduced]);

  const close = useCallback(() => {
    if (!objectFromPath(window.location.pathname)) return;
    if (hasGalleryEntry()) router.back();
    else router.push("/", { scroll: false });
  }, [router]);

  const go = useCallback((slug: string) => router.replace(`/${slug}`, { scroll: false }), [router]);

  // Titolo della scheda
  useEffect(() => {
    document.title = target ? `${target.verbo} — 10m³` : "10m³";
  }, [target]);

  // Indirizzo aperto direttamente: sotto ci mettiamo la gallery, così "indietro" ci torna
  const shownSlug = shown?.slug ?? null;
  // (Al giro successivo: il router di Next aggancia la cronologia nei suoi effetti, che
  // girano dopo i nostri; una voce scritta prima non la riconosce e "indietro" ricarica.)
  useEffect(() => {
    if (!shownSlug) return;
    const timer = setTimeout(() => {
      if (objectFromPath(window.location.pathname)) ensureGalleryEntry(shownSlug);
    }, 0);
    return () => clearTimeout(timer);
  }, [shownSlug]);

  // Gallery ferma sotto il vetro: respiro, soffio e scroll; riprende alla fine della chiusura
  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;
    root.classList.add("detail-open");
    breath.pause("detail");
    setCursorSuspended(true);
    return () => {
      root.classList.remove("detail-open");
      breath.resume("detail");
      setCursorSuspended(false);
    };
  }, [mounted]);

  // Su telefono la gallery mostra un oggetto alla volta: si allinea a quello del dettaglio,
  // così alla chiusura le particelle tornano al loro posto
  useEffect(() => {
    if (!shown || showcase !== false) return;
    const i = objects.indexOf(shown);
    const list = document.querySelector<HTMLElement>("[data-browse-list]");
    const item = list?.children[i];
    if (list && item instanceof HTMLElement) list.scrollTop = item.offsetTop - list.offsetTop;
    setActiveObject(i);
  }, [shown, showcase]);

  // L'etichetta nella gallery si nasconde: il verbo "è uscito" da lì
  useEffect(() => {
    if (!shown || reduced) return;
    const label = findVerb(shown.slug) ?? document.querySelector<HTMLElement>(`[data-verb="${shown.slug}"]`);
    if (label) label.style.visibility = "hidden";
    hiddenLabel.current = label;
    return () => {
      if (label) label.style.visibility = "";
    };
  }, [shown, reduced]);

  // Vetro: valori del pannello, anche dal vivo
  useLayoutEffect(() => {
    const el = dialog.current;
    if (!mounted || !el) return;
    const apply = () => {
      el.style.setProperty("--glass-opacity", String(particleParams.glassOpacity));
      el.style.setProperty("--glass-blur", `${particleParams.glassBlur}px`);
    };
    apply();
    return subscribeParticleParams(apply);
  }, [mounted]);

  // Immagini vere: si mostrano solo quando le particelle sono arrivate
  const showImage = useCallback((slug: string | null) => {
    images.current.forEach((img, s) => {
      img.style.opacity = s === slug ? "1" : "0";
    });
  }, []);

  const onDepart = useCallback(() => showImage(null), [showImage]);
  // Il volo di apertura è partito: partono anche titolo e testi
  const launchRef = useRef<(() => void) | null>(null);
  const onLaunch = useCallback(() => launchRef.current?.(), []);
  // Cambiando oggetto: quando è partito il volo verso quello nuovo
  const morphAt = useRef(0);
  const onMorph = useCallback(() => {
    morphAt.current = performance.now();
  }, []);
  const onArrive = useCallback(() => {
    showImage(shownRef.current?.slug ?? null);
    setState((s) => (s.phase === "opening" ? { ...s, phase: "open" } : s));
  }, [showImage]);
  const onReturned = useCallback(() => {
    returned.current?.();
    returned.current = null;
  }, []);

  // ——— Apertura ———
  useLayoutEffect(() => {
    const el = dialog.current;
    const obj = shownRef.current;
    if (!mounted || !el || !obj) return;
    if (!el.open) el.showModal();

    const P = particleParams;
    const still = prefersReducedMotion();
    const anims: Animation[] = [];

    anims.push(
      glass.current!.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: P.glassSeconds * 1000,
        easing: "cubic-bezier(0.3, 0, 0.2, 1)",
        fill: "both",
      })
    );

    // Verbo: dall'etichetta della gallery al titolo, con la stessa durata e la stessa
    // curva del volo delle particelle, così titolo e oggetto arrivano insieme
    const flight = P.flightSeconds * 1000;
    const label = still ? null : findVerb(obj.slug);
    const h = title.current!;
    const waiting: Animation[] = []; // pronte, ferme al primo fotogramma, fino al decollo
    if (label) {
      const from = toLabel(label.getBoundingClientRect(), h.getBoundingClientRect());
      waiting.push(
        h.animate([{ transform: from }, { transform: "none" }], {
          duration: flight,
          easing: FLIGHT_EASE_CSS,
          fill: "both",
        })
      );
    } else {
      waiting.push(h.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "ease-out", fill: "both" }));
    }

    // Mentre l'oggetto atterra compaiono numero, nome e luogo; la descrizione sale da
    // sotto, più lenta; per ultima la navigazione
    for (const r of el.querySelectorAll<HTMLElement>("[data-reveal]")) {
      const story = r.dataset.story !== undefined;
      const nav = r.tagName === "NAV";
      if (story && !still) {
        // La descrizione si condensa parola per parola mentre l'oggetto atterra
        waiting.push(...condenseWords(r, flight * WORD_START));
        continue;
      }
      const frames = still
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: "translateY(0.75rem)" },
            { opacity: 1, transform: "none" },
          ];
      const delay = still ? 250 : flight * (nav ? 0.85 : 0.55);
      waiting.push(r.animate(frames, { duration: REVEAL, delay, easing: EASE_OUT, fill: "both" }));
    }
    anims.push(...waiting);

    // Le particelle partono quando la forma è pronta: fino ad allora tutto resta fermo
    // all'inizio. Senza particelle (riduci movimento, layout non ancora noto) si parte subito.
    const cloud = !still && showcaseRef.current !== null;
    let launched = false;
    const launch = () => {
      if (launched) return;
      launched = true;
      waiting.forEach((a) => a.play());
    };
    let fallback = 0;
    if (cloud) {
      waiting.forEach((a) => a.pause());
      launchRef.current = launch;
      fallback = window.setTimeout(launch, LAUNCH_FALLBACK);
    }

    // Senza particelle (riduci movimento) l'immagine compare con una dissolvenza
    if (still) {
      const img = images.current.get(obj.slug);
      if (img) {
        img.style.opacity = "1";
        anims.push(img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: "ease-out" }));
      }
    }

    return () => {
      clearTimeout(fallback);
      launchRef.current = null;
      anims.forEach((a) => a.cancel());
    };
  }, [mounted, session]);

  // ——— Chiusura ———
  const closing = phase === "closing";
  useLayoutEffect(() => {
    const el = dialog.current;
    const obj = shownRef.current;
    if (!closing || !el || !obj) return;

    const P = particleParams;
    const still = prefersReducedMotion() || showcase === null;
    const anims: Animation[] = [];
    const track = (a: Animation) => {
      anims.push(a);
      return a.finished;
    };
    const fade = (node: Element, duration: number, delay = 0) =>
      track(
        node.animate([{ opacity: getComputedStyle(node).opacity }, { opacity: 0 }], {
          duration,
          delay,
          easing: "ease-in",
          fill: "forwards",
        })
      );

    // Lo specchio dell'apertura: titolo e oggetto tornano insieme, con la stessa durata
    // e la stessa curva del volo; i testi se ne vanno per primi, la descrizione prima
    // di tutto (riscendendo da dove era salita); la condensa si dissolve finendo con l'atterraggio
    const flight = P.flightSeconds * 1000;
    const done: Promise<unknown>[] = [];
    for (const r of el.querySelectorAll<HTMLElement>("[data-reveal]")) {
      const story = r.dataset.story !== undefined;
      const from = getComputedStyle(r);
      const fromFrame = { opacity: from.opacity, transform: from.transform === "none" ? "none" : from.transform };
      const frames = still
        ? [{ opacity: from.opacity }, { opacity: 0 }]
        : story
          ? // la descrizione si dissolve sul posto, sfocandosi: il contrario di come è arrivata
            [
              { ...fromFrame, filter: "blur(0px)" },
              { opacity: 0, transform: "translateY(0.3rem)", filter: "blur(5px)" },
            ]
          : [fromFrame, { opacity: 0, transform: "translateY(0.75rem)" }];
      done.push(
        track(
          r.animate(frames, {
            // la descrizione per prima e in fretta: non deve restare sopra la gallery
            duration: still ? 250 : story ? STORY_OUT : TEXT_OUT,
            easing: "cubic-bezier(0.3, 0, 0.6, 1)",
            fill: "forwards",
          })
        )
      );
    }
    const glassMs = P.glassSeconds * 1000;
    done.push(
      track(
        glass.current!.animate([{ opacity: getComputedStyle(glass.current!).opacity }, { opacity: 0 }], {
          duration: glassMs,
          delay: still ? 0 : Math.max(0, flight - glassMs),
          easing: "cubic-bezier(0.3, 0, 0.2, 1)",
          fill: "forwards",
        })
      )
    );

    // Il verbo torna alla sua etichetta (se titolo ed etichetta sono sullo schermo),
    // partendo da dov'è (anche a metà apertura)
    const h = title.current!;
    const label = still ? null : (hiddenLabel.current ?? findVerb(obj.slug));
    const current = getComputedStyle(h).transform;
    h.getAnimations().forEach((a) => a.cancel());
    const titleRect = h.getBoundingClientRect();
    const labelRect = label?.getBoundingClientRect();
    if (labelRect && labelRect.width > 0 && onScreen(titleRect) && onScreen(labelRect)) {
      done.push(
        track(
          h.animate([{ transform: current }, { transform: toLabel(labelRect, titleRect) }], {
            duration: flight,
            easing: FLIGHT_EASE_CSS,
            fill: "forwards",
          })
        )
      );
    } else {
      done.push(fade(h, 300));
    }

    // L'oggetto: in particelle fino al suo posto (DetailCloud), o una dissolvenza
    if (still) {
      for (const img of images.current.values()) done.push(fade(img, 300));
    } else {
      done.push(
        new Promise<void>((resolve) => {
          returned.current = resolve;
        })
      );
    }

    let cancelled = false;
    Promise.all(done)
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return;
        const slugs = [takeTrigger(), lastSlug.current];
        dialog.current?.close();
        setState((s) => ({ ...s, shown: null, text: null, phase: "opening" }));
        // Focus sull'oggetto cliccato; se non c'è più (su telefono il riquadro mostra
        // l'ultimo oggetto visto), su quello mostrato per ultimo
        requestAnimationFrame(() => {
          for (const slug of slugs) {
            const link = [...document.querySelectorAll<HTMLElement>(`[data-detail-link="${slug}"]`)].find(
              (l) => l.getClientRects().length > 0
            );
            if (link) {
              link.focus({ preventScroll: true });
              break;
            }
          }
        });
      });
    return () => {
      // Riaperto a metà chiusura: si riparte dall'apertura
      cancelled = true;
      returned.current = null;
      anims.forEach((a) => a.cancel());
    };
  }, [closing, showcase]);

  // ——— Cambio oggetto: la stessa coreografia dell'apertura ———
  // Escono in fretta (la descrizione per prima); poi, mentre le particelle compongono il
  // nuovo oggetto, il titolo scivola dentro dal lato verso cui si va, numero, nome e
  // luogo salgono appena, la descrizione sale da sotto per ultima. La navigazione resta
  // ferma (ci si è appena cliccato): cambiano solo, sfumando, i verbi vicini.
  const swapAnims = useRef<Animation[]>([]);
  // Testo nuovo appena disegnato: quando far partire le parole della descrizione, quando
  // devono essere tutte arrivate, quando atterra il titolo (performance.now) e da che
  // lato arriva
  const pendingWords = useRef<{ start: number; titleEnd: number; dir: number } | null>(null);
  useLayoutEffect(() => {
    const delay = pendingWords.current;
    const story = article.current?.querySelector<HTMLElement>("[data-story]");
    if (delay === null || !story) return;
    pendingWords.current = null;
    // Prima del disegno: il testo nuovo è già lì, nascosto parola per parola; solo ora
    // il riquadro (svuotato all'uscita) torna visibile. Farlo prima mostrava per un
    // attimo il testo vecchio intero.
    // parte insieme a numero, nome e luogo, con gli stessi tempi dell'apertura
    const words = condenseWords(story, Math.max(0, delay.start - performance.now()));
    swapAnims.current.push(...words, story.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1, fill: "both" }));

    // Il titolo nuovo entra come una parola sola: sfocato, scivolando appena dal lato
    // verso cui si va, e mette a fuoco quando atterra l'oggetto
    const h = title.current;
    if (!h) return;
    swapAnims.current.push(
      h.animate(
        [
          { opacity: 0, filter: "blur(8px)", transform: `translateX(${0.75 * delay.dir}rem)` },
          { opacity: 1, filter: "blur(0px)", transform: "none" },
        ],
        {
          duration: Math.max(TITLE_MIN, delay.titleEnd - performance.now()),
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "both",
        }
      )
    );
  }, [state.text]);
  useEffect(() => {
    const a = article.current;
    if (!shown || !a || state.text === shown.slug || phase === "closing" || swapping.current) return;
    swapping.current = true;
    const swapStart = performance.now();
    const still = prefersReducedMotion();
    const dir = state.text && neighbours(state.text).prev.slug === shown.slug ? -1 : 1;
    const flight = particleParams.flightSeconds * 1000;

    const h = title.current!;
    const story = a.querySelector<HTMLElement>("[data-story]")!;
    const others = [...a.querySelectorAll<HTMLElement>("[data-reveal]")].filter(
      (r) => r !== story && r.tagName !== "NAV"
    );
    const navVerbs = [...a.querySelectorAll<HTMLElement>(`.${styles.navVerb}`)];

    // Si riparte da come sono ora (anche a metà di un cambio precedente)
    const from = (el: HTMLElement) => {
      const cs = getComputedStyle(el);
      return { opacity: cs.opacity, transform: cs.transform === "none" ? "none" : cs.transform };
    };
    const all = [h, story, ...others, ...navVerbs];
    const start = new Map(all.map((el) => [el, from(el)]));
    swapAnims.current.forEach((x) => x.cancel());
    const anims: Animation[] = [];
    swapAnims.current = anims;
    const play = (el: HTMLElement, frames: Keyframe[], o: KeyframeAnimationOptions) => {
      const x = el.animate(frames, { fill: "both", ...o });
      anims.push(x);
      return x;
    };
    const leave = (el: HTMLElement, to: string, duration: number, delay = 0) =>
      play(el, [start.get(el)!, { opacity: 0, transform: still ? "none" : to }], {
        duration,
        delay,
        easing: "cubic-bezier(0.3, 0, 0.6, 1)",
      }).finished;

    const OUT = still ? 200 : SWAP_OUT;
    const gone = Promise.all([
      leave(story, "translateY(1rem)", still ? OUT : STORY_OUT),
      // il titolo si sfoca e scivola appena via, senza scatti
      play(
        h,
        [
          { ...start.get(h)!, filter: "blur(0px)" },
          { opacity: 0, transform: still ? "none" : `translateX(${-0.6 * dir}rem)`, filter: still ? "none" : "blur(6px)" },
        ],
        { duration: OUT, easing: "cubic-bezier(0.4, 0, 1, 1)" }
      ).finished,
      ...others.map((r) => leave(r, "translateY(0.4rem)", OUT, still ? 0 : 60)),
      ...navVerbs.map((v) => leave(v, "none", OUT)),
    ]);

    gone
      .catch(() => undefined)
      .then(() => {
        swapping.current = false;
        if (swapAnims.current !== anims) return; // un altro cambio è già partito
        story.scrollTo(0, 0);
        setState((s) => (s.shown ? { ...s, text: s.shown.slug } : s));
        if (still) {
          for (const el of all)
            play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 50, easing: "ease-out" });
          return;
        }
        // Tempi presi dal volo vero delle particelle verso l'oggetto nuovo (partito
        // mentre i testi vecchi uscivano): il titolo atterra con l'oggetto, numero, nome e
        // luogo a metà volo; la descrizione parte con loro, come all'apertura.
        const flew = morphAt.current >= swapStart - 50 ? morphAt.current : swapStart;
        const elapsed = performance.now() - flew;
        // (il titolo nuovo parte appena è disegnato: vedi sopra)
        for (const v of navVerbs)
          play(v, [{ opacity: 0 }, { opacity: 1 }], {
            duration: 500,
            delay: Math.max(0, flight * 0.5 - elapsed),
            easing: "ease-out",
          });
        for (const r of others)
          play(r, [{ opacity: 0, transform: "translateY(0.75rem)" }, { opacity: 1, transform: "none" }], {
            duration: REVEAL,
            delay: Math.max(0, flight * 0.45 - elapsed),
            easing: EASE_OUT,
          });
        // la descrizione nuova si condensa parola per parola, appena il testo è cambiato
        // (il riquadro torna visibile solo quando c'è già il testo nuovo: vedi sotto)
        pendingWords.current = {
          start: flew + flight * WORD_START,
          titleEnd: flew + flight,
          dir,
        };
      });
  }, [shown, state.text, phase]);

  // La descrizione da scorrere: sfuma dal lato in cui c'è altro testo
  useEffect(() => {
    const story = article.current?.querySelector<HTMLElement>("[data-story]");
    if (!story) return;
    const update = () => {
      const more: string[] = [];
      if (story.scrollTop > 2) more.push("above");
      if (story.scrollTop + story.clientHeight < story.scrollHeight - 2) more.push("below");
      const value = more.join(" ");
      if ((story.dataset.more ?? "") !== value) {
        if (value) story.dataset.more = value;
        else delete story.dataset.more;
      }
    };
    update();
    story.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(story);
    return () => {
      story.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [mounted, state.text]);

  // Alla chiusura comandano le animazioni di chiusura
  useEffect(() => {
    if (phase === "closing") {
      swapAnims.current.forEach((x) => x.cancel());
      swapAnims.current = [];
    }
  }, [phase]);

  // Riduci movimento: le immagini cambiano con una dissolvenza incrociata
  useEffect(() => {
    if (!reduced || !shown || phase === "closing") return;
    images.current.forEach((img, s) => {
      const on = s === shown.slug;
      if (img.style.opacity === (on ? "1" : "0")) return;
      img.style.opacity = on ? "1" : "0";
      img.animate([{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], { duration: 400, easing: "ease-in-out" });
    });
  }, [shown, reduced, phase]);

  // Tastiera, clic fuori, trascinamento verso il basso
  useEffect(() => {
    const el = dialog.current;
    if (!mounted || !el || !shown) return;
    const { prev, next } = neighbours(shown.slug);

    const onCancel = (e: Event) => {
      e.preventDefault(); // Esc: chiudiamo noi, passando dalla cronologia
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || phase === "closing") return;
      if (e.key === "ArrowLeft") go(prev.slug);
      else if (e.key === "ArrowRight") go(next.slug);
      else return;
      e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof HTMLElement && e.target.dataset.closeZone !== undefined) close();
    };

    let startY = -1;
    let pull = 0;
    const setPull = (px: number, animate: boolean) => {
      const s = sheet.current;
      if (!s) return;
      s.style.transition = animate ? "transform 0.25s ease" : "none";
      s.style.transform = px ? `translateY(${px}px)` : "";
    };
    const onTouchStart = (e: TouchEvent) => {
      // La pagina non scorre; scorre solo la descrizione se non ci sta (telefono).
      // Se è già scorsa, trascinare in giù la riporta su invece di chiudere.
      const story = e.target instanceof Element ? e.target.closest("[data-story]") : null;
      const scrolled = story !== null && story.scrollTop > 0;
      startY = !scrolled && e.touches.length === 1 ? e.touches[0].clientY : -1;
      pull = 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (startY < 0) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 && pull === 0) {
        startY = -1; // sta scorrendo il testo: non è un trascinamento
        return;
      }
      pull = Math.max(0, dy) * PULL_RESIST;
      setPull(pull, false);
      if (e.cancelable) e.preventDefault();
    };
    const onTouchEnd = () => {
      if (startY < 0) return;
      startY = -1;
      if (pull > PULL_CLOSE * PULL_RESIST) close();
      setPull(0, true);
      pull = 0;
    };

    el.addEventListener("cancel", onCancel);
    el.addEventListener("keydown", onKey);
    el.addEventListener("click", onClick);
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    return () => {
      el.removeEventListener("cancel", onCancel);
      el.removeEventListener("keydown", onKey);
      el.removeEventListener("click", onClick);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [mounted, shown, phase, close, go]);

  if (!shown || !textObject) return null;

  const { prev, next } = neighbours(textObject.slug);
  const paragraphs = textObject.storia.split(/\n\s*\n/);
  // Oggetto attuale e vicini: le immagini dei vicini sono già caricate quando ci si arriva
  const around = neighbours(shown.slug);
  const stack = [shown, around.prev, around.next].filter((o, i, all) => all.indexOf(o) === i);
  const particles = !reduced && showcase !== null;

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="detail-title" data-no-hold>
      <div ref={glass} className={styles.glass} aria-hidden />

      {particles && (
        <DetailCloud
          key={session}
          object={shown}
          mode={closing ? "close" : "open"}
          srcAnchor={showcase ? shown.slug : "stage"}
          dst={frame}
          onLaunch={onLaunch}
          onMorph={onMorph}
          onDepart={onDepart}
          onArrive={onArrive}
          onReturned={onReturned}
        />
      )}

      <button type="button" className={styles.close} onClick={close} data-reveal>
        chiudi
      </button>

      <div ref={sheet} className={styles.layout} data-close-zone>
        <div className={styles.media} data-close-zone>
          <div ref={frame} className={styles.frame}>
            {stack.map((o) => (
              <Image
                key={o.slug}
                ref={(img) => {
                  if (img) images.current.set(o.slug, img);
                  else images.current.delete(o.slug);
                }}
                className={styles.image}
                draggable={false}
                src={o.immagine}
                alt={o === shown ? o.nome : ""}
                aria-hidden={o !== shown}
                width={1600}
                height={1600}
                sizes="(min-width: 768px) and (orientation: landscape) 45vw, 100vw"
                priority={o === shown}
                loading="eager"
              />
            ))}
          </div>
        </div>

        <article ref={article} className={styles.text} data-close-zone>
          <p className={styles.number} data-reveal>
            ({textObject.id})
          </p>
          <h2 ref={title} id="detail-title" className={styles.verb}>
            {textObject.verbo}
          </h2>
          <p className={styles.name} data-reveal>
            {textObject.nome}
          </p>
          <p className={styles.meta} data-reveal>
            {textObject.luogo} · {textObject.anno}
          </p>
          <div className={styles.story} data-reveal data-story>
            {paragraphs.map((p, i) => (
              <p key={i}>
                {p.split(" ").map((w, j) => (
                  <span key={j}>
                    {j > 0 && " "}
                    <span className={styles.word} data-word>
                      {w}
                    </span>
                  </span>
                ))}
              </p>
            ))}
          </div>

          <nav className={styles.nav} aria-label="Altri oggetti" data-close-zone data-reveal>
            <Link href={`/${prev.slug}`} replace scroll={false} className={styles.navLink}>
              <span>
                <span aria-hidden>← </span>respiro precedente
              </span>
              <span className={styles.navVerb}>{prev.verbo}</span>
            </Link>
            <Link href={`/${next.slug}`} replace scroll={false} className={`${styles.navLink} ${styles.navNext}`}>
              <span>
                respiro successivo<span aria-hidden> →</span>
              </span>
              <span className={styles.navVerb}>{next.verbo}</span>
            </Link>
          </nav>
        </article>
      </div>
    </dialog>
  );
}
