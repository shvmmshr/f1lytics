import { getWeekendSchedule } from "@/lib/constants/sessions";
import { getSeasonOpener } from "@/lib/season-state";
import type { Season } from "@/lib/season";

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

/** The first session that awards points: the opener's sprint if it has one, otherwise its race. */
function firstPoints(season: Season): { event: string; date: string } {
  const opener = getSeasonOpener(season);
  const sprint = getWeekendSchedule(opener.raceDate)?.sprint;
  return {
    event: sprint ? `${opener.fullName} sprint` : opener.fullName,
    date: dayMonth.format(new Date(sprint ?? `${opener.raceDate}T00:00:00Z`)),
  };
}

/** Says plainly that a page for one season is showing another season's numbers. */
export function SeasonNotice({ season, shown, className = "" }: { season: Season; shown: Season; className?: string }) {
  if (season === shown) return null;
  const { event, date } = firstPoints(season);
  return (
    <p className={`max-w-[62ch] text-base leading-relaxed text-text-secondary ${className}`}>
      <strong className="font-semibold text-text-primary">These are the final {shown} numbers.</strong>{" "}
      Points for {season} start with the {event} on {date}.
    </p>
  );
}
