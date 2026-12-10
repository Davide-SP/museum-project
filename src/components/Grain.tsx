"use client";

import { useEffect, useRef } from "react";
import { particleParams, subscribeParticleParams } from "@/lib/particle-params";

/*
 * Grana sul fondo: un livello fisso dietro la tela delle particelle e dietro i testi,
 * che non riceve clic (pointer-events: none). È una piccola texture di rumore
 * monocromatico, generata una volta sola e ripetuta; non si anima.
 *
 * Il tono del fondo non cambia: ogni granello schiarisce o scurisce il colore di fondo
 * della stessa quantità (granelli bianchi e neri con trasparenze calcolate sul colore
 * di fondo), quindi in media il colore resta --bg. Un rumore grigio normale invece
 * lo scurirebbe, perché il fondo è quasi bianco.
 *
 * Opacità: al 10% (massimo del pannello) i granelli si scostano dal fondo fino a
 * ±MAX_LEVELS livelli su 255; sotto, in proporzione.
 *
 * Colore personalizzato (grainTint): i granelli sono tutti del colore scelto, con
 * trasparenze casuali. Qui il tono medio si sposta un po' verso quel colore: al 10%
 * di circa un trentesimo della distanza tra fondo e colore.
 */

const TILE = 256; // lato della texture, in pixel dello schermo
const MAX_OPACITY = 0.1;
const MAX_LEVELS = 12; // non oltre lo spazio che resta verso il bianco (255 − 243)

type RGB = [number, number, number];

function parseHex(color: string): RGB | null {
  let hex = color.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3,4}$/i.test(hex)) hex = [...hex.slice(0, 3)].map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) return null; // l'eventuale alfa si ignora
  const n = parseInt(hex.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function newImage() {
  const canvas = document.createElement("canvas");
  canvas.width = TILE;
  canvas.height = TILE;
  const ctx = canvas.getContext("2d")!;
  return { canvas, ctx, img: ctx.createImageData(TILE, TILE) };
}

/** Granelli chiari e scuri bilanciati: il tono medio resta quello del fondo. */
function neutralTile(bg: RGB): string {
  const { canvas, ctx, img } = newImage();
  const up = Math.max(1, 255 - Math.max(...bg)); // quanto si può schiarire
  const down = Math.max(1, Math.min(...bg)); // quanto si può scurire
  for (let i = 0; i < TILE * TILE; i++) {
    // distribuzione triangolare: granelli fini, pochi estremi
    const d = (Math.random() + Math.random() - 1) * MAX_LEVELS;
    const white = d > 0;
    const v = white ? 255 : 0;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = Math.round(Math.min(1, Math.abs(d) / (white ? up : down)) * 255);
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

/** Granelli del colore scelto, con trasparenza casuale (più spesso lieve). */
function tintedTile(color: RGB): string {
  const { canvas, ctx, img } = newImage();
  for (let i = 0; i < TILE * TILE; i++) {
    const a = Math.abs(Math.random() + Math.random() - 1);
    img.data[i * 4] = color[0];
    img.data[i * 4 + 1] = color[1];
    img.data[i * 4 + 2] = color[2];
    img.data[i * 4 + 3] = Math.round(a * 255);
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

export default function Grain() {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = layer.current;
    if (!el) return;
    const bg = parseHex(getComputedStyle(document.documentElement).getPropertyValue("--bg")) ?? [241, 242, 243];
    let tileKey = "";

    const apply = () => {
      const p = particleParams;
      const dpr = window.devicePixelRatio || 1;
      el.style.display = p.grain ? "block" : "none";
      // la texture si rigenera solo quando cambia il colore, non a ogni ritocco del pannello
      const tint = p.grainTint ? parseHex(p.grainColor) : null;
      const key = tint ? tint.join(",") : "neutral";
      if (p.grain && key !== tileKey) {
        tileKey = key;
        el.style.backgroundImage = `url(${tint ? tintedTile(tint) : neutralTile(bg)})`;
      }
      el.style.opacity = String(Math.min(1, Math.max(0, p.grainOpacity / MAX_OPACITY)));
      // un granello = grainSize pixel dello schermo (non pixel CSS)
      el.style.backgroundSize = `${(TILE * p.grainSize) / dpr}px`;
    };
    apply();
    const unsub = subscribeParticleParams(apply);
    window.addEventListener("resize", apply);
    return () => {
      unsub();
      window.removeEventListener("resize", apply);
    };
  }, []);

  return (
    <div
      ref={layer}
      aria-hidden
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100lvh",
        zIndex: 0,
        pointerEvents: "none",
        backgroundRepeat: "repeat",
        imageRendering: "pixelated",
        display: "none",
      }}
    />
  );
}
