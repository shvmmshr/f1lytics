import type { DriverRound, Finish } from "./profile-data";
import styles from "./profile.module.css";

const LAST_POINTS_PLACE = 10;
const USUAL_FIELD = 22;

export type FinishTone = "win" | "podium" | "points" | "other" | "out";

export function finishTone({ position }: Finish): FinishTone {
  if (position === null) return "out";
  if (position === 1) return "win";
  if (position <= 3) return "podium";
  return position <= LAST_POINTS_PLACE ? "points" : "other";
}

/** A season in one look: the better the finish, the taller the bar. The table beside it holds the same data in words. */
export function FormStrip({ rounds }: { rounds: readonly DriverRound[] }) {
  const field = Math.max(USUAL_FIELD, ...rounds.map(({ finish }) => finish.position ?? 0));
  const unclassified = new Map(rounds.flatMap(({ finish }) => finish.position === null ? [[finish.short, finish.label]] : []));
  return (
    <div aria-hidden>
      <div className={styles.strip}>
        {rounds.map(({ round, raceName, finish }) => (
          <div key={round} className={styles.round} data-tone={finishTone(finish)} title={`${raceName}: ${finish.label}`}>
            <span className={styles.place}>{finish.short}</span>
            <span className={styles.bar} style={{ height: finish.position === null ? 0 : `${((field + 1 - finish.position) / field) * 78}%` }} />
          </div>
        ))}
      </div>
      <div className={styles.roundNumbers}>
        {rounds.map(({ round }) => <span key={round} className={styles.roundNumber}>{round}</span>)}
      </div>
      <div className={styles.key}>
        <span><i style={{ background: "#ffffff" }} />Win</span>
        <span><i style={{ background: "var(--team-text)" }} />Podium</span>
        <span><i style={{ background: "var(--team-text)", opacity: 0.62 }} />Top ten</span>
        <span><i style={{ background: "#4a4a54" }} />Outside the points</span>
        {[...unclassified].map(([short, label]) => <span key={short}><b>{short}</b>{label}</span>)}
      </div>
    </div>
  );
}
