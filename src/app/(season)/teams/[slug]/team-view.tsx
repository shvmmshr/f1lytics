import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTransition } from "@/components/layout/page-transition";
import { finishTone } from "@/components/profile/form-strip";
import { HeadToHead } from "@/components/profile/head-to-head";
import { headToHead, mainTeammate, teamLineup, teamSeason } from "@/components/profile/profile-data";
import styles from "@/components/profile/profile.module.css";
import { Facts, SeasonFigures, SeasonHistory, type SeasonResult } from "@/components/profile/season-figures";
import { hasDarkInk, teamPaint } from "@/components/profile/team-paint";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/breadcrumbs";
import { JsonLd } from "@/components/shared/json-ld";
import { ScrollableRegion } from "@/components/shared/scrollable-region";
import { SeasonNotice } from "@/components/shared/season-notice";
import { historyYears } from "@/lib/analytics/history-years";
import { getConstructorStandings, getDriverStandings, getRaceResults } from "@/lib/api/jolpica";
import { nowMs } from "@/lib/clock";
import { getTeamBySlug } from "@/lib/constants";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriverFromJolpica } from "@/lib/driver-map";
import { ARCHIVE_SEASON, seasonPath, type Season } from "@/lib/season";
import { getStatsSeason } from "@/lib/season-state";
import { teamCopy } from "@/lib/seo/page-copy";
import { createPageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema, teamSchema } from "@/lib/seo/schema";


export async function teamMetadata(slug: string, season: Season): Promise<Metadata> {
  const team = getTeamBySlug(slug, season);
  if (!team) return { title: "Not Found" };
  const drivers = teamLineup(team, season);
  return createPageMetadata({
    ...teamCopy(team, drivers, season),
    path: seasonPath(season, `/teams/${team.slug}`),
  });
}

// Fetch historical constructor standings
async function getHistoricalStandings(teamId: string, years: string[]) {
  const results: SeasonResult[] = [];

  try {
    // Completed seasons are immutable. Keeping these cached for a day avoids
    // needlessly putting four historical requests on the five-minute live-data
    // refresh cadence.
    const all = await Promise.all(
      years.map((y) => getConstructorStandings(y, 86_400).catch(() => []))
    );
    for (let i = 0; i < years.length; i++) {
      const entry = all[i].find((s) => mapConstructorToTeamId(s.Constructor.constructorId, s.Constructor.name) === teamId);
      if (entry) {
        const pos = Number.parseInt(entry.position, 10);
        results.push({
          year: years[i],
          position: Number.isNaN(pos) ? null : pos,
          points: Number.parseFloat(entry.points) || 0,
          wins: Number.parseInt(entry.wins, 10) || 0,
        });
      }
    }
  } catch (err) {
    console.error("[f1lytics] historical constructor standings fetch failed:", err);
  }

  return results;
}

