import Link from "next/link";
import { F1, Mono, SectionHeader } from "@/components/shared/broadcast";
import type { Driver } from "@/lib/constants/drivers";
import type { Season } from "@/lib/season";
import { seasonPath } from "@/lib/season";
import type { HeadToHeadRecord } from "./profile-data";
import styles from "./profile.module.css";

interface Side { driver: Driver; points: number | null }

interface HeadToHeadProps {
  sides: readonly [Side, Side];
  record: HeadToHeadRecord;
  teamName: string;
  season: Season;
  shown: Season;
}

export function HeadToHead({ sides, record, teamName, season, shown }: HeadToHeadProps) {
  const [a, b] = sides;
  const rows: { label: string; values: readonly [number, number] }[] = record.races === 0 ? [] : [
    { label: "Finished ahead", values: record.finishedAhead },
    { label: "Started ahead", values: record.startedAhead },
  ];
  if (a.points !== null && b.points !== null) rows.push({ label: "Season points", values: [a.points, b.points] });
  return (
    <section aria-label="Head to head">
      <SectionHeader
        label="Head to head"
        right={<Mono style={{ fontSize: 11, color: F1.fg3, letterSpacing: "0.16em" }}>{record.races} {record.races === 1 ? "RACE" : "RACES"} · {shown}</Mono>}
      />
      <div className={styles.box}>
        <div className={styles.duelNames}>
          <Link href={seasonPath(season, `/drivers/${a.driver.slug}`)} className={styles.link}>{a.driver.lastName}</Link>
          <span aria-hidden>VS</span>
          <Link href={seasonPath(season, `/drivers/${b.driver.slug}`)} className={styles.link}>{b.driver.lastName}</Link>
        </div>
        <ul>
          {rows.map(({ label, values: [left, right] }) => (
            <li key={label} className={styles.duelRow}>
              <span>{label}</span>
              <b><span className="sr-only">{a.driver.lastName} </span>{left}</b>
              <b><span className="sr-only">{b.driver.lastName} </span>{right}</b>
              <div className={styles.duelBar} aria-hidden><i style={{ flex: `${left} 0 0px` }} /><i style={{ flex: `${right} 0 0px` }} /></div>
            </li>
          ))}
        </ul>
      </div>
      <p className={styles.note}>
        {record.races === 0
          ? `They did not start a Grand Prix together for ${teamName} in ${shown}.`
          : `From the ${record.races === 1 ? "one Grand Prix" : `${record.races} Grands Prix`} both started for ${teamName} in ${shown}. Points cover the whole season, sprints included.`}
      </p>
    </section>
  );
}
