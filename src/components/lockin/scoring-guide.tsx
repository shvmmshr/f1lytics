import { maxPoints, POINTS } from "@/lib/lockin/scoring";
import styles from "./game.module.css";

type Tone = "fastest" | "sprint";

/** Slot code as on the pick board, what earns the points, the points, and the colour role of the code. */
const ROWS: readonly [string, string, number, Tone?][] = [
  ["P1-P3", "Each podium step exactly right", POINTS.podiumExact],
  ["P1-P3", "On the podium, wrong step", POINTS.podiumClose],
  ["Bonus", "Bonus for a perfect podium", POINTS.podiumPerfect],
  ["Pole", "Pole position", POINTS.pole],
  ["FL", "Fastest lap", POINTS.fastestLap, "fastest"],
  ["Sprint", "Sprint winner", POINTS.sprintWinner, "sprint"],
];

export function ScoringGuide() {
  return (
    <section aria-labelledby="scoring-heading" className={styles.panel}>
      <div className={styles.panelHead}>
        <h2 id="scoring-heading">What a call is worth</h2>
        <span>Points</span>
      </div>
      <table className={styles.scoring}>
        <tbody>
          {ROWS.map(([code, label, points, tone]) => (
            <tr key={label}>
              <td className={styles.code} data-tone={tone} aria-hidden>{code}</td>
              <th scope="row">{label}</th>
              <td className={styles.pts}><span className={styles.chip}>{points}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className={styles.totals} aria-hidden>
        <div><dt className={styles.label}>Grand Prix weekend</dt><dd>{maxPoints(false)}</dd></div>
        <div><dt className={styles.label}>Sprint weekend</dt><dd>{maxPoints(true)}</dd></div>
      </dl>
      <p className={`${styles.small} mt-4`}>Up to {maxPoints(false)} points a weekend, {maxPoints(true)} with a sprint. The closest winning margin breaks ties.</p>
    </section>
  );
}
