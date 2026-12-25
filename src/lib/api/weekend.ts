import { getSessions, getSessionResult, getDrivers, getRaceStartingGrid } from "./openf1";
import { getQualifyingResults, getRaceResults } from "./jolpica";
import type { OpenF1Session } from "./types";
import { getApiRound, getCircuits, type Circuit } from "@/lib/constants";
import { SEASONS } from "@/lib/season";
import { teamColorForName } from "@/lib/constructor-map";
import { getWeekendSchedule } from "@/lib/constants/sessions";
import { formatLapTime } from "@/lib/utils";
import { publishedGridSnapshot } from "./published-grids";

/** One slot of a starting grid / podium, normalized across data sources. */
export interface GridRow {
  position: number;
  driverName: string;
  familyName: string;
  teamName: string;
  teamColor: string;
  /** Best qualifying lap (grid) or points (podium), already formatted. */
  time: string | null;
}

export interface StartingGrid {
  status: "published" | "published-provisional" | "qualifying-preview";
  rows: GridRow[];
}

/** The most recently finished Grand Prix, for the homepage LAST RACE card. */
export interface RecentRace {
  raceDate: string;
  slug: string;
  name: string;
  round: number;
  podium: GridRow[];
}

/** How long after lights-out the homepage keeps celebrating the last race. */
const RECENT_RACE_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
/** A race is treated as finished ~2.5h after its scheduled start. */
const RACE_DURATION_MS = 2.5 * 60 * 60 * 1000;
const WEEKEND_MS = 4 * 24 * 60 * 60 * 1000;

/** Team colour for a Jolpica or OpenF1 team name; one matcher for the whole app. */
const teamColorFromName = (teamName: string): string => teamColorForName(teamName);

/** Find an OpenF1 session of the given name inside a circuit's race weekend. */
async function findWeekendSession(
  circuit: Circuit,
  sessionName: string
): Promise<OpenF1Session | null> {
  const raceMs = new Date(`${circuit.raceDate}T00:00:00Z`).getTime();
  const sessions = await getSessions({ year: circuit.raceDate.slice(0, 4), session_name: sessionName });
  return (
    sessions
      .map((s) => ({ s, diff: Math.abs(new Date(s.date_start).getTime() - raceMs) }))
      .filter(({ diff }) => diff <= WEEKEND_MS)
      .sort((a, b) => a.diff - b.diff)[0]?.s ?? null
  );
}

/** Classification of an OpenF1 session as GridRows (names joined from the
 *  session's driver list). Returns [] when results aren't out yet. */
async function openF1Classification(
  circuit: Circuit,
  sessionName: string
): Promise<GridRow[]> {
  const session = await findWeekendSession(circuit, sessionName);
  if (!session) return [];
  const [results, drivers] = await Promise.all([
    getSessionResult({ session_key: session.session_key }),
    getDrivers({ session_key: session.session_key }),
  ]);
  const driverMap = new Map(drivers.map((d) => [d.driver_number, d]));
  return results
    .filter((r) => r.position !== null && !r.dns)
    .sort((a, b) => (a.position ?? 99) - (b.position ?? 99))
    .map((r) => {
      const d = driverMap.get(r.driver_number);
      const fullName = d?.full_name ?? `#${r.driver_number}`;
      // duration is [Q1,Q2,Q3] for quali (best = last stint reached), or a
      // single number for races.
      const laps = Array.isArray(r.duration) ? r.duration : [r.duration];
      const bestLap = [...laps].reverse().find((t) => typeof t === "number") ?? null;
      const teamName = d?.team_name ?? "—";
      return {
        position: r.position ?? 0,
        driverName: fullName,
        familyName: fullName.split(" ").pop() ?? fullName,
        teamName,
        teamColor: d?.team_colour ? `#${d.team_colour}` : teamColorFromName(teamName),
        time: bestLap !== null ? formatLapTime(bestLap) : null,
      };
    });
}

