import { CURRENT_SEASON, seasonPath, type Season } from "@/lib/season";
import { PageHeader } from "@/components/shared/page-header";
import Link from "next/link";
import { CircuitOutline } from "@/components/shared/circuit-outline";
import { formatRound, getCircuits, getRoundCount } from "@/lib/constants";
import { getRaceResults } from "@/lib/api/jolpica";
import { PageTransition } from "@/components/layout/page-transition";
import { constructorLabel, teamColorForName } from "@/lib/constructor-map";
import styles from "./races.module.css";
import { JsonLd } from "@/components/shared/json-ld";
import { createPageMetadata } from "@/lib/seo/metadata";
import { sectionCopy } from "@/lib/seo/page-copy";
import { collectionSchema } from "@/lib/seo/schema";

export function racesMetadata(season: Season) {
  return createPageMetadata({
    ...sectionCopy("races", season),
    path: seasonPath(season, "/races"),
  });
}

const raceDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

export async function RacesView({ season }: { season: Season }) {
  let raceResults: Awaited<ReturnType<typeof getRaceResults>> = [];

  try {
    raceResults = await getRaceResults(String(season));
  } catch (err) {
    console.error("[f1lytics] races index results fetch failed:", err);
    // Continue with static data if API is unavailable.
  }

  // Keyed by race date, not round — Jolpica renumbers rounds when races are
  // cancelled, so its round 4 (Miami) ≠ our round 4 (cancelled Bahrain).
  const winnerByDate = new Map(raceResults.flatMap((race) => {
    const winner = race.Results?.find((result) => result.position === "1");
    return winner ? [[race.date, winner] as const] : [];
  }));

  const today = new Date().toISOString().split("T")[0];
  // The single soonest race still to come — only this one is marked as next.
  const nextRaceDate = getCircuits(season).find(
    (c) => !c.cancelled && c.raceDate >= today && !winnerByDate.has(c.raceDate)
  )?.raceDate;

  const circuits = getCircuits(season);
  const sprints = circuits.filter((c) => c.isSprint && !c.cancelled).length;
  const completed = circuits.filter((c) => !c.cancelled && winnerByDate.has(c.raceDate)).length;
  const cancelled = circuits.filter((c) => c.cancelled).length;

  return (
    <PageTransition>
      <JsonLd
        data={collectionSchema(
          `${season} F1 races`,
          sectionCopy("races", season).description,
          seasonPath(season, "/races"),
          circuits.filter((circuit) => !circuit.cancelled).map((circuit) => ({
            name: circuit.fullName,
            path: seasonPath(season, `/races/${circuit.slug}`),
          })),
        )}
      />
      <PageHeader
        label="Races"
        meta={`${season} season · ${getRoundCount(season)} Grands Prix · ${sprints} sprints · ${completed} completed${cancelled ? ` · ${cancelled} cancelled` : ""}`}
        title={`${season} races`}
        description={season === CURRENT_SEASON ? `${getRoundCount(season)} Grands Prix, ${sprints} with a sprint.` : `Results for all ${getRoundCount(season)} Grands Prix.`}
      />
      <div className={styles.grid}>
        {circuits.map((circuit) => {
          const isNext = circuit.raceDate === nextRaceDate;
          const winner = circuit.cancelled ? undefined : winnerByDate.get(circuit.raceDate);
          return (
            <Link
              key={circuit.id}
              href={seasonPath(season, `/races/${circuit.slug}`)}
              className={`${styles.card} ${isNext ? styles.next : ""} ${circuit.cancelled ? styles.off : ""}`}
            >
              <CircuitOutline venue={circuit.id} />
              <span className={styles.top}>
                <span className={styles.round}>{circuit.cancelled ? "Cancelled" : `Round ${formatRound(circuit)}`}</span>
                <time dateTime={circuit.raceDate} className={styles.date}>{raceDay.format(new Date(`${circuit.raceDate}T00:00:00Z`))}</time>
              </span>
              <h2 className={styles.name}>{circuit.fullName}</h2>
              <span className={styles.chips}>
                {isNext && <span className={`${styles.chip} ${styles.upNext}`}>Next race</span>}
                {circuit.isSprint && !circuit.cancelled && <span className={`${styles.chip} ${styles.sprint}`}>Sprint weekend</span>}
              </span>
              <span className={styles.result}>
                {winner ? (
                  <span className={styles.winner} style={{ "--team": teamColorForName(winner.Constructor.name, "#84848F") } as React.CSSProperties}>
                    <span className={styles.label}>Winner</span>
                    <b>{winner.Driver.familyName}</b>
                    <span className={styles.team}>{constructorLabel(winner.Constructor, season)}</span>
                  </span>
                ) : <span className={styles.label}>{!circuit.cancelled && circuit.raceDate < today ? "Result not in yet" : `${circuit.city}, ${circuit.country}`}</span>}
              </span>
            </Link>
          );
        })}
      </div>
    </PageTransition>
  );
}
