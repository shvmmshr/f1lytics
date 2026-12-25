import styles from "./profile.module.css";

export interface Figure { label: string; value: string }

/** The season in numbers, the championship position first and largest. */
export function SeasonFigures({ figures }: { figures: readonly Figure[] }) {
  return (
    <dl className={styles.figures}>
      {figures.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

export interface SeasonResult { year: string; position: number | null; points: number; wins: number }

/** Championship results year by year, oldest first. The last one is the season on show. */
export function SeasonHistory({ results }: { results: readonly SeasonResult[] }) {
  return (
    <ol className={styles.years}>
      {results.map(({ year, position, points, wins }, index) => (
        <li key={year} data-current={index === results.length - 1}>
          <span>{year}</span>
          <b>{position ? `P${position}` : "—"}</b>
          <span>{points} {points === 1 ? "point" : "points"}{wins > 0 && `, ${wins} ${wins === 1 ? "win" : "wins"}`}</span>
        </li>
      ))}
    </ol>
  );
}

export function Facts({ facts }: { facts: readonly (readonly [string, string])[] }) {
  return <dl className={styles.facts}>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
