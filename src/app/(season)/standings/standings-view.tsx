import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";
import { teamProfilePath } from "@/components/profile/profile-data";
import styles from "@/components/profile/profile.module.css";
import { teamPaint } from "@/components/profile/team-paint";
import { DataNotice } from "@/components/shared/data-notice";
import { JsonLd } from "@/components/shared/json-ld";
import { PageHeader } from "@/components/shared/page-header";
import { SeasonNotice } from "@/components/shared/season-notice";
import { WorldChampionBadge } from "@/components/shared/world-champion-badge";
import { getConstructorStandings, getDriverStandings } from "@/lib/api/jolpica";
import { nowMs } from "@/lib/clock";
import { getDrivers, getTeams } from "@/lib/constants";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriverFromJolpica, profilePath } from "@/lib/driver-map";
import { CURRENT_SEASON, seasonPath, type Season } from "@/lib/season";
import { getStatsSeason } from "@/lib/season-state";
import { sectionCopy } from "@/lib/seo/page-copy";
import { createPageMetadata } from "@/lib/seo/metadata";
import { collectionSchema } from "@/lib/seo/schema";

const UNKNOWN_TEAM_COLOR = "#84848F";

const describe = (season: Season) => `Follow the ${season} F1 driver and constructor standings with points, wins, leader gaps, and team contributions, updated after each round.`;

export function standingsMetadata(season: Season) {
  return createPageMetadata({
    ...sectionCopy("standings", season),
    path: seasonPath(season, "/standings"),
  });
}

interface StandingRow {
  id: string;
  name: string;
  position: number;
  points: number;
  wins: number;
  color: string;
  href: `/${string}` | null;
  /** Drivers only: who they drove for, their number, and the ID a title is recorded under. */
  driver?: { teamName: string; number: string; id: string };
}

