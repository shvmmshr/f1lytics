import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "@/components/lockin/game.module.css";
import { ComingSoon } from "@/components/lockin/coming-soon";
import { LeaderboardTable, toLeaderboardRows } from "@/components/lockin/leaderboard-table";
import { LightsOut } from "@/components/lockin/lights-out";
import { OfficialResult } from "@/components/lockin/official-result";
import { PickBoard } from "@/components/lockin/pick-board";
import { PicksCard } from "@/components/lockin/picks-card";
import { RoundHeader } from "@/components/lockin/round-header";
import { ShareActions } from "@/components/lockin/share-actions";
import { SESSION_DURATIONS_MS } from "@/lib/constants/sessions";
import { env } from "@/lib/env";
import { nowMs } from "@/lib/clock";
import { getCurrentUser } from "@/lib/auth/session";
import { getBoardDrivers } from "@/lib/lockin/board-data";
import { getProfile } from "@/lib/lockin/profile";
import { countPlayers, getPicks, getRoundLeaderboard, getUserRoundScore } from "@/lib/lockin/queries";
import { firstPhaseEndsAtMs, getRoundBySlug, getRoundState, getOpenRound, toRoundSummary } from "@/lib/lockin/rounds";
import { hasOutcome } from "@/lib/lockin/scoring";
import { ensureSettled } from "@/lib/lockin/settle";
import { createPageMetadata, SITE_URL } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const round = getRoundBySlug(slug);
  if (!round) return { title: "Not Found" };
  return createPageMetadata({
    title: `Lock In: ${round.season} ${round.fullName} Predictions`,
    description: `Call pole, the podium and fastest lap for the ${round.season} ${round.fullName}, then see who called it. Free, with leagues and a season leaderboard.`,
    path: `/lockin/${round.slug}`,
  });
}

export default async function LockInRoundPage({ params }: Props) {
  const { slug } = await params;
  if (!env.lockInEnabled) return <ComingSoon />;
  const round = getRoundBySlug(slug);
  if (!round) notFound();
  const now = nowMs();
  const user = await getCurrentUser();
  const status = now >= firstPhaseEndsAtMs(round) ? await ensureSettled(round, { nowMs: now }).catch(() => null) : null;
  const state = getRoundState(round, now, status?.raceSettled ?? false);
  const summary = toRoundSummary(round);
  const [picks, players, profile, score] = await Promise.all([
    user ? getPicks(user.id, round.raceDate) : Promise.resolve(null),
    countPlayers(round.raceDate),
    user ? getProfile(user.id) : Promise.resolve(null),
    user ? getUserRoundScore(user.id, round.raceDate) : Promise.resolve(null),
  ]);

  if (state === "open") {
    const initialPicks = picks
      ? { pole: picks.pole, p1: picks.p1, p2: picks.p2, p3: picks.p3, fastestLap: picks.fastestLap, marginMs: picks.marginMs, sprintWinner: picks.sprintWinner }
      : null;
    return (
      <div className={styles.shell}>
        <RoundHeader round={summary} state={state} players={players} />
        <PickBoard round={summary} drivers={getBoardDrivers(round.raceDate)} initialPicks={initialPicks} initialShareId={picks?.shareId} signedIn={user !== null} signInHref={`/lockin/sign-in?next=${encodeURIComponent(`/lockin/${round.slug}`)}`} />
      </div>
    );
  }

  const open = getOpenRound(now);
  const openRoundLink = open && <Link href={`/lockin/${open.slug}`} className={`${styles.primary} mt-6`}>Call the {open.fullName.replace(" Grand Prix", "")} podium</Link>;

  if (state === "upcoming") {
    return (
      <div className={styles.shell}>
        <RoundHeader round={summary} state={state} players={players}>One round is open at a time, and this one follows the round before it.</RoundHeader>
        {openRoundLink}
      </div>
    );
  }

  const leaderboard = state === "settled" ? await getRoundLeaderboard(round.raceDate, 25) : [];
  const result = status?.result ?? null;
  const ownRow = score && score.rank !== null ? toLeaderboardRows([score])[0] : null;

  return (
    <div className={styles.shell}>
      <RoundHeader round={summary} state={state} players={players}>
        {state === "locked" && <LightsOut startsAtMs={round.raceEndsAtMs - SESSION_DURATIONS_MS.race} />}
      </RoundHeader>

      <div className={`${styles.split} mt-7`}>
        {picks && profile ? (
          <section aria-label="Your card">
            <PicksCard
              round={summary}
              picks={picks}
              result={result}
              breakdown={score?.breakdown ?? null}
              displayName={profile.displayName}
              points={score?.points ?? null}
              rank={score?.rank ?? null}
              players={score?.players ?? null}
            />
            <h2 className={`${styles.h2} mb-5 mt-8`}>Show your friends</h2>
            <ShareActions url={`${SITE_URL}/lockin/c/${picks.shareId}`} text={score ? `I scored ${score.points} on Lock In for the ${round.fullName}.` : `My Lock In calls for the ${round.fullName}.`} />
          </section>
        ) : (
          <section className={styles.panel}>
            <p className={styles.panelHead}><span>Your card</span><span>{user ? "No entry" : "Signed out"}</span></p>
            <h2 className={styles.panelTitle}>{user ? "You sat this one out" : "Were you in this round?"}</h2>
            <p className="mt-3 leading-relaxed text-text-secondary">{user ? "No card was locked in before the deadline." : "Sign in to see the card you locked in."}{open && ` The ${open.fullName} is open now.`}</p>
            <div className={styles.actions}>
              {openRoundLink}
              {!user && <Link href={`/lockin/sign-in?next=${encodeURIComponent(`/lockin/${round.slug}`)}`} className={`${styles.secondary} ${styles.tall} mt-6`}>Sign in</Link>}
            </div>
          </section>
        )}

        <div className="grid gap-10">
          {result && hasOutcome(result) && <OfficialResult result={result} raceDate={round.raceDate} isSprint={round.isSprint} />}
          {state === "settled" && (
            <section aria-labelledby="round-board-heading">
              <h2 id="round-board-heading" className={`${styles.h2} mb-5`}>Who called it</h2>
              <LeaderboardTable rows={toLeaderboardRows(leaderboard)} caption={`Scores for the ${round.fullName}`} highlightUserId={user?.id} ownRow={ownRow} emptyText="Nobody locked in for this round." />
            </section>
          )}
          {state === "settling" && <p className={styles.strip}><span className={styles.label}>Awaiting result</span><span>Official results are usually out within a few hours of the flag. Scores appear here as soon as they are.</span></p>}
        </div>
      </div>
    </div>
  );
}
