import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LapTimeChart } from "@/components/charts/lap-time-chart-lazy";
import { TireStrategyViz } from "@/components/charts/tire-strategy-viz";
import { PageTransition } from "@/components/layout/page-transition";
import { LockInPanel } from "@/components/lockin/lockin-panel";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/breadcrumbs";
import { Brackets, F1, Grid, Mono, PosPill, SectionHeader } from "@/components/shared/broadcast";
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
import { formatRound, getApiRound, getCircuitBySlug, getCircuits, getDrivers, getTeams, type Circuit } from "@/lib/constants";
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

  const corners = (
    <dl className={styles.turns}>
      {guide.sections.map(([turns, name]) => (
        <div key={turns}><dt>{turns.replaceAll("–", " to ")}</dt><dd>{name}</dd></div>
      ))}
    </dl>
  );

  const aboutTheWeekend = (
    <section className={styles.section} aria-label={hasRun ? "The circuit and the session times" : "The weekend ahead"}>
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-8">
        {weekendSchedule && (
          <div className="min-w-0 lg:order-2">
            <SectionHeader label={hasRun ? "Session times" : "Weekend schedule"} right={<span className={styles.label}>{circuit.isSprint ? "Sprint weekend" : "Grand Prix weekend"}</span>} />
            <SessionSchedule schedule={weekendSchedule} showTitle={false} />
          </div>
        )}
        <div className="min-w-0">
          <SectionHeader label={hasRun ? "How this circuit races" : "What to watch for"} right={<span className={styles.label}>{guide.kind}</span>} />
          <div className={styles.panel}>
            <p className={styles.panelBody}>{guide.racing}</p>
            {corners}
            <p className={styles.panelFoot}><Link href={seasonPath(season, `/circuits/${circuit.slug}`)} className={styles.link}>Corner guide to {circuit.name} →</Link></p>
          </div>
          {lastEdition && (
            <div className={styles.panel}>
              {lastPodium.length === 3 && (
                <>
                  <div className={styles.panelHead}>
                    <Mono as="h3" className={styles.label}>Last time here</Mono>
                    <span className={styles.label}>{ARCHIVE_SEASON} podium</span>
                  </div>
                  <ol className={styles.last}>
                    {lastPodium.map((result) => (
                      <li key={result.Driver.driverId} style={{ "--team": teamColorForName(result.Constructor.name, "#84848F") } as React.CSSProperties}>
                        <PosPill pos={Number(result.position)} size="sm" />
                        <span className="min-w-0">
                          <b>{result.Driver.givenName} {result.Driver.familyName}</b>
                          <span className={styles.label}>{constructorLabel(result.Constructor, ARCHIVE_SEASON)}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <p className={lastPodium.length === 3 ? styles.panelFoot : "px-4"}><Link href={seasonPath(ARCHIVE_SEASON, `/races/${lastEdition.slug}`)} className={styles.link}>Full {ARCHIVE_SEASON} result →</Link></p>
            </div>
          )}
        </div>
      </div>
    </section>
  );

  return (
    <PageTransition>
      <JsonLd data={[breadcrumbSchema(breadcrumbs), raceSchema(circuit, raceDescription)]} />
      <header className={`${styles.hero} ${hasRun ? styles.compact : ""}`} data-stage={hasRun || circuit.cancelled ? undefined : ""}>
        <div className={styles.heroMain}>
          <div className={styles.eyebrow}>
            <span className={styles.round}>{circuit.cancelled ? "Cancelled" : `Round ${formatRound(circuit)}`}</span>
            <span aria-hidden className={styles.rule} />
            <Breadcrumbs items={breadcrumbs} />
          </div>
          <h1 className={styles.title}>{circuit.fullName}<i aria-hidden>.</i></h1>
          {circuit.cancelled ? (
            <>
              <p className={styles.facts}><span>{circuit.name}</span><span aria-hidden>·</span><span>{circuit.city}, {circuit.country}</span><span aria-hidden>·</span><span>No {season} result</span></p>
              <p className={styles.meta}><strong className="text-signal-red">Cancelled.</strong> This race did not take place in {season}, so there is no result. It was due at {circuit.name}, {circuit.city}.</p>
              <p className="mt-2"><Link href={seasonPath(season, `/circuits/${circuit.slug}`)} className={styles.link}>Corner guide to {circuit.name} →</Link></p>
            </>
          ) : (
            <p className={styles.facts}>
              <span>{circuit.name}</span><span aria-hidden>·</span>
              <span>{circuit.city}, {circuit.country}</span><span aria-hidden>·</span>
              <time dateTime={circuit.raceDate}>{raceDay.format(raceDate)}</time><span aria-hidden>·</span>
              <span>{facts.raceLaps} laps</span>
              {circuit.isSprint && <span className={`${styles.chip} ${styles.sprint}`}>Sprint weekend</span>}
            </p>
          )}
          {!circuit.cancelled && season === CURRENT_SEASON && <div className="mt-6 max-w-xl"><LockInPanel raceDate={circuit.raceDate} slug={circuit.slug} /></div>}
        </div>
        {!hasRun && !circuit.cancelled && (
          <div className={styles.stageFrame}>
            <Brackets color={F1.fg3} />
            <div className={styles.stageBox}>
              <Grid opacity={0.35} />
              <TrackStage venue={circuit.id} cars={cars} className={styles.stage} />
            </div>
            <p className={styles.stageNote}>
              <span className={styles.label}>{circuit.length.toFixed(3)} km · {circuit.turns} corners</span>
              <span className={styles.label}>The laps shown are an animation, not timing data</span>
            </p>
          </div>
        )}
      </header>

      {sortedResults.length >= 3 && <Podium results={sortedResults} season={season} />}
      {raceState === "completed" && sortedResults.length === 0 && <div className="px-[var(--page-gutter)]"><DataNotice unavailable>Race results are not available yet. Try again shortly.</DataNotice></div>}
      {sortedResults.length > 0 && (
        <nav aria-label="Race page sections" className={styles.jump}>
          <a href="#race-results">Race result</a>
          {sprintRows.length > 0 && <a href="#sprint-results">Sprint result</a>}
          {stints.length > 0 && <a href="#tyre-strategy">Tyre strategy</a>}
          {laps.length > 0 && <a href="#lap-times">Lap times</a>}
        </nav>
      )}

      {sortedResults.length === 0 && startingGrid && startingGrid.rows.length > 0 && (
        <section id="starting-grid" className={styles.section} aria-label="Starting grid">
          <SectionHeader label={startingGrid.status === "qualifying-preview" ? "Provisional grid" : "Starting grid"} right={<span className={styles.label}>{startingGrid.rows.length} cars</span>} />
          <p className={styles.note}>{GRID_NOTES[startingGrid.status]}</p>
          <ol className={styles.slots}>
            {startingGrid.rows.map((row) => {
              const href = driverProfileHref({ familyName: row.familyName }, season);
              return (
                <li key={`${row.position}-${row.driverName}`} className={styles.slot} style={{ "--team": row.teamColor } as React.CSSProperties}>
                  <PosPill pos={row.position} />
                  <span className="min-w-0">
                    {href ? <Link href={href} className={styles.slotName}>{row.driverName}</Link> : <span className={`${styles.slotName} block pb-2 pt-1`}>{row.driverName}</span>}
                    <span className={styles.slotTeam}>{row.teamName}</span>
                  </span>
                  <span className={styles.slotTime}>{row.time ?? "No time"}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {!hasRun && !circuit.cancelled && aboutTheWeekend}

      {sortedResults.length > 0 && (
        <section id="race-results" className={styles.section} aria-label="Race result">
          <SectionHeader label="Race result" right={<span className={styles.label}>{sortedResults.length} cars · {sortedResults[0].laps} laps</span>} />
          <ResultsTable caption={`${season} ${circuit.fullName} race result`} results={sortedResults} season={season} />
        </section>
      )}

      {sprintRows.length > 0 && (
        <section id="sprint-results" className={styles.section} aria-label="Sprint result">
          <SectionHeader label="Sprint result" accent={F1.amber} right={<span className={styles.label}>{sprintRows.length} cars · {sprintRows[0].laps} laps</span>} />
          <ResultsTable caption={`${season} ${circuit.fullName} sprint result`} results={sprintRows} season={season} />
        </section>
      )}

      {hasRun && (
        <>
          <section id="tyre-strategy" className={styles.section} aria-label="Tyre strategy">
            <SectionHeader label="Tyre strategy" right={stints.length > 0 ? <span className={styles.label}>{stints.length} stints</span> : undefined} />
            <p className={styles.note}>{stints.length > 0 ? `${results.length > 0 ? "Drivers in finishing order. " : ""}Each block is one set of tyres, with the number of laps it was used for.` : "Tyre data is not available for this race at the moment."}</p>
            {stints.length > 0 && <TireStrategyViz stints={stints} drivers={chartDrivers} />}
          </section>
          <section id="lap-times" className={styles.section} aria-label="Lap times">
            <SectionHeader label="Lap times" right={laps.length > 0 ? <span className={styles.label}>{laps.length} laps recorded</span> : undefined} />
            {laps.length > 0 ? <LapTimeChart model={buildLapChart(laps, chartDrivers, raceControl)} /> : <p className={styles.note}>Lap times are not available for this race at the moment.</p>}
          </section>
          {aboutTheWeekend}
        </>
      )}

      <nav aria-label="Race navigation" className={styles.pager}>
        {previousRace && <Link href={seasonPath(season, `/races/${previousRace.slug}`)}>← Previous race<b>{previousRace.fullName}</b></Link>}
        {nextRace && <Link href={seasonPath(season, `/races/${nextRace.slug}`)} className={styles.following}>Next race →<b>{nextRace.fullName}</b></Link>}
      </nav>
      {!circuit.cancelled && <div className="border-t border-line px-[var(--page-gutter)] py-2"><DataNotice>Race classifications come from Jolpica; lap times and tyre data come from OpenF1. The sources can update at different times.</DataNotice></div>}
    </PageTransition>
  );
}
