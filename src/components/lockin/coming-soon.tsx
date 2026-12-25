import Link from "next/link";
import styles from "./game.module.css";

/** Pages that need an account, while accounts are closed. The board and the daily game stay open. */
export function ComingSoon() {
  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>Accounts are not open yet</h1>
      <p className={styles.lede}>Leagues and leaderboards arrive with accounts. Until then you can fill in a practice card and play the daily strategy calls.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/lockin" className={styles.primary}>Try the board</Link>
        <Link href="/lockin/daily" className={styles.secondary} style={{ minHeight: 52 }}>Play today’s Pit Wall</Link>
      </div>
    </div>
  );
}
