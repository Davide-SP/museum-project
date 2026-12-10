import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "10m³",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
