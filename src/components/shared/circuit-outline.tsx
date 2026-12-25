import outlines from "@/lib/data/circuit-outlines.json";
import type { VenueId } from "@/lib/constants/venues";
import { outlinePath } from "@/lib/track/geometry";

/** A circuit as one line. Inside a `group`, hovering drives a red lap around it. */
export function CircuitOutline({ venue, className = "" }: { venue: VenueId; className?: string }) {
  const path = outlinePath(outlines[venue]);
  return (
    <svg viewBox="-1080 -1080 2160 2160" className={`circuit-outline ${className}`} aria-hidden>
      <path d={path} />
      <path d={path} pathLength={1} data-lap />
    </svg>
  );
}
