import type {
  JolpicaResponse,
  RaceTable,
  RaceResult,
  StandingsTable,
  DriverStanding,
  ConstructorStanding,
  QualifyingTable,
  QualifyingResult,
  ScheduleTable,
  RaceSchedule,
  SprintTable,
  SprintRace,
} from "./types";

import { fetchWithRetry } from "./fetch-retry";
import { getSeasonArchive } from "./season-archive";
import { CURRENT_SEASON } from "@/lib/season";
import packageJson from "../../../package.json";

/** Results in the running season change after every session; finished ones do not. */
function isRunningSeason(season: string): boolean {
  return season === "current" || season === String(CURRENT_SEASON);
}

const BASE_URL = "https://api.jolpi.ca/ergast/f1";

// Jolpica's terms require an identifying user agent (app name + version).
const USER_AGENT = `F1lytics/${packageJson.version} (https://f1lytics.com)`;

/**
 * Generic fetch helper for the Jolpica-F1 API.
 *
 * Uses Next.js ISR via `next: { revalidate }` to cache responses.
 * Default cache duration is 1 hour (3600 seconds).
 */
async function fetchJolpica<T>(
  path: string,
  revalidate: number = 3600
): Promise<JolpicaResponse<T>> {
  const url = `${BASE_URL}${path}`;

  const res = await fetchWithRetry(url, {
    headers: { "User-Agent": USER_AGENT },
    next: { revalidate, tags: isRunningSeason(path.split(/[/.]/)[1]) ? ["f1-current-season"] : [] },
  });

  if (!res.ok) {
    throw new Error(
      `Jolpica API error: ${res.status} ${res.statusText} for ${url}`
    );
  }

  return res.json() as Promise<JolpicaResponse<T>>;
}

// -----------------------------------------------------------------------------
// Public API functions
// -----------------------------------------------------------------------------

/**
 * Fetch the race schedule for a given season.
 * Returns an array of RaceSchedule entries.
 */
export async function getRaceSchedule(
  season: string = "current"
): Promise<RaceSchedule[]> {
  const data = await fetchJolpica<ScheduleTable>(`/${season}.json`);
  return data.MRData.RaceTable.Races;
}

/**
 * Fetch race results for a given season, optionally filtered by round.
 * Returns an array of RaceResult entries (each containing a Results array).
 *
 * For a whole season, Jolpica returns at most 30 result *rows* per page by
 * default (max 100), far fewer than a season's ~440 rows — so the full season
 * MUST be paginated by offset, merging rows that straddle a page boundary back
 * into their race by round. A single round is small enough to fetch directly.
 */
export async function getRaceResults(
  season: string,
  round?: string
): Promise<RaceResult[]> {
  const archive = getSeasonArchive(season);
  if (archive) {
    const races = await archive.results();
    return round ? races.filter((race) => race.round === round) : races;
  }

  if (round) {
    // 5-min cache so a just-finished race's results appear promptly.
    const data = await fetchJolpica<RaceTable>(`/${season}/${round}/results.json`, 300);
    return data.MRData.RaceTable.Races;
  }

  const LIMIT = 100;
  const byRound = new Map<string, RaceResult>();
  let offset = 0;
  let total = Infinity;

  while (offset < total) {
    const data = await fetchJolpica<RaceTable>(
      `/${season}/results.json?limit=${LIMIT}&offset=${offset}`,
      isRunningSeason(season) ? 300 : 86400
    );
    total = Number.parseInt(data.MRData.total, 10) || 0;
    const races = data.MRData.RaceTable.Races;
    if (races.length === 0) break;

    for (const race of races) {
      const existing = byRound.get(race.round);
      if (existing) {
        existing.Results = [
          ...(existing.Results ?? []),
          ...(race.Results ?? []),
        ];
      } else {
        byRound.set(race.round, { ...race });
      }
    }
    offset += LIMIT;
  }

  return Array.from(byRound.values()).sort(
    (a, b) => Number.parseInt(a.round, 10) - Number.parseInt(b.round, 10)
  );
}

/**
 * Fetch driver standings for a given season.
 * Returns an array of DriverStanding entries.
 * Defaults to 5-minute revalidation so current points update promptly; callers
 * may use a longer lifetime for completed seasons.
 */
export async function getDriverStandings(
  season: string = "current",
  revalidate: number = 300
): Promise<DriverStanding[]> {
  const archive = getSeasonArchive(season);
  if (archive) return archive.driverStandings();

  const data = await fetchJolpica<StandingsTable>(
    `/${season}/driverStandings.json`,
    revalidate
  );
  const lists = data.MRData.StandingsTable.StandingsLists;
  return lists.length > 0 ? (lists[0].DriverStandings ?? []) : [];
}

/**
 * Fetch constructor standings for a given season.
 * Returns an array of ConstructorStanding entries.
 * Defaults to 5-minute revalidation so current points update promptly; callers
 * may use a longer lifetime for completed seasons.
 */
