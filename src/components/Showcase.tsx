import type { CSSProperties } from "react";
import Image from "next/image";
import { objects } from "@/data/objects";
import { LABEL_LEFT_FROM, SQUARE_COLUMNS, showcase } from "@/data/showcase";
import { DISPERSION } from "@/lib/dispersion";
import Concept from "./header/Concept";
import DetailLink from "./detail/DetailLink";
import styles from "./Showcase.module.css";

/*
 * Vetrina: tutti gli oggetti in una schermata, ciascuno nel suo riquadro quadrato
 * (il quadrato 1600×1600 dell'immagine, uguale per tutti) centrato nelle coordinate
 * di src/data/showcase.ts. Le particelle seguono i riquadri (data-particle-anchor).
 */

const spots = objects.map((o) => showcase[o.slug] ?? { x: 50, y: 50 });

// Quanto può essere grande il riquadro, in frazione di larghezza e altezza dell'area,
// perché la parte visibile di ogni oggetto resti dentro: decide il più vicino a un bordo.
// (Dal centro, il soggetto si estende di (bx - 0.5)·S a sinistra e (bx + bw - 0.5)·S a destra.)
function fit(center: number, start: number, size: number) {
  const c = center / 100;
  const before = Math.max(1e-3, 0.5 - start);
  const after = Math.max(1e-3, start + size - 0.5);
  return Math.min(c / before, (1 - c) / after);
}
const fitX = Math.min(...objects.map((o, i) => fit(spots[i].x, o.bounds.x, o.bounds.w)));
const fitY = Math.min(...objects.map((o, i) => fit(spots[i].y, o.bounds.y, o.bounds.h)));

// Sopra e sotto gli oggetti resta lo spazio delle particelle disperse (DISPERSION·S),
// così non arrivano mai al testo della testata né alla riga in basso. Il campo degli
// oggetti è alto H - 2·DISPERSION·S: perché ci stia tutto, S ≤ fitY·H / (1 + 2·DISPERSION·fitY).
const fitYWithGaps = fitY / (1 + 2 * DISPERSION * fitY);

export default function Showcase() {
  const areaVars = {
    "--cols": SQUARE_COLUMNS,
    "--fit-x": fitX,
    "--fit-y": fitYWithGaps,
    "--dispersion": DISPERSION,
  } as CSSProperties;

  return (
    <main className={styles.showcase}>
      {/* Testata: a sinistra lo spazio del logo (fisso, fuori da qui), a destra il concept */}
      <header className={styles.header}>
        <Concept />
      </header>
      <div className={styles.area} style={areaVars}>
        <div className={styles.field}>
        {objects.map((o, i) => {
          const spot = spots[i];
          const side = spot.label ?? (spot.x >= LABEL_LEFT_FROM ? "left" : "right");
          const vars = {
            "--x": spot.x,
            "--y": spot.y,
            "--bx": o.bounds.x,
            "--by": o.bounds.y,
            "--bw": o.bounds.w,
            "--bh": o.bounds.h,
          } as CSSProperties;

          return (
            <DetailLink key={o.id} slug={o.slug} className={styles.item} style={vars} data-side={side} data-hold-zone>
              <span className={styles.square} data-particle-anchor={o.slug} data-intro-hide>
                <Image className={styles.still} src={o.immagine} alt={o.nome} width={1600} height={1600} sizes="20vw" />
              </span>
              <span className={styles.hit} aria-hidden data-hold-zone-part />
              <span className={styles.label} data-hold-zone-part>
                <span className={styles.number} data-intro-hide>
                  ({o.id})
                </span>
                <span className={styles.verb} data-verb={o.slug}>{o.verbo}</span>
              </span>
            </DetailLink>
          );
        })}
        </div>
      </div>
    </main>
  );
}
