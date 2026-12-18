"use client";

import { useSyncExternalStore } from "react";
import { breath } from "@/lib/breath";
import styles from "./HoldHint.module.css";

const subscribe = (fn: () => void) => breath.subscribe(fn);
const pausedByUser = () => breath.pausedBy("user");
const notPaused = () => false;

/**
 * Ferma e fa ripartire il movimento della gallery. In vetrina (desktop) simbolo e testo
 * in basso a sinistra; su telefono solo il simbolo in un cerchio, in alto accanto al
 * contatore. Il "trattieni" funziona comunque.
 */
export default function PauseButton() {
  const paused = useSyncExternalStore(subscribe, pausedByUser, notPaused);
  return (
    <button
      type="button"
      className={styles.pause}
      data-paused={paused}
      aria-pressed={paused}
      data-intro-hide
      data-hold-hint
      onClick={() => (paused ? breath.resume("user") : breath.pause("user"))}
    >
      <span className={styles.glyph} aria-hidden />
      {/* su mobile c'è solo il simbolo: il testo resta per gli screen reader */}
      <span className={styles.label}>{paused ? "riprendi l’animazione" : "ferma l’animazione"}</span>
    </button>
  );
}
