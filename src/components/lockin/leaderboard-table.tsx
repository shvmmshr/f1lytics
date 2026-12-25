import { PosPill } from "@/components/shared/broadcast";
import { Reveal } from "./reveal";
import styles from "./tower.module.css";

export interface LeaderboardRow {
  userId: string;
  displayName: string;
  tier: "free" | "supporter";
  points: number;
  exactHits: number;
  rank: number;
  /** Rounds played (season) or omitted (round). */
  rounds?: number;
}

/** Round scores carry a rank once the race has settled; before that there is no order to show. */
export function toLeaderboardRows(scores: (Omit<LeaderboardRow, "rank" | "rounds"> & { rank: number | null })[]): LeaderboardRow[] {
  return scores.flatMap(({ userId, displayName, tier, points, exactHits, rank }) => rank === null ? [] : [{ userId, displayName, tier, points, exactHits, rank }]);
}

interface LeaderboardTableProps {
  rows: LeaderboardRow[];
  /** Names the table for screen readers. */
  caption: string;
  emptyText: string;
  highlightUserId?: string | null;
  showRounds?: boolean;
  /** The player's own row, shown under the table when they are below the last row listed. */
  ownRow?: LeaderboardRow | null;
}

/** The tower before anyone has scored. */
export function EmptyTower() {
  return (
    <div className={styles.empty} aria-hidden>
      <p className={styles.emptyHead}><span>Pos · Player</span><span>Points</span></p>
      {[1, 2, 3, 4, 5].map((place) => <div key={place}><b><PosPill pos={place} /></b><i style={{ width: `${62 - place * 8}%` }} /><i /></div>)}
    </div>
  );
}

export function LeaderboardTable({ rows, caption, emptyText, highlightUserId = null, showRounds = false, ownRow = null }: LeaderboardTableProps) {
  if (rows.length === 0) {
    return (
      <div>
        <p className="mb-4 max-w-prose font-mono text-[11px] uppercase leading-relaxed tracking-[0.16em] text-text-muted">{emptyText}</p>
        <EmptyTower />
      </div>
    );
  }
  const best = rows[0].points;
  const outside = ownRow && !rows.some((row) => row.userId === ownRow.userId) ? ownRow : null;

  const renderRow = (row: LeaderboardRow) => {
    const leader = row.rank === 1;
    const me = row.userId === highlightUserId;
    return (
      <tr key={row.userId} className={styles.row} data-row data-leader={leader} data-me={me}>
        <td className={styles.pos}><PosPill pos={row.rank} /></td>
        <td className={styles.player}>
          <span className={styles.name}>
            <b title={row.displayName}>{row.displayName}</b>
            {me && <em>You</em>}
            {row.tier === "supporter" && <small>Supporter</small>}
          </span>
          <span className={styles.bar} style={{ "--share": best > 0 ? row.points / best : 0 } as React.CSSProperties} aria-hidden />
        </td>
        <td className={styles.gap}>{leader ? "Leader" : best - row.points}</td>
        <td className={styles.extra}>{row.exactHits}</td>
        {showRounds && <td className={styles.extra}>{row.rounds ?? 0}</td>}
        <td className={styles.points}>{row.points}</td>
      </tr>
    );
  };

  return (
    <Reveal>
      <table className={styles.tower}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={styles.pos}>Pos</th>
            <th scope="col" className={styles.player}>Player</th>
            <th scope="col" className={styles.gap}>Behind</th>
            <th scope="col" className={styles.extra}>Exact</th>
            {showRounds && <th scope="col" className={styles.extra}>Rounds</th>}
            <th scope="col" className={styles.points}>Points</th>
          </tr>
        </thead>
        <tbody>{rows.map(renderRow)}</tbody>
        {outside && <tbody><tr className={styles.pinned}><td>Your place</td></tr>{renderRow(outside)}</tbody>}
      </table>
    </Reveal>
  );
}
