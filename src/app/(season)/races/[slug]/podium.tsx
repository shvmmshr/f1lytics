import Image from "next/image";
import Link from "next/link";
import type { ResultItem } from "@/lib/api/types";
import { constructorLabel, teamColorForName } from "@/lib/constructor-map";
import { driverProfileHref, getDriverFromJolpica } from "@/lib/driver-map";
import { positionSuffix } from "@/lib/utils";
import type { Season } from "@/lib/season";
import { summariseRace } from "./race-summary";
import { teamPaint } from "./results-table";
import styles from "./race.module.css";

function winnerStart(grid: string): string {
  const slot = Number.parseInt(grid, 10);
  if (Number.isNaN(slot)) return "";
  if (slot === 0) return " from the pit lane";
  return slot === 1 ? " from the front of the grid" : ` from ${positionSuffix(slot)} on the grid`;
}

/** The three who finished on it, standing on it, then the race in two sentences. */
export function Podium({ results, season }: { results: readonly ResultItem[]; season: Season }) {
  const { podium, margin, fastest, climbers } = summariseRace(results);
  const [winner, second] = podium;
  return (
    <section aria-labelledby="podium-heading">
      <h2 id="podium-heading" className="sr-only">Podium</h2>
      <ol className={styles.podium} style={{ "--winner": teamColorForName(winner.Constructor.name, "#84848F") } as React.CSSProperties}>
        {podium.map((result) => {
          const portrait = getDriverFromJolpica(result.Driver)?.image;
          const href = driverProfileHref(result.Driver, season);
          return (
            <li key={result.Driver.driverId}>
              <div className={styles.figure} aria-hidden>
                {portrait && <Image src={portrait} alt="" width={300} height={862} sizes="(max-width: 640px) 40vw, 410px" priority={result === winner} />}
              </div>
              <div className={styles.step} style={teamPaint(result.Constructor.name)}>
                <span className={styles.place}>{result.position}</span>
                <span className={styles.driver}>{href ? <Link href={href}>{result.Driver.familyName}</Link> : result.Driver.familyName}</span>
                <span className={styles.podiumDetail}>{constructorLabel(result.Constructor, season)}</span>
              </div>
            </li>
          );
        })}
      </ol>
      <div className={styles.story}>
        <p>
          {winner.Driver.givenName} {winner.Driver.familyName} won{winnerStart(winner.grid)}
          {margin && `, ${margin} seconds ahead of ${second.Driver.familyName}`}.
          {climbers && ` ${climbers.names.join(" and ")} gained the most places: ${climbers.gained}.`}
        </p>
        {fastest && (
          <p className="text-text-secondary">
            <span className="block font-display text-4xl font-bold tabular-nums text-signal-purple sm:text-5xl">{fastest.time}</span>
            Fastest lap, {fastest.result.Driver.familyName} on lap {fastest.lap}
          </p>
        )}
      </div>
    </section>
  );
}
