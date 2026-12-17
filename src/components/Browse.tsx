"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import Image from "next/image";
import { objects } from "@/data/objects";
import { setActiveObject, useActiveObject } from "@/lib/active-object";
import { DISPERSION } from "@/lib/dispersion";
import Concept from "./header/Concept";
import DetailLink from "./detail/DetailLink";
import styles from "./Browse.module.css";

/*
 * Sfoglia (telefono e tablet verticale): in alto un solo oggetto grande, fisso; in basso
 * la lista dei verbi che si scorre e si aggancia (scroll snap). Il verbo agganciato in
 * cima alla lista è quello attivo: le particelle volano a comporre il suo oggetto.
 */

const pad = (n: number) => String(n).padStart(2, "0");

// Il riquadro si dimensiona sull'oggetto più largo e su quello più alto
const maxW = Math.max(...objects.map((o) => o.bounds.w));
const maxH = Math.max(...objects.map((o) => o.bounds.h));

export default function Browse() {
  const active = useActiveObject();
  const list = useRef<HTMLOListElement>(null);

  // Verbo attivo = quello agganciato in cima alla lista
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const step = el.firstElementChild instanceof HTMLElement ? el.firstElementChild.offsetHeight : 0;
      if (!step) return;
      const i = Math.round(el.scrollTop / step);
      setActiveObject(Math.max(0, Math.min(objects.length - 1, i)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const goTo = (i: number) => {
    const el = list.current;
    const item = el?.children[i];
    if (!el || !(item instanceof HTMLElement)) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: item.offsetTop - el.offsetTop, behavior: smooth ? "smooth" : "auto" });
  };

  return (
    <main
      className={styles.browse}
      style={{ "--max-bw": maxW, "--max-bh": maxH, "--dispersion": DISPERSION } as CSSProperties}
    >
      <header className={styles.header}>
        <Concept />
      </header>
      <p className={styles.counter} aria-live="polite" data-intro-hide>
        {pad(active + 1)} / {pad(objects.length)}
      </p>
      <div className={styles.stage}>
        {/* Un tocco sull'oggetto apre la sua pagina di dettaglio */}
        <DetailLink
          slug={objects[active].slug}
          className={styles.square}
          data-particle-anchor="stage"
          data-intro-hide
          aria-label={`${objects[active].verbo}: ${objects[active].nome}`}
        >
          {objects.map((o, i) => (
            <Image
              key={o.id}
              className={styles.still}
              data-active={i === active}
              src={o.immagine}
              alt={i === active ? o.slug : ""}
              width={1600}
              height={1600}
              sizes="100vw"
            />
          ))}
        </DetailLink>
      </div>

      <ol className={styles.list} ref={list} data-no-hold data-browse-list>
        {objects.map((o, i) => (
          <li key={o.id} className={styles.entry} data-active={i === active}>
            <button type="button" className={styles.button} onClick={() => goTo(i)}>
              <span className={styles.number} data-intro-hide>
                ({o.id})
              </span>
              <span className={styles.verb} data-verb={o.slug}>{o.verbo}</span>
            </button>
          </li>
        ))}
      </ol>
    </main>
  );
}
