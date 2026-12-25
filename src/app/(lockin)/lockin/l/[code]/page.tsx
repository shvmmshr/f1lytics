import { CURRENT_SEASON } from "@/lib/season";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "@/components/lockin/game.module.css";
import { GameHeader } from "@/components/lockin/game-header";
import { ComingSoon } from "@/components/lockin/coming-soon";
import { LeaderboardTable } from "@/components/lockin/leaderboard-table";
import { JoinLeagueButton } from "@/components/lockin/league-forms";
import { ShareActions } from "@/components/lockin/share-actions";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { getLeagueByCode, getLeagueStandings, isLeagueMember } from "@/lib/lockin/queries";
import { createPageMetadata, SITE_URL } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const league = env.lockInEnabled ? await getLeagueByCode(code).catch(() => null) : null;
  return createPageMetadata({
    title: league ? `${league.name}: Lock In League` : "Lock In League",
    description: league ? `Join ${league.name} on Lock In and race your friends' F1 predictions across the ${CURRENT_SEASON} season.` : "A private Lock In league.",
    path: `/lockin/l/${code.toUpperCase()}`,
    noIndex: true,
  });
}

export default async function LeaguePage({ params }: Props) {
  const { code } = await params;
  if (!env.lockInEnabled) return <ComingSoon title="This league is not open yet" text="Leagues open together with accounts. Keep the invite link, and try the board while you wait." />;
  const league = await getLeagueByCode(code);
  if (!league) notFound();
  const user = await getCurrentUser();
  const [standings, member] = await Promise.all([getLeagueStandings(league.id), user ? isLeagueMember(user.id, league.id) : false]);
  const inviteUrl = `${SITE_URL}/lockin/l/${league.code}`;
  const scored = standings.some((row) => row.rounds > 0);

  return (
    <div className={styles.shell}>
      <GameHeader label="League" meta={`${CURRENT_SEASON} season · ${standings.length} ${standings.length === 1 ? "player" : "players"} · ${scored ? "Scoring" : "Level on zero"}`} title={league.name}>
        {standings.length} {standings.length === 1 ? "player" : "players"}. {scored ? `${CURRENT_SEASON} season points, updated after every race.` : "Everyone is level until the first race is scored."}
      </GameHeader>
      <div className={`${styles.split} mt-7`}>
        <section aria-label="Standings" className="order-2 lg:order-1">
          <LeaderboardTable rows={standings} caption={`${league.name} standings`} highlightUserId={user?.id} showRounds emptyText="Nobody has joined yet." />
        </section>
        <section aria-labelledby="invite-heading" className={`${styles.panel} order-1 lg:order-2`}>
          <p className={styles.panelHead}><span>{member ? "Invite" : "Private league"}</span><span>Free to join</span></p>
          <h2 id="invite-heading" className={styles.panelTitle}>{member ? "Bring a rival" : "Take them on"}</h2>
          {member ? (
            <>
              <p className="mt-3 text-text-secondary">Send the link, or read out the code.</p>
              <p className={styles.inviteCode}>{league.code}</p>
              <ShareActions url={inviteUrl} text={`Join my Lock In league "${league.name}" and call the F1 podium every weekend.`} />
            </>
          ) : (
            <>
              <p className="mb-6 mt-3 leading-relaxed text-text-secondary">Call pole, the podium and the fastest lap each race weekend. It is free, and your whole season counts here, whenever you join.</p>
              {user ? <JoinLeagueButton code={league.code} />
                : <Link href={`/lockin/sign-in?next=${encodeURIComponent(`/lockin/l/${league.code}`)}`} className={styles.primary}>Sign in to join</Link>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
