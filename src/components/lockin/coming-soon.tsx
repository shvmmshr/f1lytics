import Link from "next/link";
import { nowMs } from "@/lib/clock";
import { getOpenRound } from "@/lib/lockin/rounds";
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
    <div className={`${styles.shell} grid items-center gap-12 ${children ? "lg:grid-cols-[1.1fr_1fr]" : ""}`}>
      <div>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.lede}>{text}</p>
        {next && <p className={styles.lede}>Next on the calendar is the {next.fullName}. {next.isSprint ? "Sprint qualifying" : "Qualifying"} is on {day.format(next.lockAtMs)} (UTC).</p>}
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/lockin" className={styles.primary}>Try the board</Link>
          <Link href="/lockin/daily" className={styles.secondary} style={{ minHeight: 52 }}>Play today’s Pit Wall</Link>
        </div>
      </div>
      {children}
    </div>
  );
}
