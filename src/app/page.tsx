import Gallery from "@/components/Gallery";
import HoldToPause from "@/components/HoldToPause";
import DevTools from "@/components/dev/DevTools";
import ParticleField from "@/components/particles/ParticleField";

export default function Home() {
  return (
    <>
      <ParticleField />
      <Gallery />
      <HoldToPause />
      <DevTools />
    </>
  );
}
