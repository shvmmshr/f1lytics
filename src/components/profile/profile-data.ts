import type { RaceResult, ResultItem } from "@/lib/api/types";
import { profileRaceRound, teamRaceEntries } from "@/lib/analytics/profile-results";
import { getCircuitByRaceDate } from "@/lib/constants/circuits";
import { getDriversByTeam, type Driver } from "@/lib/constants/drivers";
import { getTeams, type Team } from "@/lib/constants/teams";
import { getDriverFromJolpica, jolpicaDriverCode } from "@/lib/driver-map";
import { seasonPath, type Season } from "@/lib/season";

/** Jolpica gives everyone a numeric position, retirements included. positionText says who was classified. */
const UNCLASSIFIED: ReadonlyMap<string, string> = new Map([
  ["R", "Retired"],
  ["W", "Did not start"],
  ["D", "Disqualified"],
  ["E", "Excluded"],
  ["F", "Did not qualify"],
  ["N", "Not classified"],
]);
const NEVER_STARTED: ReadonlySet<string> = new Set(["W", "F"]);

export interface Finish {
  /** Null when the driver was not classified. */
  position: number | null;
  short: string;
  label: string;
}

export function readFinish({ positionText }: Pick<ResultItem, "positionText">): Finish {
  if (/^\d+$/.test(positionText)) {
    return { position: Number(positionText), short: positionText, label: `P${positionText}` };
  }
  return { position: null, short: positionText, label: UNCLASSIFIED.get(positionText) ?? positionText };
}

const sameDriver = (driver: Driver) => (result: ResultItem) => getDriverFromJolpica(result.Driver)?.id === driver.id;

export function racePath(date: string): `/${string}` | null {
  const circuit = getCircuitByRaceDate(date);
  return circuit ? seasonPath(circuit.season, `/races/${circuit.slug}`) : null;
}

export interface DriverRound {
  round: number;
  raceName: string;
  href: `/${string}` | null;
  finish: Finish;
  /** 0 is a pit lane start; null is unknown. */
  grid: number | null;
  points: number;
  constructor: ResultItem["Constructor"];
}

export function driverRounds(races: readonly RaceResult[], driver: Driver): DriverRound[] {
  return races.flatMap((race) => {
    const result = race.Results?.find(sameDriver(driver));
    if (!result) return [];
    const grid = Number.parseInt(result.grid, 10);
    return [{
      round: profileRaceRound(race),
      raceName: race.raceName,
      href: racePath(race.date),
      finish: readFinish(result),
      grid: Number.isNaN(grid) ? null : grid,
      points: Number.parseFloat(result.points) || 0,
      constructor: result.Constructor,
    }];
  });
}

export interface FinishSummary { wins: number; podiums: number; best: number | null; average: number | null }

export function summariseFinishes(finishes: readonly Finish[]): FinishSummary {
  const places = finishes.flatMap(({ position }) => position === null ? [] : [position]);
  return {
    wins: places.filter((place) => place === 1).length,
    podiums: places.filter((place) => place <= 3).length,
    best: places.length ? Math.min(...places) : null,
    average: places.length ? places.reduce((sum, place) => sum + place, 0) / places.length : null,
  };
}

export interface TeamEntrant {
  id: string;
  code: string;
  name: string;
  races: number;
}

export interface TeamRound {
  round: number;
  raceName: string;
  href: `/${string}` | null;
  finishes: ReadonlyMap<string, Finish>;
  points: number;
  total: number;
}

export interface TeamSeason { entrants: TeamEntrant[]; rounds: TeamRound[] }

/** Everyone who raced for the team, read from the classifications: a season line-up can change mid-year. */
export function teamSeason(races: readonly RaceResult[], team: Team, lineup: readonly Driver[]): TeamSeason {
  const codes = new Set(lineup.map((driver) => driver.abbreviation));
  const entrants = new Map<string, TeamEntrant>();
  const rounds = races.flatMap((race) => {
    const entries = teamRaceEntries(race.Results ?? [], team.id, codes);
    if (entries.length === 0) return [];
    const finishes = new Map<string, Finish>();
    for (const entry of entries) {
      const known = getDriverFromJolpica(entry.Driver);
      const id = known?.id ?? entry.Driver.driverId;
      finishes.set(id, readFinish(entry));
      entrants.set(id, {
        id,
        code: jolpicaDriverCode(entry.Driver),
        name: known?.lastName ?? entry.Driver.familyName,
        races: (entrants.get(id)?.races ?? 0) + 1,
      });
    }
    return [{
      round: profileRaceRound(race),
      raceName: race.raceName,
      href: racePath(race.date),
      finishes,
      points: entries.reduce((sum, entry) => sum + (Number.parseFloat(entry.points) || 0), 0),
    }];
  }).sort((a, b) => a.round - b.round);

  let total = 0;
  return {
    entrants: [...entrants.values()].sort((a, b) => b.races - a.races),
    rounds: rounds.map((round) => ({ ...round, total: (total += round.points) })),
  };
}

export interface HeadToHeadRecord {
  races: number;
  finishedAhead: readonly [number, number];
  startedAhead: readonly [number, number];
}

/** Only races both drivers started for this team count. Two retirements settle nothing. */
export function headToHead(races: readonly RaceResult[], team: Pick<Team, "id">, a: Driver, b: Driver): HeadToHeadRecord {
  const finished: [number, number] = [0, 0];
  const started: [number, number] = [0, 0];
  let shared = 0;
  for (const race of races) {
    const entries = teamRaceEntries(race.Results ?? [], team.id);
    const first = entries.find(sameDriver(a));
    const second = entries.find(sameDriver(b));
    if (!first || !second || NEVER_STARTED.has(first.positionText) || NEVER_STARTED.has(second.positionText)) continue;
    shared += 1;
    if (readFinish(first).position !== null || readFinish(second).position !== null) {
      finished[Number(first.position) < Number(second.position) ? 0 : 1] += 1;
    }
    // Grid 0 is the pit lane, behind everyone on the grid.
    const [gridA, gridB] = [first, second].map(({ grid }) => Number(grid) || Number.POSITIVE_INFINITY);
    if (gridA !== gridB) started[gridA < gridB ? 0 : 1] += 1;
  }
  return { races: shared, finishedAhead: finished, startedAhead: started };
}

/** The season's drivers for a team, those who raced most for it first. */
export function teamLineup(team: Pick<Team, "id">, season: Season, races: readonly RaceResult[] = []): Driver[] {
  const starts = (driver: Driver) =>
    races.filter((race) => teamRaceEntries(race.Results ?? [], team.id).some(sameDriver(driver))).length;
  return getDriversByTeam(team.id, season)
    .map((driver) => ({ driver, races: starts(driver) }))
    .sort((a, b) => b.races - a.races)
    .map(({ driver }) => driver);
}

/** Whoever shared the team with this driver most often. A pairing that has not raced yet still counts. */
export function mainTeammate(driver: Driver, season: Season, races: readonly RaceResult[]): Driver | undefined {
  return getDriversByTeam(driver.teamId, season)
    .filter((candidate) => candidate.id !== driver.id)
    .map((candidate) => ({ candidate, shared: headToHead(races, { id: driver.teamId }, driver, candidate).races }))
    .sort((a, b) => b.shared - a.shared)[0]?.candidate;
}

/** A team's page in the season being read, or in the season its numbers come from if it has since left. */
export function teamProfilePath(teamId: string, season: Season, shown: Season): `/${string}` | null {
  const home = getTeams(season)[teamId] ? season : shown;
  const team = getTeams(home)[teamId];
  return team ? seasonPath(home, `/teams/${team.slug}`) : null;
}
