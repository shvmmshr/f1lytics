"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTrackCanvas } from "@/hooks/use-track-canvas";
import type { VenueId } from "@/lib/constants/venues";
import { morph, type Shape } from "@/lib/track/geometry";
import { loadOutlines } from "@/lib/track/outlines";
import type { TrackCar } from "@/lib/track/renderer";
import styles from "./home.module.css";

export interface TourStop {
  id: VenueId;
  slug: string;
  round: number;
  place: string;
  fullName: string;
  circuit: string;
  date: string;
  lengthKm: string;
  corners: number;
  laps: number;
  isSprint: boolean;
  note?: string;
}

/** Share of the scroll between two rounds that the circuit holds still, at each end. */
const HOLD = 0.32;

/** Whole numbers are rounds at rest; fractions are part-way through a morph. */
function morphProgress(position: number): { from: number; t: number } {
  const from = Math.floor(position);
  const raw = Math.min(1, Math.max(0, (position - from - HOLD) / (1 - 2 * HOLD)));
  return { from, t: raw * raw * (3 - 2 * raw) };
}

/** Scroll through the calendar: one circuit redraws itself into the next while the field keeps lapping. */
export function SeasonTour({ season, stops, cars }: { season: number; stops: TourStop[]; cars: readonly TrackCar[] }) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const outlines = useRef<Record<VenueId, Shape> | null>(null);
  const position = useRef(0);
  const drawn = useRef("");
  const [active, setActive] = useState(0);

  const readPosition = useCallback(() => {
    const element = root.current;
    if (!element) return;
    const travel = element.offsetHeight - window.innerHeight;
    const share = travel > 0 ? Math.min(1, Math.max(0, -element.getBoundingClientRect().top / travel)) : 0;
    position.current = share * (stops.length - 1);
    setActive(Math.round(position.current));
  }, [stops.length]);

  useEffect(() => {
    const first = requestAnimationFrame(readPosition);
    window.addEventListener("scroll", readPosition, { passive: true });
    window.addEventListener("resize", readPosition);
    return () => {
      cancelAnimationFrame(first);
      window.removeEventListener("scroll", readPosition);
      window.removeEventListener("resize", readPosition);
    };
  }, [readPosition]);

  useTrackCanvas(canvas, {
    cars,
    lapSeconds: 15,
    trackWidth: 0.019,
    load: async () => {
      outlines.current = await loadOutlines();
      return outlines.current[stops[0].id];
    },
    beforeFrame: (renderer) => {
      if (!outlines.current) return;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const { from, t } = still ? { from: Math.round(position.current), t: 0 } : morphProgress(position.current);
      const key = `${from}:${t.toFixed(3)}`;
      if (key === drawn.current) return;
      drawn.current = key;
      const here = outlines.current[stops[from].id];
      const next = stops[from + 1];
      renderer.setShape(t > 0 && next ? morph(here, outlines.current[next.id], t) : here);
    },
  });

  const goTo = (index: number) => {
    const element = root.current;
    if (!element) return;
    const start = element.getBoundingClientRect().top + window.scrollY;
    const travel = element.offsetHeight - window.innerHeight;
    window.scrollTo({ top: start + (index / (stops.length - 1)) * travel });
  };

  const stop = stops[active];
  return (
    <section ref={root} className={styles.tour} style={{ "--rounds": stops.length } as React.CSSProperties} aria-label={`The ${season} calendar, round by round`}>
      <div className={styles.tourView}>
        <canvas ref={canvas} className={styles.tourCanvas} aria-hidden />
        <div className={styles.tourCopy}>
          <div key={stop.slug} className={styles.tourIn}>
            <p className={styles.tourRound}>Round {stop.round} of {stops.length}, {stop.date}</p>
            <h2 className={styles.tourName}>{stop.place}</h2>
            <p className={styles.tourFacts}>
              <span>{stop.circuit}</span>
              <span>{stop.lengthKm} km</span>
              <span>{stop.corners} corners</span>
              <span>{stop.laps} laps</span>
              {stop.isSprint && <span className={styles.tourNote}>Sprint weekend</span>}
              {stop.note && <span className={styles.tourNote}>{stop.note}</span>}
            </p>
          </div>
          <p className="mt-2 flex flex-wrap gap-x-7">
            <Link href={`/races/${stop.slug}`} className={styles.textLink}>{stop.fullName}</Link>
            <a href="#after-tour" className="inline-flex min-h-11 items-center text-sm text-text-muted hover:text-text-primary">Skip the tour</a>
          </p>
          <div className={styles.rail} role="group" aria-label="Jump to a round">
            {stops.map((item, index) => (
              <button key={item.slug} type="button" className={styles.tick} data-sprint={item.isSprint} aria-current={index === active ? "step" : undefined} aria-label={`Round ${item.round}, ${item.place}`} title={item.place} onClick={() => goTo(index)}><span /></button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
