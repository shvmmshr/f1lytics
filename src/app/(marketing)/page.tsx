import { nowMs } from "@/lib/clock";
import { Hero } from "@/components/home/hero";
import { SeasonArchiveSection } from "@/components/home/season-archive-section";
import { SeasonTour } from "@/components/home/season-tour";
import { WhatsNew } from "@/components/home/whats-new";
import { GridLineup } from "@/components/home/grid-lineup";
import { LockInTeaser } from "@/components/home/lock-in-teaser";
import outlines from "@/lib/data/circuit-outlines.json";
import { getTourStops } from "@/lib/home/tour-stops";
import { outlinePath } from "@/lib/track/geometry";
import { getStatsSeason } from "@/lib/season-state";
import { CURRENT_SEASON } from "@/lib/season";
import { NewsStrip } from "@/components/home/news-strip";
import styles from "@/components/home/home.module.css";
import {
  getDriverStandings,
  getConstructorStandings,
  getSprintResults,
} from "@/lib/api/jolpica";
import { getStartingGrid, getRecentRace, type RecentRace } from "@/lib/api/weekend";
import { DRIVER_LIST, TEAM_LIST, TEAMS, getNextEvent, getApiRound } from "@/lib/constants";
import { constructorLabel, mapConstructorToTeamId } from "@/lib/constructor-map";
import type { WeekendInfo } from "@/components/home/hero";
import { createPageMetadata, ROOT_TITLE } from "@/lib/seo/metadata";
import { env } from "@/lib/env";
import { getOpenRound, toRoundSummary } from "@/lib/lockin/rounds";

// State-aware description so the homepage snippet matches what the hero shows
// during race weekends (title stays the strong root default).
export async function generateMetadata(): Promise<import("next").Metadata> {
  const next = getNextEvent()?.circuit;
  const description = next
      ? `The ${CURRENT_SEASON} Formula 1 season: calendar, standings, results and telemetry. Next up is the ${next.fullName} at ${next.name}. Every ${CURRENT_SEASON - 1} result is here too.`
      : `Formula 1 ${CURRENT_SEASON} standings, race results, telemetry and live timing, with the full season in one place.`;
  return createPageMetadata({
    title: ROOT_TITLE,
    description,
    path: "/",
    absoluteTitle: true,
  });
}

// Post-session-sensitive data (results/standings/grid); see AGENTS.md caching rules.
export const revalidate = 300;

export default async function Home() {
  const shown = getStatsSeason(CURRENT_SEASON, nowMs());
  let driverStandings: { position: number; name: string; teamId: string; points: number }[] = [];
  let constructorStandings: typeof driverStandings = [];

  try {
    const [drivers, constructors] = await Promise.all([
      getDriverStandings(String(shown)).catch((error) => { console.warn("[f1lytics] home drivers unavailable:", error); return []; }),
      getConstructorStandings(String(shown)).catch((error) => { console.warn("[f1lytics] home constructors unavailable:", error); return []; }),
    ]);

    if (drivers.length > 0) {
      driverStandings = drivers.slice(0, 5).map((d) => {
        const constructorId = d.Constructors[0]?.constructorId ?? "";
        return {
          position: Number(d.position),
          name: `${d.Driver.givenName} ${d.Driver.familyName}`,
          // Map Jolpica constructorId -> internal team id so Hero's TEAMS[teamId]
          // resolves team colour for rb/sauber/audi/cadillac etc.
          teamId:
            mapConstructorToTeamId(constructorId, d.Constructors[0]?.name ?? "") ??
            constructorId,
          points: Number(d.points),
        };
      });
    }

    if (constructors.length > 0) {
      constructorStandings = constructors.slice(0, 5).map((c) => ({
        position: Number(c.position),
        name: constructorLabel(c.Constructor, shown),
        teamId:
          mapConstructorToTeamId(c.Constructor.constructorId, c.Constructor.name) ??
          c.Constructor.constructorId,
        points: Number(c.points),
      }));
    }
  } catch (err) {
    console.error("[f1lytics] home standings fetch failed:", err);
    // Keep unavailable classifications empty.
  }

  // Weekend mode: once the next event's race weekend is underway (race day
  // minus 3 days), surface the grid (or a clearly marked qualifying preview)
  // and the sprint winner in the Hero's
  // UP NEXT card. After a race, the LAST RACE podium card shows for 3 days.
  let weekend: WeekendInfo | null = null;
  let recentRace: RecentRace | null = null;
  const event = getNextEvent();
  const nextCircuit = event?.circuit;
  // Non-null exactly when the next event's race weekend is underway.
  const circuit =
    nextCircuit &&
    !nextCircuit.cancelled &&
    Date.now() >=
      new Date(`${nextCircuit.raceDate}T00:00:00Z`).getTime() - 3 * 24 * 60 * 60 * 1000
      ? nextCircuit
      : null;

  try {
    const [grid, sprint, recent] = await Promise.all([
      circuit ? getStartingGrid(circuit) : Promise.resolve(null),
      circuit?.isSprint
        ? getSprintResults(String(CURRENT_SEASON), String(getApiRound(circuit))).catch((error) => { console.warn("[f1lytics] home sprint unavailable:", error); return null; })
        : Promise.resolve(null),
      getRecentRace(),
    ]);
    recentRace = recent;
    if (circuit) {
      weekend = { raceSlug: circuit.slug, isSprint: circuit.isSprint };
      if (grid) weekend.grid = { ...grid, rows: grid.rows.slice(0, 8) };
      const sprintWinner =
        sprint?.date === circuit.raceDate
          ? sprint.SprintResults?.find((r) => r.position === "1")
          : undefined;
      if (sprintWinner) {
        weekend.sprintWinner = { name: sprintWinner.Driver.familyName };
      }
    }
  } catch (err) {
    // warn, not error: transient 429s are expected and self-heal via ISR.
    console.warn("[f1lytics] home weekend data fetch failed:", err);
    // Weekend banner still renders without highlights.
  }

  const cars = DRIVER_LIST.map((driver) => ({ code: driver.abbreviation, color: TEAMS[driver.teamId].color }));
  const openRound = getOpenRound(nowMs());

  return (
    <>
      <Hero
        initialNow={nowMs()}
        initialEvent={event}
        driverStandings={driverStandings}
        constructorStandings={constructorStandings}
        weekend={weekend}
        recentRace={recentRace}
        lockInOpen={env.lockInEnabled && openRound !== undefined}
        standingsSeason={shown}
        outline={nextCircuit ? outlinePath(outlines[nextCircuit.id]) : null}
        cars={cars}
        entry={{ drivers: DRIVER_LIST.length, teams: TEAM_LIST.length }}
      />
      <div className="space-y-0">
        <SeasonArchiveSection />
        <SeasonTour season={CURRENT_SEASON} stops={getTourStops()} cars={cars} />
        <WhatsNew />
        <GridLineup />
        <LockInTeaser round={openRound ? toRoundSummary(openRound) : null} accountsOpen={env.lockInEnabled} />
        <NewsStrip />
        {/* The one data credit for the whole site. */}
        <p className={styles.credits}>Data from OpenF1, Jolpica-F1 and F1 live timing. Not affiliated with Formula 1.</p>
      </div>
    </>
  );
}
