import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { PageHeader } from "@/components/shared/page-header";
import { SessionSchedule } from "@/components/shared/session-schedule";
import { getRaceResults } from "@/lib/api/jolpica";
import { getCircuits, getRoundCount, getRoundNumber, type Circuit } from "@/lib/constants";
import { getWeekendSchedule } from "@/lib/constants/sessions";
import { teamColorForName } from "@/lib/constructor-map";
import { seasonPath, type Season } from "@/lib/season";
import { createPageMetadata } from "@/lib/seo/metadata";
import { sectionCopy } from "@/lib/seo/page-copy";
import styles from "./calendar.module.css";

const TEXT_LINK = "inline-flex min-h-11 items-center underline decoration-signal-red decoration-2 underline-offset-[6px] hover:decoration-current";

export function calendarMetadata(season: Season) {
  return createPageMetadata({
    ...sectionCopy("calendar", season),
    path: seasonPath(season, "/calendar"),
  });
}

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

function byMonth(circuits: readonly Circuit[]): [month: string, races: Circuit[]][] {
  const months = new Map<string, Circuit[]>();
  for (const circuit of circuits) {
    const month = monthName.format(utc(circuit.raceDate));
    months.set(month, [...(months.get(month) ?? []), circuit]);
  }
  return [...months];
}

export async function CalendarView({ season }: { season: Season }) {
  let raceResults: Awaited<ReturnType<typeof getRaceResults>> = [];

  try {
    raceResults = await getRaceResults(String(season));
  } catch (err) {
    console.error("[f1lytics] calendar race results fetch failed:", err);
    // Continue with static calendar.
  }

  // Keyed by race date, not round — Jolpica renumbers rounds when races are
  // cancelled, so its round numbers don't match our calendar's.
  const winnerByDate = new Map(raceResults.flatMap((race) => {
    const winner = race.Results?.find((result) => result.position === "1");
    return winner ? [[race.date, winner] as const] : [];
  }));

  const todayStr = new Date().toISOString().split("T")[0];
  const nextRace = getCircuits(season).find(
    (c) => !c.cancelled && c.raceDate >= todayStr && !winnerByDate.has(c.raceDate),
  );

  const nextSchedule = nextRace && getWeekendSchedule(nextRace.raceDate);
  const sprints = getCircuits(season).filter((c) => c.isSprint && !c.cancelled).length;

  return (
    <PageTransition>
      <PageHeader title={`${season} calendar`} description={`${getRoundCount(season)} rounds, ${sprints} of them sprint weekends.`} />

      {nextRace && (
        <section className={styles.next} aria-labelledby="next-race">
          <div className="min-w-0">
            <p className="text-lg text-text-secondary">Next race, {fullDate.format(utc(nextRace.raceDate))}</p>
            <h2 id="next-race" className={styles.nextName}>{nextRace.city}</h2>
            <p className="mt-4 text-lg text-text-secondary">Round {getRoundNumber(nextRace)}, the {nextRace.fullName} at {nextRace.name}.{nextRace.isSprint && <span className="text-signal-amber"> It is a sprint weekend.</span>}</p>
            <div className="mt-6 max-w-md"><CountdownTimer targetDate={new Date(`${nextRace.raceDate}T${nextRace.raceTime}`)} /></div>
            <p className="mt-4 flex flex-wrap gap-x-8">
              <Link href={seasonPath(season, `/races/${nextRace.slug}`)} className={TEXT_LINK}>Race preview</Link>
              <Link href={seasonPath(season, `/circuits/${nextRace.slug}`)} className={TEXT_LINK}>Circuit guide</Link>
            </p>
          </div>
          {nextSchedule && <SessionSchedule schedule={nextSchedule} showTitle={false} />}
        </section>
      )}

      <section aria-labelledby="full-season">
        <h2 id="full-season" className="sr-only">Every race of {season}, by month</h2>
        <div className={styles.year}>
          {byMonth(getCircuits(season)).map(([month, races]) => (
            <div key={month} className={styles.month}>
              <h3>{month}</h3>
              <ol>
                {races.map((c) => {
                  const winner = c.cancelled ? undefined : winnerByDate.get(c.raceDate);
                  const edge = winner ? teamColorForName(winner.Constructor.name, "#84848F") : undefined;
                  return (
                    <li key={c.id}>
                      <Link
                        href={seasonPath(season, `/races/${c.slug}`)}
                        className={`${styles.race} ${c === nextRace ? styles.isNext : ""} ${c.cancelled ? styles.off : ""}`}
                        style={edge ? { "--edge": edge } as React.CSSProperties : undefined}
                      >
                        <time dateTime={c.raceDate} className={styles.day}>{utc(c.raceDate).getUTCDate()}</time>
                        <span className={styles.place}>{c.city}<span className="sr-only">, {c.fullName}</span></span>
                        <span className={styles.detail}>{c.cancelled ? "Cancelled" : winner ? `Won by ${winner.Driver.familyName}` : c.raceDate < todayStr ? "Result not in yet" : c.country}</span>
                        {c.isSprint && !c.cancelled && <span className={styles.sprint}>Sprint</span>}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      </section>
    </PageTransition>
  );
}
