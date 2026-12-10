import Browse from "@/components/Browse";
import HoldToPause from "@/components/HoldToPause";
import Showcase from "@/components/Showcase";
import DevTools from "@/components/dev/DevTools";
import ParticleField from "@/components/particles/ParticleField";

export default function Home() {
  return (
    <>
      <ParticleField />
      <Showcase />
      <Browse />
      <HoldToPause />
      <DevTools />
    </>
  );
}
