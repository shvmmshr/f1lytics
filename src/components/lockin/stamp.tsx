import type { PickScore } from "@/lib/lockin/scoring";
import styles from "./card.module.css";

const TEXT = { hit: "Called it", close: "Close", miss: "Cooked" } as const;

/** The verdict on one call. Slightly rotated so it reads as applied, not printed. Nothing until the call is settled. */
export function Stamp({ score }: { score: PickScore | null }) {
  if (!score || score.stamp === "pending") return null;
  return (
    <span className="inline-flex" data-stamp>
      <span className={styles.stamp} data-kind={score.stamp}>{TEXT[score.stamp]}{score.points > 0 && <span>+{score.points}</span>}</span>
    </span>
  );
}
