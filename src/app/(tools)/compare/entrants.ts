import { getDrivers, getDriversByTeam, getTeams, type Driver, type Team } from "@/lib/constants";
import type { Season } from "@/lib/season";

export interface ComparisonSelection { mode: "drivers" | "teams"; driverA: string; driverB: string; teamA: string; teamB: string }

export interface Entrants {
  drivers: readonly Driver[];
  teams: readonly Team[];
  teamOf(driver: Driver): Team;
  driversOf(team: Team): readonly Driver[];
}

/** Everyone the shown season's numbers belong to, with the car numbers and team names of that season. */
export function getEntrants(season: Season): Entrants {
  const teams = getTeams(season);
  return {
    drivers: getDrivers(season),
    teams: Object.values(teams),
    teamOf: (driver) => teams[driver.teamId],
    driversOf: (team) => getDriversByTeam(team.id, season),
  };
}

function pickPair<T extends { id: string }>(list: readonly T[], a: string | null, b: string | null): [T, T] {
  const first = list.find((item) => item.id === a) ?? list[0];
  const others = list.filter((item) => item.id !== first.id);
  return [first, others.find((item) => item.id === b) ?? others[0]];
}

/** Share links are untrusted input. Resolve only entrants of the season being compared. */
export function parseSelection(params: Pick<URLSearchParams, "get">, entrants: Entrants) {
  const drivers = pickPair(entrants.drivers, params.get("driverA"), params.get("driverB"));
  const teams = pickPair(entrants.teams, params.get("teamA"), params.get("teamB"));
  const selection: ComparisonSelection = {
    mode: params.get("mode") === "teams" ? "teams" : "drivers",
    driverA: drivers[0].id, driverB: drivers[1].id, teamA: teams[0].id, teamB: teams[1].id,
  };
  return { selection, drivers, teams };
}