function StandingsTable({ rows, shown, caption }: { rows: readonly StandingRow[]; shown: Season; caption: string }) {
  const leaderPoints = rows[0]?.points ?? 0;
  return (
    <table className={styles.standings}>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col"><span className="sr-only">Position</span></th>
          <th scope="col">{rows[0]?.driver ? "Driver" : "Team"}</th>
          <th scope="col" className={styles.wide}>Wins</th>
          <th scope="col" className={styles.wide}>To leader</th>
          <th scope="col">Points</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => {
          const gap = index === 0 ? "Leader" : `−${Number((leaderPoints - row.points).toFixed(1))}`;
          return (
            <tr key={row.id} data-leader={index === 0} style={teamPaint(row.color)}>
              <td className={styles.rank}>{Number.isNaN(row.position) ? "—" : row.position}</td>
              <td>
                {row.href ? <Link href={row.href} className={styles.entrant}>{row.name}</Link> : <span className={styles.entrant}>{row.name}</span>}
                {row.driver && (
                  <span className={styles.entrantMeta}>
                    <span>{row.driver.teamName}</span>
                    {row.driver.number && <span>#{row.driver.number}</span>}
                  </span>
                )}
                {row.driver && <WorldChampionBadge season={shown} driverId={row.driver.id} className="mt-2" />}
                <div className={styles.meter} aria-hidden><i style={{ width: `${leaderPoints > 0 ? (row.points / leaderPoints) * 100 : 0}%` }} /></div>
              </td>
              <td className={`${styles.wide} ${styles.wins}`}>{row.wins}</td>
              <td className={`${styles.wide} ${styles.gap}`}>{gap}</td>
              <td className={styles.points}>{row.points}<span className={styles.gapInline}>{gap}</span></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export async function StandingsView({ season }: { season: Season }) {
  const shown = getStatsSeason(season, nowMs());
  const [driverStandings, constructorStandings] = await Promise.all([
    getDriverStandings(String(shown)).catch((error) => { console.warn("[f1lytics] driver standings unavailable:", error); return []; }),
    getConstructorStandings(String(shown)).catch((error) => { console.warn("[f1lytics] constructor standings unavailable:", error); return []; }),
  ]);

  // Names and colours belong to the season the numbers come from; links stay in the season being read where they can.
  const teams = getTeams(shown);
  const drivers = driverStandings
    .map((row): StandingRow => {
      const local = getDriverFromJolpica(row.Driver);
      const raced = row.Constructors.map((constructor) => {
        const id = mapConstructorToTeamId(constructor.constructorId, constructor.name);
        const team = id ? teams[id] : undefined;
        return { name: team?.name ?? constructor.name, color: team?.color ?? UNKNOWN_TEAM_COLOR };
      });
      return {
        id: row.Driver.driverId,
        name: `${row.Driver.givenName} ${row.Driver.familyName}`,
        position: Number.parseInt(row.position, 10),
        points: Number.parseFloat(row.points) || 0,
        wins: Number.parseInt(row.wins, 10) || 0,
        color: raced.length === 1 ? raced[0].color : UNKNOWN_TEAM_COLOR,
        href: local ? profilePath(local, season) : null,
        driver: {
          teamName: [...new Set(raced.map((team) => team.name))].join(" and "),
          number: String(getDrivers(shown).find((driver) => driver.id === local?.id)?.number ?? row.Driver.permanentNumber ?? ""),
          id: local?.id ?? row.Driver.driverId,
        },
      };
    })
    .sort((a, b) => a.position - b.position);

  const constructors = constructorStandings
    .map((row): StandingRow => {
      const teamId = mapConstructorToTeamId(row.Constructor.constructorId, row.Constructor.name);
      const team = teamId ? teams[teamId] : undefined;
      return {
        id: row.Constructor.constructorId,
        name: team?.name ?? row.Constructor.name,
        position: Number.parseInt(row.position, 10),
        points: Number.parseFloat(row.points) || 0,
        wins: Number.parseInt(row.wins, 10) || 0,
        color: team?.color ?? UNKNOWN_TEAM_COLOR,
        href: teamId ? teamProfilePath(teamId, season, shown) : null,
      };
    })
    .sort((a, b) => a.position - b.position);

  const running = shown === season && season === CURRENT_SEASON;

  return (
    <PageTransition>
      {drivers.length > 0 && (
        <JsonLd
          data={collectionSchema(
            `${season} F1 standings`,
            describe(season),
            seasonPath(season, "/standings"),
            drivers.map((driver) => ({ name: driver.name, path: driver.href ?? seasonPath(season, "/standings") })),
          )[1]}
        />
      )}
      <PageHeader title="Standings" description={running ? `The ${season} drivers’ and constructors’ championships after every round.` : `The final ${shown} drivers’ and constructors’ championships.`} />
      <SeasonNotice season={season} shown={shown} className="px-[var(--page-gutter)] pt-6" />
      {(!drivers.length || !constructors.length) && (
        <div className={`${styles.wrap} pt-6`}><DataNotice unavailable>Some standings are unavailable. Try again shortly; results can take time to appear after a session.</DataNotice></div>
      )}

      <nav aria-label="Standings sections" className={styles.jump}>
        <a href="#driver-standings">Drivers</a>
        <a href="#constructor-standings">Constructors</a>
      </nav>

      <div className={styles.boards}>
        <section id="driver-standings" className={styles.board} aria-labelledby="drivers-heading">
          <h2 id="drivers-heading" className={styles.heading}>Drivers</h2>
          {drivers.length > 0
            ? <StandingsTable rows={drivers} shown={shown} caption={`${shown} drivers’ championship`} />
            : <p className={styles.note}>Driver standings will appear once race results are available.</p>}
        </section>
        <section id="constructor-standings" className={styles.board} aria-labelledby="constructors-heading">
          <h2 id="constructors-heading" className={styles.heading}>Constructors</h2>
          {constructors.length > 0
            ? <StandingsTable rows={constructors} shown={shown} caption={`${shown} constructors’ championship`} />
            : <p className={styles.note}>Constructor standings are not available right now.</p>}
        </section>
      </div>
      <div className={`${styles.wrap} pb-16`}>
        <DataNotice>Points include sprint results. Standings are provided by Jolpica and may take time to update after a session.</DataNotice>
      </div>
    </PageTransition>
  );
}
