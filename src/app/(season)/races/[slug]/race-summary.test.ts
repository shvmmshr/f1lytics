import { describe, expect, it } from "vitest";
import type { ResultItem } from "@/lib/api/types";
import archive from "@/lib/data/archive/2026/results.json";
import { placeLabel, placesGained, pointsLabel, summariseRace, timeLabel } from "./race-summary";

const [opener] = archive;
const base: ResultItem = opener.Results[0];
const row = (overrides: Partial<ResultItem>): ResultItem => ({ ...base, Time: undefined, FastestLap: undefined, ...overrides });

describe("race results", () => {
  it("does not give a retired or excluded car a finishing place", () => {
    expect(placeLabel(row({ position: "18", positionText: "R" }))).toBe("Ret");
    expect(placeLabel(row({ position: "20", positionText: "W" }))).toBe("DNS");
    expect(placeLabel(row({ position: "17", positionText: "17", status: "Retired" }))).toBe("17");
  });

  it("shows laps down for lapped finishers and the status for retirements", () => {
    const time = { millis: "4991394", time: "+4.593" };
    expect(timeLabel(row({ status: "Lapped", laps: "57", Time: time }), 58)).toBe("+1 lap");
    expect(timeLabel(row({ status: "Finished", laps: "58", Time: time }), 58)).toBe("+4.593");
    expect(timeLabel(row({ status: "Lapped", positionText: "R", laps: "43" }), 58)).toBe("Not classified");
    expect(timeLabel(row({ status: "Lapped", laps: "56" }), 58)).toBe("+2 laps");
    expect(timeLabel(row({ status: "Retired", laps: "11" }), 58)).toBe("Retired");
  });

  it("counts places gained only for finishers who started on the grid", () => {
    expect(placesGained(row({ grid: "15", position: "11", status: "Lapped" }))).toBe(4);
    expect(placesGained(row({ grid: "0", position: "11" }))).toBeUndefined();
    expect(placesGained(row({ grid: "22", position: "17", positionText: "R", status: "Lapped" }))).toBeUndefined();
    expect(placesGained(row({ grid: "20", position: "16", status: "Retired" }))).toBeUndefined();
  });

  it("keeps half points", () => expect([pointsLabel("25"), pointsLabel("12.5"), pointsLabel("0")]).toEqual(["25", "12.5", "0"]));

  it("summarises every archived race and copes with none", () => {
    for (const race of archive) {
      const { podium, margin, fastest } = summariseRace(race.Results);
      expect(podium.map((r) => r.position), race.raceName).toEqual(["1", "2", "3"]);
      expect(fastest, race.raceName).toBeDefined();
      expect(margin === undefined || Number(margin) > 0).toBe(true);
    }
    expect(summariseRace([])).toEqual({ podium: [], margin: undefined, fastest: undefined, climbers: null });
  });
});
