import Link from "next/link";
import { GameHeader } from "@/components/lockin/game-header";
import { PickBoard } from "@/components/lockin/pick-board";
import { ScoringGuide } from "@/components/lockin/scoring-guide";
import styles from "@/components/lockin/game.module.css";
import { getCurrentUser } from "@/lib/auth/session";
import { nowMs } from "@/lib/clock";
import { env } from "@/lib/env";
import { getBoardDrivers } from "@/lib/lockin/board-data";
import { countPlayers, getPicks, getUserRoundScore } from "@/lib/lockin/queries";
import { firstPhaseEndsAtMs, getOpenRound, getRounds, toRoundSummary, type Round } from "@/lib/lockin/rounds";
import { maxPoints } from "@/lib/lockin/scoring";
import { ensureSettled } from "@/lib/lockin/settle";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Lock In: free F1 predictions for every 2027 race",
  description: "Call pole, the podium and fastest lap before qualifying, then see how close you were. Free F1 predictions, private leagues and a daily strategy game.",
  path: "/lockin",
});

/** Settle first, then read the score, so the recap never shows points from before the settlement. */
async function getRecap(previous: Round, userId: string | null, now: number) {
  const settlement = now >= firstPhaseEndsAtMs(previous) ? await ensureSettled(previous, { nowMs: now }).catch(() => null) : null;
  const score = userId ? await getUserRoundScore(userId, previous.raceDate).catch(() => null) : null;
  return { settled: settlement?.raceSettled ?? false, score };
}

export default async function LockInPage() {
  const now = nowMs();
  const round = getOpenRound(now);
  const previous = getRounds().findLast((candidate) => candidate.lockAtMs <= now);
  const user = env.lockInEnabled ? await getCurrentUser() : null;
  const [saved, players, recap] = await Promise.all([
    user && round ? getPicks(user.id, round.raceDate) : null,
    env.lockInEnabled && round ? countPlayers(round.raceDate).catch(() => 0) : 0,
    env.lockInEnabled && previous ? getRecap(previous, user?.id ?? null, now) : null,
  ]);
  const picks = saved && { pole: saved.pole, p1: saved.p1, p2: saved.p2, p3: saved.p3, fastestLap: saved.fastestLap, marginMs: saved.marginMs, sprintWinner: saved.sprintWinner };
  const meta = round
    ? `${round.season} season · Round ${round.round}${round.isSprint ? " · Sprint weekend" : ""} · ${maxPoints(round.isSprint)} points available${env.lockInEnabled ? "" : " · Practice mode"}`
    : `${getRounds().length} rounds · Season complete`;

  return (
    <div className={styles.shell}>
      <GameHeader label="Lock In" meta={meta} title={round ? `Call the ${round.fullName.replace(" Grand Prix", "")} podium` : "Every call is in"}>
        {!round ? "The season is over and the last round has closed. Thanks for playing."
          : env.lockInEnabled ? `Tap a driver to fill each spot, then lock in before ${round.isSprint ? "sprint qualifying" : "qualifying"}.${players > 1 ? ` ${players} players already have.` : ""}`
          : "Tap a driver to fill each spot. Accounts are not open yet, so this is a practice card that stays on your device."}
      </GameHeader>

      {previous && recap && (
        <p className={styles.notice}>
          <span className={styles.label}>Last round</span>
          <span>
            {previous.fullName}: {recap.score ? `you scored ${recap.score.points}${recap.score.rank ? ` and finished ${recap.score.rank} of ${recap.score.players}` : " so far"}.` : recap.settled ? "results are in." : "waiting for results."}{" "}
            <Link href={`/lockin/${previous.slug}`} className="underline underline-offset-4">See the round</Link>
          </span>
        </p>
      )}

      {round && <PickBoard round={toRoundSummary(round)} drivers={getBoardDrivers(round.raceDate)} initialPicks={picks} initialShareId={saved?.shareId} signedIn={user !== null} signInHref="/lockin/sign-in?next=%2Flockin" practice={!env.lockInEnabled} />}

      <div className={`${styles.split} ${styles.even} mt-14`}>
        <ScoringGuide />
        <div className="grid content-start gap-6">
          <section className={styles.panel}>
            <p className={styles.panelHead}><span>Pit Wall</span><span>Daily · 3 calls</span></p>
            <h2 className={styles.panelTitle}>Three calls, every day</h2>
            <p className={`${styles.text} mt-3`}>Pit Wall puts you on the radio with three quick strategy problems. Box or stay out? It takes about a minute.</p>
            <Link href="/lockin/daily" className={`${styles.primary} mt-5`}>Play today’s Pit Wall</Link>
          </section>
          <section className={styles.panel}>
            <p className={styles.panelHead}><span>Leagues</span><span>{env.lockInEnabled ? "Private · invite link" : "Opens with accounts"}</span></p>
            <h2 className={styles.panelTitle}>Better with rivals</h2>
            <p className={`${styles.text} mt-3`}>{env.lockInEnabled ? "Start a private league and send your friends the link. One card counts in every league you join." : "Private leagues and the season leaderboard arrive when accounts open."}</p>
            {env.lockInEnabled && <Link href="/lockin/leagues" className={`${styles.secondary} mt-5`}>Start a league</Link>}
          </section>
        </div>
      </div>
    </div>
  );
}
