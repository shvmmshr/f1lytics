import type { TourStop } from "@/components/home/season-tour";
import { getCircuitFacts } from "@/lib/circuits/facts";
import { getCircuits, getRoundNumber, type Circuit } from "@/lib/constants/circuits";
import { ARCHIVE_SEASON, CURRENT_SEASON } from "@/lib/season";

/** Venues holding their first sprint in 2027. https://www.formula1.com/en/latest/article/whats-new-with-the-f1-sprint-in-2027.6UiqFIVYRoMSgPvAA8yiiZ */
const FIRST_SPRINTS_2027: ReadonlySet<Circuit["id"]> = new Set(["bahrain", "albert_park", "suzuka", "monaco", "yas_marina"]);

/** Venues raced this season that did not host a race last season, and the reverse. */
export function venueChanges(): { added: Circuit[]; dropped: Circuit[] } {
  const now = getCircuits(CURRENT_SEASON).filter((c) => !c.cancelled);
  const before = getCircuits(ARCHIVE_SEASON).filter((c) => !c.cancelled);
  const ids = (list: Circuit[]) => new Set(list.map((c) => c.id));
  const nowIds = ids(now);
  const beforeIds = ids(before);
  return { added: now.filter((c) => !beforeIds.has(c.id)), dropped: before.filter((c) => !nowIds.has(c.id)) };
}

export function getTourStops(): TourStop[] {
  const returning = new Set(venueChanges().added.map((c) => c.id));
  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  return getCircuits(CURRENT_SEASON).filter((c) => !c.cancelled).map((c) => {
    const facts = getCircuitFacts(c);
    return {
      id: c.id,
      slug: c.slug,
      round: getRoundNumber(c) ?? c.round,
      place: c.city,
      fullName: c.fullName,
      circuit: c.name,
      date: day.format(new Date(`${c.raceDate}T00:00:00Z`)),
      lengthKm: c.length.toFixed(3),
      corners: c.turns,
      laps: facts.raceLaps,
      isSprint: c.isSprint,
      note: returning.has(c.id) ? `Not raced in ${ARCHIVE_SEASON}` : FIRST_SPRINTS_2027.has(c.id) ? "First sprint held here" : undefined,
    };
  });
}
