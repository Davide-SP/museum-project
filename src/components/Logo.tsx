import { readFileSync } from "node:fs";
import { join } from "node:path";
import styles from "./Logo.module.css";

/*
 * Il logo è public/brand/Logo.svg, letto al momento della build e disegnato nella pagina
 * (non come immagine) così il ³, l'ultimo tracciato del file, può fluttuare da solo.
 * Se il file cambia, il sito lo segue; le misure per l'allineamento sono in Logo.module.css.
 */
function readLogo() {
  const svg = readFileSync(join(process.cwd(), "public/brand/Logo.svg"), "utf8");
  const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 533 213";
  const paths = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"[^>]*>/g)].map((m) => ({
    d: m[1],
    fill: m[0].match(/\bfill="([^"]+)"/)?.[1] ?? "currentColor",
  }));
  return { viewBox, paths };
}

const logo = readLogo();

/*
 * Il ³ sale fino a 22 unità sopra la cima del disegno (Logo.module.css). Il riquadro
 * dell'SVG si allarga verso l'alto di RISE_ROOM, così il ³ resta sempre dentro: alcuni
 * browser (Safari su iPhone) tagliano quello che esce dall'SVG anche con overflow:
 * visible. Il margine superiore negativo lascia il disegno dov'era.
 */
const RISE_ROOM = 32;
const [vx, vy, vw, vh] = logo.viewBox.split(/[\s,]+/).map(Number);
const viewBox = `${vx} ${vy - RISE_ROOM} ${vw} ${vh + RISE_ROOM}`;

export default function Logo() {
  const last = logo.paths.length - 1;
  return (
    <h1 className={styles.logo} data-intro-logo>
      <svg
        className={styles.image}
        viewBox={viewBox}
        style={{ marginTop: `calc(var(--logo-w) * ${-RISE_ROOM / vw})` }}
        role="img"
        aria-label="10m³"
      >
        {logo.paths.map((p, i) => (
          <path key={i} d={p.d} fill={p.fill} className={i === last ? styles.cube : undefined} />
        ))}
      </svg>
    </h1>
  );
}

/**
 * Il logo piccolo e fermo (niente ³ che fluttua), per i posti in cui fa da firma:
 * sotto il cubo del "tieni premuto". Larghezza dal CSS di chi lo usa.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={logo.viewBox} role="img" aria-label="10m³">
      {logo.paths.map((p, i) => (
        <path key={i} d={p.d} fill={p.fill} />
      ))}
    </svg>
  );
}
