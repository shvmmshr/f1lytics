import { describe, expect, it } from "vitest";
import { CIRCUIT_LIST, ROUND_COUNT, formatRound, getApiRound, getCircuitBySlug, getRoundNumber } from "./circuits";

function bySlug(slug: string) {
  const c = getCircuitBySlug(slug);
  if (!c) throw new Error(`missing circuit ${slug}`);
  return c;
}

describe("getApiRound", () => {
  const cancelled = CIRCUIT_LIST.filter((c) => c.cancelled);

  it("has exactly the cancelled rounds the calendar documents", () => {
    expect(cancelled.map((c) => c.slug).sort()).toEqual(["bahrain-gp", "saudi-arabian-gp"]);
  });

  it("leaves rounds before any cancellation unchanged", () => {
    expect(getApiRound(bySlug("australian-gp"))).toBe(1);
    expect(getApiRound(bySlug("japanese-gp"))).toBe(3);
  });

  it("shifts rounds after the cancellations down by the cancelled count", () => {
    const miami = bySlug("miami-gp");
    expect(getApiRound(miami)).toBe(miami.round - cancelled.length);
    const abuDhabi = bySlug("abu-dhabi-gp");
    expect(getApiRound(abuDhabi)).toBe(abuDhabi.round - cancelled.length);
  });

  it("maps the active calendar onto a dense 1..N range with no duplicates", () => {
    const apiRounds = CIRCUIT_LIST.filter((c) => !c.cancelled).map(getApiRound);
    expect(new Set(apiRounds).size).toBe(apiRounds.length);
    expect(Math.min(...apiRounds)).toBe(1);
    expect(Math.max(...apiRounds)).toBe(apiRounds.length);
  });

  it("keeps race dates unique, since race date is the join key", () => {
    const dates = CIRCUIT_LIST.map((c) => c.raceDate);
    expect(new Set(dates).size).toBe(dates.length);
  });
});

// The official 2026 calendar on formula1.com (checked 7 Dec 2026): 23 rounds,
// with the cancelled Bahrain (April) and Saudi Arabian rounds not counted.
const OFFICIAL_ROUNDS: Record<string, number> = {
  "australian-gp": 1, "chinese-gp": 2, "japanese-gp": 3, "miami-gp": 4, "canadian-gp": 5,
  "monaco-gp": 6, "spanish-gp": 7, "austrian-gp": 8, "british-gp": 9, "belgian-gp": 10,
  "hungarian-gp": 11, "dutch-gp": 12, "italian-gp": 13, "madrid-gp": 14, "azerbaijan-gp": 15,
  "bahrain-gp-malaysia": 16, "singapore-gp": 17, "us-gp": 18, "mexico-city-gp": 19,
  "sao-paulo-gp": 20, "las-vegas-gp": 21, "qatar-gp": 22, "abu-dhabi-gp": 23,
};

describe("displayed round numbers", () => {
  it("matches the official calendar for every race", () => {
    const shown = Object.fromEntries(
      CIRCUIT_LIST.filter((c) => !c.cancelled).map((c) => [c.slug, getRoundNumber(c)])
    );
    expect(shown).toEqual(OFFICIAL_ROUNDS);
  });

  it("counts 23 rounds, leaving out the cancelled races", () => {
    expect(ROUND_COUNT).toBe(23);
  });

  it("shows Qatar as round 22 and Abu Dhabi as round 23", () => {
    expect(formatRound(bySlug("qatar-gp"))).toBe("22");
    expect(formatRound(bySlug("abu-dhabi-gp"))).toBe("23");
    expect(formatRound(bySlug("miami-gp"))).toBe("04");
  });

  it("gives cancelled races no round number", () => {
    expect(getRoundNumber(bySlug("bahrain-gp"))).toBeUndefined();
    expect(formatRound(bySlug("saudi-arabian-gp"))).toBe("—");
  });
});
