import { Suspense } from "react";
import Browse from "@/components/Browse";
import Grain from "@/components/Grain";
import HoldToPause from "@/components/HoldToPause";
import Logo, { LogoMark } from "@/components/Logo";
import holdStyles from "@/components/HoldToPause.module.css";
import Showcase from "@/components/Showcase";
import HoldHint from "@/components/header/HoldHint";
import PauseButton from "@/components/header/PauseButton";
import DetailOverlay from "@/components/detail/DetailOverlay";
import DevTools from "@/components/dev/DevTools";
import Intro from "@/components/intro/Intro";
import ParticleField from "@/components/particles/ParticleField";

/*
 * La gallery vive nel layout, non nella pagina: aprendo e chiudendo il dettaglio
 * (/[slug]) non si ricarica mai, e il respiro riprende esattamente da dove era.
 *
 * Il dettaglio arriva da due strade:
 *  - clic nella gallery → rotta intercettata @modal/(.)[slug];
 *  - indirizzo aperto direttamente → pagina [slug].
 * In entrambi i casi l'overlay è DetailOverlay, qui nel layout: legge l'oggetto
 * dall'indirizzo e resta montato durante l'animazione di chiusura.
 */
export default function GalleryLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <>
      {/* in quest'ordine: grana sul fondo, poi la tela, poi i testi (z-index 1) */}
      <Grain />
      <ParticleField />
      <Logo />
      <Showcase />
      <Browse />
      <HoldHint />
      <PauseButton />
      <HoldToPause mark={<LogoMark className={holdStyles.mark} />} />
      <Intro />
      <Suspense fallback={null}>
        <DetailOverlay />
      </Suspense>
      {children}
      {modal}
      <DevTools />
    </>
  );
}
