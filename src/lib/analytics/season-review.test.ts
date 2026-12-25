import { describe, expect, it } from "vitest";
import { buildSeasonReview } from "./season-review";

describe("the 2026 season review", () => {
  it("adds up: each driver's last cumulative total is their final points", async () => {
    const review = await buildSeasonReview(2026);
    for (const driver of review.drivers) expect(driver.progression.at(-1), driver.lastName).toBe(driver.points);
  });

  it("counts wins the same way in the race list and the table", async () => {
    const review = await buildSeasonReview(2026);
    expect(review.rounds).toHaveLength(23);
    expect(review.rounds.map((round) => round.round)).toEqual(review.rounds.map((_, i) => i + 1));
    expect(review.drivers.reduce((sum, driver) => sum + driver.wins, 0)).toBe(23);
    expect(review.rounds.filter((round) => round.winnerCode === "ANT")).toHaveLength(review.drivers[0].wins);
  });

  it("refuses a season with nothing in it", async () => {
    const { vi } = await import("vitest");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ MRData: { StandingsTable: { StandingsLists: [] }, RaceTable: { Races: [] }, total: "0" } }))));
    await expect(buildSeasonReview(2027)).rejects.toThrow(/incomplete/);
    vi.unstubAllGlobals();
  });
});
