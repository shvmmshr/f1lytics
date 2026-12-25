import { CURRENT_SEASON } from "@/lib/season";
import Link from "next/link";
import styles from "@/components/lockin/game.module.css";
import { ComingSoon } from "@/components/lockin/coming-soon";
import { EmptyTower, LeaderboardTable, toLeaderboardRows } from "@/components/lockin/leaderboard-table";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { getLatestSettledRaceDate, getRoundLeaderboard, getSeasonLeaderboard, getUserSeason } from "@/lib/lockin/queries";
import { getRoundByDate } from "@/lib/lockin/rounds";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: `Lock In Leaderboard: ${CURRENT_SEASON} F1 Predictions Standings`,
  description: "Season standings for Lock In, the free F1 predictions game on F1lytics, plus the latest round's scores.",
  path: "/lockin/leaderboard",
});

export default async function LeaderboardPage() {
  if (!env.lockInEnabled) {
    return (
      <ComingSoon title="First place is open" text="The season leaderboard starts when accounts open. Everyone begins on zero.">
        <EmptyTower />
      </ComingSoon>
    );
  }
  const user = await getCurrentUser();
  const [season, latestDate, mine] = await Promise.all([
    getSeasonLeaderboard(100),
    getLatestSettledRaceDate(),
    user ? getUserSeason(user.id) : null,
  ]);
  const latestRound = latestDate ? getRoundByDate(latestDate) : undefined;
  const latestRows = latestRound ? await getRoundLeaderboard(latestRound.raceDate, 25) : [];

  return (
    <div className={styles.shell}>
      <h1 className={`${styles.title} [overflow-wrap:anywhere]`}>{season.length > 0 ? `${season[0].displayName} leads` : "First place is open"}</h1>
      <p className={styles.lede}>
        {mine ? <>You are <strong className="text-text-primary">{mine.rank === 1 ? "in front" : `in position ${mine.rank}`}</strong> with {mine.points} points from {mine.rounds} {mine.rounds === 1 ? "round" : "rounds"}.</>
          : season.length === 0 ? `Nobody has scored in ${CURRENT_SEASON} yet. The tower fills up after the first race.`
          : user ? <>You join the tower after your first scored round. <Link href="/lockin" className={styles.link}>Make your calls</Link></>
          : <>{CURRENT_SEASON} season points, updated after every race. <Link href="/lockin" className={styles.link}>Make your calls</Link></>}
      </p>
      {season.length === 0 ? (
        <div className="mt-10 max-w-3xl"><EmptyTower /></div>
      ) : (
        <div className="mt-10 grid items-start gap-16 lg:grid-cols-[1.35fr_1fr]">
          <section aria-labelledby="season-heading">
            <h2 id="season-heading" className={`${styles.h2} mb-4`}>Season</h2>
            <LeaderboardTable rows={season} caption={`Lock In ${CURRENT_SEASON} season standings`} highlightUserId={user?.id} ownRow={mine} showRounds emptyText="" />
          </section>
          {latestRound && (
            <section aria-labelledby="round-heading">
              <h2 id="round-heading" className={`${styles.h2} mb-4`}>{latestRound.fullName}</h2>
              <LeaderboardTable rows={toLeaderboardRows(latestRows)} caption={`Scores for the ${latestRound.fullName}`} highlightUserId={user?.id} emptyText="Nobody locked in for this round." />
              <Link href={`/lockin/${latestRound.slug}`} className={`${styles.secondary} mt-5`}>See the round</Link>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
