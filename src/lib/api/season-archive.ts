import type { ConstructorStanding, DriverStanding, QualifyingResult, RaceResult, SprintRace } from "./types";

/**
 * Seasons that finished and were frozen into the repository by
 * scripts/bake-season.mjs. Classifications, qualifying, sprints and standings
 * for these seasons never call Jolpica. Lap times, tyre stints and race control
 * are not frozen: archived race pages still read those from OpenF1, cached for a
 * day, and show the page without them when it is unavailable. Each file loads
 * on first use, so current-season routes do not carry it.
 */
export interface SeasonArchive {
  results(): Promise<RaceResult[]>;
  qualifying(): Promise<QualifyingResult[]>;
  sprints(): Promise<SprintRace[]>;
  driverStandings(): Promise<DriverStanding[]>;
  constructorStandings(): Promise<ConstructorStanding[]>;
}

const ARCHIVES: Record<string, SeasonArchive> = {
  "2026": {
    results: async () => (await import("@/lib/data/archive/2026/results.json")).default,
    qualifying: async () => (await import("@/lib/data/archive/2026/qualifying.json")).default,
    sprints: async () => (await import("@/lib/data/archive/2026/sprints.json")).default,
    driverStandings: async () => (await import("@/lib/data/archive/2026/driver-standings.json")).default,
    constructorStandings: async () => (await import("@/lib/data/archive/2026/constructor-standings.json")).default,
  },
};

export function getSeasonArchive(season: string): SeasonArchive | undefined {
  return ARCHIVES[season];
}
