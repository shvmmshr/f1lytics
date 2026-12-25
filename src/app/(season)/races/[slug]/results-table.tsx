import Link from "next/link";
import type { ResultItem } from "@/lib/api/types";
import { PosPill } from "@/components/shared/broadcast";
import { getTeams } from "@/lib/constants";
import { constructorLabel, mapConstructorToTeamId, teamColorForName } from "@/lib/constructor-map";
import { driverProfileHref } from "@/lib/driver-map";
import { seasonPath, type Season } from "@/lib/season";
import { placeLabel, placesGained, pointsLabel, timeLabel } from "./race-summary";
import styles from "./race.module.css";

export const teamPaint = (constructorName: string) => ({ "--team": teamColorForName(constructorName, "#84848F") }) as React.CSSProperties;

function DriverName({ driver, season }: { driver: ResultItem["Driver"]; season: Season }) {
  const href = driverProfileHref(driver, season);
  const name = <span className="min-w-0"><span className={styles.given}>{driver.givenName} </span>{driver.familyName}</span>;
  return href ? <Link href={href}>{name}</Link> : <span className={styles.plain}>{name}</span>;
}

function TeamName({ constructor, season }: { constructor: ResultItem["Constructor"]; season: Season }) {
  const id = mapConstructorToTeamId(constructor.constructorId ?? "", constructor.name);
  const team = id ? getTeams(season)[id] : undefined;
  return team ? <Link href={seasonPath(season, `/teams/${team.slug}`)}>{team.name}</Link> : <>{constructor.name}</>;
}

function startLabel(grid: string): string {
  const slot = Number.parseInt(grid, 10);
  return Number.isNaN(slot) ? "-" : slot === 0 ? "Pit" : `P${slot}`;
}

function Gained({ result }: { result: ResultItem }) {
  const change = placesGained(result);
  if (!change) return <span className="text-text-muted">{change ?? "-"}</span>;
  return <span className={change > 0 ? "text-status-green" : "text-status-red"}>{change > 0 ? `+${change}` : change}</span>;
}

/** A timing tower. Position, driver, time and points always fit a phone; the team moves under the driver there. */
export function ResultsTable({ caption, results, season }: { caption: string; results: readonly ResultItem[]; season: Season }) {
  const winnerLaps = Number(results[0]?.laps);
  return (
    <div className={styles.tower}>
      <table className={styles.table}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Pos</th>
            <th scope="col">Driver</th>
            <th scope="col" className={styles.wide}>Team</th>
            <th scope="col" className={`${styles.wide} ${styles.num}`}>Started</th>
            <th scope="col" className={`${styles.wide} ${styles.num}`}>Gained</th>
            <th scope="col" className={styles.num}>Time</th>
            <th scope="col" className={styles.num}>Points</th>
          </tr>
        </thead>
        <tbody>
          {results.map((result) => {
            const place = placeLabel(result);
            return (
              <tr key={`${result.Driver.driverId}-${result.position}`}>
                <td className={styles.pos} style={teamPaint(result.Constructor.name)}>
                  {place === result.position ? <PosPill pos={Number(place)} /> : <span className={styles.out}>{place}</span>}
                </td>
                <td className={styles.name}>
                  <DriverName driver={result.Driver} season={season} />
                  {result.FastestLap?.rank === "1" && <abbr className={styles.fl} title="Fastest lap of the race">FL</abbr>}
                  <span className={styles.sub}>{constructorLabel(result.Constructor, season)}</span>
                </td>
                <td className={`${styles.wide} ${styles.team}`}><TeamName constructor={result.Constructor} season={season} /></td>
                <td className={`${styles.wide} ${styles.num} text-text-secondary`}>{startLabel(result.grid)}</td>
                <td className={`${styles.wide} ${styles.num}`}><Gained result={result} /></td>
                <td className={`${styles.num} text-text-secondary`}>{timeLabel(result, winnerLaps)}</td>
                <td className={`${styles.num} ${styles.points}`}>{pointsLabel(result.points)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
