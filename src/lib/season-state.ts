import { getCircuits, type Circuit } from "@/lib/constants/circuits";
import { getWeekendSchedule, SESSION_DURATIONS_MS } from "@/lib/constants/sessions";
import { ARCHIVE_SEASON, CURRENT_SEASON, type Season } from "@/lib/season";

export function getSeasonOpener(season: Season): Circuit {
  const opener = getCircuits(season).find((circuit) => !circuit.cancelled);
  if (!opener) throw new Error(`The ${season} calendar has no active race`);
  return opener;
}

/** When the first points of a season can exist: its first sprint or race has ended. */
export function firstPointsAtMs(season: Season): number {
  const opener = getSeasonOpener(season);
  const schedule = getWeekendSchedule(opener.raceDate);
  if (!schedule) throw new Error(`No timetable for ${opener.slug} ${season}`);
  return schedule.sprint
    ? Date.parse(schedule.sprint) + SESSION_DURATIONS_MS.sprint
    : Date.parse(schedule.race) + SESSION_DURATIONS_MS.race;
}

/**
 * The season whose numbers a page should show. Before anyone can have scored,
 * the current season has nothing to report, so pages show the last finished
 * season and say so. Never use this to pick calendars, line-ups or links.
 */
export function getStatsSeason(season: Season, nowMs: number): Season {
  return season === CURRENT_SEASON && nowMs < firstPointsAtMs(season) ? ARCHIVE_SEASON : season;
}
