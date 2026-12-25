import { PageHeader } from "@/components/shared/page-header";
import { getStatsSeason } from "@/lib/season-state";
import { SeasonNotice } from "@/components/shared/season-notice";
import { CURRENT_SEASON } from "@/lib/season";
import { nowMs } from "@/lib/clock";
import { Suspense } from "react";
import { getDriverStandings, getConstructorStandings, getRaceResults, getAllQualifyingResults, getAllSprintResults } from "@/lib/api/jolpica";
import { buildComparisonStats } from "@/lib/analytics/comparison";
import { DataNotice } from "@/components/shared/data-notice";
import { PageTransition } from "@/components/layout/page-transition";
import { CompareTool } from "./compare-tool";
import { getEntrants } from "./entrants";
import { createPageMetadata } from "@/lib/seo/metadata";

export const metadata = createPageMetadata({
  title: "F1 Driver & Team Comparison Tool",
  description:
    "Compare F1 drivers and teams head to head across points, wins, podiums, qualifying pace, finishes, and recent form.",
  path: "/compare",
});

// Post-session-sensitive data (results/standings/grid); see AGENTS.md caching rules.
export const revalidate = 300;

export default async function ComparePage() {
  const shown = getStatsSeason(CURRENT_SEASON, nowMs());
  const failed: string[] = [];
  const fallback = (label: string) => (error: unknown) => {
    console.warn(`[f1lytics] compare ${label} unavailable:`, error);
    failed.push(label);
    return [];
  };
  const [drivers, teams, races, qualifying, sprints] = await Promise.all([
    getDriverStandings(String(shown)).catch(fallback("driver standings")),
    getConstructorStandings(String(shown)).catch(fallback("constructor standings")),
    getRaceResults(String(shown)).catch(fallback("race results")),
    getAllQualifyingResults(String(shown)).catch(fallback("qualifying")),
    getAllSprintResults(String(shown)).catch(fallback("sprint results")),
  ]);
  const { driverStats, constructorStats } = buildComparisonStats(drivers, teams, races, qualifying, sprints);
  const entrants = getEntrants(shown);

  return (
    <PageTransition>
      <div className="relative bg-bg-primary text-text-primary">
        <PageHeader title="Compare" label="Head to head" meta={`${shown} season · ${entrants.drivers.length} drivers · ${entrants.teams.length} teams${races.length ? ` · ${races.length} races` : ""}`} description={`Put two drivers or two teams side by side on ${shown} points, qualifying and race results.`} />
        <div className="px-[var(--page-gutter)] py-8">
          <SeasonNotice season={CURRENT_SEASON} shown={shown} className="mb-6" />
          {(failed.length > 0 || !drivers.length || !teams.length) && <DataNotice unavailable>Some statistics are unavailable{failed.length ? ` (${failed.join(", ")})` : ""}. Try again shortly.</DataNotice>}
          <Suspense fallback={<p className="min-h-96 border border-line bg-bg-secondary p-5 font-mono text-[11px] uppercase tracking-[0.18em] text-text-muted">Loading driver and team comparisons…</p>}><CompareTool season={shown} driverStats={driverStats} constructorStats={constructorStats} /></Suspense>
          <details className="mt-10 border border-line bg-bg-secondary px-4 sm:px-5">
            <summary className="flex min-h-12 w-fit cursor-pointer items-center font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-text-secondary hover:text-text-primary">How to read this comparison</summary>
            <p className="border-t border-line pt-4 text-sm text-text-secondary">Points include sprints; race form and head-to-heads use Grands Prix only.</p>
            <div className="mt-4 grid gap-px border border-line bg-line text-sm leading-relaxed text-text-secondary sm:grid-cols-3 [&>p]:bg-bg-primary [&>p]:p-4 [&_strong]:mb-1.5 [&_strong]:block [&_strong]:font-mono [&_strong]:text-[11px] [&_strong]:uppercase [&_strong]:tracking-[0.14em]">
              <p><strong className="text-text-primary">Start with the same opportunities.</strong> Race head-to-heads compare shared Grands Prix. Different cars, reliability and missed sessions affect the result; a points lead alone is not a measure of driver skill.</p>
              <p><strong className="text-text-primary">Separate qualifying from race execution.</strong> Qualifying averages use session classifications. Race form considers completed finishes, while championship points also reward sprint results.</p>
              <p><strong className="text-text-primary">Look for a trend.</strong> Recent form shows the last five Grands Prix. The full progression helps distinguish a consistent advantage from one unusually strong weekend.</p>
            </div>
            <a href="/about#methodology" className="my-4 inline-flex min-h-11 items-center font-mono text-[11px] uppercase tracking-[0.18em] text-text-secondary hover:text-text-primary">Sources & methodology →</a>
          </details>
        </div>
      </div>
    </PageTransition>
  );
}
