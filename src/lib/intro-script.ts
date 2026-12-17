/**
 * Ingresso del sito: la chiave in sessionStorage e lo script dell'<head> che decide,
 * prima del primo disegno, se mostrarlo (solo sulla home, solo la prima volta nella
 * sessione). Niente import: lo usa anche il layout radice, che è un componente server.
 */
export const INTRO_KEY = "10m3-intro";

export const INTRO_HEAD_SCRIPT = `try{if(location.pathname==="/"&&!sessionStorage.getItem(${JSON.stringify(
  INTRO_KEY
)}))document.documentElement.dataset.intro="wait"}catch(e){}`;
