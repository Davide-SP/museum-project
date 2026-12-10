import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const display = localFont({
  src: "../../public/fonts/PPEditorialOld-Ultralight.otf",
  weight: "200",
  style: "normal",
  variable: "--font-display",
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
    <html lang="it" className={display.variable}>
      <body>{children}</body>
    </html>
  );
}
