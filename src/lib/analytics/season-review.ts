import { getAllSprintResults, getConstructorStandings, getDriverStandings, getRaceResults } from "@/lib/api/jolpica";
import { buildPointsProgression } from "@/lib/analytics/points";
import { getCircuitByRaceDate, getRoundNumber } from "@/lib/constants/circuits";
import { getTeams } from "@/lib/constants/teams";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriverFromJolpica, jolpicaDriverCode } from "@/lib/driver-map";
import type { Season } from "@/lib/season";

const UNKNOWN_TEAM = "#84848F";

export interface SeasonReview {
  drivers: { id: string; slug?: string; firstName: string; lastName: string; points: number; wins: number; podiums: number; teamName: string; color: string; progression: number[] }[];
  constructors: { id: string; slug?: string; name: string; points: number; wins: number; color: string }[];
  rounds: { round: number; slug: string; name: string; city: string; raceDate: string; winner: string; winnerCode: string; winnerColor: string }[];
}

/** A finished season in one object. Throws if a table is missing: an archive has no excuse to be partial. */
export async function buildSeasonReview(season: Season): Promise<SeasonReview> {
  const year = String(season);
  const [drivers, constructors, races, sprints] = await Promise.all([
    getDriverStandings(year), getConstructorStandings(year), getRaceResults(year), getAllSprintResults(year),
  ]);
  if (drivers.length < 2 || constructors.length === 0 || races.length === 0) throw new Error(`The ${season} archive is incomplete`);
  const teams = getTeams(season);
  const teamFor = (constructor: { constructorId: string; name: string } | undefined) => {
    const id = constructor && mapConstructorToTeamId(constructor.constructorId, constructor.name);
    return id ? teams[id] : undefined;
  };
  const progression = buildPointsProgression(races, sprints).drivers;

  return {
    drivers: drivers.map((row) => {
      const known = getDriverFromJolpica(row.Driver);
      const team = teamFor(row.Constructors.at(-1));
      const entries = new Map((progression[jolpicaDriverCode(row.Driver)] ?? []).map((entry) => [entry.round, entry.cumulativePoints]));
      let total = 0;
      return {
        id: row.Driver.driverId,
        slug: known?.slug,
        firstName: known?.firstName ?? row.Driver.givenName,
        lastName: known?.lastName ?? row.Driver.familyName,
        points: Number(row.points),
        wins: Number(row.wins),
        podiums: races.filter((race) => race.Results?.some((result) => result.Driver.driverId === row.Driver.driverId && Number(result.position) <= 3)).length,
        teamName: team?.name ?? row.Constructors.at(-1)?.name ?? "",
        color: team?.color ?? UNKNOWN_TEAM,
        progression: races.map((_, index) => (total = entries.get(index + 1) ?? total)),
      };
    }),
    constructors: constructors.map((row) => {
      const team = teamFor(row.Constructor);
      return { id: row.Constructor.constructorId, slug: team?.slug, name: team?.name ?? row.Constructor.name, points: Number(row.points), wins: Number(row.wins), color: team?.color ?? UNKNOWN_TEAM };
    }),
    rounds: races.flatMap((race) => {
      const circuit = getCircuitByRaceDate(race.date);
      const winner = race.Results?.find((result) => result.position === "1");
      const round = circuit && getRoundNumber(circuit);
      if (!circuit || !winner || !round) return [];
      return [{
        round,
        slug: circuit.slug,
        name: circuit.fullName,
        city: circuit.city,
        raceDate: circuit.raceDate,
        winner: `${winner.Driver.givenName} ${winner.Driver.familyName}`,
        winnerCode: jolpicaDriverCode(winner.Driver),
        winnerColor: teamFor(winner.Constructor)?.color ?? UNKNOWN_TEAM,
      }];
    }),
  };
}
