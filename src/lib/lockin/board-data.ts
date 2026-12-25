import { getDrivers } from "@/lib/constants/drivers";
import { getTeams } from "@/lib/constants/teams";
import { SEASONS, seasonOf, type Season } from "@/lib/season";
import { getEligibleDriverIds } from "./eligibility";

/** Serializable driver plate for the pick board and cards. */
export interface BoardDriver {
  id: string;
  code: string;
  number: number;
  firstName: string;
  lastName: string;
  teamId: string;
  teamName: string;
  color: string;
  image: string;
}

const cached = new Map<Season, BoardDriver[]>();

/** A season's drivers in constructor order, teammates adjacent, with that season's numbers and team names. */
function getSeasonBoardDrivers(season: Season): BoardDriver[] {
  const known = cached.get(season);
  if (known) return known;
  const teams = getTeams(season);
  const teamOrder = new Map(Object.keys(teams).map((id, i) => [id, i]));
  const board = [...getDrivers(season)]
    .sort((a, b) => (teamOrder.get(a.teamId) ?? 99) - (teamOrder.get(b.teamId) ?? 99) || a.number - b.number)
    .map((d) => ({
      id: d.id,
      code: d.abbreviation,
      number: d.number,
      firstName: d.firstName,
      lastName: d.lastName,
      teamId: d.teamId,
      teamName: teams[d.teamId]?.name ?? d.teamId,
      color: teams[d.teamId]?.color ?? "#84848F",
      image: d.image,
    }));
  cached.set(season, board);
  return board;
}

/** Only confirmed entries for this round are offered as new picks. */
export function getBoardDrivers(raceDate: string): BoardDriver[] {
  const season = seasonOf(raceDate);
  if (!season) return [];
  const eligibleIds = getEligibleDriverIds(raceDate);
  return getSeasonBoardDrivers(season).filter((driver) => eligibleIds.has(driver.id));
}

/** The driver as they were in `season`; without one, or if they did not race then, in the latest season they did. */
export function driverById(id: string | null | undefined, season?: Season): BoardDriver | null {
  if (!id) return null;
  for (const candidate of season ? [season, ...SEASONS] : SEASONS) {
    const driver = getSeasonBoardDrivers(candidate).find((d) => d.id === id);
    if (driver) return driver;
  }
  return null;
}

/** "code:XXX" results (unknown driver) render as their code. */
export function labelForDriverId(id: string | null | undefined): string {
  if (!id) return "";
  const d = driverById(id);
  if (d) return d.code;
  return id.startsWith("code:") ? id.slice(5) : id.toUpperCase();
}
