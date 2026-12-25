import { describe, expect, it } from "vitest";
import { getEntrants, parseSelection } from "./entrants";

describe("comparison entrants", () => {
  it("compares 2026 numbers with the 2026 grid: its car numbers, team names and departed drivers", () => {
    const entrants = getEntrants(2026);
    const { drivers } = parseSelection(new URLSearchParams("driverA=norris&driverB=ocon"), entrants);
    expect(drivers.map((d) => [d.id, d.number])).toEqual([["norris", 1], ["ocon", expect.any(Number)]]);
    const haas = entrants.teamOf(drivers[1]);
    expect(entrants.driversOf(haas).map((d) => d.id).sort()).toEqual(["bearman", "camara", "ocon"]);
    expect(entrants.teams.find((t) => t.id === "alpine")?.fullName).not.toBe(getEntrants(2027).teams.find((t) => t.id === "alpine")?.fullName);
  });

  it("drops a driver who is not in the season", () => {
    const { selection } = parseSelection(new URLSearchParams("driverA=ocon&driverB=ocon"), getEntrants(2027));
    expect(selection.driverA).not.toBe("ocon");
    expect(selection.driverB).not.toBe("ocon");
  });

  it("turns malformed links into two different entrants", () => {
    const { selection } = parseSelection(new URLSearchParams("mode=invalid&driverA=x&driverB=x&teamA=x&teamB=x"), getEntrants(2027));
    expect(selection.mode).toBe("drivers");
    expect(selection.driverA).not.toBe(selection.driverB);
    expect(selection.teamA).not.toBe(selection.teamB);
  });
});
