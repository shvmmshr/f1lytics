import Link from "next/link";
import outlines from "@/lib/data/circuit-outlines.json";
import { getCircuits, type Circuit } from "@/lib/constants/circuits";
import { venueChanges } from "@/lib/home/tour-stops";
import { ARCHIVE_SEASON, CURRENT_SEASON, seasonPath } from "@/lib/season";
import { outlinePath } from "@/lib/track/geometry";
import { SectionHeader } from "@/components/shared/broadcast";
import styles from "./home.module.css";

/** Every third point is plenty at 64 pixels, and a third of the page weight. */
const ICON_POINTS = 3;

function Outline({ circuit, gone = false }: { circuit: Circuit; gone?: boolean }) {
  return (
    <Link href={seasonPath(circuit.season, `/circuits/${circuit.slug}`)} className={styles.outlineItem} data-gone={gone}>
      <svg viewBox="-1080 -1080 2160 2160" aria-hidden><path d={outlinePath(outlines[circuit.id], ICON_POINTS)} /></svg>
      <span>{circuit.city}</span>
    </Link>
  );
}

const sprintCount = (season: typeof CURRENT_SEASON) => getCircuits(season).filter((c) => c.isSprint && !c.cancelled).length;

/** Reviewed 25 Dec 2026. Sources: formula1.com sprint and calendar articles, Autosport on the power split, team launch notices. */
export function WhatsNew() {
  const { added, dropped } = venueChanges();
  return (
    <section id="after-tour" className={`${styles.section} scroll-mt-16`} aria-label={`What changes in ${CURRENT_SEASON}`}>
      <div className={styles.inner}>
        <SectionHeader label={`What changes in ${CURRENT_SEASON}`} right={<span className={styles.meta}>{CURRENT_SEASON} against {ARCHIVE_SEASON}</span>} />
        <div className={styles.changes}>
          <div className={styles.change}>
            <p className={styles.changeTag}><b>01</b>Format</p>
            <h3>More sprints than ever</h3>
            <p>{sprintCount(CURRENT_SEASON)} weekends have a sprint, up from {sprintCount(ARCHIVE_SEASON)}. Sakhir, Melbourne, Suzuka, Monaco and Abu Dhabi hold one for the first time. Points stay as they were, from 8 for the winner to 1 for eighth.</p>
          </div>
          <div className={styles.change}>
            <p className={styles.changeTag}><b>02</b>Calendar</p>
            <h3>Circuits coming in</h3>
            <div>
              <p>Portimão and Istanbul Park are back. Sakhir and Jeddah return after their {ARCHIVE_SEASON} races were called off.</p>
              <div className={`${styles.outlines} mt-4`}>{added.map((c) => <Outline key={c.id} circuit={c} />)}</div>
            </div>
          </div>
          <div className={styles.change}>
            <p className={styles.changeTag}><b>03</b>Calendar</p>
            <h3>Circuits going out</h3>
            <div className={styles.outlines}>{dropped.map((c) => <Outline key={c.id} circuit={c} gone />)}</div>
          </div>
          <div className={styles.change}>
            <p className={styles.changeTag}><b>04</b>Power unit</p>
            <h3>Less electric, more engine</h3>
            <p>The power split moves to 58 percent combustion and 42 percent electric, the first step towards 60 and 40 in 2028.</p>
          </div>
          <div className={styles.change}>
            <p className={styles.changeTag}><b>05</b>Dates</p>
            <h3>Before the first race</h3>
            <dl className={styles.dates}>
              {[
                ["8 February", "Williams shows the FW50 in London"],
                ["17 February", "Ferrari at Fiorano, Alpine in Milan"],
                ["18 February", "All eleven teams on stage in Milan"],
                ["24 to 27 February", "Testing in Bahrain"],
                ["12 March", "First practice in Bahrain"],
              ].map(([date, event]) => <div key={date}><dt>{date}</dt><dd>{event}</dd></div>)}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
