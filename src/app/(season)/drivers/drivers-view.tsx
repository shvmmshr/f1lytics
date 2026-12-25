import Image from "next/image";
import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";
import styles from "@/components/profile/profile.module.css";
import { teamPaint } from "@/components/profile/team-paint";
import { F1, Mono, PosPill, SectionHeader } from "@/components/shared/broadcast";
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
  const teamCount = new Set(sortedDrivers.map((driver) => driver.teamId)).size;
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
        label="The grid"
        meta={`${season} season · ${sortedDrivers.length} drivers · ${teamCount} teams`}
        title="Drivers"
        description={season === CURRENT_SEASON
          ? `The ${sortedDrivers.length} drivers entered for ${season}, ${order}.`
          : `Everyone who raced in ${season}, ${order}.`}
      />
      <SeasonNotice season={season} shown={shown} className="px-[var(--page-gutter)] pt-6" />

      <div className={styles.grid}>
        {sortedDrivers.map((driver, index) => {
          const team = getTeams(season)[driver.teamId];
          const stat = pointsMap.get(driver.id);
          const leads = index === 0 && stat !== undefined;
          return (
            <Link key={driver.id} href={seasonPath(season, `/drivers/${driver.slug}`)} className={styles.card} data-leader={leads} style={teamPaint(team.color)}>
              <span className={styles.cardNumber} aria-hidden>{driver.number}</span>
              <div className={styles.cardTop}>
                {stat ? <PosPill pos={stat.position} size="sm" /> : <span className={styles.label} aria-hidden>—</span>}
                <span className={styles.label}>{team.name}</span>
              </div>
              <div className={styles.cardBody}>
                <div className={styles.cardPhoto}>
                  <Image src={driver.image} alt="" width={300} height={862} sizes={leads ? "(max-width: 639px) 88px, 132px" : "88px"} priority={index === 0} />
                </div>
                <div className={styles.cardName}>
                  <h2><small>{driver.firstName} </small>{driver.lastName}</h2>
                  <span className={styles.label}>#{driver.number} · {driver.abbreviation}</span>
                </div>
              </div>
              <div className={styles.cardFoot}>
                <div><span className={styles.label}>Points</span><b>{stat ? stat.points : "—"}</b></div>
                <div><span className={styles.label}>Wins</span><b data-won={stat !== undefined && stat.wins > 0}>{stat ? stat.wins : "—"}</b></div>
              </div>
            </Link>
          );
        })}
      </div>

      {additionalEntrants.length > 0 && (
        <section className={styles.section} aria-label={`Additional ${season} race entrants`}>
          <SectionHeader
            label={`Additional ${season} race entrants`}
            right={<Mono style={{ fontSize: 11, color: F1.fg3, letterSpacing: "0.16em" }}>{additionalEntrants.length} {additionalEntrants.length === 1 ? "DRIVER" : "DRIVERS"}</Mono>}
          />
          <ul className={styles.extras}>
            {additionalEntrants.map((entry) => (
              <li key={entry.Driver.driverId}>
                <div>
                  <p className={styles.extraName}>{entry.Driver.givenName} {entry.Driver.familyName}</p>
                  <p className={styles.label}>{entry.Constructors.map((constructor) => {
                    const id = mapConstructorToTeamId(constructor.constructorId, constructor.name);
                    return (id && getTeams(shown)[id]?.name) || constructor.name;
                  }).join(" and ")}</p>
                </div>
                <p className={styles.label}>P{entry.position} · {entry.points} pts</p>
              </li>
            ))}
          </ul>
          <p className={styles.note}>Drivers outside the main entry list who raced during the season. Teams come from the standings feed.</p>
        </section>
      )}
      <div className={`${styles.wrap} ${styles.last} pt-6`}><Link href={seasonPath(season, "/standings")} className={styles.monoLink}>Full driver standings →</Link></div>
    </PageTransition>
  );
}
