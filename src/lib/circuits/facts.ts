import currentReference from "@/lib/data/circuit-reference.json";
import archiveReference from "@/lib/data/archive/2026/circuit-reference.json";
import type { Circuit } from "@/lib/constants/circuits";
import type { VenueId } from "@/lib/constants/venues";
import type { Season } from "@/lib/season";

export interface CircuitFacts {
  firstGrandPrix: number;
  raceLaps: number;
  raceDistance: number;
  source: string;
  mapYear: number;
  length: number;
  turns: number;
  lapRecord: string;
  lapRecordHolder: string;
  lapRecordYear?: number;
  trackImage: string;
}

const FACTS: Record<Season, Partial<Record<VenueId, CircuitFacts>>> = {
  2027: currentReference,
  2026: archiveReference,
};

/** Refreshed by data:sync for the current season; source identities and race dates are reviewed separately. */
export function getCircuitFacts(circuit: Pick<Circuit, "id" | "season">): CircuitFacts {
  const facts = FACTS[circuit.season][circuit.id];
  if (!facts) throw new Error(`No ${circuit.season} reference for ${circuit.id}`);
  return facts;
}
