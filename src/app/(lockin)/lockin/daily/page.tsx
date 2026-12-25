import { DailyGame } from "@/components/lockin/daily-game";
import { GameHeader } from "@/components/lockin/game-header";
import styles from "@/components/lockin/game.module.css";
import { nowMs } from "@/lib/clock";
import { getDailyChallenge } from "@/lib/lockin/daily";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Pit Wall: the daily F1 strategy challenge",
  description: "Three race strategy puzzles every day. Make the call, see why it works and share your score. Free, with no account needed.",
  path: "/lockin/daily",
});

export default function DailyPage() {
  const challenge = getDailyChallenge(nowMs());
  return (
    <div className={styles.shell}>
      <GameHeader label="Pit Wall" meta={`No. ${challenge.number} · ${challenge.day} UTC · ${challenge.calls.length} calls · Practice puzzles`} title="You have the pit wall">
        Three strategy calls a day, one attempt at each. Everything you need is on the screen.
      </GameHeader>
      <DailyGame key={challenge.day} challenge={challenge} />
      <p className={`${styles.small} mt-5 max-w-prose`}>Simplified puzzles, not real race data. Scores stay on this device and do not count towards the season.</p>
    </div>
  );
}
