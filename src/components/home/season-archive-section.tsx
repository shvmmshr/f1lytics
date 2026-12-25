import Image from "next/image";
import Link from "next/link";
import { buildSeasonReview } from "@/lib/analytics/season-review";
import { nowMs } from "@/lib/clock";
import { showChampion } from "@/lib/home/champion";
import { SectionHeader } from "@/components/shared/broadcast";
import { ARCHIVE_SEASON, seasonPath } from "@/lib/season";
import { ChampionCelebration } from "./champion-celebration";
import { TitleRaceChart } from "./title-race-chart";
import styles from "./home.module.css";

const LINES = 5;

/** The season just gone: the champion, how the title was won, and every winner. */
export async function SeasonArchiveSection() {
  const review = await buildSeasonReview(ARCHIVE_SEASON);
  const [champion, runnerUp] = review.drivers;
  return (
    <section className={`${styles.archive} ${styles.section}`} aria-label={`The ${ARCHIVE_SEASON} season`}>
      <div className={styles.inner}>
        <SectionHeader label={`${ARCHIVE_SEASON} in the books`} right={<span className={styles.meta}>{review.rounds.length} races · Final classification</span>} />
        <div className={styles.champion} style={{ "--team": champion.color } as React.CSSProperties}>
          <span className={styles.championNumber} aria-hidden>{champion.wins}</span>
          <div className={styles.championPhoto} aria-hidden>
            <Image src="/drivers/antonelli-champion-2026.webp" alt="" width={280} height={805} />
          </div>
          <div className={styles.championCopy}>
            <p className={styles.kicker}><b>World champion</b> · {champion.teamName}</p>
            <h3 className={styles.heading}>{ARCHIVE_SEASON} belonged<br />to {champion.lastName}</h3>
            <p className={styles.lede} style={{ maxWidth: "44ch" }}>
              {champion.wins} wins from {review.rounds.length} races and a title won by {champion.points - runnerUp.points} points over {runnerUp.lastName}. {review.constructors[0].name} took the constructors’ championship with {review.constructors[0].points}.
            </p>
            <div className="mt-2 flex flex-wrap gap-x-7">
              <Link href={`/${ARCHIVE_SEASON}`} className={styles.textLink}>Open the {ARCHIVE_SEASON} season</Link>
              {showChampion(nowMs()) && <ChampionCelebration />}
            </div>
          </div>
          <dl className={`${styles.stats} ${styles.championStats}`}>
            <div className={styles.stat}><dt>Wins</dt><dd>{champion.wins}</dd></div>
            <div className={styles.stat}><dt>Podiums</dt><dd>{champion.podiums}</dd></div>
            <div className={styles.stat}><dt>Points</dt><dd>{champion.points}</dd></div>
            <div className={styles.stat}><dt>Title margin</dt><dd>{champion.points - runnerUp.points}<small>pts</small></dd></div>
          </dl>
        </div>
        <div className={`${styles.panel} ${styles.chartPanel}`}>
          <div className={styles.panelHead}>
            <h3>Title race · Points by round</h3>
            <span>Top {LINES} drivers</span>
          </div>
          <div className={styles.panelBody}>
            <TitleRaceChart
              lines={review.drivers.slice(0, LINES).map((driver) => ({ name: driver.lastName, points: driver.progression }))}
              rounds={review.rounds.map((round) => round.name)}
              championColor={champion.color}
            />
          </div>
        </div>
        <div className={`${styles.panel} ${styles.chartPanel}`}>
          <div className={styles.panelHead}>
            <h3>Every race winner</h3>
            <span>{review.rounds.length} rounds</span>
          </div>
          <ol className={styles.winners} aria-label={`Every ${ARCHIVE_SEASON} race winner`}>
            {review.rounds.map((round) => (
              <li key={round.slug}>
                <Link href={seasonPath(ARCHIVE_SEASON, `/races/${round.slug}`)} className={styles.winner} style={{ "--team": round.winnerColor } as React.CSSProperties} aria-label={`Round ${round.round}, ${round.name}: won by ${round.winner}`}>
                  <span className={styles.winnerCode}>{round.winnerCode}</span>
                  <span className={styles.winnerRace}>{round.city}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
