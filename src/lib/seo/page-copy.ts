import { getRoundCount, type Circuit } from "@/lib/constants/circuits";
import { getDrivers, type Driver } from "@/lib/constants/drivers";
import { getTeams, type Team } from "@/lib/constants/teams";
import { ARCHIVE_SEASON, type Season } from "@/lib/season";
import type { RaceSeoState } from "./metadata";

/**
 * Search titles and descriptions for every page that exists once per season.
 * Kept together so the two seasons never share a sentence and lengths are tested:
 * titles fit about 60 characters with the site name, descriptions 120 to 160.
 */
export interface PageCopy { title: string; description: string }
export type SeasonSection = "standings" | "calendar" | "drivers" | "teams" | "circuits" | "races";

const isArchive = (season: Season) => season === ARCHIVE_SEASON;
const fullName = (driver: Driver) => `${driver.firstName} ${driver.lastName}`;

export function sectionCopy(section: SeasonSection, season: Season): PageCopy {
  const races = getRoundCount(season);
  const drivers = getDrivers(season).length;
  const teams = Object.keys(getTeams(season)).length;
  const copy: Record<SeasonSection, { current: PageCopy; archive: PageCopy }> = {
    standings: {
      current: { title: `${season} F1 standings`, description: `${season} Formula 1 standings for drivers and constructors, with points, wins, podiums and gaps to the leader, updated after every sprint and Grand Prix.` },
      archive: { title: `${season} F1 final standings`, description: `The final ${season} Formula 1 standings for drivers and constructors: who won each title, with points, wins and podiums for every driver and team.` },
    },
    calendar: {
      current: { title: `${season} F1 calendar and start times`, description: `All ${races} races on the ${season} Formula 1 calendar, with dates, sprint weekends and the start time of every session shown in your own time zone.` },
      archive: { title: `${season} F1 calendar and race winners`, description: `The ${season} Formula 1 calendar as it was raced: all ${races} Grands Prix in order, with dates, sprint weekends, winners and the rounds that were cancelled.` },
    },
    drivers: {
      current: { title: `${season} F1 drivers and line-ups`, description: `All ${drivers} drivers on the ${season} Formula 1 grid, team by team, with car numbers, points, wins and a full profile and career record for each one.` },
      archive: { title: `${season} F1 drivers and final points`, description: `Every driver of the ${season} Formula 1 season with their team, car number, final championship position, points and wins, plus a full profile for each.` },
    },
    teams: {
      current: { title: `${season} F1 teams and drivers`, description: `All ${teams} teams in the ${season} Formula 1 season, with their drivers, engines, constructors' points and wins, and a full profile and history for each.` },
      archive: { title: `${season} F1 teams and final points`, description: `The ${teams} teams of the ${season} Formula 1 season with their drivers, engines, final constructors' championship positions, points and race wins.` },
    },
    circuits: {
      current: { title: `${season} F1 circuits and track guides`, description: `Guides to all ${races} circuits on the ${season} Formula 1 calendar, with track maps, lap length, corners, lap records and the date of each race weekend.` },
      archive: { title: `${season} F1 circuits and track maps`, description: `The circuits of the ${season} Formula 1 season, with track maps, lap lengths, corner counts, lap records and a link to the result of each Grand Prix.` },
    },
    races: {
      current: { title: `${season} F1 race results and schedule`, description: `Every Grand Prix of the ${season} Formula 1 season, round by round: dates, sprint weekends, winners, full results, starting grids and race analysis.` },
      archive: { title: `${season} F1 race results and winners`, description: `Results of all ${races} Grands Prix in the ${season} Formula 1 season, with every winner and podium, plus grids, lap charts and tyre strategy for each race.` },
    },
  };
  return copy[section][isArchive(season) ? "archive" : "current"];
}

export function driverCopy(driver: Driver, team: Team, season: Season): PageCopy {
  const name = fullName(driver);
  return isArchive(season)
    ? { title: `${name}: ${season} F1 results`, description: `${name}'s ${season} Formula 1 season with ${team.name}: final points, wins, podiums, every race result and how the team-mates compared.` }
    : { title: `${name}: ${season} F1 stats`, description: `${name} drives car ${driver.number} for ${team.name} in the ${season} Formula 1 season. See points, wins, podiums, recent form and full career history.` };
}

export function teamCopy(team: Team, drivers: readonly Driver[], season: Season): PageCopy {
  const pair = drivers.map(fullName).join(" and ");
  return isArchive(season)
    ? { title: `${team.name}: ${season} F1 season results`, description: `${team.name} in the ${season} Formula 1 season with ${pair}: final constructors' position, points, wins and every race result.` }
    : { title: `${team.name}: ${season} F1 team and drivers`, description: `${team.name} race in the ${season} Formula 1 season with ${pair}. See points, wins, results, team facts and history.` };
}

export function circuitCopy(circuit: Circuit): PageCopy {
  const { name, season, fullName: race } = circuit;
  const facts = `${circuit.length.toFixed(3)} km and ${circuit.turns} corners`;
  return isArchive(season)
    ? { title: `${name}: ${season} F1 track`, description: `${name}, home of the ${season} ${race}: ${facts}. Track map, key sections, lap record and race details.` }
    : { title: `${name}: ${season} F1 guide`, description: `${name}, host of the ${season} ${race}: ${facts}. Track map, key sections, lap record and weekend times.` };
}

export function raceCopy(circuit: Circuit, state: RaceSeoState): PageCopy {
  const race = `${circuit.season} ${circuit.fullName}`;
  const copy: Record<RaceSeoState, PageCopy> = {
    upcoming: { title: `${race}: date and time`, description: `When is the ${race}? Session times in your time zone, a circuit guide and a countdown to lights out at ${circuit.name}.` },
    weekend: { title: `${race}: grid and times`, description: `Follow the ${race} weekend: the starting grid, session times in your time zone and live timing from ${circuit.name}.` },
    completed: { title: `${race}: results`, description: `Full results of the ${race} at ${circuit.name}: podium, starting grid, lap chart, tyre strategy and race analysis.` },
    cancelled: { title: `${race}: cancelled`, description: `The ${race} at ${circuit.name} was cancelled and does not count as a round. See the circuit guide and the rest of the season.` },
  };
  return copy[state];
}
