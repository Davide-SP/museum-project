"use client";

import { useSyncExternalStore } from "react";
import { breath } from "@/lib/breath";
import styles from "./HoldHint.module.css";

const subscribe = (fn: () => void) => breath.subscribe(fn);
const pausedByUser = () => breath.pausedBy("user");
const notPaused = () => false;

/** L'unico modo di fermare il movimento: un clic ferma tutto, un altro clic riparte. */
export default function PauseButton() {
  const paused = useSyncExternalStore(subscribe, pausedByUser, notPaused);
  return (
    <button
      type="button"
      className={styles.pause}
      data-paused={paused}
      aria-pressed={paused}
      aria-label={paused ? "Riprendi il movimento" : "Ferma il movimento"}
      onClick={() => (paused ? breath.resume("user") : breath.pause("user"))}
    >
      <span className={styles.glyph} aria-hidden />
    </button>
  );
}
