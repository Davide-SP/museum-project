"use client";

import { type ComponentProps, useRef } from "react";
import Link from "next/link";
import { openedFromGallery } from "@/lib/detail";
import { HOLD_DELAY } from "@/lib/hold";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { slug: string };

/**
 * Link dalla gallery al dettaglio di un oggetto. Una pressione lunga ferma il respiro
 * (tieni premuto) e al rilascio non apre nulla.
 */
export default function DetailLink({ slug, onClick, onPointerDown, ...rest }: Props) {
  const pressedAt = useRef(0);

  return (
    <Link
      {...rest}
      href={`/${slug}`}
      scroll={false}
      draggable={false}
      data-detail-link={slug}
      onPointerDown={(e) => {
        pressedAt.current = e.timeStamp;
        onPointerDown?.(e);
      }}
      onClick={(e) => {
        // e.detail === 0: attivato da tastiera, nessuna pressione da misurare
        const held = e.detail !== 0 && e.timeStamp - pressedAt.current > HOLD_DELAY;
        pressedAt.current = 0;
        if (held) {
          e.preventDefault();
          return;
        }
        openedFromGallery(slug);
        onClick?.(e);
      }}
    />
  );
}
