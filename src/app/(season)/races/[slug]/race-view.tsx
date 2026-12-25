import { ARCHIVE_SEASON, CURRENT_SEASON, seasonPath, type Season } from "@/lib/season";
import { ScrollableRegion } from "@/components/shared/scrollable-region";
import { RaceInsights } from "@/components/shared/race-insights";
import { DataNotice } from "@/components/shared/data-notice";
import { buildLapChart } from "@/lib/analytics/lap-chart";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRaceResults, getSprintResults } from "@/lib/api/jolpica";
import { getStartingGrid, type StartingGrid } from "@/lib/api/weekend";
import type { ResultItem, SprintRace } from "@/lib/api/types";
import { getLaps, getRaceControl, getSessions, getStints } from "@/lib/api/openf1";
import { getCircuits, getDrivers, getTeams, formatRound, getApiRound, getCircuitBySlug } from "@/lib/constants";
import { mapConstructorToTeamId, teamColorForName } from "@/lib/constructor-map";
import { driverProfileHref, jolpicaDriverCode } from "@/lib/driver-map";
import { getWeekendSchedule } from "@/lib/constants/sessions";
import { SessionSchedule } from "@/components/shared/session-schedule";
import { PageTransition } from "@/components/layout/page-transition";
import { PositionBadge } from "@/components/shared/position-badge";
import {
  F1,
  Mono,
  Brackets,
  Grid as BroadcastGrid,
  SectionHeader,
  StatValue,
} from "@/components/shared/broadcast";
import Link from "next/link";
import { TrackStage } from "@/components/shared/track-stage";
import { CIRCUIT_GUIDES } from "@/lib/circuits/guides";
import { formatLapTime, positionChange } from "@/lib/utils";
import { TireStrategyViz } from "@/components/charts/tire-strategy-viz";
import { LapTimeChart } from "@/components/charts/lap-time-chart-lazy";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/breadcrumbs";
import { JsonLd } from "@/components/shared/json-ld";
import { createPageMetadata, type RaceSeoState } from "@/lib/seo/metadata";
import { breadcrumbSchema, raceSchema } from "@/lib/seo/schema";
import { LockInPanel } from "@/components/lockin/lockin-panel";


function ChartEmptyState({ label }: { label: string }) {
  return (
    <div
      style={{
        minHeight: 200,
        background: F1.bg2,
        border: `1px solid ${F1.line}`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
      }}
    >
      <Mono style={{ fontSize: 13, color: F1.fg2, letterSpacing: "0.2em", fontWeight: 600 }}>
        {label.toUpperCase()} · NO DATA
      </Mono>
      <Mono style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.14em" }}>
        OPENF1 DATA AVAILABLE AFTER SESSION ENDS
      </Mono>
    </div>
  );
}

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
  const titles: Record<RaceSeoState, string> = {
    upcoming: `${season} ${circuit.fullName}: Schedule & Start Time`,
    weekend: `${season} ${circuit.fullName}: Starting Grid & Schedule`,
    completed: `${season} ${circuit.fullName} Results & Race Analysis`,
    cancelled: `${circuit.fullName} ${season}: Race Cancelled`,
  };
  const descriptions: Record<RaceSeoState, string> = {
    upcoming: `Schedule, session times, circuit guide, and countdown for the ${season} ${circuit.fullName} at ${circuit.name}.`,
    weekend: `Starting grid, weekend schedule, session times, and live timing links for the ${season} ${circuit.fullName}.`,
    completed: `Results, podium, lap charts, tyre strategies, race control, and analysis for the ${season} ${circuit.fullName}.`,
    cancelled: `The ${season} ${circuit.fullName} at ${circuit.name} was cancelled. View the circuit guide and season context.`,
  };
  return createPageMetadata({
    title: titles[state],
    description: descriptions[state],
    path: seasonPath(season, `/races/${circuit.slug}`),
    noIndex: state === "cancelled",
    imageEyebrow: `ROUND ${formatRound(circuit)} · ${state === "completed" ? "RESULTS" : state === "weekend" ? "RACE WEEKEND" : state === "cancelled" ? "CANCELLED" : "SCHEDULE"}`,
  });
}

