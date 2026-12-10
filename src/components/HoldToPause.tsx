"use client";

import { useEffect } from "react";
import { breath } from "@/lib/breath";

const TOUCH_DELAY = 250; // ms: il dito deve restare fermo almeno così
const TOUCH_SLOP = 8; // px: oltre questo spostamento è uno scroll

/**
 * Tenere premuto (mouse subito, dito fermo per più di 250 ms) ferma il respiro
 * nello stato esatto in cui si trova; rilasciando riparte da lì.
 */
export default function HoldToPause() {
  useEffect(() => {
    const root = document.documentElement;
    let holding = false;
    let timer = 0;
    let pointerId = -1;
    let startX = 0;
    let startY = 0;

    const begin = () => {
      timer = 0;
      if (holding) return;
      holding = true;
      root.classList.add("is-holding");
      window.getSelection()?.removeAllRanges();
      breath.pause("hold");
    };

    const end = () => {
      clearTimeout(timer);
      timer = 0;
      pointerId = -1;
      if (!holding) return;
      holding = false;
      root.classList.remove("is-holding");
      breath.resume("hold");
    };

    // Il pannello di prova e le zone segnate data-no-hold (la lista dei verbi su mobile)
    // non mettono in pausa nulla
    const ignored = (e: Event) =>
      e.target instanceof Element && e.target.closest("[class*='leva-'], [data-no-hold]") !== null;

    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || ignored(e)) return;
      pointerId = e.pointerId;
      if (e.pointerType === "mouse") {
        if (e.button === 0) begin();
        return;
      }
      startX = e.clientX;
      startY = e.clientY;
      clearTimeout(timer);
      timer = window.setTimeout(begin, TOUCH_DELAY);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId || !timer) return;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > TOUCH_SLOP) {
        clearTimeout(timer);
        timer = 0;
      }
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId === pointerId) end();
    };

    // Con il dito, quando parte lo scroll il browser annulla il puntatore
    const onCancel = onUp;

    const onContextMenu = (e: Event) => {
      if (holding || timer) e.preventDefault();
    };

    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onCancel, { passive: true });
    window.addEventListener("blur", end);
    window.addEventListener("contextmenu", onContextMenu);
    return () => {
      end();
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("blur", end);
      window.removeEventListener("contextmenu", onContextMenu);
    };
  }, []);

  return null;
}
