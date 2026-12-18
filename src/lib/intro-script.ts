/**
 * Ingresso del sito: la chiave in sessionStorage e lo script dell'<head> che decide,
 * prima del primo disegno, se mostrarlo (solo sulla home, solo la prima volta nella
 * sessione). Lo usa anche il layout radice, che è un componente server.
 *
 * Lo script fa anche partire subito il contatore «0,0 m³» (già scritto nell'HTML dal
 * componente Intro), senza aspettare React né Three.js: chi arriva vede il sito vivo
 * dal primo fotogramma. Quando l'orologio vero (src/lib/intro.ts) parte, riprende dallo
 * stesso istante (data-intro-t0) e questo smette.
 */
import { DEFAULTS } from "./particle-params";

export const INTRO_KEY = "10m3-intro";

/** "Riduci movimento": il contatore sale in un secondo, poi la gallery sfuma dentro. */
export const STILL = { empty: 0.2, fill: 1, pause: 0.25, compose: 0.7 };

const timing = JSON.stringify({
  e: DEFAULTS.introEmpty,
  f: DEFAULTS.introFill,
  se: STILL.empty,
  sf: STILL.fill,
});

export const INTRO_HEAD_SCRIPT = `try{(function(){var h=document.documentElement;if(location.pathname!=="/"||sessionStorage.getItem(${JSON.stringify(
  INTRO_KEY,
)}))return;h.dataset.intro="wait";var t0=performance.now();h.dataset.introT0=String(t0);var T=${timing};var s=matchMedia("(prefers-reduced-motion: reduce)").matches;var e=s?T.se:T.e,f=s?T.sf:T.f;var step=function(){if(h.dataset.intro!=="wait")return;var n=document.querySelector("[data-intro-num]");if(n){var u=Math.min(1,Math.max(0,((performance.now()-t0)/1e3-e)/f));var k=Math.floor(10*(1-Math.pow(1-u,3))*10+1e-6)/10;var x=k>=10?"10":k.toFixed(1).replace(".",",");if(n.textContent!==x){n.textContent=x;n.toggleAttribute("data-full",x==="10")}}requestAnimationFrame(step)};requestAnimationFrame(step)})()}catch(e){}`;
