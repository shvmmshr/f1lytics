import type { VenueId } from "@/lib/constants/venues";
import type { Shape } from "./geometry";

/** Outlines are 48 KB, so the browser only gets them when a scene asks. Source and licence: docs/tracks.md. */
export async function loadOutlines(): Promise<Record<VenueId, Shape>> {
  return (await import("@/lib/data/circuit-outlines.json")).default;
}
