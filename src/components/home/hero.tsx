"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Countdown, headlineClock } from "@/components/home/countdown";
import { LastRaceCard, NextRaceCard, StandingsCard, type Standing } from "@/components/home/hero-desk";
import { LiveNow } from "@/components/home/live-now";
import { StartLights } from "@/components/home/start-lights";
import { useNextEvent } from "@/hooks/use-next-event";
import { useTrackCanvas } from "@/hooks/use-track-canvas";
import type { RecentRace } from "@/lib/api/weekend";
import { getCircuitFacts } from "@/lib/circuits/facts";
import { CIRCUIT_LIST, ROUND_COUNT, getRoundNumber } from "@/lib/constants";
import type { NextEvent } from "@/lib/constants/circuits";
import { getActiveHeadlineSession, type ActiveSession } from "@/lib/constants/sessions";
import { heroCopy, type HeroWeekend } from "@/lib/home/hero-copy";
import { CURRENT_SEASON, type Season } from "@/lib/season";
import { shapeFromPath } from "@/lib/track/geometry";
import type { TrackCar } from "@/lib/track/renderer";
import styles from "./home.module.css";

export type WeekendInfo = HeroWeekend;

/** When the start-lights animation in globals.css goes dark. */
const LIGHTS_OUT_SECONDS = 2.3;

/** Trailing full stop or comma in brand red: the broadcast lower-third flourish. */
function mark(text: string) {
  const end = /[.,]$/.exec(text);
  if (!end) return text;
  return <>{text.slice(0, -1)}<span className={styles.headlineStop}>{end[0]}</span></>;
}

interface HeroProps {
  driverStandings: Standing[];
  constructorStandings: Standing[];
  weekend: WeekendInfo | null;
  recentRace: RecentRace | null;
  /** Server-computed: the Lock In game is configured and the next round accepts calls. */
  lockInOpen: boolean;
  initialEvent?: NextEvent;
  initialNow: number;
  /** The season the standings belong to; differs from the current one before the first points. */
  standingsSeason: Season;
  /** Outline of the next circuit as an SVG path, or null once the season has ended. */
  outline: string | null;
  cars: readonly TrackCar[];
  /** Sizes of the current entry list, counted on the server so the catalogs stay out of this bundle. */
  entry: { drivers: number; teams: number };
}

