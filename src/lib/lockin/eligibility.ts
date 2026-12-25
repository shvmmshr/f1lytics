import { getDrivers } from "@/lib/constants/drivers";
import { seasonOf } from "@/lib/season";

// Câmara's confirmed Haas race dates (São Paulo, Qatar, Abu Dhabi).
const CAMARA_RACE_DATES: ReadonlySet<string> = new Set(["2026-11-08", "2026-11-29", "2026-12-06"]);

/** Entries are keyed by race date, never by the upstream round number.
 * A date outside the seasons the site holds has no entry list, so nobody is eligible.
 * From 2027 the season's entry list is the eligible list until a team changes it.
 * The rules below are the dated Haas changes of 2026.
 * Haas: https://www.haasf1team.com/news/team-statement-driver-update-0
 * Câmara was first confirmed for São Paulo; on 22 November Haas confirmed him
 * for the final two rounds, Qatar and Abu Dhabi:
 * https://www.formula1.com/en/latest/article/haas-confirm-camara-will-drive-for-the-team-in-final-races-of-2026.2wYY9ymhyqr7rXcuK6S7bj
 * Ocon will not return in 2026.
 * Mexico's Hirakawa classification remains a dated manifest substitution.
 * Keep identity/history in DRIVERS independent from selectable entries.
 */
export function getEligibleDriverIds(raceDate: string): Set<string> {
  const season = seasonOf(raceDate);
  if (!season) return new Set();
  return new Set(getDrivers(season).filter((driver) => {
    if (season !== 2026) return true;
    if (driver.id === "camara") return CAMARA_RACE_DATES.has(raceDate);
    if (driver.id === "ocon") return raceDate < "2026-11-01";
    return true;
  }).map((driver) => driver.id));
}

/** Clears only the editable copy; never rewrites persisted or historical picks. */
export function clearIneligibleSelections<T extends Record<string, unknown>>(
  draft: T,
  slots: readonly (keyof T)[],
  eligibleIds: ReadonlySet<string>,
): T {
  const next = { ...draft };
  for (const slot of slots) {
    if (typeof next[slot] === "string" && !eligibleIds.has(next[slot] as string)) {
      next[slot] = null as T[keyof T];
    }
  }
  return next;
}
