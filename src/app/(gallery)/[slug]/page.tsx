import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { objects } from "@/data/objects";

/*
 * Dettaglio aperto direttamente dall'indirizzo (es. /daruma). L'overlay è DetailOverlay
 * nel layout, con la gallery dietro; qui solo titolo e 404 per gli indirizzi sbagliati.
 */

export function generateStaticParams() {
  return objects.map((o) => ({ slug: o.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const o = objects.find((x) => x.slug === slug);
  return { title: o ? `${o.verbo} — 10m³` : "10m³" };
}

/** Indirizzi che non sono un oggetto: pagina 404. */
async function CheckSlug({ params }: { params: PageProps<"/[slug]">["params"] }) {
  const { slug } = await params;
  if (!objects.some((o) => o.slug === slug)) notFound();
  return null;
}

export default function DetailPage({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={null}>
      <CheckSlug params={params} />
    </Suspense>
  );
}
