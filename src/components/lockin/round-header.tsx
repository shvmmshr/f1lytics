import Link from "next/link";
import type { RoundState, RoundSummary } from "@/lib/lockin/rounds";
import { GameHeader } from "./game-header";
import styles from "./game.module.css";

const STATE_TEXT: Record<RoundState, string> = {
  upcoming: "This round is not open yet.",
  open: "Open for calls.",
  locked: "Calls are locked.",
  settling: "The race is over. Waiting for the official result.",
  settled: "The scores are final.",
};

/** The round's state as it reads in the mono status line. */
const STATE_CODE: Record<RoundState, string> = { upcoming: "Not open", open: "Open", locked: "Locked", settling: "Awaiting result", settled: "Final" };

export function RoundHeader({ round, state, players, children }: { round: RoundSummary; state: RoundState; players: number; children?: React.ReactNode }) {
  const meta = (
    <>
      Round {round.round}{round.isSprint && " · Sprint weekend"} · <span className={styles.state} data-state={state}>{STATE_CODE[state]}</span>
      {players > 0 && ` · ${players} locked in`}
    </>
  );
  return (
    <GameHeader label="Lock In" meta={meta} title={round.fullName}>
      {STATE_TEXT[state]} {players > 0 && `${players} ${players === 1 ? "player has" : "players have"} locked in. `}{children}{" "}
      <Link href={`/races/${round.slug}`} className={styles.link}>Race page</Link>
    </GameHeader>
  );
}
