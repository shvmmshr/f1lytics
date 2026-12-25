import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTransition } from "@/components/layout/page-transition";
import { FormStrip, finishTone } from "@/components/profile/form-strip";
import { HeadToHead } from "@/components/profile/head-to-head";
import { driverRounds, headToHead, mainTeammate, summariseFinishes, type DriverRound } from "@/components/profile/profile-data";
import styles from "@/components/profile/profile.module.css";
import { Facts, SeasonFigures, SeasonHistory, type SeasonResult } from "@/components/profile/season-figures";
import { teamPaint } from "@/components/profile/team-paint";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/breadcrumbs";
import { JsonLd } from "@/components/shared/json-ld";
import { ScrollableRegion } from "@/components/shared/scrollable-region";
import { SeasonNotice } from "@/components/shared/season-notice";
import { WorldChampionBadge } from "@/components/shared/world-champion-badge";
import { historyYears } from "@/lib/analytics/history-years";
import { getDriverStandings, getRaceResults } from "@/lib/api/jolpica";
import type { DriverStanding } from "@/lib/api/types";
import { nowMs } from "@/lib/clock";
import { getDriverBySlug, getTeams } from "@/lib/constants";
import type { Driver } from "@/lib/constants/drivers";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriverFromJolpica } from "@/lib/driver-map";
import { ARCHIVE_SEASON, seasonPath, type Season } from "@/lib/season";
import { getStatsSeason } from "@/lib/season-state";
import { driverCopy } from "@/lib/seo/page-copy";
import { createPageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema, driverSchema } from "@/lib/seo/schema";

export async function driverMetadata(slug: string, season: Season): Promise<Metadata> {
  const driver = getDriverBySlug(slug, season);
  if (!driver) return { title: "Not Found" };
  const team = getTeams(season)[driver.teamId];
  return createPageMetadata({
    ...driverCopy(driver, team, season),
    path: seasonPath(season, `/drivers/${driver.slug}`),
  });
}

function ageAt(dateOfBirth: string, now: number): number {
  const birth = new Date(dateOfBirth);
  const today = new Date(now);
  const hadBirthday = today.getUTCMonth() > birth.getUTCMonth()
    || (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() >= birth.getUTCDate());
  return today.getUTCFullYear() - birth.getUTCFullYear() - (hadBirthday ? 0 : 1);
}

const longDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function gridLabel(grid: number | null): string {
  if (grid === null) return "—";
  return grid === 0 ? "Pit lane" : String(grid);
}

/** Places gained from the grid. A pit lane start or an unclassified finish has no meaningful difference. */
function changeLabel({ grid, finish }: DriverRound): string {
  if (!grid || finish.position === null) return "—";
  const gained = grid - finish.position;
  if (gained === 0) return "=";
  return gained > 0 ? `+${gained}` : `−${Math.abs(gained)}`;
}

function standingFor(standings: readonly DriverStanding[], driver: Driver, year: string): SeasonResult | undefined {
  const entry = standings.find((row) => getDriverFromJolpica(row.Driver)?.id === driver.id);
  if (!entry) return undefined;
  const position = Number.parseInt(entry.position, 10);
  return {
    year,
    position: Number.isNaN(position) ? null : position,
    points: Number.parseFloat(entry.points) || 0,
    wins: Number.parseInt(entry.wins, 10) || 0,
  };
}

