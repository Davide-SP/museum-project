import type { CSSProperties } from "react";
import Image from "next/image";
import { objects } from "@/data/objects";
import styles from "./Gallery.module.css";

export default function Gallery() {
  return (
    <main className={styles.gallery}>
      {objects.map((o) => {
        const { x, y, w, h } = o.bounds;
        const vars = {
          "--ar": w / h,
          // per l'immagine ferma: ritaglio sul soggetto reale
          "--img-size": `${100 / w}%`,
          "--img-left": `${(-x / w) * 100}%`,
          "--img-top": `${(-y / h) * 100}%`,
        } as CSSProperties;

        return (
          <figure key={o.id} className={styles.item} style={vars}>
            <div className={styles.object} data-particle-anchor={o.slug}>
              <Image
                className={styles.still}
                src={o.immagine}
                alt={o.slug}
                width={1600}
                height={1600}
                // l'immagine intera è più grande del riquadro ritagliato sul soggetto
                sizes={`${Math.round(100 / w)}vw`}
              />
            </div>
            <figcaption className={styles.verb}>{o.verbo}</figcaption>
          </figure>
        );
      })}
    </main>
  );
}
