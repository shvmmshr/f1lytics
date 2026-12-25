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

/** Where the view sticks, under the header: `top` of .tourView in home.module.css. */
const STICKY_TOP = 64;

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
  /** Page offset where the tour starts and how far it scrolls, measured on resize so scrolling never reads layout. */
  const travel = useRef({ start: 0, length: 0 });
  const drawn = useRef({ from: -1, t: -1 });
  const [active, setActive] = useState(0);
  const lastIndex = Math.max(0, stops.length - 1);

  const readPosition = useCallback(() => {
    const { start, length } = travel.current;
    const share = length > 0 ? Math.min(1, Math.max(0, (window.scrollY - start) / length)) : 0;
    position.current = share * lastIndex;
    setActive(Math.round(position.current));
  }, [lastIndex]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const box = element.getBoundingClientRect();
      travel.current = { start: box.top + window.scrollY - STICKY_TOP, length: box.height - window.innerHeight + STICKY_TOP };
      readPosition();
    };
    // Watching the body also catches sections above the tour changing height.
    const sizes = new ResizeObserver(measure);
    sizes.observe(document.body);
    const nearby = new IntersectionObserver((entries) => {
      window.removeEventListener("scroll", readPosition);
      if (entries[entries.length - 1].isIntersecting) window.addEventListener("scroll", readPosition, { passive: true });
      readPosition();
    }, { rootMargin: "120px" });
    nearby.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      sizes.disconnect();
      nearby.disconnect();
      window.removeEventListener("scroll", readPosition);
      window.removeEventListener("resize", measure);
    };
  }, [readPosition]);

  useTrackCanvas(canvas, {
    sceneKey: `${season} ${stops.map((stop) => stop.id).join(" ")}`,
    cars,
    lapSeconds: 15,
    trackWidth: 0.019,
    load: async () => {
      outlines.current = await loadOutlines();
      drawn.current = { from: -1, t: -1 };
      return outlines.current[stops[0].id];
    },
    beforeFrame: (renderer, still) => {
      if (!outlines.current) return;
      const { from, t } = still ? { from: Math.round(position.current), t: 0 } : morphProgress(position.current);
      const last = drawn.current;
      if (from === last.from && Math.abs(t - last.t) < 0.001) return;
      last.from = from;
      last.t = t;
      const here = outlines.current[stops[from].id];
      const next = stops[from + 1];
      renderer.setShape(t > 0 && next ? morph(here, outlines.current[next.id], t) : here);
    },
  });

  const goTo = (index: number) => {
    const { start, length } = travel.current;
    window.scrollTo({ top: start + (lastIndex > 0 ? index / lastIndex : 0) * length });
  };

  const stop = stops[active];
  return (
    <section ref={root} className={styles.tour} style={{ "--rounds": stops.length } as React.CSSProperties} aria-label={`The ${season} calendar, round by round`}>
      <div className={styles.tourView}>
        <canvas ref={canvas} className={styles.tourCanvas} aria-hidden />
        <div className={styles.tourCopy}>
          <div key={stop.slug} className={styles.tourIn}>
            <p className={styles.tourRound}><b>Round {String(stop.round).padStart(2, "0")} of {stops.length}</b> · {stop.date}</p>
            <h2 className={styles.tourName}>{stop.place}</h2>
            <p className={styles.tourCircuit}>
              <span>{stop.circuit}</span>
              {stop.isSprint && <span className={styles.tourNote}>Sprint weekend</span>}
              {stop.note && <span className={styles.tourNote}>{stop.note}</span>}
            </p>
            <dl className={styles.tourFacts}>
              <div><dt>Length</dt><dd>{stop.lengthKm}<small>km</small></dd></div>
              <div><dt>Corners</dt><dd>{stop.corners}</dd></div>
              <div><dt>Laps</dt><dd>{stop.laps}</dd></div>
            </dl>
          </div>
          <p className={styles.tourLinks}>
            <Link href={`/races/${stop.slug}`} className={styles.textLink}>{stop.fullName}</Link>
            <a href="#after-tour" className={styles.quietLink}>Skip the tour</a>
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
