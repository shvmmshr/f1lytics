import Link from "next/link";
import { PageTransition } from "@/components/layout/page-transition";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { PageHeader } from "@/components/shared/page-header";
import { SessionSchedule } from "@/components/shared/session-schedule";
import { getRaceResults } from "@/lib/api/jolpica";
import { formatRound, getCircuits, getRoundCount, type Circuit } from "@/lib/constants";
import { getWeekendSchedule } from "@/lib/constants/sessions";
import { teamColorForName } from "@/lib/constructor-map";
import { seasonPath, type Season } from "@/lib/season";
import { createPageMetadata } from "@/lib/seo/metadata";
import { sectionCopy } from "@/lib/seo/page-copy";
import styles from "./calendar.module.css";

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

  const circuits = getCircuits(season);
  const nextSchedule = nextRace && getWeekendSchedule(nextRace.raceDate);
  const sprints = circuits.filter((c) => c.isSprint && !c.cancelled).length;
  const completed = circuits.filter((c) => !c.cancelled && winnerByDate.has(c.raceDate)).length;
  const cancelled = circuits.filter((c) => c.cancelled).length;
  const months = byMonth(circuits);

  return (
    <PageTransition>
      <PageHeader
        label="Calendar"
        meta={`${season} season · ${getRoundCount(season)} rounds · ${sprints} sprint weekends · ${completed} completed${cancelled ? ` · ${cancelled} cancelled` : ""}`}
        title={`${season} calendar`}
        description={`${getRoundCount(season)} rounds, ${sprints} of them sprint weekends.`}
      />

      {nextRace && (
        <section className={styles.next} aria-labelledby="next-race">
          <div className={styles.nextMain}>
            <p className={styles.eyebrow}>
              <b>Next race</b><i aria-hidden />
              <span className={styles.label}>Round {formatRound(nextRace)} of {getRoundCount(season)}</span>
            </p>
            <h2 id="next-race" className={styles.nextName}>{nextRace.city}</h2>
            <p className={styles.facts}>
              <span>{nextRace.fullName}</span><span aria-hidden>·</span>
              <span>{nextRace.name}</span><span aria-hidden>·</span>
              <time dateTime={nextRace.raceDate}>{fullDate.format(utc(nextRace.raceDate))}</time>
              {nextRace.isSprint && <span className={`${styles.chip} ${styles.sprint}`}>Sprint weekend</span>}
            </p>
            <div className="mt-6 max-w-md"><CountdownTimer targetDate={new Date(`${nextRace.raceDate}T${nextRace.raceTime}`)} /></div>
            <p className="mt-3 flex flex-wrap gap-x-8">
              <Link href={seasonPath(season, `/races/${nextRace.slug}`)} className={styles.link}>Race preview →</Link>
              <Link href={seasonPath(season, `/circuits/${nextRace.slug}`)} className={styles.link}>Circuit guide →</Link>
            </p>
          </div>
          {nextSchedule && <div className={styles.nextSide}><SessionSchedule schedule={nextSchedule} /></div>}
        </section>
      )}

      <section aria-labelledby="full-season">
        <h2 id="full-season" className="sr-only">Every race of {season}, by month</h2>
        <div className={styles.year}>
          {months.map(([month, races]) => (
            <div key={month} className={styles.month}>
              <div className={styles.monthHead}>
                <h3>{month}</h3>
                <span className={styles.label}>{races.length} {races.length === 1 ? "race" : "races"}</span>
              </div>
              <ol>
                {races.map((c) => {
                  const winner = c.cancelled ? undefined : winnerByDate.get(c.raceDate);
                  const edge = winner ? teamColorForName(winner.Constructor.name, "#84848F") : undefined;
                  const isNext = c === nextRace;
                  return (
                    <li key={c.id}>
                      <Link
                        href={seasonPath(season, `/races/${c.slug}`)}
                        className={`${styles.race} ${isNext ? styles.isNext : ""} ${c.cancelled ? styles.off : ""}`}
                        style={edge ? { "--edge": edge } as React.CSSProperties : undefined}
                      >
                        <time dateTime={c.raceDate} className={styles.day}>{utc(c.raceDate).getUTCDate()}</time>
                        <span className={styles.place}>{c.city}<span className="sr-only">, {c.fullName}</span></span>
                        <span className={styles.detail}>{c.cancelled ? "Cancelled" : winner ? `Won by ${winner.Driver.familyName}` : c.raceDate < todayStr ? "Result not in yet" : `Round ${formatRound(c)} · ${c.country}`}</span>
                        {(isNext || (c.isSprint && !c.cancelled)) && (
                          <span className={styles.chips}>
                            {isNext && <span className={`${styles.chip} ${styles.upNext}`}>Next</span>}
                            {c.isSprint && !c.cancelled && <span className={`${styles.chip} ${styles.sprint}`}>Sprint</span>}
                          </span>
                        )}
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
