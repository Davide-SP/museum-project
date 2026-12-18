import styles from "./HoldHint.module.css";

/** In basso a destra: l'invito a tenere premuto. */
export default function HoldHint() {
  return (
    <div className={styles.hint} data-intro-hide data-hold-hint>
      {/* su telefono due righe, allineate a destra */}
      <p className={styles.text}>
        <span className={styles.line}>tieni premuto per</span> <span className={styles.line}>trattenere il respiro</span>
      </p>
    </div>
  );
}
