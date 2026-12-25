import { maxPoints, POINTS } from "@/lib/lockin/scoring";
import styles from "./game.module.css";

const ROWS: readonly [string, number][] = [
  ["Each podium step exactly right", POINTS.podiumExact],
  ["On the podium, wrong step", POINTS.podiumClose],
  ["Bonus for a perfect podium", POINTS.podiumPerfect],
  ["Pole position", POINTS.pole],
  ["Fastest lap", POINTS.fastestLap],
  ["Sprint winner", POINTS.sprintWinner],
];

export function ScoringGuide() {
  return (
    <section aria-labelledby="scoring-heading">
      <h2 id="scoring-heading" className={styles.h2}>What a call is worth</h2>
      <table className="mt-5 w-full">
        <tbody>
          {ROWS.map(([label, points]) => (
            <tr key={label} className="border-t border-line">
              <th scope="row" className="py-3 text-left font-normal text-text-secondary">{label}</th>
              <td className="font-display text-right text-2xl font-bold">{points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`${styles.small} mt-4`}>Up to {maxPoints(false)} points a weekend, {maxPoints(true)} with a sprint. The closest winning margin breaks ties.</p>
    </section>
  );
}
