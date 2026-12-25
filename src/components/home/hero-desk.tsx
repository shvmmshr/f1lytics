"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Countdown, fullClock } from "@/components/home/countdown";
import { SessionSchedule } from "@/components/shared/session-schedule";
import type { RecentRace, StartingGrid } from "@/lib/api/weekend";
import { getRoundNumber, TEAMS, type Circuit } from "@/lib/constants";
import { getWeekendSchedule, SESSION_LABELS, type ActiveSession } from "@/lib/constants/sessions";
import { properName, raceHref, type HeroWeekend } from "@/lib/home/hero-copy";
import { CURRENT_SEASON, type Season } from "@/lib/season";
import styles from "./home.module.css";

export interface Standing {
  position: number;
  name: string;
  teamId: string;
  points: number;
}

const teamPaint = (color: string) => ({ "--team": color }) as CSSProperties;

const GRID_TITLES: Record<StartingGrid["status"], string> = {
  "qualifying-preview": "Qualifying order, grid not confirmed",
  "published-provisional": "Provisional starting grid",
  published: "Starting grid",
};

export function LastRaceCard({ race }: { race: RecentRace }) {
  return (
    <section className={styles.card} aria-labelledby="last-race-heading">
      <p className={styles.cardNote}>Last race, round {race.round}</p>
      <h2 id="last-race-heading" className={styles.cardTitle}>{race.name}</h2>
      <ol className={styles.rows}>
        {race.podium.map((row) => (
          <li key={row.position} className={styles.row} style={teamPaint(row.teamColor)}>
            <span className={styles.rowPlace}>{row.position}</span>
            <span className={styles.rowName}>{properName(row.driverName)}</span>
            {row.time && <span className={styles.rowValue}>{row.time}</span>}
          </li>
        ))}
      </ol>
      <Link href={raceHref(race)} className={styles.textLink}>Full results</Link>
    </section>
  );
}

interface NextRaceCardProps {
  race: Circuit;
  weekend: HeroWeekend | null;
  liveSession: ActiveSession | null;
  target: number | null;
  lockInOpen: boolean;
}

export function NextRaceCard({ race, weekend, liveSession, target, lockInOpen }: NextRaceCardProps) {
  const schedule = getWeekendSchedule(race.raceDate);
  const grid = weekend?.grid?.rows.length ? weekend.grid : null;
  return (
    <section className={styles.card} aria-labelledby="next-race-heading">
      {liveSession && (
        <Link href="/live" className={styles.liveLink}>
          <span>{SESSION_LABELS[liveSession.session].toLowerCase()} is scheduled now</span>
          <span className="shrink-0 underline underline-offset-4">Open timing</span>
        </Link>
      )}
      <p className={styles.cardNote}>{weekend ? "This weekend" : "Up next"}, round {getRoundNumber(race)}</p>
      <h2 id="next-race-heading" className={styles.cardTitle}>{race.fullName}</h2>
      <p className={styles.cardClock}><Countdown target={target} format={fullClock} placeholder="--d --h --m --s" /></p>

      {weekend?.sprintWinner && <p className="mt-4 text-sm text-text-secondary">{properName(weekend.sprintWinner.name)} won the sprint.</p>}
      {grid && (
        <>
          <h3 className={`${styles.cardNote} mt-5`}>{GRID_TITLES[grid.status]}</h3>
          <ol className={styles.gridRows}>
            {grid.rows.map((row) => (
              <li key={row.position} className={styles.row} style={teamPaint(row.teamColor)}>
                <span className={styles.rowPlace}>{row.position}</span>
                <span className={styles.rowName}>{properName(row.familyName)}</span>
              </li>
            ))}
          </ol>
          <Link href={`${raceHref(race)}#starting-grid`} className={styles.textLink}>Full grid</Link>
        </>
      )}
      {schedule && <div className="mt-5"><SessionSchedule schedule={schedule} variant="compact" /></div>}
      {lockInOpen && <Link href="/lockin" className={`${styles.textLink} mt-3`}>Call pole, the podium and fastest lap</Link>}
    </section>
  );
}

const VIEWS = [["drivers", "Drivers"], ["constructors", "Teams"]] as const;

export function StandingsCard({ drivers, constructors, season }: { drivers: Standing[]; constructors: Standing[]; season: Season }) {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("drivers");
  const rows = (view === "drivers" ? drivers : constructors).slice(0, 5);
  if (drivers.length === 0 && constructors.length === 0) {
    return <p className={`${styles.card} text-text-secondary`}>Championship standings are temporarily unavailable. The weekend schedule is still here.</p>;
  }
  return (
    <section className={styles.card} aria-labelledby="standings-heading">
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <div>
          <p className={styles.cardNote}>{season === CURRENT_SEASON ? "Championship" : "Final standings"}</p>
          <h2 id="standings-heading" className={styles.cardTitle}>{season} points</h2>
        </div>
        <div role="group" aria-label="Standings view" className="flex gap-5">
          {VIEWS.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={styles.viewButton}>{label}</button>
          ))}
        </div>
      </div>
      {rows.length === 0 && <p className="mt-4 text-sm text-text-secondary">This classification is not available yet.</p>}
      <ol className={styles.rows}>
        {rows.map((row) => (
          <li key={row.position} className={styles.row} style={teamPaint(TEAMS[row.teamId]?.color ?? "#84848F")}>
            <span className={styles.rowPlace}>{row.position}</span>
            <span className={styles.rowName}>{row.name}</span>
            <span className={styles.rowValue}>{row.points}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