export async function DriverView({ slug, season }: { slug: string; season: Season }) {
  const driver = getDriverBySlug(slug, season);
  if (!driver) notFound();

  const now = nowMs();
  const team = getTeams(season)[driver.teamId];
  const fullName = `${driver.firstName} ${driver.lastName}`;
  const breadcrumbs: readonly BreadcrumbItem[] = [
    { name: "Home", href: "/" },
    ...(season === ARCHIVE_SEASON ? [{ name: `${season} season`, href: "/2026" } as const] : []),
    { name: "Drivers", href: seasonPath(season, "/drivers") },
    { name: fullName },
  ];

  const shown = getStatsSeason(season, now);
  const pastYears = historyYears(shown);

  // Everything starts together. Past seasons are complete, so they cache for a day.
  const [races, standings, pastStandings] = await Promise.all([
    getRaceResults(String(shown)).catch((error) => {
      console.warn("[f1lytics] driver race results fetch failed:", error);
      return [];
    }),
    getDriverStandings(String(shown)).catch((error) => {
      console.warn("[f1lytics] driver standings fetch failed:", error);
      return [];
    }),
    Promise.all(pastYears.map((year) => getDriverStandings(year, 86_400).catch((error) => {
      console.warn(`[f1lytics] driver standings for ${year} unavailable:`, error);
      return [];
    }))),
  ]);

  const standing = standingFor(standings, driver, String(shown));
  const history = [
    ...pastYears.map((year, index) => standingFor(pastStandings[index], driver, year)),
    standing,
  ].filter((result) => result !== undefined);

  const rounds = driverRounds(races, driver);
  const summary = summariseFinishes(rounds.map((round) => round.finish));
  const teammate = mainTeammate(driver, season, races);
  const teammateStanding = teammate && standingFor(standings, teammate, String(shown));

  return (
    <PageTransition>
      <JsonLd data={[breadcrumbSchema(breadcrumbs), driverSchema(driver, team, season)]} />
      <div style={teamPaint(team.color)}>
        <div className={`${styles.wrap} py-2`}><Breadcrumbs items={breadcrumbs} /></div>

        <header className={styles.hero}>
          <div className={styles.scene}>
            <span className={styles.number} aria-hidden>{driver.number}</span>
            <Image src={driver.image} alt={fullName} width={300} height={862} sizes="(max-width: 899px) 236px, 340px" className={styles.figure} priority />
          </div>
          <div className={styles.heroCopy}>
            <WorldChampionBadge season={ARCHIVE_SEASON} driverId={driver.id} className="mb-4" />
            <h1>
              <span className={styles.firstName}>{driver.firstName} </span>
              <span className={styles.lastName}>{driver.lastName}</span>
            </h1>
            <p className={styles.heroMeta}>
              <Link href={seasonPath(season, `/teams/${team.slug}`)} className={styles.link}>{team.name}</Link>
              <span>Car {driver.number}</span>
              <span>{driver.nationality}</span>
            </p>
          </div>
        </header>

        <SeasonNotice season={season} shown={shown} className="px-[var(--page-gutter)] pt-8" />
        <SeasonFigures figures={[
          { label: `${shown} championship`, value: standing?.position ? `P${standing.position}` : "—" },
          { label: "Points", value: standing ? String(standing.points) : "—" },
          { label: "Wins", value: rounds.length ? String(summary.wins) : "—" },
          { label: "Podiums", value: rounds.length ? String(summary.podiums) : "—" },
          { label: "Best finish", value: summary.best === null ? "—" : `P${summary.best}` },
          { label: "Average finish", value: summary.average === null ? "—" : summary.average.toFixed(1) },
        ]} />

        <section className={styles.section} aria-labelledby="season-heading">
          <h2 id="season-heading" className={styles.heading}>The {shown} season, round by round</h2>
          {rounds.length > 0
            ? <FormStrip rounds={rounds} />
            : <p className={styles.note}>There are no {shown} race results to show for {driver.lastName}.</p>}
        </section>

        <div className={`${styles.section} ${styles.columns}`}>
          {rounds.length > 0 && (
            <section aria-labelledby="results-heading">
              <h2 id="results-heading" className={styles.heading}>Every result</h2>
              <ScrollableRegion label={`${fullName} ${shown} race results`}>
                <table className={styles.table}>
                  <thead><tr><th scope="col">Grand Prix</th><th scope="col">Grid</th><th scope="col">Finish</th><th scope="col">Change</th><th scope="col">Points</th></tr></thead>
                  <tbody>
                    {rounds.map((round) => {
                      const raceName = <span className={styles.raceName}>{round.raceName.replace(/Grand Prix/i, "GP").toUpperCase()}</span>;
                      const racedFor = mapConstructorToTeamId(round.constructor.constructorId, round.constructor.name);
                      return (
                        <tr key={round.round}>
                          <td>
                            {round.href ? <Link href={round.href} className={styles.race}>{raceName}</Link> : <span className={styles.race}>{raceName}</span>}
                            {racedFor && racedFor !== driver.teamId && <span className="block pb-2 text-sm text-text-secondary">For {getTeams(shown)[racedFor]?.name ?? round.constructor.name}</span>}
                          </td>
                          <td>{gridLabel(round.grid)}</td>
                          <td data-tone={finishTone(round.finish)}><span>{round.finish.position ?? round.finish.label}</span></td>
                          <td className="text-text-secondary">{changeLabel(round)}</td>
                          <td>{round.points > 0 ? round.points : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </ScrollableRegion>
              <p className={styles.note}>Grand Prix points only. The championship total also counts sprints.</p>
            </section>
          )}
          {teammate && (
            <HeadToHead
              sides={[{ driver, points: standing?.points ?? null }, { driver: teammate, points: teammateStanding?.points ?? null }]}
              record={headToHead(races, team, driver, teammate)}
              teamName={team.name}
              season={season}
              shown={shown}
            />
          )}
        </div>

        {history.length > 1 && (
          <section className={styles.section} aria-labelledby="career-heading">
            <h2 id="career-heading" className={styles.heading}>Championship finishes since {history[0].year}</h2>
            <SeasonHistory results={history} />
          </section>
        )}

        <section className={`${styles.section} ${styles.last}`} aria-labelledby="about-heading">
          <h2 id="about-heading" className={styles.heading}>About {driver.firstName}</h2>
          <Facts facts={[
            ["Born", `${longDate.format(new Date(`${driver.dateOfBirth}T00:00:00Z`))}, age ${ageAt(driver.dateOfBirth, now)}`],
            ["Nationality", driver.nationality],
            ["Timing code", driver.abbreviation],
            ["Team", team.fullName],
            ["Engine", team.engine],
          ]} />
        </section>
      </div>
    </PageTransition>
  );
}
