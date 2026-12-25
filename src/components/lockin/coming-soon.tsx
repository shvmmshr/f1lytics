import Link from "next/link";
import { Brackets, F1 } from "@/components/shared/broadcast";
import { nowMs } from "@/lib/clock";
import { getOpenRound } from "@/lib/lockin/rounds";
import { GameTitle, Kicker } from "./game-header";
import styles from "./game.module.css";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

interface ComingSoonProps {
  title?: string;
  text?: string;
  /** What the page will hold, drawn empty. */
  children?: React.ReactNode;
}

/** Pages that need an account, while accounts are closed. The board and the daily game stay open. */
export function ComingSoon({
  title = "Accounts are not open yet",
  text = "Saved cards, leagues and the leaderboard arrive with accounts. Until then your practice card stays on this device.",
  children,
}: ComingSoonProps) {
  const next = getOpenRound(nowMs());
  return (
    <div className={`${styles.shell} grid items-center gap-8 lg:gap-10 ${children ? "lg:grid-cols-[1.1fr_1fr]" : ""}`}>
      <div className={`${styles.frame} ${children ? "" : "mx-auto w-full max-w-3xl"}`}>
        <Brackets color={F1.red} size={14} weight={2} />
        <Kicker label="Lock In" meta="Status · accounts closed · practice open" />
        <GameTitle>{title}</GameTitle>
        <p className={styles.lede}>{text}</p>
        {next && (
          <p className={styles.strip}>
            <span className={styles.label}>Next round</span>
            <span>Next on the calendar is the {next.fullName}. {next.isSprint ? "Sprint qualifying" : "Qualifying"} is on {day.format(next.lockAtMs)} (UTC).</span>
          </p>
        )}
        <div className={`${styles.actions} mt-7`}>
          <Link href="/lockin" className={styles.primary}>Try the board</Link>
          <Link href="/lockin/daily" className={`${styles.secondary} ${styles.tall}`}>Play today’s Pit Wall</Link>
        </div>
      </div>
      {children}
    </div>
  );
}