export function Hero({ driverStandings, constructorStandings, weekend, recentRace, lockInOpen, initialEvent, initialNow, standingsSeason, outline, cars, entry }: HeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const event = useNextEvent(initialEvent);
  const nextRace = event?.circuit;

  // Live-session awareness (quali / sprint quali / sprint / race only): the same
  // client-side schedule check the navbar dot uses; null until mounted so the
  // SSR and first client render agree.
  const [copyTime, setCopyTime] = useState(initialNow);
  const [liveSession, setLiveSession] = useState<ActiveSession | null>(null);
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      setCopyTime(now);
      setLiveSession(getActiveHeadlineSession(now));
    };
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);
  // Count down to the next event: on sprint weekends that is the sprint, not the Sunday race.
  const targetTime = event ? new Date(`${event.eventDate}T${event.eventTime}`).getTime() : null;

  // The headline is generated from season state, not a slogan: see src/lib/home/hero-copy.ts.
  const current = standingsSeason === CURRENT_SEASON;
  const copy = heroCopy({
    now: copyTime,
    liveSession,
    nextRace: nextRace ?? null,
    eventType: event?.eventType ?? null,
    weekend,
    recentRace,
    leader: current ? driverStandings[0] : undefined,
    runnerUp: current ? driverStandings[1] : undefined,
  });

  const startLights = () => {
    const hero = heroRef.current;
    if (hero && !hero.dataset.running) hero.dataset.running = "true";
  };
  useTrackCanvas(canvasRef, outline === null ? null : {
    sceneKey: outline,
    cars,
    launchAt: LIGHTS_OUT_SECONDS,
    load: () => shapeFromPath(outline),
    // The gantry waits for the first frame, so both reach lights out together.
    beforeFrame: startLights,
    onUnavailable: startLights,
  });

  const facts = nextRace ? getCircuitFacts(nextRace) : null;
  const round = nextRace ? getRoundNumber(nextRace) : undefined;
  const scheduled = CIRCUIT_LIST.filter((c) => !c.cancelled);

  return (
    // With no circuit to draw nothing would start the lights, so they start by themselves.
    <section ref={heroRef} data-running={outline === null ? "true" : undefined} className={styles.hero}>
      {outline !== null && (
        <div className={styles.stage} aria-hidden>
          <canvas ref={canvasRef} className={styles.stageCanvas} />
          <noscript>
            <svg viewBox="-1150 -1150 2300 2300" className={styles.stageFallback}><path d={outline} /></svg>
          </noscript>
        </div>
      )}

      <div className={`${styles.heroTop} ${outline === null ? styles.heroTopAlone : ""}`}>
        <div className="min-w-0">
          <div className={styles.eyebrow}>
            <StartLights size={12} />
            <p>{copy.eyebrow}</p>
          </div>

          {/* The clock is a sibling of the h1 and hidden from assistive tech, so
              the heading reads "Lights out, British Grand Prix", never "--:--". */}
          <h1 className={styles.headline}>
            {mark(copy.line1)}
            {copy.line2 && <><br /><span className={styles.headlineOutlined}>{mark(copy.line2)}</span></>}
            {copy.srSuffix && <span className="sr-only">{copy.srSuffix}</span>}
          </h1>
          {copy.clock && (
            <div aria-hidden className={`${styles.headline} ${styles.headlineClock}`}>
              {/* A name can take the headline (pole, sprint winner); then the clock needs its own label. */}
              {copy.clock.label ? <span className={styles.clockLabel}>{copy.clock.label}</span> : "IN "}
              <Countdown target={targetTime} format={headlineClock} placeholder="--:--:--" />
            </div>
          )}

          <p className={styles.heroText}>{copy.description}</p>
          <div className={styles.heroButtons}>
            <Link href={copy.primary.href} className={styles.heroButton}>{copy.primary.label}</Link>
            <Link href={copy.secondary.href} className={`${styles.heroButton} ${styles.heroButtonQuiet}`}>{copy.secondary.label}</Link>
          </div>

          {nextRace && facts && (
            <p className={styles.stageCaption}>
              <b>On track</b>
              <Link href={`/circuits/${nextRace.slug}`}>{nextRace.name}</Link>
              <span>{nextRace.length.toFixed(3)} km</span>
              <span>{nextRace.turns} corners</span>
              <span>{facts.raceLaps} laps</span>
              <i>Laps shown are an animation.</i>
            </p>
          )}
        </div>

        {/* Live session panel: renders nothing outside a session window */}
        <div className="min-w-0 self-end"><LiveNow /></div>
      </div>

      {/* The board: season counts in cells, then one segment per round (red is raced, white is next, amber marks a sprint weekend). */}
      <div className={styles.board}>
        <div className={styles.boardInner}>
          <dl className={styles.stats}>
            <div className={styles.stat}><dt>{round === undefined ? "Rounds" : "Round"}</dt><dd>{round === undefined ? ROUND_COUNT : <>{String(round).padStart(2, "0")}<small>/{ROUND_COUNT}</small></>}</dd></div>
            <div className={styles.stat}><dt>Drivers</dt><dd>{entry.drivers}</dd></div>
            <div className={styles.stat}><dt>Teams</dt><dd>{entry.teams}</dd></div>
            <div className={styles.stat}><dt>Circuits</dt><dd>{scheduled.length}</dd></div>
          </dl>
          <Link href="/calendar" className={styles.progress} aria-label={`${CURRENT_SEASON} calendar, ${round === undefined ? "season finished" : `round ${round} of ${ROUND_COUNT} is next`}`}>
            <span className={styles.progressBars} aria-hidden>
              {scheduled.map((c) => (
                <span key={c.id} data-state={!nextRace || c.round < nextRace.round ? "done" : c.round === nextRace.round ? "next" : undefined} data-sprint={c.isSprint || undefined} />
              ))}
            </span>
            <span className="shrink-0">{round === undefined ? "Season finished" : `${ROUND_COUNT - round + 1} to race`}</span>
          </Link>
        </div>
      </div>

      {/* The desk under the start: whichever of these the weekend has produced. */}
      <div className={styles.desk}>
        <div className={styles.deskCards}>
          {recentRace && recentRace.podium.length > 0 && <LastRaceCard race={recentRace} />}
          {/* The clock can move to the next race before the server's weekend data does. */}
          {nextRace && <NextRaceCard race={nextRace} weekend={weekend?.raceSlug === nextRace.slug ? weekend : null} liveSession={liveSession} target={targetTime} lockInOpen={lockInOpen} />}
          <StandingsCard drivers={driverStandings} constructors={constructorStandings} season={standingsSeason} />
        </div>
      </div>

    </section>
  );
}