export async function TeamView({ slug, season }: { slug: string; season: Season }) {
  const team = getTeamBySlug(slug, season);
  if (!team) notFound();

  const shown = getStatsSeason(season, nowMs());
  const breadcrumbs: readonly BreadcrumbItem[] = [
    { name: "Home", href: "/" },
    ...(season === ARCHIVE_SEASON ? [{ name: `${season} season`, href: "/2026" } as const] : []),
    { name: "Teams", href: seasonPath(season, "/teams") },
    { name: team.name },
  ];

  // Everything starts together, and each source falls back on its own.
  const [constructorStandings, driverStandings, races, pastSeasons] = await Promise.all([
    getConstructorStandings(String(shown)).catch((err) => {
      console.warn("[f1lytics] team constructor standings fetch failed:", err);
      return [];
    }),
    getDriverStandings(String(shown)).catch((err) => {
      console.warn("[f1lytics] team driver standings fetch failed:", err);
      return [];
    }),
    getRaceResults(String(shown)).catch((err) => {
      console.warn("[f1lytics] team race results fetch failed:", err);
      return [];
    }),
    getHistoricalStandings(team.id, historyYears(shown)),
  ]);

  const standing = constructorStandings.find(
    (row) => mapConstructorToTeamId(row.Constructor.constructorId, row.Constructor.name) === team.id
  );
  const lineup = teamLineup(team, season, races);
  const driverStanding = new Map(driverStandings.flatMap((row) => {
    const driver = getDriverFromJolpica(row.Driver);
    return driver ? [[driver.id, { position: Number.parseInt(row.position, 10) || null, points: Number.parseFloat(row.points) || 0 }]] : [];
  }));

  const { entrants, rounds } = teamSeason(races, team, lineup);
  const finishes = rounds.flatMap((round) => [...round.finishes.values()]);
  const wins = finishes.filter((finish) => finish.position === 1).length;
  const podiums = finishes.filter((finish) => finish.position !== null && finish.position <= 3).length;
  const bestHaul = Math.max(1, ...rounds.map((round) => round.points));
  const history: SeasonResult[] = standing
    ? [...pastSeasons, { year: String(shown), position: Number.parseInt(standing.position, 10) || null, points: Number.parseFloat(standing.points) || 0, wins }]
    : pastSeasons;

  const [first] = lineup;
  const second = first && mainTeammate(first, season, races);

  return (
    <PageTransition>
      <JsonLd data={[breadcrumbSchema(breadcrumbs), teamSchema(team, lineup, season)]} />
      <div style={teamPaint(team.color)}>
        <div className={`${styles.wrap} py-2`}><Breadcrumbs items={breadcrumbs} /></div>

        <header className={styles.hero}>
          <div className={styles.scene}>
            <div className={styles.pair} data-count={lineup.length}>
              {lineup.map((driver, index) => (
                <Image key={driver.id} src={driver.image} alt={`${driver.firstName} ${driver.lastName}`} width={300} height={862} sizes="(max-width: 899px) 200px, 300px" priority={index === 0} />
              ))}
            </div>
          </div>
          <div className={styles.heroCopy}>
            <Image src={team.logo} alt="" width={96} height={96} sizes="56px" className={styles.logo} data-dark={hasDarkInk(team.color)} />
            <h1 className={`${styles.lastName} mt-3`}>{team.name}</h1>
            <ul className={styles.seats}>
              {lineup.map((driver) => {
                const result = driverStanding.get(driver.id);
                return (
                  <li key={driver.id}>
                    <Link href={seasonPath(season, `/drivers/${driver.slug}`)} className={styles.seat}>
                      <span className={styles.seatNumber}>{driver.number}</span>
                      <b>{driver.firstName} {driver.lastName}</b>
                      {result && <span className={styles.seatPoints}>{result.position ? `P${result.position}, ` : ""}{result.points} pts</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </header>

        <SeasonNotice season={season} shown={shown} className="px-[var(--page-gutter)] pt-8" />
        <SeasonFigures figures={[
          { label: `${shown} championship`, value: standing ? `P${standing.position}` : "—" },
          { label: "Points", value: standing?.points ?? "—" },
          { label: "Wins", value: rounds.length ? String(wins) : "—" },
          { label: "Podiums", value: rounds.length ? String(podiums) : "—" },
        ]} />

        <div className={`${styles.section} ${styles.columns}`}>
          <section aria-labelledby="results-heading">
            <h2 id="results-heading" className={styles.heading}>The {shown} season, round by round</h2>
            {rounds.length > 0 ? (
              <>
                <p className={styles.note}>Grand Prix points only. The championship total also counts sprints. <Link href="/compare" className="underline underline-offset-4">Compare full championship progression</Link></p>
                <ScrollableRegion label={`${team.name} ${shown} race results`}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">Race</th>
                        {entrants.map((entrant) => <th key={entrant.id} scope="col"><abbr title={entrant.name} className="no-underline">{entrant.code}</abbr></th>)}
                        <th scope="col">Points</th>
                        <th scope="col">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rounds.map((round) => (
                        <tr key={round.round}>
                          <td>{round.href ? <Link href={round.href} className={styles.race}>{round.raceName}</Link> : <span className={styles.race}>{round.raceName}</span>}</td>
                          {entrants.map((entrant) => {
                            const finish = round.finishes.get(entrant.id);
                            return finish
                              ? <td key={entrant.id} data-tone={finishTone(finish)} title={finish.label}>{finish.position === null ? <abbr title={finish.label} className="no-underline">{finish.short}</abbr> : finish.label}</td>
                              : <td key={entrant.id} data-tone="none">—</td>;
                          })}
                          <td>
                            {round.points || "—"}
                            <span className="ml-auto block h-[3px]" style={{ width: `${(round.points / bestHaul) * 100}%`, background: "var(--team-text)" }} aria-hidden />
                          </td>
                          <td className="font-semibold">{round.total}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollableRegion>
                <p className={styles.note}>R means retired, W did not start, D disqualified.</p>
              </>
            ) : <p className={styles.note}>There are no {shown} race results to show for {team.name}.</p>}
          </section>
          {first && second && (
            <HeadToHead
              sides={[{ driver: first, points: driverStanding.get(first.id)?.points ?? null }, { driver: second, points: driverStanding.get(second.id)?.points ?? null }]}
              record={headToHead(races, team, first, second)}
              teamName={team.name}
              season={season}
              shown={shown}
            />
          )}
        </div>

        {history.length > 1 && (
          <section className={styles.section} aria-labelledby="history-heading">
            <h2 id="history-heading" className={styles.heading}>Championship finishes since {history[0].year}</h2>
            <SeasonHistory results={history} />
          </section>
        )}

        <section className={`${styles.section} ${styles.last}`} aria-labelledby="about-heading">
          <h2 id="about-heading" className={styles.heading}>About the team</h2>
          <Facts facts={[["Full name", team.fullName], ["Team principal", team.principal], ["Engine", team.engine], ["Base", team.base]]} />
        </section>
      </div>
    </PageTransition>
  );
}
