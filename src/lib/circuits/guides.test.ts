import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getCircuitBySlug, getCircuits } from "@/lib/constants/circuits";
import { SEASONS } from "@/lib/season";
import { getCircuitFacts } from "./facts";
import { CIRCUIT_GUIDES } from "./guides";

describe("circuit reference integrity", () => {
  it.each(SEASONS.flatMap(getCircuits))("provides a sourced guide and valid local map for $season $name", circuit => {
    const facts = getCircuitFacts(circuit);
    const guide = CIRCUIT_GUIDES[circuit.id];
    expect(facts).toBeDefined();
    expect(guide.sections).toHaveLength(3);
    expect(facts.firstGrandPrix).toBeGreaterThanOrEqual(1950);
    expect(facts.raceLaps).toBeGreaterThan(30);
    expect(new URL(facts.source).hostname).toBe("www.formula1.com");
    for (const [turns] of guide.sections) for (const turn of turns.match(/\d+/g) ?? []) expect(Number(turn)).toBeLessThanOrEqual(circuit.turns);
    const file = join(process.cwd(), "public", circuit.trackImage);
    expect(existsSync(file)).toBe(true);
    if (!circuit.cancelled) {
      const bytes = readFileSync(file);
      expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
      expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
      expect(bytes.byteLength).toBeLessThan(300000);
      expect([2026, circuit.season]).toContain(facts.mapYear);
    }
  });
  it("uses the revised Madrid and Barcelona layouts", () => {
    expect(getCircuitBySlug("madrid-gp")?.length).toBe(5.414);
    expect(getCircuitBySlug("madrid-gp")?.turns).toBe(22);
    expect(getCircuitBySlug("spanish-gp", 2026)?.turns).toBe(14);
  });
});
