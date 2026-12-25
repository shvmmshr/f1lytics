import { CURRENT_SEASON, seasonPath, type Season } from "@/lib/season";
import { PageHeader } from "@/components/shared/page-header";
import Link from "next/link";
import { CircuitOutline } from "@/components/shared/circuit-outline";
import { getCircuits, getRoundCount, getRoundNumber } from "@/lib/constants";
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

  return (
    <PageTransition>
      <JsonLd
        data={collectionSchema(
          `${season} F1 races`,
          sectionCopy("races", season).description,
          seasonPath(season, "/races"),
          getCircuits(season).filter((circuit) => !circuit.cancelled).map((circuit) => ({
            name: circuit.fullName,
            path: seasonPath(season, `/races/${circuit.slug}`),
          })),
        )}
      />
      <PageHeader title={`${season} races`} description={season === CURRENT_SEASON ? `${getRoundCount(season)} Grands Prix, ${getCircuits(season).filter((c) => c.isSprint && !c.cancelled).length} with a sprint.` : `Results for all ${getRoundCount(season)} Grands Prix.`} />
      <div className={styles.grid}>
        {getCircuits(season).map((circuit) => {
          const isNext = circuit.raceDate === nextRaceDate;
          const winner = circuit.cancelled ? undefined : winnerByDate.get(circuit.raceDate);
          return (
            <Link
              key={circuit.id}
              href={seasonPath(season, `/races/${circuit.slug}`)}
              className={`group ${styles.card} ${isNext ? styles.next : ""} ${circuit.cancelled ? styles.off : ""}`}
            >
              <CircuitOutline venue={circuit.id} />
              <span className={styles.when}>{circuit.cancelled ? "Cancelled" : `${isNext ? "Next race" : `Round ${getRoundNumber(circuit)}`}, ${raceDay.format(new Date(`${circuit.raceDate}T00:00:00Z`))}`}</span>
              <h2 className={styles.name}>{circuit.fullName}</h2>
              {circuit.isSprint && !circuit.cancelled && <span className={styles.sprint}>Sprint weekend</span>}
              <span className={styles.result}>
                {winner ? (
                  <span className={styles.winner} style={{ "--team": teamColorForName(winner.Constructor.name, "#84848F") } as React.CSSProperties}>
                    <b>{winner.Driver.familyName}</b>{constructorLabel(winner.Constructor, season)}
                  </span>
                ) : !circuit.cancelled && circuit.raceDate < today ? "Result not in yet" : circuit.city}
              </span>
            </Link>
          );
        })}
      </div>
    </PageTransition>
  );
}