export async function getConstructorStandings(
  season: string = "current",
  revalidate: number = 300
): Promise<ConstructorStanding[]> {
  const archive = getSeasonArchive(season);
  if (archive) return archive.constructorStandings();

  const data = await fetchJolpica<StandingsTable>(
    `/${season}/constructorStandings.json`,
    revalidate
  );
  const lists = data.MRData.StandingsTable.StandingsLists;
  return lists.length > 0 ? (lists[0].ConstructorStandings ?? []) : [];
}

/**
 * Fetch qualifying results for a specific season and round.
 * Returns an array of QualifyingResult entries.
 */
export async function getQualifyingResults(
  season: string,
  round: string
): Promise<QualifyingResult[]> {
  const archive = getSeasonArchive(season);
  if (archive) return (await archive.qualifying()).filter((race) => race.round === round);

  const data = await fetchJolpica<QualifyingTable>(
    `/${season}/${round}/qualifying.json`,
    300
  );
  return data.MRData.RaceTable.Races;
}

/**
 * Fetch all qualifying results for a given season, across all rounds.
 *
 * Jolpica/Ergast caps `limit` at 100 *rows* (one row per driver per session), so
 * a full season (>100 rows) MUST be paginated by offset — otherwise the most
 * recent rounds are silently dropped. A single race's results can also straddle a
 * page boundary, so rows are merged back together by round.
 */
export async function getAllQualifyingResults(
  season: string
): Promise<QualifyingResult[]> {
  const archive = getSeasonArchive(season);
  if (archive) return archive.qualifying();

  const LIMIT = 100;
  const byRound = new Map<string, QualifyingResult>();
  let offset = 0;
  let total = Infinity;

  while (offset < total) {
    const data = await fetchJolpica<QualifyingTable>(
      `/${season}/qualifying.json?limit=${LIMIT}&offset=${offset}`,
      isRunningSeason(season) ? 300 : 86400
    );
    total = Number.parseInt(data.MRData.total, 10) || 0;
    const races = data.MRData.RaceTable.Races;
    if (races.length === 0) break;

    for (const race of races) {
      const existing = byRound.get(race.round);
      if (existing) {
        existing.QualifyingResults = [
          ...(existing.QualifyingResults ?? []),
          ...(race.QualifyingResults ?? []),
        ];
      } else {
        byRound.set(race.round, { ...race });
      }
    }
    offset += LIMIT;
  }

  return Array.from(byRound.values()).sort(
    (a, b) => Number.parseInt(a.round, 10) - Number.parseInt(b.round, 10)
  );
}

/**
 * Fetch sprint race results for a specific season and round.
 * Returns the SprintRace entry (with SprintResults rows) or null when the
 * sprint hasn't run yet / the round has no sprint.
 * 5-min cache so a just-finished sprint's results appear promptly.
 */
export async function getSprintResults(
  season: string,
  round: string
): Promise<SprintRace | null> {
  const archive = getSeasonArchive(season);
  if (archive) return (await archive.sprints()).find((race) => race.round === round) ?? null;

  const data = await fetchJolpica<SprintTable>(
    `/${season}/${round}/sprint.json`,
    300
  );
  const races = data.MRData.RaceTable.Races;
  return races.length > 0 ? races[0] : null;
}

/**
 * Fetch the most recent race result.
 * Revalidates every 5 minutes (300s) to pick up new results promptly.
 * Returns the latest RaceResult or null if no results are available.
 */
export async function getLastRaceResult(): Promise<RaceResult | null> {
  const data = await fetchJolpica<RaceTable>(
    "/current/last/results.json",
    300
  );
  const races = data.MRData.RaceTable.Races;
  return races.length > 0 ? races[0] : null;
}

/** Full-season sprint classifications, paginated by driver row just like races. */
export async function getAllSprintResults(season: string): Promise<SprintRace[]> {
  const archive = getSeasonArchive(season);
  if (archive) return archive.sprints();

  const limit = 100;
  const byRound = new Map<string, SprintRace>();
  let offset = 0;
  let total = Infinity;
  while (offset < total) {
    const data = await fetchJolpica<SprintTable>(
      `/${season}/sprint.json?limit=${limit}&offset=${offset}`,
      isRunningSeason(season) ? 300 : 86400,
    );
    total = Number.parseInt(data.MRData.total, 10) || 0;
    const races = data.MRData.RaceTable.Races;
    if (!races.length) break;
    for (const race of races) {
      const previous = byRound.get(race.round);
      byRound.set(race.round, {
        ...race,
        SprintResults: [...(previous?.SprintResults ?? []), ...(race.SprintResults ?? [])],
      });
    }
    offset += limit;
  }
  return [...byRound.values()].sort((a, b) => Number(a.round) - Number(b.round));
}
