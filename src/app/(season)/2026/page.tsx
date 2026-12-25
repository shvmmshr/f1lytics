import Image from "next/image";
import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";
import { TitleRaceChart } from "@/components/home/title-race-chart";
import home from "@/components/home/home.module.css";
import { ScrollableRegion } from "@/components/shared/scrollable-region";
import { buildSeasonReview } from "@/lib/analytics/season-review";
import { createPageMetadata } from "@/lib/seo/metadata";
import { ARCHIVE_SEASON, seasonPath } from "@/lib/season";

export const revalidate = 86400;

export const metadata = createPageMetadata({
  title: `${ARCHIVE_SEASON} F1 season: results, standings and winners`,
  description: `The complete ${ARCHIVE_SEASON} Formula 1 season. Final standings, every race winner, how the title was won, and full results for all rounds.`,
  path: `/${ARCHIVE_SEASON}`,
});

const SECTIONS = [["/standings", "Final standings"], ["/races", "Every race"], ["/drivers", "Drivers"], ["/teams", "Teams"], ["/calendar", "Calendar"], ["/circuits", "Circuits"]] as const;
const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function SeasonArchivePage() {
  const review = await buildSeasonReview(ARCHIVE_SEASON);
  const [champion, runnerUp] = review.drivers;
  const inSeason = (path: `/${string}`) => seasonPath(ARCHIVE_SEASON, path);

  return (
    <PageTransition>
      <div className="overflow-hidden px-[var(--page-gutter)] pb-24 pt-14">
        <header className={home.champion}>
          <span className={home.championNumber} aria-hidden>{champion.wins}</span>
          <div className={home.championPhoto} aria-hidden>
            <Image src="/drivers/antonelli-champion-2026.webp" alt="" width={720} height={2069} sizes="280px" priority />
          </div>
          <div className={home.championCopy}>
            <h1 className={home.heading}>The {ARCHIVE_SEASON}<br />season</h1>
            <p className={home.lede} style={{ maxWidth: "44ch" }}>
              {champion.firstName} {champion.lastName} won {champion.wins} races and the title with {champion.points} points, {champion.points - runnerUp.points} clear of {runnerUp.lastName}. {review.constructors[0].name} won the constructors’ championship. Everything here is final.
            </p>
          </div>
        </header>

        <nav aria-label={`${ARCHIVE_SEASON} sections`} className="mb-12 mt-6 flex flex-wrap gap-x-8 border-y border-line py-2">
          {SECTIONS.map(([path, label]) => <Link key={path} href={inSeason(path)} className={home.textLink}>{label}</Link>)}
        </nav>

        <h2 className="font-display text-3xl font-bold">How the title was won</h2>
        <TitleRaceChart
          lines={review.drivers.slice(0, 5).map((driver) => ({ name: driver.lastName, points: driver.progression }))}
          rounds={review.rounds.map((round) => round.name)}
          championColor={champion.color}
        />

        <div className="mt-20 grid gap-16 lg:grid-cols-[1.35fr_1fr]">
          <section aria-labelledby="winners-heading">
            <h2 id="winners-heading" className="font-display text-3xl font-bold">Every winner</h2>
            <ol className="mt-5">
              {review.rounds.map((round) => (
                <li key={round.slug} className="border-t border-line">
                  <Link href={inSeason(`/races/${round.slug}`)} className="group grid min-h-12 grid-cols-[4px_1.75rem_1fr_auto] items-center gap-3 py-2 hover:bg-white/5">
                    <span className="h-full" style={{ background: round.winnerColor }} aria-hidden />
                    <span className="tabular-nums text-text-muted">{round.round}</span>
                    <span className="min-w-0"><span className="group-hover:underline">{round.name}</span> <span className="block text-sm text-text-muted">{dayMonth.format(new Date(`${round.raceDate}T00:00:00Z`))}</span></span>
                    <span className="pr-2 text-right font-semibold">{round.winner}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
          <div className="space-y-16">
            <section aria-labelledby="final-drivers">
              <h2 id="final-drivers" className="font-display text-3xl font-bold">Drivers</h2>
              <ScrollableRegion label={`Final ${ARCHIVE_SEASON} driver standings`} className="mt-5">
                <table className="w-full text-left tabular-nums">
                  <thead className="text-sm text-text-muted"><tr><th className="py-2 font-normal" scope="col">Pos</th><th className="font-normal" scope="col">Driver</th><th className="text-right font-normal" scope="col">Wins</th><th className="text-right font-normal" scope="col">Podiums</th><th className="text-right font-normal" scope="col">Points</th></tr></thead>
                  <tbody>
                    {review.drivers.map((driver, index) => (
                      <tr key={driver.id} className="border-t border-line">
                        <td className="w-10 text-text-muted" style={{ boxShadow: `inset 3px 0 ${driver.color}`, paddingLeft: 12 }}>{index + 1}</td>
                        <td>{driver.slug ? <Link href={inSeason(`/drivers/${driver.slug}`)} className="flex min-h-11 items-center hover:underline">{driver.lastName}</Link> : driver.lastName}</td>
                        <td className="text-right">{driver.wins}</td><td className="text-right">{driver.podiums}</td><td className="text-right font-semibold">{driver.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollableRegion>
            </section>
            <section aria-labelledby="final-teams">
              <h2 id="final-teams" className="font-display text-3xl font-bold">Constructors</h2>
              <ol className="mt-5">
                {review.constructors.map((team) => (
                  <li key={team.id} className="border-t border-line py-2">
                    <Link href={team.slug ? inSeason(`/teams/${team.slug}`) : inSeason("/teams")} className="flex min-h-11 items-center justify-between hover:underline"><span>{team.name}</span><span className="font-semibold tabular-nums">{team.points}</span></Link>
                    <span className="block h-1" style={{ width: `${(team.points / review.constructors[0].points) * 100}%`, background: team.color }} aria-hidden />
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
