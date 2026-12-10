import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const display = localFont({
  src: [
    { path: "../../public/fonts/PPEditorialOld-Ultralight.otf", weight: "200", style: "normal" },
    { path: "../../public/fonts/PPEditorialOld-UltralightItalic.otf", weight: "200", style: "italic" },
  ],
  variable: "--font-display",
  display: "swap",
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
    <html lang="it" className={`${display.variable} ${text.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
