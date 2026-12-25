import { getSeasonOpener } from "@/lib/season-state";
import type { Season } from "@/lib/season";

/** Says plainly that a page for one season is showing another season's numbers. */
export function SeasonNotice({ season, shown, className = "" }: { season: Season; shown: Season; className?: string }) {
  if (season === shown) return null;
  const opener = getSeasonOpener(season);
  const starts = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(`${opener.raceDate}T00:00:00Z`));
  return (
    <p className={`border-l-2 border-signal-amber bg-bg-secondary px-4 py-3 text-sm leading-6 text-text-secondary ${className}`}>
      <strong className="font-medium text-text-primary">These are the final {shown} numbers.</strong>{" "}
      Points for {season} start with the {opener.fullName} on {starts}.
    </p>
  );
}
