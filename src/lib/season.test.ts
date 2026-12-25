import { describe, expect, it } from "vitest";
import { getDriverStandings, getConstructorStandings, getRaceResults } from "@/lib/api/jolpica";
import { isSeason, seasonOf, seasonPath } from "./season";
import { firstPointsAtMs, getStatsSeason } from "./season-state";

describe("seasons", () => {
  it("reads the season from a race date and rejects years the site does not hold", () => {
    expect(seasonOf("2026-12-06")).toBe(2026);
    expect(seasonOf("2027-03-14")).toBe(2027);
    expect(seasonOf("2025-03-16")).toBeUndefined();
    expect(isSeason(2028)).toBe(false);
  });

  it("keeps the current season on plain URLs and the archive under its year", () => {
    expect(seasonPath(2027, "/races/monaco-gp")).toBe("/races/monaco-gp");
    expect(seasonPath(2026, "/races/monaco-gp")).toBe("/2026/races/monaco-gp");
  });

  it("shows 2026 numbers until the Bahrain sprint has ended, then 2027", () => {
    const flip = firstPointsAtMs(2027);
    expect(new Date(flip).toISOString().slice(0, 10)).toBe("2027-03-13");
    expect(getStatsSeason(2027, flip - 1)).toBe(2026);
    expect(getStatsSeason(2027, flip)).toBe(2027);
    expect(getStatsSeason(2026, flip)).toBe(2026);
  });
});

describe("the 2026 archive", () => {
  it("answers without a network call and agrees with the final tables", async () => {
    const [drivers, teams, races] = await Promise.all([getDriverStandings("2026"), getConstructorStandings("2026"), getRaceResults("2026")]);
    expect(races).toHaveLength(23);
    expect(drivers[0]).toMatchObject({ points: "442", wins: "10", Driver: { familyName: "Antonelli" } });
    expect(teams[0]).toMatchObject({ points: "736", Constructor: { name: "Mercedes" } });
    const wins = races.filter((race) => race.Results?.[0]?.Driver.familyName === "Antonelli").length;
    expect(wins).toBe(10);
  });
});
