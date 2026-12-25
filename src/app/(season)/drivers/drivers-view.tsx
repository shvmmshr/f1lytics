import Image from "next/image";
import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";
import styles from "@/components/profile/profile.module.css";
import { teamPaint } from "@/components/profile/team-paint";
import { JsonLd } from "@/components/shared/json-ld";
import { PageHeader } from "@/components/shared/page-header";
import { SeasonNotice } from "@/components/shared/season-notice";
import { getDriverStandings } from "@/lib/api/jolpica";
import { nowMs } from "@/lib/clock";
import { getDrivers, getTeams } from "@/lib/constants";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriverFromJolpica } from "@/lib/driver-map";
import { CURRENT_SEASON, seasonPath, type Season } from "@/lib/season";
import { getStatsSeason } from "@/lib/season-state";
import { sectionCopy } from "@/lib/seo/page-copy";
import { createPageMetadata } from "@/lib/seo/metadata";
import { collectionSchema } from "@/lib/seo/schema";

const describe = (season: Season) => `Explore every ${season} F1 driver with championship points, wins, teams, race form, career history, and teammate comparisons.`;

export function driversMetadata(season: Season) {
  return createPageMetadata({
    ...sectionCopy("drivers", season),
    path: seasonPath(season, "/drivers"),
  });
}

export async function DriversView({ season }: { season: Season }) {
  const shown = getStatsSeason(season, nowMs());
  let standings: Awaited<ReturnType<typeof getDriverStandings>> = [];
  try {
    standings = await getDriverStandings(String(shown));
  } catch (err) {
    console.error("[f1lytics] drivers standings fetch failed:", err);
  }

  const pointsMap = new Map<string, { points: number; position: number; wins: number }>();
  standings.forEach((s) => {
    const driver = getDriverFromJolpica(s.Driver);
    if (!driver) return;
    const pts = Number.parseFloat(s.points) || 0;
    const pos = Number.parseInt(s.position, 10);
    const wins = Number.parseInt(s.wins, 10) || 0;
    if (!Number.isNaN(pos)) pointsMap.set(driver.id, { points: pts, position: pos, wins });
  });

  const sortedDrivers = [...getDrivers(season)].sort((a, b) => {
    const aS = pointsMap.get(a.id);
    const bS = pointsMap.get(b.id);
    if (aS && bS) return aS.position - bS.position;
    if (aS) return -1;
    if (bS) return 1;
    return 0;
  });
  // Last season's substitutes are not entrants of a season that has yet to start.
  const additionalEntrants = shown === season ? standings.filter((entry) => !getDriverFromJolpica(entry.Driver)) : [];
  const order = shown === season ? "in championship order" : `in the order they finished ${shown}`;

  return (
    <PageTransition>
      <JsonLd
        data={collectionSchema(
          `${season} F1 drivers`,
          describe(season),
          seasonPath(season, "/drivers"),
          getDrivers(season).map((driver) => ({
            name: `${driver.firstName} ${driver.lastName}`,
            path: seasonPath(season, `/drivers/${driver.slug}`),
          })),
        )}
      />
      <PageHeader
        title="Drivers"
        description={season === CURRENT_SEASON
          ? `The ${sortedDrivers.length} drivers entered for ${season}, ${order}.`
          : `Everyone who raced in ${season}, ${order}.`}
      />
      <SeasonNotice season={season} shown={shown} className="px-[var(--page-gutter)] pt-6" />

      <div className={styles.drivers}>
        {sortedDrivers.map((driver, index) => {
          const team = getTeams(season)[driver.teamId];
          const stat = pointsMap.get(driver.id);
          const leads = index === 0 && stat !== undefined;
          return (
            <Link key={driver.id} href={seasonPath(season, `/drivers/${driver.slug}`)} className={styles.tile} data-leader={leads} style={teamPaint(team.color)}>
              <span className={styles.tileNumber} aria-hidden>{driver.number}</span>
              <Image
                src={driver.image}
                alt=""
                width={300}
                height={862}
                sizes={leads ? "(max-width: 639px) 55vw, 340px" : "(max-width: 639px) 38vw, (max-width: 1023px) 26vw, 230px"}
                priority={index === 0}
              />
              <div className={styles.tileCopy}>
                <h2 className={styles.tileName}><small>{driver.firstName} </small>{driver.lastName}</h2>
                <span className={styles.tileMeta}>
                  <span>{team.name}</span>
                  {stat && <span><strong>P<span>{stat.position}</span></strong>, {stat.points} pts{stat.wins > 0 && `, ${stat.wins} ${stat.wins === 1 ? "win" : "wins"}`}</span>}
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {additionalEntrants.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Additional {season} race entrants</h2>
          <p className={styles.note}>Drivers outside the main entry list who raced during the season. Teams come from the standings feed.</p>
          <ul className="mt-5">
            {additionalEntrants.map((entry) => (
              <li key={entry.Driver.driverId} className="flex flex-wrap items-center justify-between gap-x-6 border-t border-line py-3">
                <div>
                  <p className="font-display text-2xl font-bold">{entry.Driver.givenName} {entry.Driver.familyName}</p>
                  <p className="text-sm text-text-secondary">{entry.Constructors.map((constructor) => {
                    const id = mapConstructorToTeamId(constructor.constructorId, constructor.name);
                    return (id && getTeams(shown)[id]?.name) || constructor.name;
                  }).join(" and ")}</p>
                </div>
                <p className="tabular-nums text-text-secondary">P{entry.position}, {entry.points} pts</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className={`${styles.wrap} pb-20 pt-8`}><Link href={seasonPath(season, "/standings")} className={styles.link}>Full driver standings</Link></div>
    </PageTransition>
  );
}
