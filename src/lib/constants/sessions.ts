import currentSessions from "@/lib/data/session-reference.json";
import archiveSessions from "@/lib/data/archive/2026/session-reference.json";

/**
 * Full race-weekend session schedules (UTC), kept in the repository so no
 * runtime fetch is needed. Keyed by RACE DATE, not round number, because
 * Jolpica renumbers rounds when races are cancelled (see getApiRound).
 *
 * Sprint weekends carry sprintQualifying + sprint instead of fp2/fp3.
 */

export interface WeekendSchedule {
  /** ISO 8601 UTC datetimes, e.g. "2026-03-06T01:30:00Z" */
  fp1?: string;
  fp2?: string;
  fp3?: string;
  sprintQualifying?: string;
  sprint?: string;
  qualifying?: string;
  race: string;
}

/** Both seasons share one map because race dates never collide. */
export const WEEKEND_SCHEDULES: Record<string, WeekendSchedule> = { ...archiveSessions, ...currentSessions };

/** Look up a weekend's sessions by the race's date string ("YYYY-MM-DD"). */
export function getWeekendSchedule(raceDate: string): WeekendSchedule | undefined {
  return WEEKEND_SCHEDULES[raceDate];
}

/**
 * Approximate broadcast duration of each session type, in ms. Generous so the
 * "live" window covers the full session plus the cool-down/podium, without
 * bleeding into the next one. Used purely to decide whether something is
 * on-track right now (e.g. the navbar LIVE indicator) — not for exact timing.
 */
export const SESSION_DURATIONS_MS: Record<keyof WeekendSchedule, number> = {
  fp1: 75 * 60_000,
  fp2: 75 * 60_000,
  fp3: 75 * 60_000,
  sprintQualifying: 60 * 60_000,
  sprint: 75 * 60_000,
  qualifying: 75 * 60_000,
  race: 150 * 60_000,
};

export interface ActiveSession {
  /** Race-date key of the weekend this session belongs to. */
  raceDate: string;
  /** Which session is currently running. */
  session: keyof WeekendSchedule;
}

/**
 * Return the session (FP1/FP2/FP3/SQ/Sprint/Quali/Race) that is on-track at
 * `nowMs`, or null if nothing is live. Schedule-based (no network), so it can
 * gate UI like the navbar LIVE dot purely from the baked calendar.
 */
/** Display names for each session key, for LIVE banners and labels. */
export const SESSION_LABELS: Record<keyof WeekendSchedule, string> = {
  fp1: "PRACTICE 1",
  fp2: "PRACTICE 2",
  fp3: "PRACTICE 3",
  sprintQualifying: "SPRINT QUALIFYING",
  sprint: "SPRINT",
  qualifying: "QUALIFYING",
  race: "RACE",
};

/**
 * Competitive sessions that warrant the site-wide LIVE treatment (navbar red
 * dot, homepage banner). Practice sessions deliberately excluded.
 */
const HEADLINE_SESSIONS = new Set<keyof WeekendSchedule>([
  "sprintQualifying",
  "sprint",
  "qualifying",
  "race",
]);

/**
 * Like getActiveSession, but only for quali / sprint quali / sprint / race —
 * returns null while a practice session is running.
 */
export function getActiveHeadlineSession(nowMs: number): ActiveSession | null {
  const active = getActiveSession(nowMs);
  return active && HEADLINE_SESSIONS.has(active.session) ? active : null;
}

export function getActiveSession(nowMs: number): ActiveSession | null {
  for (const raceDate of Object.keys(WEEKEND_SCHEDULES)) {
    const sched = WEEKEND_SCHEDULES[raceDate];
    for (const key of Object.keys(sched) as (keyof WeekendSchedule)[]) {
      const iso = sched[key];
      if (!iso) continue;
      const start = new Date(iso).getTime();
      const end = start + SESSION_DURATIONS_MS[key];
      if (nowMs >= start && nowMs <= end) {
        return { raceDate, session: key };
      }
    }
  }
  return null;
}

/** How early the live path may connect before a session, and how long it may
 *  stay connected past the nominal end (rain delays, red flags, podium). */
const LIVE_WINDOW_LEAD_MS = 30 * 60_000;
const LIVE_WINDOW_TAIL_MS = 120 * 60_000;

/**
 * The scheduled session whose generous live window contains `nowMs`, or null.
 * Used to decide whether the live relay may negotiate and whether a "locked
 * live" state is plausible. F1's StreamingStatus says "Available" for whole
 * weekends, so on its own it presents finished sessions as live.
 *
 * Windows overlap on a busy day (one session's tail reaches into the next
 * one's lead), so candidates are ranked: running now, then about to start,
 * then recently ended. Ties go to the nearest start.
 */
export function getLiveWindowSession(nowMs: number): ActiveSession | null {
  let best: { session: ActiveSession; rank: number; distance: number } | null = null;
  for (const raceDate of Object.keys(WEEKEND_SCHEDULES)) {
    const sched = WEEKEND_SCHEDULES[raceDate];
    for (const key of Object.keys(sched) as (keyof WeekendSchedule)[]) {
      const iso = sched[key];
      if (!iso) continue;
      const start = new Date(iso).getTime();
      const end = start + SESSION_DURATIONS_MS[key];
      if (nowMs < start - LIVE_WINDOW_LEAD_MS || nowMs > end + LIVE_WINDOW_TAIL_MS) continue;
      const rank = nowMs >= start && nowMs <= end ? 0 : nowMs < start ? 1 : 2;
      const distance = Math.abs(nowMs - start);
      if (!best || rank < best.rank || (rank === best.rank && distance < best.distance)) {
        best = { session: { raceDate, session: key }, rank, distance };
      }
    }
  }
  return best?.session ?? null;
}
