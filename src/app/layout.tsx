import type { Metadata, Viewport } from "next";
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

const logo = localFont({
  src: "../../public/fonts/PPRader-Thin.otf",
  weight: "100",
  style: "normal",
  variable: "--font-logo",
  display: "swap",
});

const text = localFont({
  src: "../../public/fonts/PPNeueMontrealText-Book.otf",
  weight: "400",
  style: "normal",
  variable: "--font-text",
  display: "swap",
});

// PP Neue Montreal Mono (--font-mono) non è ancora in public/fonts: per ora la variabile
// è definita in globals.css con i monospaziati di sistema. Quando arriva il file, va
// collegato qui come gli altri.

export const metadata: Metadata = {
  title: "10m³",
};

export const viewport: Viewport = {
  themeColor: "#F1F2F3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`${display.variable} ${logo.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
