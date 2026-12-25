import styles from "./game.module.css";

interface GameHeaderProps {
  /** The red lead of the mono line: a word or two naming the screen. */
  label: string;
  /** Facts about the screen in the mono line: the round, counts, the state. */
  meta?: React.ReactNode;
  title: string;
  /** The lede under the title. */
  children?: React.ReactNode;
}

/** The mono facts line shared by the page header and the framed "not open yet" state. */
export function Kicker({ label, meta }: Pick<GameHeaderProps, "label" | "meta">) {
  return (
    <p className={styles.kicker}>
      <b>{label}</b>
      {meta && <i aria-hidden />}
      {meta && <span>{meta}</span>}
    </p>
  );
}

/** Title with the site's red full stop. */
export function GameTitle({ children }: { children: string }) {
  return <h1 className={styles.title}>{children}<span className={styles.stop} aria-hidden>.</span></h1>;
}

/** Lock In's page header, the same shape as the season index header, with a lede that can hold links. */
export function GameHeader({ label, meta, title, children }: GameHeaderProps) {
  return (
    <header className={styles.header}>
      <Kicker label={label} meta={meta} />
      <GameTitle>{title}</GameTitle>
      {children && <p className={styles.lede}>{children}</p>}
    </header>
  );
}