function teamHref(constructor: { constructorId?: string; name: string }, season: Season) {
  const id = mapConstructorToTeamId(constructor.constructorId ?? "", constructor.name);
  const team = id ? getTeams(season)[id] : undefined;
  return team ? seasonPath(season, `/teams/${team.slug}`) : null;
}

function mapConstructorToTeamColor(constructorName: string): string {
  return teamColorForName(constructorName, "#6B7280");
}

function formatRaceDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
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
      const sessions = (await getSessions({
        year: season,
        session_name: "Race",
      })) as OpenF1SessionCandidate[];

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
  const podium = sortedResults.slice(0, 3);

  const chartDrivers = sortedResults.map((result) => {
    const driverNumber = Number.parseInt(result.number, 10);
    const label = jolpicaDriverCode(result.Driver);
    const color = mapConstructorToTeamColor(result.Constructor.name);
    const teamId = mapConstructorToTeamId(result.Constructor.constructorId ?? "", result.Constructor.name);

    return { driverNumber, label, color, teamId };
  });

  const fastestLapDuration =
    laps.length > 0
      ? laps.reduce((best, lap) => {
          if (lap.lap_duration === null) return best;
          if (best === null) return lap.lap_duration;
          return Math.min(best, lap.lap_duration);
        }, null as number | null)
      : null;

  const openF1Drivers = new Set(laps.map((lap) => lap.driver_number)).size;

  // Before lights out there is nothing to report, so the page is about the circuit instead.
  const hasRun = results.length > 0 || laps.length > 0 || raceState === "completed" || raceState === "cancelled";
  const guide = CIRCUIT_GUIDES[circuit.id];
  const lastEdition = season === CURRENT_SEASON ? getCircuits(ARCHIVE_SEASON).find((c) => c.id === circuit.id && !c.cancelled) : undefined;
  const cars = circuit.cancelled ? [] : getDrivers(season).map((driver) => ({ code: driver.abbreviation, color: getTeams(season)[driver.teamId].color }));

  return (
    <PageTransition>
      <JsonLd data={[breadcrumbSchema(breadcrumbs), raceSchema(circuit, raceDescription)]} />
      <div style={{ background: F1.bg, color: F1.fg, position: "relative" }}>
        <BroadcastGrid color={F1.line} size={64} opacity={0.18} />

        {circuit.cancelled && (
          <div
            style={{
              padding: "10px clamp(16px, 4vw, 32px)",
              background: F1.red,
              color: F1.fg,
              textAlign: "center",
            }}
          >
            <Mono style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em" }}>
              THIS GRAND PRIX HAS BEEN CANCELLED FOR {season}
            </Mono>
          </div>
        )}

        {/* HERO */}
        <section
          className="relative overflow-hidden"
          style={{
            borderBottom: `1px solid ${F1.line}`,
            padding: "44px clamp(16px, 4vw, 32px) 36px",
            background: `linear-gradient(135deg, ${F1.red}1a 0%, transparent 60%)`,
          }}
        >
          <TrackStage venue={circuit.id} cars={cars} className="mb-4 block h-64 w-full sm:h-80 lg:absolute lg:-right-4 lg:top-0 lg:mb-0 lg:h-full lg:w-[42%]" />
          <div className="relative mx-auto flex flex-col justify-center lg:min-h-[380px] lg:pr-[40%]" style={{ maxWidth: 1400 }}>
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 mb-5">
              <Mono className="shrink-0 whitespace-nowrap" style={{ color: F1.red, fontSize: 11, letterSpacing: "0.24em", fontWeight: 700 }}>
                ROUND {formatRound(circuit)}
              </Mono>
              <span aria-hidden className="hidden shrink-0 sm:block" style={{ width: 40, height: 1, background: F1.line }} />
              <Breadcrumbs items={breadcrumbs} />
            </div>
              {!circuit.cancelled && season === CURRENT_SEASON && (
                <div style={{ marginTop: 14 }}>
                  <LockInPanel raceDate={circuit.raceDate} slug={circuit.slug} />
                </div>
              )}
            <h1
              className="font-display uppercase m-0"
              style={{
                fontWeight: 700,
                fontSize: "clamp(48px, 7vw, 96px)",
                lineHeight: 0.9,
                letterSpacing: "-0.04em",
                color: F1.fg,
              }}
            >
              {circuit.fullName}
              <span style={{ color: F1.red }}>.</span>
            </h1>
            <Mono
              className="block mt-3"
              style={{ fontSize: 13, color: F1.fg2, letterSpacing: "0.16em", wordBreak: "break-word" }}
            >
              {circuit.name.toUpperCase()} · {circuit.city.toUpperCase()},{" "}
              {circuit.country.toUpperCase()} · {formatRaceDate(circuit.raceDate).toUpperCase()}
            </Mono>
            {!circuit.cancelled && <p className="mt-4 text-xs text-text-muted">The laps shown are an animation, not timing data.</p>}
          </div>
        </section>

        {/* WEEKEND SCHEDULE — session times in the viewer's timezone */}
        {weekendSchedule && (
          <section
            className="relative"
            style={{ padding: "40px clamp(16px, 4vw, 32px)", borderBottom: `1px solid ${F1.line}` }}
          >
            <div className="mx-auto" style={{ maxWidth: 1400 }}>
              <SectionHeader label="WEEKEND SCHEDULE" />
              <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)]">
                <SessionSchedule schedule={weekendSchedule} showTitle={false} />
                <div>
                  <h2 className="font-display text-3xl font-bold">{hasRun ? "How this circuit races" : "What to watch for"}</h2>
                  <p className="mt-3 leading-relaxed text-text-secondary">{guide.racing}</p>
                  <p className="mt-4 flex flex-wrap gap-x-7">
                    <Link href={seasonPath(season, `/circuits/${circuit.slug}`)} className="inline-flex min-h-11 items-center underline underline-offset-4">Corner guide to {circuit.name}</Link>
                    {lastEdition && <Link href={seasonPath(ARCHIVE_SEASON, `/races/${lastEdition.slug}`)} className="inline-flex min-h-11 items-center underline underline-offset-4">{ARCHIVE_SEASON} race result</Link>}
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* STARTING GRID — published order or an explicitly marked preview */}
        {results.length === 0 && startingGrid && startingGrid.rows.length > 0 && (
          <section
            id="starting-grid"
            // scroll-mt clears the 56px sticky navbar on #starting-grid jumps.
            className="relative scroll-mt-16"
            style={{ padding: "40px clamp(16px, 4vw, 32px)", borderBottom: `1px solid ${F1.line}` }}
          >
            <div className="mx-auto" style={{ maxWidth: 1400 }}>
              <SectionHeader
                label={startingGrid.status === "qualifying-preview" ? "PROVISIONAL GRID" : "STARTING GRID"}
                right={
                  <Mono style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.18em" }}>
                    {startingGrid.status === "qualifying-preview"
                      ? "QUALIFYING ORDER · PENALTIES NOT APPLIED"
                      : startingGrid.status === "published-provisional"
                        ? "PUBLISHED PROVISIONAL GRID · PENALTIES APPLIED"
                        : "PUBLISHED GRID · PENALTIES APPLIED"}
                  </Mono>
                }
              />
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1"
                style={{ maxWidth: 980 }}
              >
                {startingGrid.rows.map((row, i) => {
                  const teamColor = row.teamColor;
                  const bestLap = row.time ?? "—";
                  return (
                    <div
                      key={`${row.position}-${row.driverName}`}
                      // Even grid slots sit half a row lower on sm+, echoing a
                      // real staggered F1 grid. Single column on phones.
                      className={`flex items-center gap-3 ${i % 2 === 1 ? "sm:translate-y-3" : ""}`}
                      style={{
                        background: F1.bg2,
                        border: `1px solid ${F1.line}`,
                        borderLeft: `3px solid ${teamColor}`,
                        padding: "10px 14px",
                      }}
                    >
                      <PositionBadge position={row.position} />
                      <div className="flex flex-col min-w-0 flex-1">
                        {driverProfileHref({ familyName: row.familyName }, season) ? <Link
                          href={driverProfileHref({ familyName: row.familyName }, season)!}
                          className="font-display truncate"
                          style={{
                            fontSize: "clamp(14px, 3.4vw, 16px)",
                            fontWeight: 600,
                            letterSpacing: "-0.01em",
                            color: F1.fg,
                            lineHeight: 1.1,
                          }}
                        >
                          {row.driverName.toUpperCase()}
                        </Link> : <span className="font-display truncate">{row.driverName.toUpperCase()}</span>}
                        <Mono
                          className="truncate"
                          style={{ fontSize: 11, color: F1.fg3, letterSpacing: "0.14em", marginTop: 2 }}
                        >
                          {teamHref({ name: row.teamName }, season) ? (
                            <Link href={teamHref({ name: row.teamName }, season)!} className="hover:text-white">
                              {row.teamName.toUpperCase()}
                            </Link>
                          ) : row.teamName.toUpperCase()}
                        </Mono>
                      </div>
                      <Mono
                        className="shrink-0"
                        style={{
                          fontSize: 12,
                          color: i === 0 ? F1.amber : F1.fg2,
                          fontWeight: i === 0 ? 700 : 400,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {bestLap}
                      </Mono>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {!circuit.cancelled && (results.length > 0 || stints.length > 0 || laps.length > 0 || raceState === "completed") && (
          <div className="relative px-4 pt-5 sm:px-8">
            {raceState === "completed" && !results.length && <DataNotice unavailable>Race results are not available yet. Try again shortly.</DataNotice>}
            <nav aria-label="Race page sections" className="mb-5 flex flex-wrap gap-x-5 text-sm text-text-secondary">
              {results.length > 0 && <a className="py-3 underline underline-offset-4 hover:text-text-primary" href="#race-results">Results</a>}
              {stints.length > 0 && <a className="py-3 underline underline-offset-4 hover:text-text-primary" href="#tyre-strategy">Tyre strategy</a>}
              {laps.length > 0 && <a className="py-3 underline underline-offset-4 hover:text-text-primary" href="#lap-times">Lap times</a>}
            </nav>
          </div>
        )}
        <RaceInsights results={results} />

        {hasRun && (<>
        {/* PODIUM */}
        <section
          className="relative"
          style={{ padding: "40px clamp(16px, 4vw, 32px)", borderBottom: `1px solid ${F1.line}` }}
        >
          <div className="mx-auto" style={{ maxWidth: 1400 }}>
            <SectionHeader label="PODIUM" />
            {podium.length > 0 ? (
              <div
                className="grid grid-cols-1 sm:grid-cols-3"
                style={{
                  gap: 1,
                  background: F1.line,
                  border: `1px solid ${F1.line}`,
                }}
              >
                {podium.map((result) => {
                  const color = mapConstructorToTeamColor(result.Constructor.name);
                  const position = Number.parseInt(result.position, 10);
                  const podiumColor =
                    position === 1 ? F1.amber : position === 2 ? "#C0C0C0" : "#CD7F32";
                  return (
                    <div
                      key={result.Driver.driverId}
                      className="relative"
                      style={{
                        background: F1.bg,
                        borderTop: `2px solid ${color}`,
                        padding: "24px 22px",
                      }}
                    >
                      <Brackets color={F1.fg4} size={8} />
                      <div
                        className="font-display"
                        style={{
                          fontSize: 56,
                          fontWeight: 700,
                          color: podiumColor,
                          letterSpacing: "-0.04em",
                          lineHeight: 1,
                        }}
                      >
                        P{position}
                      </div>
                      <div
                        className="font-display mt-3"
                        style={{
                          fontSize: 24,
                          fontWeight: 600,
                          color: F1.fg,
                          letterSpacing: "-0.02em",
                          lineHeight: 1.05,
                        }}
                      >
                        {driverProfileHref(result.Driver, season) ? (
                          <Link href={driverProfileHref(result.Driver, season)!} className="hover:underline">
                            {result.Driver.givenName.toUpperCase()}{" "}
                            <span style={{ color }}>{result.Driver.familyName.toUpperCase()}</span>
                          </Link>
                        ) : (
                          <>{result.Driver.givenName.toUpperCase()}{" "}
                            <span style={{ color }}>{result.Driver.familyName.toUpperCase()}</span></>
                        )}
                      </div>
                      <Mono
                        className="block mt-1.5"
                        style={{ fontSize: 11, color: F1.fg3, letterSpacing: "0.16em" }}
                      >
                        {teamHref(result.Constructor, season) ? (
                          <Link href={teamHref(result.Constructor, season)!} className="inline-flex min-h-6 items-center py-1.5 hover:text-white">
                            {result.Constructor.name.toUpperCase()}
                          </Link>
                        ) : result.Constructor.name.toUpperCase()}
                      </Mono>
                      <div className="mt-4 flex items-baseline gap-2">
                        <StatValue size={28} color={F1.fg}>
                          {Number.parseFloat(result.points).toFixed(0)}
                        </StatValue>
                        <Mono
                          style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.2em" }}
                        >
                          PTS
                        </Mono>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Mono style={{ color: F1.fg3, fontSize: 12, letterSpacing: "0.14em" }}>
                {circuit.cancelled
                  ? `THIS ROUND WAS CANCELLED. THERE IS NO PODIUM FOR ${season}.`
                  : "PODIUM DATA WILL APPEAR WHEN RACE RESULTS ARE AVAILABLE."}
              </Mono>
            )}
          </div>
        </section>
        </>)}

        {/* SPRINT RESULTS — sprint weekends only, once the sprint has run */}
        {sprintRows.length > 0 && (
          <section
            className="relative"
            style={{ padding: "40px clamp(16px, 4vw, 32px)", borderBottom: `1px solid ${F1.line}` }}
          >
            <div className="mx-auto" style={{ maxWidth: 1400 }}>
              <SectionHeader
                label="SPRINT RESULTS"
                right={
                  <Mono style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.18em" }}>
                    {sprintRows.length} CLASSIFIED
                  </Mono>
                }
              />
              <ScrollableRegion label="Sprint results"
                className="overflow-x-auto scroll-fade-x"
                style={{ background: F1.bg2, border: `1px solid ${F1.line}` }}
              >
                <table
                  className="w-full"
                  style={{ borderCollapse: "collapse", minWidth: 720 }}
                >
                  <thead>
                    <tr style={{ background: F1.bg, borderBottom: `1px solid ${F1.line}` }}>
                      {["POS", "DRIVER", "TEAM", "GRID", "GAP / TIME", "PTS"].map((h) => (
                        <th
                          key={h}
                          className="font-mono text-left"
                          style={{
                            padding: "12px 16px",
                            fontSize: 10,
                            color: F1.fg3,
                            letterSpacing: "0.2em",
                            fontWeight: 600,
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sprintRows.map((result) => {
                      const position = Number.parseInt(result.position, 10);
                      const grid = Number.parseInt(result.grid, 10);
                      const isLeader = position === 1;
                      const teamColor = mapConstructorToTeamColor(result.Constructor.name);
                      return (
                        <tr
                          key={`${result.Driver.driverId}-${result.position}`}
                          style={{ borderBottom: `1px solid ${F1.line}` }}
                        >
                          <td style={{ padding: "12px 16px" }}>
                            <PositionBadge position={position} />
                          </td>
                          <td
                            className="font-display"
                            style={{
                              padding: "12px 16px",
                              color: F1.fg,
                              fontSize: 14,
                              fontWeight: 500,
                              letterSpacing: "-0.01em",
                            }}
                          >
                            <span
                              aria-hidden
                              style={{
                                display: "inline-block",
                                width: 3,
                                height: 16,
                                background: teamColor,
                                marginRight: 10,
                                verticalAlign: "middle",
                              }}
                            />
                            {driverProfileHref(result.Driver, season) ? (
                              <Link href={driverProfileHref(result.Driver, season)!} className="hover:underline">
                                {result.Driver.givenName} {result.Driver.familyName}
                              </Link>
                            ) : <>{result.Driver.givenName} {result.Driver.familyName}</>}
                          </td>
                          <td
                            className="font-mono"
                            style={{ padding: "12px 16px", color: F1.fg2, fontSize: 12 }}
                          >
                            {teamHref(result.Constructor, season) ? (
                              <Link href={teamHref(result.Constructor, season)!} className="hover:underline">
                                {result.Constructor.name}
                              </Link>
                            ) : result.Constructor.name}
                          </td>
                          <td
                            className="font-mono tabular-nums"
                            style={{ padding: "12px 16px", color: F1.fg3, fontSize: 13 }}
                          >
                            {Number.isNaN(grid) ? "—" : grid === 0 ? "PL" : grid}
                          </td>
                          <td
                            className="font-mono tabular-nums"
                            style={{
                              padding: "12px 16px",
                              color: isLeader ? F1.amber : F1.fg2,
                              fontSize: 12,
                              fontWeight: isLeader ? 700 : 400,
                            }}
                          >
                            {isLeader ? "WINNER" : result.Time?.time ?? result.status}
                          </td>
                          <td
                            className="font-mono tabular-nums"
                            style={{
                              padding: "12px 16px",
                              color: F1.fg,
                              fontSize: 13,
                              fontWeight: 700,
                            }}
                          >
                            {Number.parseFloat(result.points).toFixed(0)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </ScrollableRegion>
            </div>
          </section>
        )}

        {hasRun && (<>
        {/* FULL RESULTS */}
        <section id="race-results"
          className="relative"
          style={{ padding: "40px clamp(16px, 4vw, 32px)", borderBottom: `1px solid ${F1.line}` }}
        >
          <div className="mx-auto" style={{ maxWidth: 1400 }}>
            <SectionHeader
              label="FULL RESULTS"
              right={
                <Mono style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.18em" }}>
                  {results.length > 0
                    ? `${results.length} CLASSIFIED`
                    : "NO RACE RESULTS YET"}
                </Mono>
              }
            />
            {results.length > 0 ? (
              <ScrollableRegion label="Race results" className="overflow-x-auto scroll-fade-x"
                style={{
                  background: F1.bg2,
                  border: `1px solid ${F1.line}`,
                }}
              >
                <table
                    className="w-full"
                    style={{ borderCollapse: "collapse", minWidth: 860 }}
                  >
                    <thead>
                      <tr style={{ background: F1.bg, borderBottom: `1px solid ${F1.line}` }}>
                        {["POS", "DRIVER", "TEAM", "GRID", "Δ", "GAP / TIME", "PTS"].map((h) => (
                          <th
                            key={h}
                            className="font-mono text-left"
                            style={{
                              padding: "12px 16px",
                              fontSize: 10,
                              color: F1.fg3,
                              letterSpacing: "0.2em",
                              fontWeight: 600,
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedResults.map((result) => {
                        const position = Number.parseInt(result.position, 10);
                        const grid = Number.parseInt(result.grid, 10);
                        // grid === 0 means pit-lane start; only compute delta for grid >= 1
                        const isPitLane = !Number.isNaN(grid) && grid === 0;
                        const change =
                          Number.isNaN(grid) || isPitLane
                            ? undefined
                            : positionChange(grid, position);
                        const isLeader = position === 1;
                        const teamColor = mapConstructorToTeamColor(result.Constructor.name);

                        return (
                          <tr
                            key={`${result.Driver.driverId}-${result.position}`}
                            style={{ borderBottom: `1px solid ${F1.line}` }}
                          >
                            <td style={{ padding: "12px 16px" }}>
                              <PositionBadge position={position} />
                            </td>
                            <td
                              className="font-display"
                              style={{
                                padding: "12px 16px",
                                color: F1.fg,
                                fontSize: 14,
                                fontWeight: 500,
                                letterSpacing: "-0.01em",
                              }}
                            >
                              <span
                                aria-hidden
                                style={{
                                  display: "inline-block",
                                  width: 3,
                                  height: 16,
                                  background: teamColor,
                                  marginRight: 10,
                                  verticalAlign: "middle",
                                }}
                              />
                              {driverProfileHref(result.Driver, season) ? (
                                <Link href={driverProfileHref(result.Driver, season)!} className="hover:underline">
                                  {result.Driver.givenName} {result.Driver.familyName}
                                </Link>
                              ) : <>{result.Driver.givenName} {result.Driver.familyName}</>}
                            </td>
                            <td
                              className="font-mono"
                              style={{ padding: "12px 16px", color: F1.fg2, fontSize: 12 }}
                            >
                              {teamHref(result.Constructor, season) ? (
                                <Link href={teamHref(result.Constructor, season)!} className="hover:underline">
                                  {result.Constructor.name}
                                </Link>
                              ) : result.Constructor.name}
                            </td>
                            <td
                              className="font-mono tabular-nums"
                              style={{ padding: "12px 16px", color: F1.fg3, fontSize: 13 }}
                            >
                              {Number.isNaN(grid) ? "—" : grid === 0 ? "PL" : grid}
                            </td>
                            <td style={{ padding: "12px 16px" }}>
                              {isPitLane ? (
                                <Mono
                                  style={{
                                    fontSize: 11,
                                    color: F1.fg3,
                                    fontVariantNumeric: "tabular-nums",
                                  }}
                                >
                                  PL
                                </Mono>
                              ) : change === undefined ? (
                                <Mono style={{ fontSize: 11, color: F1.fg3 }}>—</Mono>
                              ) : change === 0 ? (
                                <Mono style={{ fontSize: 11, color: F1.fg3 }}>{"="}</Mono>
                              ) : (
                                <Mono
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 600,
                                    color: change > 0 ? F1.green : F1.red,
                                    fontVariantNumeric: "tabular-nums",
                                  }}
                                >
                                  {change > 0 ? `+${change}` : `−${Math.abs(change)}`}
                                </Mono>
                              )}
                            </td>
                            <td
                              className="font-mono tabular-nums"
                              style={{
                                padding: "12px 16px",
                                color: isLeader ? F1.amber : F1.fg2,
                                fontSize: 12,
                                fontWeight: isLeader ? 700 : 400,
                              }}
                            >
                              {isLeader ? "LEADER" : result.Time?.time ?? result.status}
                            </td>
                            <td
                              className="font-mono tabular-nums"
                              style={{
                                padding: "12px 16px",
                                color: F1.fg,
                                fontSize: 13,
                                fontWeight: 700,
                              }}
                            >
                              {(() => {
                                // Points are integers except rare half-point
                                // races — no phantom ".0" (podium tiles above
                                // show "25", this table must agree).
                                const pts = Number.parseFloat(result.points);
                                return pts % 1 === 0 ? pts.toFixed(0) : pts.toFixed(1);
                              })()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
              </ScrollableRegion>
            ) : (
              <Mono style={{ color: F1.fg3, fontSize: 12, letterSpacing: "0.14em" }}>
                {circuit.cancelled
                  ? `THIS ROUND WAS CANCELLED. THERE ARE NO RESULTS FOR ${season}.`
                  : "RESULTS TABLE WILL POPULATE AFTER THIS RACE IS COMPLETED."}
              </Mono>
            )}
          </div>
        </section>

        {/* TELEMETRY META */}
        <section
          className="relative"
          style={{ padding: "40px clamp(16px, 4vw, 32px)", borderBottom: `1px solid ${F1.line}` }}
        >
          <div className="mx-auto" style={{ maxWidth: 1400 }}>
            <SectionHeader label="OPENF1 TELEMETRY" />
            <div
              className="grid grid-cols-1 sm:grid-cols-3"
              style={{
                gap: 1,
                background: F1.line,
                border: `1px solid ${F1.line}`,
              }}
            >
              {[
                {
                  label: "SESSION",
                  value: matchedSession ? String(matchedSession.session_key) : "—",
                  sub: matchedSession
                    ? `${matchedSession.country_name} · ${matchedSession.circuit_short_name}`
                    : "Waiting for synchronized metadata",
                },
                {
                  label: "LAP SAMPLES",
                  value: String(laps.length),
                  sub:
                    openF1Drivers > 0
                      ? `${openF1Drivers} drivers with lap data`
                      : "No lap telemetry yet",
                },
                {
                  label: "TYRE STINTS",
                  value: String(stints.length),
                  sub: `Fastest lap: ${formatLapTime(fastestLapDuration)}`,
                },
              ].map((tile) => (
                <div
                  key={tile.label}
                  style={{ background: F1.bg, padding: "18px 22px" }}
                >
                  <Mono
                    style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.2em" }}
                  >
                    {tile.label}
                  </Mono>
                  <div style={{ marginTop: 8 }}>
                    <StatValue size={32} color={F1.fg}>
                      {tile.value}
                    </StatValue>
                  </div>
                  <Mono
                    className="block"
                    style={{
                      fontSize: 10,
                      color: F1.fg3,
                      marginTop: 6,
                      letterSpacing: "0.12em",
                    }}
                  >
                    {tile.sub}
                  </Mono>
                </div>
              ))}
            </div>
          </div>
        </section>
        </>)}

        <nav
          aria-label="Race navigation"
          className="relative grid grid-cols-1 gap-px sm:grid-cols-3"
          style={{ background: F1.line, borderBlock: `1px solid ${F1.line}` }}
        >
          {previousRace ? (
            <Link
              href={seasonPath(season, `/races/${previousRace.slug}`)}
              className="p-5 transition-colors hover:bg-white/[0.04]"
              style={{ background: F1.bg }}
            >
              <Mono style={{ color: F1.fg3, fontSize: 11, letterSpacing: "0.16em" }}>PREVIOUS RACE</Mono>
              <div className="mt-1">{previousRace.fullName}</div>
            </Link>
          ) : <span style={{ background: F1.bg }} />}
          <Link
            href={seasonPath(season, `/circuits/${circuit.slug}`)}
            className="p-5 text-center transition-colors hover:bg-white/[0.04]"
            style={{ background: F1.bg }}
          >
            <Mono style={{ color: F1.red, fontSize: 11, letterSpacing: "0.16em" }}>CIRCUIT GUIDE</Mono>
            <div className="mt-1">{circuit.name}</div>
          </Link>
          {nextRace ? (
            <Link
              href={seasonPath(season, `/races/${nextRace.slug}`)}
              className="p-5 text-right transition-colors hover:bg-white/[0.04]"
              style={{ background: F1.bg }}
            >
              <Mono style={{ color: F1.fg3, fontSize: 11, letterSpacing: "0.16em" }}>NEXT RACE</Mono>
              <div className="mt-1">{nextRace.fullName}</div>
            </Link>
          ) : <span style={{ background: F1.bg }} />}
        </nav>

        {hasRun && (<>
        {/* CHARTS */}
        <section className="relative" style={{ padding: "40px clamp(16px, 4vw, 32px) 60px" }}>
          <div className="mx-auto" style={{ maxWidth: 1400 }}>
            <div className="space-y-10">
              <div id="tyre-strategy" className="scroll-mt-20">
                <SectionHeader label="TIRE STRATEGY" />
                {stints.length === 0 ? (
                  <ChartEmptyState label="TIRE STRATEGY" />
                ) : (
                  <TireStrategyViz stints={stints} drivers={chartDrivers} />
                )}
              </div>
              <div id="lap-times" className="scroll-mt-20">
                <SectionHeader label="LAP TIMES" />
                {laps.length === 0 ? (
                  <ChartEmptyState label="LAP TIME ANALYSIS" />
                ) : (
                  <LapTimeChart model={buildLapChart(laps, chartDrivers, raceControl)} />
                )}
              </div>
            </div>
          </div>
        </section>
        </>)}
        {!circuit.cancelled && <div className="relative border-t border-line px-4 py-2 sm:px-8"><DataNotice>Race classifications come from Jolpica; lap times and tyre data come from OpenF1. The sources can update at different times.</DataNotice></div>}
      </div>
    </PageTransition>
  );
}
