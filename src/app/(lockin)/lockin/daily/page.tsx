import { DailyGame } from "@/components/lockin/daily-game";
import styles from "@/components/lockin/game.module.css";
import { nowMs } from "@/lib/clock";
import { getDailyChallenge } from "@/lib/lockin/daily";
import { createPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Pit Wall: the daily F1 strategy challenge",
  description: "Three race strategy puzzles every day. Make the call, see why it works and share your score. Free, with no account needed.",
  path: "/lockin/daily",
  imageEyebrow: "LOCK IN · DAILY PIT WALL",
});

export default function DailyPage() {
  const challenge = getDailyChallenge(nowMs());
  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>You have the pit wall</h1>
      <p className={styles.lede}>Three strategy calls a day, one attempt at each. Everything you need is on the screen.</p>
      <DailyGame key={challenge.day} challenge={challenge} />
      <p className={`${styles.small} mt-5 max-w-prose`}>Simplified puzzles, not real race data. Scores stay on this device and do not count towards the season.</p>
    </div>
  );
}
