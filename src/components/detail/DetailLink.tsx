"use client";

import { type ComponentProps, useRef } from "react";
import Link from "next/link";
import { openedFromGallery } from "@/lib/detail";
import { holdDelay } from "@/lib/hold";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { slug: string };

/**
 * Link dalla gallery al dettaglio di un oggetto. Una pressione lunga ferma il respiro
 * (tieni premuto) e al rilascio non apre nulla.
 */
export default function DetailLink({ slug, onClick, onPointerDown, ...rest }: Props) {
  const pressedAt = useRef(0);
  const pressedWith = useRef("mouse");

  return (
    <Link
      {...rest}
      href={`/${slug}`}
      scroll={false}
      draggable={false}
      data-detail-link={slug}
      onPointerDown={(e) => {
        pressedAt.current = e.timeStamp;
        pressedWith.current = e.pointerType;
        onPointerDown?.(e);
      }}
      onClick={(e) => {
        // e.detail === 0: attivato da tastiera, nessuna pressione da misurare
        const held = e.detail !== 0 && e.timeStamp - pressedAt.current > holdDelay(pressedWith.current);
        pressedAt.current = 0;
        // tenuto premuto, o annullato prima (onClickCapture: per esempio uno scorrimento)
        if (held || e.defaultPrevented) {
          e.preventDefault();
          return;
        }
        openedFromGallery(slug);
        onClick?.(e);
      }}
    />
  );
}
