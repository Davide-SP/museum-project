import styles from "./Concept.module.css";

/** Il testo del concept, in testata: in alto a destra (vetrina) o sotto il logo (sfoglia). */
export default function Concept({ className }: { className?: string }) {
  return (
    <div className={`${styles.concept} ${className ?? ""}`}>
      <p className={styles.text}>
        Respiriamo senza pensarci, eppure il respiro cambia ogni volta che cambia la vita. Questi dieci oggetti mi
        hanno dato aria: ognuno è un modo diverso di respirare.
      </p>
      <p className={styles.question}>E i tuoi, quali sono?</p>
    </div>
  );
}
