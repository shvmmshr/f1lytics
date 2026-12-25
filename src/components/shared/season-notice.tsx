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
  // Callers pass gutters and margins, so the frame sits inside the wrapper that takes them.
  return (
    <div className={className}>
      <div className="max-w-[72ch] border border-line bg-bg-secondary px-4 py-3 shadow-[inset_3px_0_var(--color-signal-amber)]">
        <span className="block font-mono text-[11px] uppercase tracking-[0.18em] text-signal-amber">{shown} archive · Final</span>
        <p className="mt-1.5 text-base leading-relaxed text-text-secondary">
          <strong className="font-semibold text-text-primary">These are the final {shown} numbers.</strong>{" "}
          Points for {season} start with the {event} on {date}.
        </p>
      </div>
    </div>
  );
}
