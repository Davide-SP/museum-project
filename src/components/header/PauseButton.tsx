"use client";

import { useSyncExternalStore } from "react";
import { breath } from "@/lib/breath";
import styles from "./HoldHint.module.css";

const subscribe = (fn: () => void) => breath.subscribe(fn);
const pausedByUser = () => breath.pausedBy("user");
const notPaused = () => false;

/**
 * Ferma e fa ripartire il movimento della gallery. Il simbolo sta sempre in un cerchio
 * sottile: in vetrina (desktop) con il testo accanto, in basso a sinistra; su telefono
 * da solo, in alto accanto al contatore. Il "trattieni" funziona comunque.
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
      <span className={styles.ring} aria-hidden>
        <span className={styles.glyph} />
      </span>
      {/* su mobile c'è solo il simbolo: il testo resta per gli screen reader */}
      <span className={styles.label}>{paused ? "riprendi l’animazione" : "ferma l’animazione"}</span>
    </button>
  );
}
