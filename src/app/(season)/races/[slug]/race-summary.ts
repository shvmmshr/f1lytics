import type { ResultItem } from "@/lib/api/types";

/** What each published classification code means when there is no finishing position. */
const UNCLASSIFIED: Record<string, string> = { R: "Ret", D: "DSQ", E: "Excl", W: "DNS", F: "DNQ", N: "NC" };

export function placeLabel(result: Pick<ResultItem, "position" | "positionText">): string {
  return UNCLASSIFIED[result.positionText] ?? result.position;
}

/** Took the flag, on the lead lap or not. A retirement can hold a numeric position, and an unclassified car can be marked "Lapped". */
function finished(result: ResultItem): boolean {
  if (result.positionText in UNCLASSIFIED) return false;
  return result.status === "Finished" || result.status === "Lapped" || /^\+\d+ Laps?$/.test(result.status);
}

/**
 * The winner's race time, a gap, laps down, or why the car stopped. The feed also gives lapped
 * cars a time, but it ignores the missing laps, so it is only shown for cars on the lead lap.
 */
export function timeLabel(result: ResultItem, winnerLaps: number): string {
  const down = winnerLaps - Number(result.laps);
  if (finished(result) && down === 0 && result.Time?.time) return result.Time.time;
  if (finished(result) && down > 0) return `+${down} ${down === 1 ? "lap" : "laps"}`;
  return result.status === "Lapped" ? "Not classified" : result.status;
}

/** Whole numbers, except the rare half-point race. */
export function pointsLabel(points: string): string {
  const value = Number.parseFloat(points);
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Places gained since the start; undefined for a pit-lane start, an unknown slot or a car that did not finish. */
export function placesGained(result: ResultItem): number | undefined {
  const grid = Number.parseInt(result.grid, 10);
  return grid > 0 && finished(result) ? grid - Number.parseInt(result.position, 10) : undefined;
}

export interface RaceSummary {
  podium: ResultItem[];
  /** Seconds, only when second place finished with a plain gap. */
  margin?: string;
  fastest?: { result: ResultItem; time: string; lap: string };
  climbers: { names: string[]; gained: number } | null;
}

/** Only what the classification says. `results` are in finishing order. */
export function summariseRace(results: readonly ResultItem[]): RaceSummary {
  const fastest = results.find((r) => r.FastestLap?.rank === "1" && r.FastestLap.Time.time);
  const gained = Math.max(0, ...results.map((r) => placesGained(r) ?? 0));
  return {
    podium: results.slice(0, 3),
    margin: results[1]?.Time?.time.match(/^\+(\d+\.\d+)s?$/)?.[1],
    fastest: fastest?.FastestLap && { result: fastest, time: fastest.FastestLap.Time.time, lap: fastest.FastestLap.lap },
    climbers: gained > 0 ? { gained, names: results.filter((r) => placesGained(r) === gained).map((r) => r.Driver.familyName) } : null,
  };
}
