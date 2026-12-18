import styles from "./HoldHint.module.css";

/** In basso a destra: l'invito a tenere premuto. */
export default function HoldHint() {
  return (
    <div className={styles.hint} data-intro-hide data-hold-hint>
      <p className={styles.text}>tieni premuto per trattenere il respiro</p>
    </div>
  );
}
