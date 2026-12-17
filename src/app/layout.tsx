import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Saira } from "next/font/google";
import localFont from "next/font/local";
import { INTRO_HEAD_SCRIPT } from "@/lib/intro-script";
import "./globals.css";

const display = localFont({
  src: [
    { path: "../../public/fonts/PPEditorialOld-Ultralight.otf", weight: "200", style: "normal" },
    { path: "../../public/fonts/PPEditorialOld-UltralightItalic.otf", weight: "200", style: "italic" },
  ],
  variable: "--font-display",
  display: "swap",
});

// Saira per il contatore dell'animazione d'ingresso, come il logo: ExtraLight per le
// cifre e la "m", Regular per il ³ (più piccolo, così ha lo stesso spessore del logo). Da Google Fonts, servito dal sito stesso
// come Geist. Non si precarica: serve solo alla prima visita, e l'ingresso aspetta che
// sia pronto.
const counter = Saira({
  subsets: ["latin"],
  weight: ["200", "400"],
  variable: "--font-counter",
  display: "swap",
  preload: false,
});

// Geist e Geist Mono da Google Fonts: next/font li scarica durante la build e li serve
// dal sito stesso, quindi il browser del visitatore non contatta mai Google.
// Prova in corso: tutti i testi sono in Geist Mono. Geist resta disponibile come
// --font-text (senza precaricamento, così non si scarica finché nessuno lo usa).
const text = Geist({
  subsets: ["latin"],
  variable: "--font-text",
  display: "swap",
  preload: false,
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "10m³",
};

export const viewport: Viewport = {
  themeColor: "#F1F2F3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: lo script qui sotto può aggiungere data-intro all'<html>
    // prima che React lo idrati
    <html
      lang="it"
      className={`${display.variable} ${counter.variable} ${text.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Animazione d'ingresso: decisa prima del primo disegno (vedi src/lib/intro.ts) */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_HEAD_SCRIPT }} />
      </head>
      {/* estensioni del browser (es. ColorZilla: cz-shortcut-listen) aggiungono attributi al body */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
