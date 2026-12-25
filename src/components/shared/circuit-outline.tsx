import outlines from "@/lib/data/circuit-outlines.json";
import type { VenueId } from "@/lib/constants/venues";
import type { Shape } from "@/lib/track/geometry";

/** Largest error, in outline units, a thumbnail may have: under a pixel at 200px wide. */
const TOLERANCE = 9;

/** Douglas-Peucker on a closed loop: drops points a thumbnail cannot show. */
export function simplifyLoop(shape: Shape, tolerance = TOLERANCE): number[] {
  const count = shape.length / 2;
  const keep = new Set([0]);
  const reduce = (from: number, to: number) => {
    const ax = shape[from * 2], ay = shape[from * 2 + 1];
    const end = (to % count) * 2;
    const dx = shape[end] - ax, dy = shape[end + 1] - ay;
    const span = Math.hypot(dx, dy);
    let worst = tolerance, index = -1;
    for (let i = from + 1; i < to; i++) {
      const px = shape[i * 2] - ax, py = shape[i * 2 + 1] - ay;
      // The whole loop starts and ends on one point, so measure plain distance there.
      const error = span === 0 ? Math.hypot(px, py) : Math.abs(px * dy - py * dx) / span;
      if (error > worst) { worst = error; index = i; }
    }
    if (index < 0) return;
    keep.add(index);
    reduce(from, index);
    reduce(index, to);
  };
  reduce(0, count);
  return [...keep].sort((a, b) => a - b).flatMap((i) => [Math.round(shape[i * 2]), Math.round(shape[i * 2 + 1])]);
}

/**
 * A circuit as one line. Inside a `group`, hovering drives a red lap around it.
 * The points are sent once: the lap is a <use> of the same shape, which inherits its stroke.
 */
export function CircuitOutline({ venue, className = "" }: { venue: VenueId; className?: string }) {
  const id = `outline-${venue}`;
  return (
    <svg viewBox="-1080 -1080 2160 2160" className={`circuit-outline ${className}`} aria-hidden>
      <g stroke="#3f3f46"><polygon id={id} points={simplifyLoop(outlines[venue]).join(" ")} pathLength={1} /></g>
      <use href={`#${id}`} data-lap="" />
    </svg>
  );
}
