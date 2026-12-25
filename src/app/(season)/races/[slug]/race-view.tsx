import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LapTimeChart } from "@/components/charts/lap-time-chart-lazy";
import { TireStrategyViz } from "@/components/charts/tire-strategy-viz";
import { PageTransition } from "@/components/layout/page-transition";
import { LockInPanel } from "@/components/lockin/lockin-panel";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/breadcrumbs";
import { DataNotice } from "@/components/shared/data-notice";
import { JsonLd } from "@/components/shared/json-ld";
import { SessionSchedule } from "@/components/shared/session-schedule";
import { TrackStage } from "@/components/shared/track-stage";
import { buildLapChart } from "@/lib/analytics/lap-chart";
import { getRaceResults, getSprintResults } from "@/lib/api/jolpica";
import { getLaps, getRaceControl, getSessions, getStints } from "@/lib/api/openf1";
import type { ResultItem, SprintRace } from "@/lib/api/types";
import { getStartingGrid, type StartingGrid } from "@/lib/api/weekend";
import { getCircuitFacts } from "@/lib/circuits/facts";
import { CIRCUIT_GUIDES } from "@/lib/circuits/guides";
import { matchingCircuitRace } from "@/lib/circuits/weekend";
import { getApiRound, getCircuitBySlug, getCircuits, getDrivers, getRoundNumber, getTeams, type Circuit } from "@/lib/constants";
import { getWeekendSchedule } from "@/lib/constants/sessions";
import { constructorLabel, mapConstructorToTeamId, teamColorForName } from "@/lib/constructor-map";
import { driverProfileHref, jolpicaDriverCode } from "@/lib/driver-map";
import { ARCHIVE_SEASON, CURRENT_SEASON, seasonPath, type Season } from "@/lib/season";
import { createPageMetadata, type RaceSeoState } from "@/lib/seo/metadata";
import { raceCopy } from "@/lib/seo/page-copy";
import { breadcrumbSchema, raceSchema } from "@/lib/seo/schema";
import { Podium } from "./podium";
import { ResultsTable } from "./results-table";
import styles from "./race.module.css";

const TEXT_LINK = "inline-flex min-h-11 items-center underline decoration-signal-red decoration-2 underline-offset-[6px] hover:decoration-current";

const GRID_NOTES: Record<StartingGrid["status"], string> = {
  "qualifying-preview": "This is the qualifying order. Penalties have not been applied yet.",
  "published-provisional": "The provisional grid as published, with penalties applied.",
  published: "The published grid, with penalties applied.",
};

interface OpenF1SessionCandidate {
  session_key: number;
  date_start: string;
  session_name: string;
  country_name: string;
  circuit_short_name: string;
}

function getRaceSeoState(circuit: NonNullable<ReturnType<typeof getCircuitBySlug>>): RaceSeoState {
  if (circuit.cancelled) return "cancelled";
  const start = new Date(`${circuit.raceDate}T${circuit.raceTime}`).getTime();
  const now = Date.now();
  if (now < start - 72 * 60 * 60 * 1000) return "upcoming";
  if (now <= start + 6 * 60 * 60 * 1000) return "weekend";
  return "completed";
}

export async function raceMetadata(slug: string, season: Season): Promise<Metadata> {
  const circuit = getCircuitBySlug(slug, season);

  if (!circuit) {
    return {
      title: "Not Found",
    };
  }

  const state = getRaceSeoState(circuit);
  return createPageMetadata({
    ...raceCopy(circuit, state),
    path: seasonPath(season, `/races/${circuit.slug}`),
    noIndex: state === "cancelled",
  });
}

const raceDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The podium of an archived race, for a page that has no result of its own yet. */
async function archivedPodium(edition: Circuit): Promise<ResultItem[]> {
  const [race] = await getRaceResults(String(edition.season), String(getApiRound(edition)));
  return [...(matchingCircuitRace(edition, race)?.Results ?? [])].sort((a, b) => Number(a.position) - Number(b.position)).slice(0, 3);
}

