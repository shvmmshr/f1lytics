import Image from "next/image";
import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";
import { TitleRaceChart } from "@/components/home/title-race-chart";
import { Brackets, F1, Grid, Mono, PosPill, SectionHeader } from "@/components/shared/broadcast";
import { ScrollableRegion } from "@/components/shared/scrollable-region";
import { buildSeasonReview } from "@/lib/analytics/season-review";
import { getTeamTextColor } from "@/lib/design/team-color";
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

const LABEL = "font-mono text-[11px] uppercase tracking-[0.16em] text-text-muted";
const HEAD = "font-mono text-[10px] font-normal uppercase tracking-[0.16em] text-text-muted";
const PANEL = "border border-line bg-bg-secondary";

function Meta({ children }: { children: React.ReactNode }) {
  return <Mono className={LABEL}>{children}</Mono>;
}

export default async function SeasonArchivePage() {
  const review = await buildSeasonReview(ARCHIVE_SEASON);
  const [champion, runnerUp] = review.drivers;
  const topTeam = review.constructors[0];
  const inSeason = (path: `/${string}`) => seasonPath(ARCHIVE_SEASON, path);
  const totals: readonly (readonly [string, string | number])[] = [
    ["Champion’s points", champion.points],
    ["Champion’s wins", champion.wins],
    ["Title margin", `+${champion.points - runnerUp.points}`],
    ["Grands Prix", review.rounds.length],
    ["Different winners", new Set(review.rounds.map((round) => round.winner)).size],
    ["Constructors’ points", topTeam.points],
  ];

  return (
    <PageTransition>
      <div className="px-[var(--page-gutter)] pb-24 pt-8 sm:pt-10">
        {/* The one framed element of the page: the season in a single panel. */}
        <header className={`relative ${PANEL}`}>
          <Brackets color={F1.red} size={14} weight={2} />
          <div className="relative grid overflow-hidden sm:grid-cols-[minmax(0,1fr)_minmax(200px,300px)]">
            <Grid size={40} opacity={0.25} />
            <div className="relative min-w-0 p-5 sm:p-8 lg:p-10">
              <div className="flex flex-col items-start gap-2 font-mono text-[11px] uppercase sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
                <span className="tracking-[0.24em] text-signal-red">Season review</span>
                <span aria-hidden className="hidden h-px w-10 bg-line sm:block" />
                <span className="leading-relaxed tracking-[0.16em] text-text-muted">{review.rounds.length} races · {review.drivers.length} drivers · {review.constructors.length} teams · Final</span>
              </div>
              <h1 className="page-title mt-4">The {ARCHIVE_SEASON}<br />season<span className="text-signal-red">.</span></h1>
              <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-text-secondary sm:text-lg">
                {champion.firstName} {champion.lastName} won {champion.wins} races and the title with {champion.points} points, {champion.points - runnerUp.points} clear of {runnerUp.lastName}. {topTeam.name} won the constructors’ championship. Everything here is final.
              </p>
              <div className="mt-7 grid gap-px border border-line bg-line sm:grid-cols-2">
                <div className="min-w-0 bg-bg-primary px-4 py-3.5" style={{ boxShadow: `inset 3px 0 ${champion.color}` }}>
                  <span className={`block ${LABEL}`}>World champion</span>
                  <span className="mt-1.5 block font-display text-3xl font-bold uppercase leading-none">{champion.firstName} {champion.lastName}</span>
                  <span className="mt-2 block font-mono text-[11px] uppercase tracking-[0.16em]" style={{ color: getTeamTextColor(champion.color) }}>{champion.teamName}</span>
                </div>
                <div className="min-w-0 bg-bg-primary px-4 py-3.5" style={{ boxShadow: `inset 3px 0 ${topTeam.color}` }}>
                  <span className={`block ${LABEL}`}>Constructors’ champion</span>
                  <span className="mt-1.5 block font-display text-3xl font-bold uppercase leading-none">{topTeam.name}</span>
                  <span className="mt-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-text-muted">{topTeam.wins} wins · {topTeam.points} points</span>
                </div>
              </div>
            </div>
            <div
              aria-hidden
              className="relative h-64 overflow-hidden border-t border-line sm:h-auto sm:min-h-[420px] sm:border-l sm:border-t-0"
              style={{ background: `color-mix(in srgb, ${champion.color} 24%, ${F1.bg})` }}
            >
              <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: champion.color }} />
              <span className="absolute right-3 top-3 font-display text-[120px] font-bold leading-[0.8] tracking-tighter opacity-20 sm:text-[160px]" style={{ color: champion.color }}>{champion.wins}</span>
              <Image src="/drivers/antonelli-champion-2026.webp" alt="" width={720} height={2069} sizes="300px" priority className="absolute left-1/2 top-4 h-auto w-[230px] max-w-none -translate-x-1/2 sm:w-[280px]" />
            </div>
          </div>
        </header>

        <dl className="mt-4 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
          {totals.map(([label, value]) => (
            <div key={label} className="flex min-w-0 flex-col-reverse justify-end gap-2 bg-bg-secondary px-4 py-4">
              <dt className={LABEL}>{label}</dt>
              <dd className="font-display text-4xl font-bold leading-none tabular-nums sm:text-5xl">{value}</dd>
            </div>
          ))}
        </dl>

        <nav aria-label={`${ARCHIVE_SEASON} sections`} className="mb-14 mt-4 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
          {SECTIONS.map(([path, label]) => (
            <Link key={path} href={inSeason(path)} className="flex min-h-12 items-center justify-between gap-2 bg-bg-primary px-4 font-mono text-[11px] uppercase tracking-[0.16em] text-text-secondary hover:bg-bg-tertiary hover:text-text-primary">
              {label}<span aria-hidden className="text-signal-red">→</span>
            </Link>
          ))}
        </nav>

        <section>
          <SectionHeader label="How the title was won" right={<Meta>Top 5 · Points after each round</Meta>} />
          <div className={`${PANEL} px-3 pb-3 pt-1 sm:px-5 sm:pb-5`}>
            <TitleRaceChart
              lines={review.drivers.slice(0, 5).map((driver) => ({ name: driver.lastName, points: driver.progression }))}
              rounds={review.rounds.map((round) => round.name)}
              championColor={champion.color}
            />
          </div>
        </section>

        <div className="mt-16 grid gap-14 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
          <section aria-label="Every winner">
            <SectionHeader label="Every winner" right={<Meta>{review.rounds.length} races</Meta>} />
            <div className={PANEL}>
              <div aria-hidden className={`grid grid-cols-[3px_2rem_1fr_auto] items-center gap-3 border-b border-line bg-bg-primary py-2.5 pr-4 ${HEAD}`}>
                <span /><span>Rd</span><span>Grand Prix</span><span>Winner</span>
              </div>
              <ol>
                {review.rounds.map((round) => (
                  <li key={round.slug} className="border-b border-line last:border-b-0">
                    <Link href={inSeason(`/races/${round.slug}`)} className="group grid min-h-12 grid-cols-[3px_2rem_1fr_auto] items-center gap-3 pr-4 hover:shadow-[inset_0_0_0_999px_#ffffff0a]">
                      <span className="h-full self-stretch" style={{ background: round.winnerColor }} aria-hidden />
                      <span className="font-mono text-sm tabular-nums text-text-muted">{String(round.round).padStart(2, "0")}</span>
                      <span className="min-w-0 py-2"><span className="font-display text-lg font-semibold uppercase leading-tight group-hover:underline">{round.name}</span> <span className="block font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">{dayMonth.format(new Date(`${round.raceDate}T00:00:00Z`))}</span></span>
                      <span className="text-right text-sm font-semibold sm:text-base">{round.winner}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </section>
          <div className="space-y-14">
            <section aria-label="Final driver standings">
              <SectionHeader label="Drivers" right={<Meta>Final · {review.drivers.length} classified</Meta>} />
              <ScrollableRegion label={`Final ${ARCHIVE_SEASON} driver standings`} className={PANEL}>
                <table className="w-full text-left tabular-nums">
                  <caption className="sr-only">Final {ARCHIVE_SEASON} drivers’ championship</caption>
                  <thead className="bg-bg-primary"><tr><th className={`py-2.5 pl-4 ${HEAD}`} scope="col">Pos</th><th className={HEAD} scope="col">Driver</th><th className={`px-2 text-right ${HEAD}`} scope="col">Wins</th><th className={`px-2 text-right ${HEAD}`} scope="col"><span className="sm:hidden">Pod</span><span className="hidden sm:inline">Podiums</span></th><th className={`pl-2 pr-4 text-right ${HEAD}`} scope="col">Pts</th></tr></thead>
                  <tbody>
                    {review.drivers.map((driver, index) => (
                      <tr key={driver.id} className="border-t border-line">
                        <td className="w-14 py-1.5 pl-4" style={{ boxShadow: `inset 3px 0 ${driver.color}` }}><PosPill pos={index + 1} size="sm" /></td>
                        <td className="font-medium">{driver.slug ? <Link href={inSeason(`/drivers/${driver.slug}`)} className="flex min-h-11 items-center hover:underline">{driver.lastName}</Link> : <span className="flex min-h-11 items-center">{driver.lastName}</span>}</td>
                        <td className="px-2 text-right font-mono text-sm text-text-secondary">{driver.wins}</td><td className="px-2 text-right font-mono text-sm text-text-secondary">{driver.podiums}</td><td className="pl-2 pr-4 text-right font-mono text-sm font-bold">{driver.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollableRegion>
            </section>
            <section aria-label="Final constructor standings">
              <SectionHeader label="Constructors" right={<Meta>Final · {review.constructors.length} teams</Meta>} />
              <ol className={PANEL}>
                {review.constructors.map((team, index) => (
                  <li key={team.id} className="relative border-b border-line last:border-b-0" style={{ boxShadow: `inset 3px 0 ${team.color}` }}>
                    <Link href={team.slug ? inSeason(`/teams/${team.slug}`) : inSeason("/teams")} className="group flex min-h-12 items-center gap-3 px-4">
                      <PosPill pos={index + 1} size="sm" />
                      <span className="min-w-0 flex-1 font-medium group-hover:underline">{team.name}</span>
                      <span className="font-mono text-sm font-bold tabular-nums">{team.points}</span>
                    </Link>
                    <span className="block h-[3px]" style={{ width: `${(team.points / topTeam.points) * 100}%`, background: team.color }} aria-hidden />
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
