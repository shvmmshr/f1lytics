import Image from "next/image";
import Link from "next/link";
import type { ResultItem } from "@/lib/api/types";
import { Brackets, F1, Mono, SectionHeader } from "@/components/shared/broadcast";
import { constructorLabel } from "@/lib/constructor-map";
import { driverProfileHref, getDriverFromJolpica } from "@/lib/driver-map";
import { positionSuffix } from "@/lib/utils";
import type { Season } from "@/lib/season";
import { summariseRace, timeLabel } from "./race-summary";
import { teamPaint } from "./results-table";
import styles from "./race.module.css";

function winnerStart(grid: string): string {
  const slot = Number.parseInt(grid, 10);
  if (Number.isNaN(slot)) return "Grid slot not recorded";
  if (slot === 0) return "Started from the pit lane";
  return slot === 1 ? "Started from the front of the grid" : `Started ${positionSuffix(slot)} on the grid`;
}

/** The three who finished on it, standing on it, then the race in four cells. */
export function Podium({ results, season }: { results: readonly ResultItem[]; season: Season }) {
  const { podium, margin, fastest, climbers } = summariseRace(results);
  const [winner, second] = podium;
  const winnerLaps = Number(winner.laps);
  return (
    <section aria-labelledby="podium-heading">
      <div className={styles.podiumFrame}>
        <Brackets color={F1.fg3} />
        <div className={styles.panelHead}>
          <Mono as="h2" id="podium-heading" className={styles.label}>Podium</Mono>
          <span className={styles.label}>Classification · {winner.laps} laps</span>
        </div>
        <ol className={styles.podium}>
          {podium.map((result) => {
            const portrait = getDriverFromJolpica(result.Driver)?.image;
            const href = driverProfileHref(result.Driver, season);
            return (
              <li key={result.Driver.driverId} style={teamPaint(result.Constructor.name)}>
                <div className={styles.figure} aria-hidden>
                  {portrait && <Image src={portrait} alt="" width={300} height={862} sizes="(max-width: 640px) 40vw, 410px" priority={result === winner} />}
                </div>
                <div className={styles.step}>
                  <span className={styles.place}>{result.position}</span>
                  <span className={styles.driver}>{href ? <Link href={href}>{result.Driver.familyName}</Link> : result.Driver.familyName}</span>
                  <span className={styles.podiumDetail}>{constructorLabel(result.Constructor, season)}</span>
                  <span className={styles.podiumTime}>{timeLabel(result, winnerLaps)}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <div className={styles.glance}>
        <SectionHeader label="The race at a glance" right={<span className={styles.label}>{results.length} cars classified</span>} />
        <dl className={styles.cells}>
          <div className={styles.cell}>
            <dt className={styles.label}>Winner</dt>
            <dd className={styles.cellValue}>{winner.Driver.familyName}</dd>
            <dd className={styles.cellNote}>{winner.Driver.givenName} {winner.Driver.familyName}. {winnerStart(winner.grid)}.</dd>
          </div>
          <div className={styles.cell}>
            <dt className={styles.label}>Winning margin</dt>
            <dd className={styles.cellValue}>{margin ? `+${margin}s` : timeLabel(second, winnerLaps)}</dd>
            <dd className={styles.cellNote}>Ahead of {second.Driver.familyName} in second</dd>
          </div>
          <div className={styles.cell}>
            <dt className={styles.label}>Fastest lap</dt>
            <dd className={`${styles.cellValue} ${fastest ? styles.purple : ""}`}>{fastest ? fastest.time : "Not set"}</dd>
            <dd className={styles.cellNote}>{fastest ? `${fastest.result.Driver.familyName} on lap ${fastest.lap}` : "No fastest lap in the classification"}</dd>
          </div>
          <div className={styles.cell}>
            <dt className={styles.label}>Most places gained</dt>
            <dd className={`${styles.cellValue} ${climbers ? styles.green : ""}`}>{climbers ? `+${climbers.gained}` : "0"}</dd>
            <dd className={styles.cellNote}>{climbers ? climbers.names.join(" and ") : "No finisher ended ahead of their grid slot"}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
