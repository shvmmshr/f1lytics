import { describe, expect, it } from "vitest";
import results from "@/lib/data/archive/2026/results.json";
import type { RaceResult } from "@/lib/api/types";
import { DRIVERS, getDrivers } from "@/lib/constants/drivers";
import { getTeams, TEAMS } from "@/lib/constants/teams";
import { driverRounds, headToHead, mainTeammate, readFinish, summariseFinishes, teamLineup, teamProfilePath, teamSeason } from "./profile-data";
import { contrast, teamPaint } from "./team-paint";

const races: RaceResult[] = results;

describe("finishes", () => {
  it("counts lapped cars as classified and retirements as not", () => {
    expect(readFinish({ positionText: "17" })).toEqual({ position: 17, short: "17", label: "P17" });
    expect(readFinish({ positionText: "R" })).toEqual({ position: null, short: "R", label: "Retired" });
    expect(readFinish({ positionText: "W" }).label).toBe("Did not start");
  });
  it("has no best or average finish without a classified result", () => {
    expect(summariseFinishes([readFinish({ positionText: "R" })])).toEqual({ wins: 0, podiums: 0, best: null, average: null });
  });
  it("reads a champion's season", () => {
    const rounds = driverRounds(races, DRIVERS.antonelli);
    expect(rounds).toHaveLength(23);
    expect(summariseFinishes(rounds.map((round) => round.finish)).wins).toBe(10);
    expect(rounds[0].href).toBe("/2026/races/australian-gp");
  });
});

describe("a line-up that changed during the season", () => {
  it("includes Ocon in Haas 2026 but not 2027", () => {
    expect(teamLineup(TEAMS.haas, 2026, races).map((driver) => driver.id)).toEqual(["bearman", "ocon", "camara"]);
    expect(teamLineup(TEAMS.haas, 2027, races).map((driver) => driver.id)).toEqual(["bearman", "camara"]);
  });
  it("gives every Haas entrant a results column, the reserve included", () => {
    const season = teamSeason(races, getTeams(2026).haas, teamLineup(TEAMS.haas, 2026));
    expect(season.entrants.map(({ id, races: count }) => [id, count])).toEqual([["bearman", 23], ["ocon", 18], ["camara", 4], ["ryo_hirakawa", 1]]);
    expect(season.rounds.every((round) => round.finishes.size === 2)).toBe(true);
  });
  it("pairs each driver with the team mate they actually raced alongside", () => {
    expect(mainTeammate(DRIVERS.ocon, 2026, races)?.id).toBe("bearman");
    expect(mainTeammate(DRIVERS.bearman, 2026, races)?.id).toBe("ocon");
    expect(mainTeammate(DRIVERS.bearman, 2027, races)?.id).toBe("camara");
    expect(mainTeammate(DRIVERS.verstappen, 2027, [])?.id).toBe("hadjar");
  });
});

describe("head to head", () => {
  it("counts only races both started for the team, and mirrors when swapped", () => {
    const record = headToHead(races, TEAMS.red_bull, DRIVERS.verstappen, DRIVERS.hadjar);
    const mirrored = headToHead(races, TEAMS.red_bull, DRIVERS.hadjar, DRIVERS.verstappen);
    expect(record.races).toBeGreaterThan(0);
    expect(record.races).toBeLessThanOrEqual(20);
    expect(record.finishedAhead[0] + record.finishedAhead[1]).toBeLessThanOrEqual(record.races);
    expect(mirrored.finishedAhead).toEqual([record.finishedAhead[1], record.finishedAhead[0]]);
    expect(mirrored.startedAhead).toEqual([record.startedAhead[1], record.startedAhead[0]]);
  });
  it("is empty for drivers who never shared the team", () => {
    expect(headToHead(races, TEAMS.haas, DRIVERS.ocon, DRIVERS.camara).races).toBe(0);
  });
});

describe("team links and paint", () => {
  it("links a team in the season being read", () => {
    expect(teamProfilePath("haas", 2027, 2026)).toBe("/teams/haas");
    expect(teamProfilePath("haas", 2026, 2026)).toBe("/2026/teams/haas");
    expect(teamProfilePath("lotus", 2027, 2026)).toBeNull();
  });
  it("keeps text on every team colour at AA contrast", () => {
    for (const team of Object.values(TEAMS)) {
      expect(contrast(team.color, teamPaint(team.color)["--ink"]), team.name).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("covers every entrant", () => {
    for (const driver of getDrivers(2026)) expect(driverRounds(races, driver).length, driver.id).toBeGreaterThan(0);
  });
});
