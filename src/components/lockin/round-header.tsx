import Link from "next/link";
import type { RoundState, RoundSummary } from "@/lib/lockin/rounds";
import styles from "./game.module.css";

const STATE_TEXT: Record<RoundState, string> = {
  upcoming: "This round is not open yet.",
  open: "Open for calls.",
  locked: "Calls are locked.",
  settling: "The race is over. Waiting for the official result.",
  settled: "The scores are final.",
};

export function RoundHeader({ round, state, players, children }: { round: RoundSummary; state: RoundState; players: number; children?: React.ReactNode }) {
  return (
    <header>
      <h1 className={styles.title}>{round.fullName}</h1>
      <p className={styles.lede}>
        {STATE_TEXT[state]} {players > 0 && `${players} ${players === 1 ? "player has" : "players have"} locked in. `}{children}{" "}
        <Link href={`/races/${round.slug}`} className={styles.link}>Race page</Link>
      </p>
    </header>
  );
}
