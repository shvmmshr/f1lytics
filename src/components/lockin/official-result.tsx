import { driverById, labelForDriverId } from "@/lib/lockin/board-data";
import type { RoundResult } from "@/lib/lockin/scoring";
import { seasonOf } from "@/lib/season";
import styles from "./game.module.css";

type Tone = "fastest" | "sprint";
type Row = [label: string, id: string | null, tone?: Tone];

/** What really happened, session by session. Anything not published yet says so. */
export function OfficialResult({ result, raceDate, isSprint }: { result: RoundResult; raceDate: string; isSprint: boolean }) {
  const season = seasonOf(raceDate);
  const rows: Row[] = [
    ...(isSprint ? [["Sprint winner", result.sprintWinner, "sprint"] satisfies Row] : []),
    ["Pole", result.pole],
    ["Winner", result.p1],
    ["Second", result.p2],
    ["Third", result.p3],
    ["Fastest lap", result.fastestLap, "fastest"],
  ];
  return (
    <section aria-labelledby="official-heading">
      <h2 id="official-heading" className={`${styles.h2} mb-5`}>What happened</h2>
      <dl className={styles.result}>
        {rows.map(([label, id, tone]) => {
          const driver = driverById(id, season);
          return (
            <div key={label} style={{ "--team": driver?.color ?? "#3f3f46" } as React.CSSProperties}>
              <dt data-tone={tone}>{label}</dt>
              <dd>{id ? driver?.lastName ?? labelForDriverId(id) : <span className={styles.pending}>Not published yet</span>}</dd>
            </div>
          );
        })}
        {result.marginMs !== null && <div><dt>Winning margin</dt><dd className="tabular-nums">{(result.marginMs / 1000).toFixed(3)} sec</dd></div>}
      </dl>
    </section>
  );
}
