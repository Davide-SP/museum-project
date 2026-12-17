import styles from "./Concept.module.css";

const TEXT =
  "Respiriamo senza pensarci, eppure il respiro cambia ogni volta che cambia la vita. Questi dieci oggetti mi hanno dato aria: ognuno è un modo diverso di respirare.";
const QUESTION = "E i tuoi, quali sono?";

/** Una parola per elemento: all'ingresso compaiono una dopo l'altra (src/components/intro). */
function words(text: string) {
  return text.split(" ").map((w, i) => (
    <span key={i}>
      {i > 0 && " "}
      <span className={styles.word} data-intro-word>
        {w}
      </span>
    </span>
  ));
}

/** Il testo del concept, in testata: in alto a destra (vetrina) o sotto il logo (sfoglia). */
export default function Concept({ className }: { className?: string }) {
  return (
    <div className={`${styles.concept} ${className ?? ""}`}>
      <p className={styles.text}>{words(TEXT)}</p>
      <p className={styles.question}>{words(QUESTION)}</p>
    </div>
  );
}
