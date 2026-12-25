import Image from "next/image";
import { driverById, labelForDriverId } from "@/lib/lockin/board-data";
import type { RoundSummary } from "@/lib/lockin/rounds";
import { hasOutcome, maxPoints, type Breakdown, type PickScore, type Picks, type RoundResult } from "@/lib/lockin/scoring";
import { seasonOf } from "@/lib/season";
import { Reveal } from "./reveal";
import { Stamp } from "./stamp";
import styles from "./card.module.css";

interface PicksCardProps {
  round: RoundSummary;
  picks: Picks;
  /** Official outcome so far; null before any session has settled. */
  result: RoundResult | null;
  breakdown: Breakdown | null;
  displayName: string;
  points: number | null;
  rank: number | null;
  players: number | null;
  /** h1 where the card is the page. */
  heading?: "h1" | "h2";
}

const PODIUM = ["p2", "p1", "p3"] as const;
const STEP_NUMBER = { p1: 1, p2: 2, p3: 3 } as const;
const teamPaint = (color: string | undefined) => ({ "--team": color ?? "#3f3f46" }) as React.CSSProperties;
const seconds = (ms: number) => `${(ms / 1000).toFixed(3)} sec`;

/** A player's calls for a round, stamped as each session settles. */
export function PicksCard({ round, picks, result, breakdown, displayName, points, rank, players, heading: Heading = "h2" }: PicksCardProps) {
  const season = seasonOf(round.raceDate);
  const started = breakdown !== null && result !== null && hasOutcome(result);
  const raceDone = started && result.p1 !== null;
  const nameOf = (id: string) => driverById(id, season)?.lastName ?? labelForDriverId(id);

  /** What really happened, only where the call was not exact. */
  const actual = (id: string | null | undefined, score: PickScore | null) =>
    id && score && (score.stamp === "miss" || score.stamp === "close") ? <span className={styles.actual}>It was {nameOf(id)}</span> : null;

  const calls = [
    { key: "pole", label: "Pole", id: picks.pole, score: breakdown?.pole ?? null, outcome: result?.pole },
    { key: "fastestLap", label: "Fastest lap", id: picks.fastestLap, score: breakdown?.fastestLap ?? null, outcome: result?.fastestLap },
    ...(round.isSprint && picks.sprintWinner ? [{ key: "sprintWinner", label: "Sprint winner", id: picks.sprintWinner, score: breakdown?.sprintWinner ?? null, outcome: result?.sprintWinner }] : []),
  ];

  return (
    <Reveal>
      <article className={styles.card} aria-label={`${displayName}’s calls for the ${round.fullName}`}>
        <p className={styles.strip}>
          <b>Lock In</b>
          <span>Round {round.round} · {raceDone ? "Final" : started ? "Scoring" : "Locked in"}</span>
        </p>
        <header className={styles.head}>
          <div>
            <p className={styles.owner}>{displayName} called the</p>
            <Heading className={styles.race}>{round.fullName}</Heading>
          </div>
          {started && (
            <p className={styles.total}>
              <strong>{points ?? 0}</strong> {raceDone ? `of ${maxPoints(round.isSprint)} points` : "points so far"}
            </p>
          )}
        </header>

        <div className={styles.podium}>
          {PODIUM.map((key) => {
            const driver = driverById(picks[key], season);
            const score = breakdown?.[key] ?? null;
            return (
              <div key={key} className={styles.step} data-step={key} style={teamPaint(driver?.color)}>
                <div className={styles.figure}>{driver && <Image src={driver.image} alt="" width={300} height={862} sizes="(min-width: 640px) 190px, 32vw" />}</div>
                <div className={styles.block}>
                  <span className={styles.verdict}><Stamp score={score} /></span>
                  <b>P{STEP_NUMBER[key]}</b>
                  <span className={styles.pick}>{nameOf(picks[key])}</span>
                  {actual(result?.[key], score)}
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.calls}>
          {calls.map((call) => (
            <div key={call.key} className={styles.call} data-slot={call.key} style={teamPaint(driverById(call.id, season)?.color)}>
              <span>{call.label}</span>
              <strong>{nameOf(call.id)}</strong>
              <Stamp score={call.score} />
              {actual(call.outcome, call.score)}
            </div>
          ))}
          <div className={styles.call}>
            <span>Winning margin</span>
            <strong>{seconds(picks.marginMs)}</strong>
            {result && result.marginMs !== null && <span className={styles.actual}>It was {seconds(result.marginMs)}</span>}
          </div>
        </div>

        <p className={styles.foot}>
          {!started ? "Locked in. The stamps go on when the official results are out."
            : !raceDone ? "The race is still to be scored."
            : <>{rank !== null && players !== null ? <>Finished <b>{rank} of {players}</b> for the round.</> : "Final score."}{breakdown.podiumBonus > 0 && <> <b>Perfect podium, {breakdown.podiumBonus} bonus points.</b></>}</>}
        </p>
      </article>
    </Reveal>
  );
}
