import { driverById, labelForDriverId } from "@/lib/lockin/board-data";
import type { RoundResult } from "@/lib/lockin/scoring";
import { seasonOf } from "@/lib/season";
import styles from "./game.module.css";

/** What really happened, session by session. Anything not published yet says so. */
export function OfficialResult({ result, raceDate, isSprint }: { result: RoundResult; raceDate: string; isSprint: boolean }) {
  const season = seasonOf(raceDate);
  const rows: [string, string | null][] = [
    ...(isSprint ? [["Sprint winner", result.sprintWinner] satisfies [string, string | null]] : []),
    ["Pole", result.pole],
    ["Winner", result.p1],
    ["Second", result.p2],
    ["Third", result.p3],
    ["Fastest lap", result.fastestLap],
  ];
  return (
    <section aria-labelledby="official-heading">
      <h2 id="official-heading" className={styles.h2}>What happened</h2>
      <dl className={styles.result}>
        {rows.map(([label, id]) => {
          const driver = driverById(id, season);
          return (
            <div key={label} style={{ "--team": driver?.color ?? "#3f3f46" } as React.CSSProperties}>
              <dt>{label}</dt>
              <dd>{id ? driver?.lastName ?? labelForDriverId(id) : <span className="font-sans text-base font-normal text-text-muted">Not published yet</span>}</dd>
            </div>
          );
        })}
        {result.marginMs !== null && <div><dt>Winning margin</dt><dd>{(result.marginMs / 1000).toFixed(3)} sec</dd></div>}
      </dl>
    </section>
  );
}
