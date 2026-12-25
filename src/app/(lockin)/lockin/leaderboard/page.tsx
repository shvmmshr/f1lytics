import { CURRENT_SEASON } from "@/lib/season";
import Link from "next/link";
import styles from "@/components/lockin/game.module.css";
import { ComingSoon } from "@/components/lockin/coming-soon";
import { GameHeader } from "@/components/lockin/game-header";
import { EmptyTower, LeaderboardTable, toLeaderboardRows } from "@/components/lockin/leaderboard-table";
import { DataLabel, SectionHeader } from "@/components/shared/broadcast";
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

const SEASON_ROWS = 100;
const ROUND_ROWS = 25;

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
    getSeasonLeaderboard(SEASON_ROWS),
    getLatestSettledRaceDate(),
    user ? getUserSeason(user.id) : null,
  ]);
  const latestRound = latestDate ? getRoundByDate(latestDate) : undefined;
  const latestRows = latestRound ? await getRoundLeaderboard(latestRound.raceDate, ROUND_ROWS) : [];
  const roundRows = toLeaderboardRows(latestRows);

  return (
    <div className={styles.shell}>
      <GameHeader
        label="Leaderboard"
        meta={`${CURRENT_SEASON} season · ${season.length} on the tower${latestRound ? ` · Last scored: round ${latestRound.round}` : ""}`}
        title={season.length > 0 ? `${season[0].displayName} leads` : "First place is open"}
      >
        {mine ? <>You are <strong className="text-text-primary">{mine.rank === 1 ? "in front" : `in position ${mine.rank}`}</strong> with {mine.points} points from {mine.rounds} {mine.rounds === 1 ? "round" : "rounds"}.</>
          : season.length === 0 ? `Nobody has scored in ${CURRENT_SEASON} yet. The tower fills up after the first race.`
          : user ? <>You join the tower after your first scored round. <Link href="/lockin" className={styles.link}>Make your calls</Link></>
          : <>{CURRENT_SEASON} season points, updated after every race. <Link href="/lockin" className={styles.link}>Make your calls</Link></>}
      </GameHeader>
      {season.length === 0 ? (
        <div className="mt-7 max-w-3xl"><EmptyTower /></div>
      ) : (
        <div className={`${styles.split} mt-7`}>
          <section aria-label="Season">
            <SectionHeader label="Season" right={<DataLabel>Top {season.length} · points</DataLabel>} />
            <LeaderboardTable rows={season} caption={`Lock In ${CURRENT_SEASON} season standings`} highlightUserId={user?.id} ownRow={mine} showRounds emptyText="" />
          </section>
          {latestRound && (
            <section aria-label={latestRound.fullName}>
              <SectionHeader label={latestRound.fullName} right={<DataLabel>Round {latestRound.round} · {roundRows.length} listed</DataLabel>} />
              <LeaderboardTable rows={roundRows} caption={`Scores for the ${latestRound.fullName}`} highlightUserId={user?.id} emptyText="Nobody locked in for this round." />
              <Link href={`/lockin/${latestRound.slug}`} className={`${styles.secondary} mt-5`}>See the round</Link>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
