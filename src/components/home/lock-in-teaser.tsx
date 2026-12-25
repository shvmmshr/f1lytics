import Link from "next/link";
import { Brackets, F1, Grid } from "@/components/shared/broadcast";
import type { RoundSummary } from "@/lib/lockin/rounds";
import styles from "./home.module.css";

export function LockInTeaser({ round, accountsOpen }: { round: RoundSummary | null; accountsOpen: boolean }) {
  return (
    <section className={`${styles.game} ${styles.section}`} aria-labelledby="game-heading">
      <div className={styles.inner}>
        {/* The one bracketed frame on this screen. */}
        <div className={styles.gamePanel}>
          <Grid opacity={0.35} size={40} />
          <span aria-hidden><Brackets color={F1.red} size={12} /></span>
          <div className={styles.gameInner}>
            <div>
              <p className={styles.kicker}><b>Lock In</b> · Free predictions game</p>
              <h2 id="game-heading" className={styles.heading}>{round ? `Call the ${round.fullName.replace(" Grand Prix", "")} podium` : "Call it before it happens"}</h2>
              <p className={styles.lede}>Lock In is our free predictions game. Pick pole, the podium and fastest lap before qualifying starts, then see how close you were.{accountsOpen ? "" : " The practice board is open now, no account needed."}</p>
              <div className={styles.gameButtons}>
                <Link href="/lockin" className={styles.gameButton}>{accountsOpen ? "Make your calls" : "Try the board"}</Link>
                <Link href="/lockin/daily" className={`${styles.gameButton} ${styles.gameButtonQuiet}`}>Play today’s Pit Wall</Link>
              </div>
            </div>
            <div className={styles.podium} aria-hidden>
              {[2, 1, 3].map((place) => <div key={place} className={styles.step}><span>P{place}</span><b>?</b></div>)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
