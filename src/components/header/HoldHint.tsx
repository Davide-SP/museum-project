import styles from "./HoldHint.module.css";

/** In basso a destra: l'invito a trattenere e, accanto, il segnaposto dell'indicatore del respiro. */
export default function HoldHint() {
  return (
    <div className={styles.hint} data-intro-hide>
      <p className={styles.text}>tieni premuto per trattenere</p>
      {/* Segnaposto: qui andrà l'indicatore del respiro */}
      <span className={styles.indicator} data-breath-indicator aria-hidden />
    </div>
  );
}
