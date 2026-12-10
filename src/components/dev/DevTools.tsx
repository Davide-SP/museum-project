"use client";

import dynamic from "next/dynamic";

// In produzione il ramo sparisce dal bundle, e leva con lui.
const DevTools =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("./DevPanel"), { ssr: false })
    : () => null;

export default DevTools;
