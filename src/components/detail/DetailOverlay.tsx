"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import DetailCloud from "@/components/particles/DetailCloud";
import { type MuseumObject, objects } from "@/data/objects";
import { setActiveObject } from "@/lib/active-object";
import { breath } from "@/lib/breath";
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
const TEXT_SWAP = 220; // ms: dissolvenza dei testi quando si cambia oggetto
const REVEAL = 500; // ms: comparsa di numero, nome, luogo e descrizione
const REVEAL_PAUSE = 150; // ms tra la fine dello scivolamento del verbo e i testi
const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)"; // rallenta alla fine
const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";

/** L'etichetta del verbo nella gallery, se è sullo schermo. */
function findVerb(slug: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-verb="${slug}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.bottom > 0 && r.top < window.innerHeight) return el;
  }
  return null;
}

/** Trasformazione che porta il titolo sopra l'etichetta (origine in alto a sinistra). */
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

  // Prima degli altri effetti: l'apertura legge da qui l'oggetto appena montato
  useLayoutEffect(() => {
    shownRef.current = shown;
    if (shown) lastSlug.current = shown.slug;
  }, [shown]);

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

    // Verbo: dall'etichetta della gallery al titolo
    const label = still ? null : findVerb(obj.slug);
    const h = title.current!;
    if (label) {
      const from = toLabel(label.getBoundingClientRect(), h.getBoundingClientRect());
      anims.push(
        h.animate([{ transform: from }, { transform: "none" }], {
          duration: P.verbSeconds * 1000,
          easing: EASE_OUT,
          fill: "both",
        })
      );
    } else {
      anims.push(h.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: "ease-out", fill: "both" }));
    }

    // Poi, tutti insieme, numero, nome, luogo e descrizione
    const delay = label ? P.verbSeconds * 1000 + REVEAL_PAUSE : 250;
    for (const r of el.querySelectorAll<HTMLElement>("[data-reveal]")) {
      const frames = still
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: "translateY(0.5rem)" },
            { opacity: 1, transform: "none" },
          ];
      anims.push(r.animate(frames, { duration: REVEAL, delay, easing: "ease-out", fill: "both" }));
    }

    // Senza particelle (riduci movimento) l'immagine compare con una dissolvenza
    if (still) {
      const img = images.current.get(obj.slug);
      if (img) {
        img.style.opacity = "1";
        anims.push(img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: "ease-out" }));
      }
    }

    return () => anims.forEach((a) => a.cancel());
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

    const done: Promise<unknown>[] = [];
    for (const r of el.querySelectorAll("[data-reveal]")) done.push(fade(r, 250));
    done.push(
      track(
        glass.current!.animate([{ opacity: getComputedStyle(glass.current!).opacity }, { opacity: 0 }], {
          duration: P.glassSeconds * 1000,
          delay: 100,
          easing: EASE_IN_OUT,
          fill: "forwards",
        })
      )
    );

    // Il verbo torna alla sua etichetta (se titolo ed etichetta sono sullo schermo)
    const h = title.current!;
    const label = still ? null : (hiddenLabel.current ?? findVerb(obj.slug));
    const titleRect = h.getBoundingClientRect();
    const labelRect = label?.getBoundingClientRect();
    if (labelRect && labelRect.width > 0 && onScreen(titleRect) && onScreen(labelRect)) {
      done.push(
        track(
          h.animate([{ transform: "none" }, { transform: toLabel(labelRect, titleRect) }], {
            duration: P.verbSeconds * 1000,
            delay: 100,
            easing: EASE_IN_OUT,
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

  // ——— Cambio oggetto: i testi sfumano, cambiano, ricompaiono ———
  useEffect(() => {
    const a = article.current;
    if (!shown || !a || state.text === shown.slug || phase === "closing" || swapping.current) return;
    swapping.current = true;
    const out = a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: TEXT_SWAP, easing: "ease-in", fill: "forwards" });
    out.finished
      .catch(() => undefined)
      .then(() => {
        swapping.current = false;
        dialog.current?.querySelector("[data-story]")?.scrollTo(0, 0);
        setState((s) => (s.shown ? { ...s, text: s.shown.slug } : s));
        a.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TEXT_SWAP, easing: "ease-out", fill: "forwards" });
      });
  }, [shown, state.text, phase]);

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
              <p key={i}>{p}</p>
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