/** The published race grid is separate from the qualifying classification. */
export async function getStartingGrid(circuit: Circuit): Promise<StartingGrid | null> {
  const snapshot = publishedGridSnapshot(circuit.raceDate, Date.now());
  try {
    const session = await findWeekendSession(circuit, "Race");
    if (session) {
      const raceRows = (await getRaceStartingGrid({ session_key: session.session_key }))
        .filter((r) => r.session_key === session.session_key && r.meeting_key === session.meeting_key);
      const grid = raceRows
        .filter((r): r is typeof r & { position: number } =>
          typeof r.position === "number" && Number.isInteger(r.position) && r.position > 0
        )
        .sort((a, b) => a.position - b.position);
      const positivePositions = grid.map((r) => r.position);
      const gridHasPole = positivePositions[0] === 1;
      const uniquePositions = new Set(positivePositions).size === positivePositions.length;
      const uniqueDrivers = new Set(raceRows.map((r) => r.driver_number)).size === raceRows.length;
      // A pit-lane starter has no numbered grid place but still counts toward
      // the completeness of the feed relative to a known published snapshot.
      if (gridHasPole && uniquePositions && uniqueDrivers && (!snapshot || raceRows.length >= snapshot.rows.length)) {
        const drivers = await getDrivers({ session_key: session.session_key });
        const driverMap = new Map(drivers.map((d) => [d.driver_number, d]));
        const rows = grid.map((r): GridRow => {
          const driver = driverMap.get(r.driver_number);
          const driverName = driver?.full_name ?? `#${r.driver_number}`;
          const teamName = driver?.team_name ?? "—";
          return {
            position: r.position,
            driverName,
            familyName: driverName.split(" ").at(-1) ?? driverName,
            teamName,
            teamColor: driver?.team_colour ? `#${driver.team_colour}` : teamColorFromName(teamName),
            time: typeof r.lap_duration === "number" ? formatLapTime(r.lap_duration) : null,
          };
        });
        // A race grid can appear before the associated driver roster in OpenF1.
        if (rows.every((row) => !row.driverName.startsWith("#"))) return { status: "published", rows };
      }
    }
  } catch (err) {
    console.warn("[f1lytics] OpenF1 starting grid unavailable:", err);
  }

  if (snapshot) return snapshot;

  try {
    const rows = await openF1Classification(circuit, "Qualifying");
    if (rows.length > 0) return { status: "qualifying-preview", rows };
  } catch (err) {
    console.warn("[f1lytics] OpenF1 qualifying preview failed:", err);
  }

  try {
    const quali = await getQualifyingResults(String(circuit.season), String(getApiRound(circuit)));
    const race = quali[0] ?? null;
    if (!race || race.date !== circuit.raceDate) return null;
    const rows = [...(race.QualifyingResults ?? [])]
      .sort((a, b) => Number.parseInt(a.position, 10) - Number.parseInt(b.position, 10))
      .map((r) => ({
        position: Number.parseInt(r.position, 10),
        driverName: `${r.Driver.givenName} ${r.Driver.familyName}`,
        familyName: r.Driver.familyName,
        teamName: r.Constructor.name,
        teamColor: teamColorFromName(r.Constructor.name),
        time: r.Q3 ?? r.Q2 ?? r.Q1 ?? null,
      }));
    return rows.length ? { status: "qualifying-preview", rows } : null;
  } catch (err) {
    console.warn("[f1lytics] Jolpica qualifying preview failed:", err);
    return null;
  }
}

/**
 * The Grand Prix that finished within the last 3 days, with its podium —
 * Jolpica-first (official points), OpenF1 fallback so the homepage can
 * celebrate the winner minutes after the flag.
 */
export async function getRecentRace(): Promise<RecentRace | null> {
  const now = Date.now();
  // Every season: the last finale is still the latest race when the calendar turns over.
  const recent = SEASONS.flatMap(getCircuits).filter((c) => {
    if (c.cancelled) return false;
    const startIso = getWeekendSchedule(c.raceDate)?.race;
    if (!startIso) return false;
    const raceEnd = new Date(startIso).getTime() + RACE_DURATION_MS;
    return now >= raceEnd && now - raceEnd <= RECENT_RACE_WINDOW_MS;
  }).sort((a, b) => (a.raceDate < b.raceDate ? 1 : -1))[0];
  if (!recent) return null;

  try {
    const results = await getRaceResults(String(recent.season), String(getApiRound(recent)));
    const race = results[0] ?? null;
    if (race && race.date === recent.raceDate && (race.Results?.length ?? 0) > 0) {
      const podium = [...(race.Results ?? [])]
        .sort((a, b) => Number.parseInt(a.position, 10) - Number.parseInt(b.position, 10))
        .slice(0, 3)
        .map((r) => ({
          position: Number.parseInt(r.position, 10),
          driverName: `${r.Driver.givenName} ${r.Driver.familyName}`,
          familyName: r.Driver.familyName,
          teamName: r.Constructor.name,
          teamColor: teamColorFromName(r.Constructor.name),
          time: `${Number.parseFloat(r.points).toFixed(0)} points`,
        }));
      return { raceDate: recent.raceDate, slug: recent.slug, name: recent.name, round: getApiRound(recent), podium };
    }
  } catch (err) {
    console.warn("[f1lytics] recent race Jolpica fetch failed:", err);
  }

  try {
    const podium = (await openF1Classification(recent, "Race")).slice(0, 3);
    if (podium.length === 0) return null;
    return {
      raceDate: recent.raceDate,
      slug: recent.slug,
      name: recent.name,
      round: getApiRound(recent),
      podium: podium.map((p) => ({ ...p, time: null })),
    };
  } catch (err) {
    console.warn("[f1lytics] recent race OpenF1 fallback failed:", err);
    return null;
  }
}
