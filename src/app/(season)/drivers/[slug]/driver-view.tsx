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
import { F1, Grid, Mono, PosPill, SectionHeader } from "@/components/shared/broadcast";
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

function changeTone(change: string): "up" | "down" | "flat" {
  if (change.startsWith("+")) return "up";
  return change.startsWith("−") ? "down" : "flat";
}

const metaStyle = { fontSize: 11, color: F1.fg3, letterSpacing: "0.16em" } as const;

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
            <Grid color="var(--ink)" size={48} opacity={0.07} />
            <span className={styles.number} aria-hidden>{driver.number}</span>
            <Image src={driver.image} alt={fullName} width={300} height={862} sizes="(max-width: 899px) 236px, 340px" className={styles.figure} priority />
          </div>
          <div className={styles.heroCopy}>
            <WorldChampionBadge season={ARCHIVE_SEASON} driverId={driver.id} className="mb-4" />
            <span className={styles.kicker}>{season} driver · {driver.abbreviation}</span>
            <h1>
              <span className={styles.firstName}>{driver.firstName} </span>
              <span className={styles.lastName}>{driver.lastName}</span>
            </h1>
            <p className={styles.heroMeta}>
              <Link href={seasonPath(season, `/teams/${team.slug}`)} className={styles.link}>{team.name}</Link>
              <span>Car {driver.number}</span>
              <span>{driver.nationality}</span>
              <span>Born {longDate.format(new Date(`${driver.dateOfBirth}T00:00:00Z`))}</span>
              <span>Age {ageAt(driver.dateOfBirth, now)}</span>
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

        <section className={styles.section} aria-label={`The ${shown} season, round by round`}>
          <SectionHeader label={`The ${shown} season, round by round`} right={<Mono style={metaStyle}>{rounds.length} {rounds.length === 1 ? "RACE" : "RACES"}</Mono>} />
          {rounds.length > 0
            ? <div className={styles.box}><FormStrip rounds={rounds} /></div>
            : <p className={styles.note}>There are no {shown} race results to show for {driver.lastName}.</p>}
        </section>

        <div className={`${styles.section} ${styles.columns} ${history.length > 1 ? "" : styles.last}`}>
          {rounds.length > 0 && (
            <section aria-label="Every result">
              <SectionHeader label="Every result" right={<Mono style={metaStyle}>GRAND PRIX · {shown}</Mono>} />
              <ScrollableRegion label={`${fullName} ${shown} race results`} className={styles.tableBox}>
                <table className={styles.table}>
                  <thead><tr><th scope="col"><abbr title="Round" className="no-underline">Rnd</abbr></th><th scope="col" className={styles.raceCell}>Grand Prix</th><th scope="col">Grid</th><th scope="col">Finish</th><th scope="col"><abbr title="Places gained or lost from the grid" className="no-underline">+/−</abbr></th><th scope="col"><abbr title="Points" className="no-underline">Pts</abbr></th></tr></thead>
                  <tbody>
                    {rounds.map((round) => {
                      const raceName = <span className={styles.raceName}>{round.raceName.replace(/Grand Prix/i, "GP").toUpperCase()}</span>;
                      const racedFor = mapConstructorToTeamId(round.constructor.constructorId, round.constructor.name);
                      const change = changeLabel(round);
                      return (
                        <tr key={round.round}>
                          <td className={styles.roundCell}>{String(round.round).padStart(2, "0")}</td>
                          <td className={styles.raceCell}>
                            {round.href ? <Link href={round.href} className={styles.race}>{raceName}</Link> : <span className={styles.race}>{raceName}</span>}
                            {racedFor && racedFor !== driver.teamId && <span className={styles.racedFor}>For {getTeams(shown)[racedFor]?.name ?? round.constructor.name}</span>}
                          </td>
                          <td>{gridLabel(round.grid)}</td>
                          <td data-tone={finishTone(round.finish)}>
                            {round.finish.position === null
                              ? <abbr title={round.finish.label} className={`${styles.out} no-underline`}>{round.finish.short}</abbr>
                              : <PosPill pos={round.finish.position} size="sm" />}
                          </td>
                          <td data-delta={changeTone(change)}>{change}</td>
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
          <div className={styles.side}>
            {teammate && (
              <HeadToHead
                sides={[{ driver, points: standing?.points ?? null }, { driver: teammate, points: teammateStanding?.points ?? null }]}
                record={headToHead(races, team, driver, teammate)}
                teamName={team.name}
                season={season}
                shown={shown}
              />
            )}
            <section aria-label="Constructor">
              <SectionHeader label="Constructor" right={<Mono style={metaStyle}>{season}</Mono>} />
              <div className={styles.box}>
                <div className={styles.maker}>
                  <Image src={team.logo} alt="" width={96} height={96} sizes="44px" />
                  <Link href={seasonPath(season, `/teams/${team.slug}`)}>{team.name}</Link>
                </div>
                <Facts facts={[
                  ["Team", team.fullName],
                  ["Engine", team.engine],
                  ["Timing code", driver.abbreviation],
                  ["Nationality", driver.nationality],
                ]} />
              </div>
            </section>
          </div>
        </div>

        {history.length > 1 && (
          <section className={`${styles.section} ${styles.last}`} aria-label={`Championship finishes since ${history[0].year}`}>
            <SectionHeader label={`Championship finishes since ${history[0].year}`} right={<Mono style={metaStyle}>{history.length} SEASONS</Mono>} />
            <SeasonHistory results={history} />
          </section>
        )}
      </div>
    </PageTransition>
  );
}
