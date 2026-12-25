import Link from "next/link";
import styles from "@/components/lockin/game.module.css";
import { ComingSoon } from "@/components/lockin/coming-soon";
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
    <ol className={styles.result}>
      {STEPS.map(([title, text]) => <li key={title} className={`${styles.panel} grid gap-1`}><strong className="font-display text-2xl">{title}</strong><span className="text-text-secondary">{text}</span></li>)}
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
      <div className={`${styles.shell} grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]`}>
        <div>
          <h1 className={styles.title}>Beat the people you watch with</h1>
          <p className={styles.lede}>A league is a private leaderboard for you and your friends. Sign in to start one or join with a code.</p>
          <Link href="/lockin/sign-in?next=%2Flockin%2Fleagues" className={`${styles.primary} mt-8`}>Sign in</Link>
        </div>
        <HowLeaguesWork />
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>{leagues.length > 0 ? "Your leagues" : "Beat the people you watch with"}</h1>
      <p className={styles.lede}>{leagues.length > 0 ? "Every table updates when a race is scored." : "You are not in a league yet. Start one, or paste the code a friend sent you."}</p>
      {leagues.length > 0 && (
        <ul className="mt-10 grid gap-0.5">
          {leagues.map((league) => (
            <li key={league.id}>
              <Link href={`/lockin/l/${league.code}`} className={styles.leagueRow}>
                <strong>{league.name}</strong>
                <span>{league.members} {league.members === 1 ? "player" : "players"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-10 grid items-start gap-0.5 lg:grid-cols-2">
        <CreateLeagueForm />
        <JoinLeagueForm />
      </div>
    </div>
  );
}
