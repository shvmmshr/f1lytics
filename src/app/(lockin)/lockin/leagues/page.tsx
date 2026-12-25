import Link from "next/link";
import styles from "@/components/lockin/game.module.css";
import { ComingSoon } from "@/components/lockin/coming-soon";
import { GameHeader } from "@/components/lockin/game-header";
import { CreateLeagueForm, JoinLeagueForm } from "@/components/lockin/league-forms";
import { env } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserLeagues } from "@/lib/lockin/queries";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Lock In Leagues: Play F1 Predictions With Friends",
  description: "Start a private Lock In league, share the invite link, and race your friends on the season leaderboard.",
  path: "/lockin/leagues",
});

const STEPS = [
  ["Name it", "Your friends see the name when they open the invite."],
  ["Send the link", "Anyone with the link can join, up to 200 players."],
  ["Race each other", "One card per round counts in every league you are in."],
] as const;

function HowLeaguesWork() {
  return (
    <ol className={styles.steps}>
      {STEPS.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}
    </ol>
  );
}

export default async function LeaguesPage() {
  if (!env.lockInEnabled) {
    return (
      <ComingSoon title="Beat the people you watch with" text="A league is a private leaderboard for you and your friends. Leagues open together with accounts.">
        <HowLeaguesWork />
      </ComingSoon>
    );
  }
  const user = await getCurrentUser();
  const leagues = user ? await getUserLeagues(user.id) : [];

  if (!user) {
    return (
      <div className={styles.shell}>
        <GameHeader label="Leagues" meta={`Private · ${STEPS.length} steps · up to 200 players`} title="Beat the people you watch with">
          A league is a private leaderboard for you and your friends. Sign in to start one or join with a code.
        </GameHeader>
        <div className={`${styles.split} mt-7`}>
          <HowLeaguesWork />
          <div className={styles.panel}>
            <p className={styles.panelHead}><span>Account needed</span></p>
            <Link href="/lockin/sign-in?next=%2Flockin%2Fleagues" className={styles.primary}>Sign in</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <GameHeader label="Leagues" meta={`${leagues.length} ${leagues.length === 1 ? "league" : "leagues"} joined · up to 200 players each`} title={leagues.length > 0 ? "Your leagues" : "Beat the people you watch with"}>
        {leagues.length > 0 ? "Every table updates when a race is scored." : "You are not in a league yet. Start one, or paste the code a friend sent you."}
      </GameHeader>
      {leagues.length > 0 && (
        <ul className={styles.rows}>
          {leagues.map((league) => (
            <li key={league.id}>
              <Link href={`/lockin/l/${league.code}`} className={styles.leagueRow}>
                <strong>{league.name}</strong>
                <span>{league.members} {league.members === 1 ? "player" : "players"} <span aria-hidden>→</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className={`${styles.split} ${styles.even} mt-7`}>
        <CreateLeagueForm />
        <JoinLeagueForm />
      </div>
    </div>
  );
}
