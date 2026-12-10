import type { CSSProperties } from "react";
import Image from "next/image";
import { objects } from "@/data/objects";
import { LABEL_LEFT_FROM, SQUARE_COLUMNS, showcase } from "@/data/showcase";
import styles from "./Showcase.module.css";

/*
 * Vetrina: tutti gli oggetti in una schermata, ciascuno nel suo riquadro quadrato
 * (il quadrato 1600×1600 dell'immagine, uguale per tutti) centrato nelle coordinate
 * di src/data/showcase.ts. Le particelle seguono i riquadri (data-particle-anchor).
 */

const spots = objects.map((o) => showcase[o.slug] ?? { x: 50, y: 50 });

// Quanto può essere grande il riquadro senza uscire dall'area, in frazione di
// larghezza e altezza: decide l'oggetto più vicino a un bordo.
const fitX = Math.min(...spots.map((s) => (2 * Math.min(s.x, 100 - s.x)) / 100));
const fitY = Math.min(...spots.map((s) => (2 * Math.min(s.y, 100 - s.y)) / 100));

export default function Showcase() {
  const areaVars = { "--cols": SQUARE_COLUMNS, "--fit-x": fitX, "--fit-y": fitY } as CSSProperties;

  return (
    <main className={styles.showcase}>
      <div className={styles.area} style={areaVars}>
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
            <figure key={o.id} className={styles.item} style={vars} data-side={side}>
              <div className={styles.square} data-particle-anchor={o.slug}>
                <Image className={styles.still} src={o.immagine} alt={o.slug} width={1600} height={1600} sizes="20vw" />
              </div>
              <figcaption className={styles.label}>
                <span className={styles.number}>({o.id})</span>
                <span className={styles.verb}>{o.verbo}</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </main>
  );
}
