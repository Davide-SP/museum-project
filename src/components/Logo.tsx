import Image from "next/image";
import styles from "./Logo.module.css";

/** Il logo (public/brand/Logo.svg) in alto a sinistra, nello stesso margine della composizione. */
export default function Logo() {
  return (
    <h1 className={styles.logo}>
      <Image className={styles.image} src="/brand/Logo.svg" alt="10m³" width={335} height={232} priority unoptimized />
    </h1>
  );
}