export async function RaceView({ slug, season }: { slug: string; season: Season }) {
  const circuit = getCircuitBySlug(slug, season);

  if (!circuit) notFound();
  const raceState = getRaceSeoState(circuit);
  const raceDescription =
    raceState === "cancelled"
      ? `The ${season} ${circuit.fullName} was cancelled.`
      : `${season} ${circuit.fullName} schedule, results, and race analysis at ${circuit.name}.`;
  const breadcrumbs: readonly BreadcrumbItem[] = [
    { name: "Home", href: "/" },
    ...(season === ARCHIVE_SEASON ? [{ name: `${ARCHIVE_SEASON} season`, href: `/${ARCHIVE_SEASON}` } as const] : []),
    { name: "Races", href: seasonPath(season, "/races") },
    { name: circuit.fullName },
  ];
  const activeRaces = getCircuits(season).filter((candidate) => !candidate.cancelled);
  const activeIndex = activeRaces.findIndex((candidate) => candidate.id === circuit.id);
  const previousRace = activeIndex > 0 ? activeRaces[activeIndex - 1] : null;
  const nextRace =
    activeIndex >= 0 && activeIndex < activeRaces.length - 1
      ? activeRaces[activeIndex + 1]
      : null;

  const raceDate = new Date(`${circuit.raceDate}T00:00:00Z`);
  const weekendSchedule = getWeekendSchedule(circuit.raceDate);

  let race = null as Awaited<ReturnType<typeof getRaceResults>>[number] | null;
  let laps: Awaited<ReturnType<typeof getLaps>> = [];
  let stints: Awaited<ReturnType<typeof getStints>> = [];
  let raceControl: Awaited<ReturnType<typeof getRaceControl>> = [];
  let matchedSession: OpenF1SessionCandidate | null = null;

  // No data exists for races that haven't run — skip both APIs for them.
  // This also keeps the build's request burst well under the free-tier
  // rate limits when much of the season is still in the future.
  const raceHasHappened = circuit.raceDate <= new Date().toISOString().split("T")[0];

  // A starting grid and sprint results can be published BEFORE the race —
  // fetch them as soon as the weekend is underway (race day minus 3 days).
  const weekendHasStarted =
    Date.now() >= raceDate.getTime() - 3 * 24 * 60 * 60 * 1000;

  let startingGrid: StartingGrid | null = null;
  let sprintRows: ResultItem[] = [];
  if (!circuit.cancelled && weekendHasStarted) {
    const [grid, sprint] = await Promise.all([
      // A finished season already carries each grid slot in its results.
      season === CURRENT_SEASON ? getStartingGrid(circuit) : null,
      circuit.isSprint
        ? getSprintResults(String(season), String(getApiRound(circuit))).catch(
            (err): SprintRace | null => {
              // warn, not error: transient 429s are expected, self-heal via ISR.
              console.warn("[f1lytics] sprint results fetch failed:", err);
              return null;
            }
          )
        : Promise.resolve(null),
    ]);
    startingGrid = grid;
    // Same round-renumbering guard as the race results below.
    if (sprint && sprint.date === circuit.raceDate) {
      sprintRows = [...(sprint.SprintResults ?? [])].sort(
        (a, b) => Number.parseInt(a.position, 10) - Number.parseInt(b.position, 10)
      );
    }
  }

  if (!circuit.cancelled && raceHasHappened) {
    try {
      // Jolpica drops cancelled races from its calendar, so its round numbers
      // differ from ours — getApiRound translates. The date check guards
      // against any further renumbering returning a different race entirely.
      const raceResults = await getRaceResults(String(season), String(getApiRound(circuit)));
      const candidate = raceResults[0] ?? null;
      race = candidate && candidate.date === circuit.raceDate ? candidate : null;
      if (candidate && !race) {
        console.error(
          `[f1lytics] round mismatch for ${circuit.slug}: API returned ${candidate.raceName} (${candidate.date}), expected ${circuit.raceDate}`
        );
      }
    } catch (err) {
      // warn, not error: transient 429s are expected and self-heal via ISR.
      console.warn("[f1lytics] race result fetch failed:", err);
      // Keep rendering static race shell if Jolpica is unavailable.
    }

    try {
      // A finished season's session list never changes; a daily lookup keeps one refused call from blanking the charts for an hour.
      const sessions = (await getSessions({
        year: season,
        session_name: "Race",
      }, false, season === CURRENT_SEASON ? 3600 : 86400)) as OpenF1SessionCandidate[];

      // Closest race session by date — but only trust it if it falls within
      // the race weekend (±4 days), so a missing session can never silently
      // attach another grand prix's telemetry to this page.
      const WEEKEND_MS = 4 * 24 * 60 * 60 * 1000;
      matchedSession =
        sessions
          .filter((session) => session.session_name.toLowerCase() === "race")
          .map((session) => ({
            session,
            diff: Math.abs(new Date(session.date_start).getTime() - raceDate.getTime()),
          }))
          .filter(({ diff }) => diff <= WEEKEND_MS)
          .sort((a, b) => a.diff - b.diff)[0]?.session ?? null;

      if (matchedSession) {
        // Each call tolerates failure (e.g. an OpenF1 429 during the build
        // burst) so one throttled endpoint costs one chart, not all four.
        // warn, not error: transient 429s are expected (tight free-tier burst
        // limits) and self-heal on the next ISR pass. Next's dev overlay and
        // log alerting should stay reserved for unexpected failures.
        const logAndEmpty = (endpoint: string) => (err: unknown) => {
          console.warn(`[f1lytics] race ${endpoint} fetch failed:`, err);
          return [];
        };
        // Telemetry for a race that ended 2+ days ago is immutable — cache it
        // for a day instead of an hour to keep OpenF1 rate-limit headroom for
        // the live page and freshly-finished races.
        const settled = Date.now() - raceDate.getTime() > 2 * 24 * 60 * 60 * 1000;
        const telemetryRevalidate = settled ? 86400 : 3600;
        const key = { session_key: matchedSession.session_key };
        [laps, stints, raceControl] = await Promise.all([
          getLaps(key, false, telemetryRevalidate).catch(logAndEmpty("laps")),
          getStints(key, false, telemetryRevalidate).catch(logAndEmpty("stints")),
          getRaceControl(key, false, telemetryRevalidate).catch(logAndEmpty("race control")),
        ]);
      }
    } catch (err) {
      console.warn("[f1lytics] race OpenF1 data fetch failed:", err);
      // OpenF1 data is optional for the initial race page implementation.
    }
  }

  const results = race?.Results ?? [];
  const sortedResults = [...results].sort(
    (a, b) => Number.parseInt(a.position, 10) - Number.parseInt(b.position, 10)
  );

  const chartDrivers = sortedResults.map((result) => {
    const driverNumber = Number.parseInt(result.number, 10);
    const label = jolpicaDriverCode(result.Driver);
    const color = teamColorForName(result.Constructor.name, "#6B7280");
    const teamId = mapConstructorToTeamId(result.Constructor.constructorId ?? "", result.Constructor.name);

    return { driverNumber, label, color, teamId };
  });

  // Before lights out there is nothing to report, so the page is about the circuit instead.
  const hasRun = results.length > 0 || laps.length > 0 || raceState === "completed";
  const guide = CIRCUIT_GUIDES[circuit.id];
  const facts = getCircuitFacts(circuit);
  const lastEdition = season === CURRENT_SEASON ? getCircuits(ARCHIVE_SEASON).find((c) => c.id === circuit.id && !c.cancelled) : undefined;
  const lastPodium = lastEdition && !hasRun ? await archivedPodium(lastEdition) : [];
  const cars = getDrivers(season).map((driver) => ({ code: driver.abbreviation, color: getTeams(season)[driver.teamId].color }));

  const aboutTheWeekend = (
    <section className={styles.section} aria-labelledby="weekend-heading">
      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-20">
        {weekendSchedule && (
          <div className="lg:order-2">
            <h2 className={styles.heading}>{hasRun ? "Session times" : "Schedule"}</h2>
            <div className="mt-6"><SessionSchedule schedule={weekendSchedule} showTitle={false} /></div>
          </div>
        )}
        <div>
          <h2 id="weekend-heading" className={styles.heading}>{hasRun ? "How this circuit races" : "What to watch for"}</h2>
          <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-text-secondary">{guide.racing}</p>
          <dl className="mt-8 border-t border-line">
            {guide.sections.map(([turns, name]) => (
              <div key={turns} className="grid grid-cols-[88px_1fr] gap-4 border-b border-line py-3"><dt className="text-text-muted">{turns.replaceAll("–", " to ")}</dt><dd>{name}</dd></div>
            ))}
          </dl>
          <p className="mt-4"><Link href={seasonPath(season, `/circuits/${circuit.slug}`)} className={TEXT_LINK}>Corner guide to {circuit.name}</Link></p>
          {lastPodium.length === 3 && (
            <div className="mt-10">
              <h3 className="font-display text-2xl font-bold">Last time here</h3>
              <p className="mt-2 max-w-[58ch] leading-relaxed text-text-secondary">{lastPodium[0].Driver.givenName} {lastPodium[0].Driver.familyName} won in {ARCHIVE_SEASON} for {constructorLabel(lastPodium[0].Constructor, ARCHIVE_SEASON)}. {lastPodium[1].Driver.familyName} was second and {lastPodium[2].Driver.familyName} third.</p>
            </div>
          )}
          {lastEdition && <p className="mt-2"><Link href={seasonPath(ARCHIVE_SEASON, `/races/${lastEdition.slug}`)} className={TEXT_LINK}>Full {ARCHIVE_SEASON} result</Link></p>}
        </div>
      </div>
    </section>
  );

  return (
    <PageTransition>
      <JsonLd data={[breadcrumbSchema(breadcrumbs), raceSchema(circuit, raceDescription)]} />
      <header className={`${styles.hero} ${hasRun ? styles.compact : ""}`} data-stage={hasRun || circuit.cancelled ? undefined : ""}>
        <Breadcrumbs items={breadcrumbs} />
        <h1 className={`${styles.title} mt-5`}>{circuit.fullName}</h1>
        {circuit.cancelled ? (
          <>
            <p className={styles.meta}><strong className="text-signal-red">Cancelled.</strong> This race did not take place in {season}, so there is no result. It was due at {circuit.name}, {circuit.city}.</p>
            <p className="mt-4"><Link href={seasonPath(season, `/circuits/${circuit.slug}`)} className={TEXT_LINK}>Corner guide to {circuit.name}</Link></p>
          </>
        ) : (
          <p className={styles.meta}>Round {getRoundNumber(circuit)}, {raceDay.format(raceDate)}. {facts.raceLaps} laps of {circuit.name}, {circuit.city}.{circuit.isSprint && <span className="text-signal-amber"> A sprint weekend.</span>}</p>
        )}
        {!circuit.cancelled && season === CURRENT_SEASON && <div className="mt-6 max-w-xl"><LockInPanel raceDate={circuit.raceDate} slug={circuit.slug} /></div>}
        {!hasRun && !circuit.cancelled && (
          <>
            <TrackStage venue={circuit.id} cars={cars} className={styles.stage} />
            <p className="mt-6 text-sm text-text-muted">The laps shown are an animation, not timing data.</p>
          </>
        )}
      </header>

      {sortedResults.length >= 3 && <Podium results={sortedResults} season={season} />}
      {raceState === "completed" && sortedResults.length === 0 && <div className="px-[var(--page-gutter)]"><DataNotice unavailable>Race results are not available yet. Try again shortly.</DataNotice></div>}
      {sortedResults.length > 0 && (
        <nav aria-label="Race page sections" className="flex flex-wrap gap-x-7 px-[var(--page-gutter)] pb-6">
          <a className={TEXT_LINK} href="#race-results">Race result</a>
          {sprintRows.length > 0 && <a className={TEXT_LINK} href="#sprint-results">Sprint result</a>}
          {stints.length > 0 && <a className={TEXT_LINK} href="#tyre-strategy">Tyre strategy</a>}
          {laps.length > 0 && <a className={TEXT_LINK} href="#lap-times">Lap times</a>}
        </nav>
      )}

      {sortedResults.length === 0 && startingGrid && startingGrid.rows.length > 0 && (
        <section id="starting-grid" className={styles.section} aria-labelledby="grid-heading">
          <h2 id="grid-heading" className={styles.heading}>{startingGrid.status === "qualifying-preview" ? "Provisional grid" : "Starting grid"}</h2>
          <p className="mt-3 text-text-secondary">{GRID_NOTES[startingGrid.status]}</p>
          <ol className={styles.slots}>
            {startingGrid.rows.map((row) => {
              const href = driverProfileHref({ familyName: row.familyName }, season);
              return (
                <li key={`${row.position}-${row.driverName}`} className={styles.slot} style={{ "--team": row.teamColor } as React.CSSProperties}>
                  <b>{row.position}</b>
                  <span className="min-w-0">
                    {href ? <Link href={href} className="inline-flex min-h-11 items-center font-semibold hover:underline">{row.driverName}</Link> : <span className="font-semibold">{row.driverName}</span>}
                    <span className="-mt-2 block truncate pb-1 text-sm text-text-muted">{row.teamName}</span>
                  </span>
                  <span className="tabular-nums text-text-secondary">{row.time ?? "—"}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {!hasRun && !circuit.cancelled && aboutTheWeekend}

      {sortedResults.length > 0 && (
        <section id="race-results" className={styles.section} aria-labelledby="results-heading">
          <h2 id="results-heading" className={styles.heading}>Race result</h2>
          <ResultsTable caption={`${season} ${circuit.fullName} race result`} results={sortedResults} season={season} />
        </section>
      )}

      {sprintRows.length > 0 && (
        <section id="sprint-results" className={styles.section} aria-labelledby="sprint-heading">
          <h2 id="sprint-heading" className={styles.heading}>Sprint result</h2>
          <ResultsTable caption={`${season} ${circuit.fullName} sprint result`} results={sprintRows} season={season} />
        </section>
      )}

      {hasRun && (
        <>
          <section id="tyre-strategy" className={styles.section} aria-labelledby="strategy-heading">
            <h2 id="strategy-heading" className={styles.heading}>Tyre strategy</h2>
            <p className="mb-8 mt-3 max-w-[58ch] text-text-secondary">{stints.length > 0 ? `${results.length > 0 ? "Drivers in finishing order. " : ""}Each block is one set of tyres, with the number of laps it was used for.` : "Tyre data is not available for this race at the moment."}</p>
            {stints.length > 0 && <TireStrategyViz stints={stints} drivers={chartDrivers} />}
          </section>
          <section id="lap-times" className={styles.section} aria-labelledby="laps-heading">
            <h2 id="laps-heading" className={`${styles.heading} mb-8`}>Lap times</h2>
            {laps.length > 0 ? <LapTimeChart model={buildLapChart(laps, chartDrivers, raceControl)} /> : <p className="text-text-secondary">Lap times are not available for this race at the moment.</p>}
          </section>
          {aboutTheWeekend}
        </>
      )}

      <nav aria-label="Race navigation" className={styles.pager}>
        {previousRace && <Link href={seasonPath(season, `/races/${previousRace.slug}`)}>Previous race<b>{previousRace.fullName}</b></Link>}
        {nextRace && <Link href={seasonPath(season, `/races/${nextRace.slug}`)} className={styles.following}>Next race<b>{nextRace.fullName}</b></Link>}
      </nav>
      {!circuit.cancelled && <div className="border-t border-line px-[var(--page-gutter)] py-2"><DataNotice>Race classifications come from Jolpica; lap times and tyre data come from OpenF1. The sources can update at different times.</DataNotice></div>}
    </PageTransition>
  );
}
