import { describe, expect, it } from "vitest";
import { CIRCUIT_LIST, ROUND_COUNT, formatRound, getApiRound, getCircuitBySlug, getCircuits, getRoundCount, getRoundNumber } from "./circuits";
import { WEEKEND_SCHEDULES } from "./sessions";

const CALENDAR_2026 = getCircuits(2026);

function bySlug(slug: string) {
  const c = getCircuitBySlug(slug, 2026);
  if (!c) throw new Error(`missing circuit ${slug}`);
  return c;
}

describe("getApiRound", () => {
  const cancelled = CALENDAR_2026.filter((c) => c.cancelled);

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
    const apiRounds = CALENDAR_2026.filter((c) => !c.cancelled).map(getApiRound);
    expect(new Set(apiRounds).size).toBe(apiRounds.length);
    expect(Math.min(...apiRounds)).toBe(1);
    expect(Math.max(...apiRounds)).toBe(apiRounds.length);
  });

  it("keeps race dates unique, since race date is the join key", () => {
    const dates = CALENDAR_2026.map((c) => c.raceDate);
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
      CALENDAR_2026.filter((c) => !c.cancelled).map((c) => [c.slug, getRoundNumber(c)])
    );
    expect(shown).toEqual(OFFICIAL_ROUNDS);
  });

  it("counts 23 rounds, leaving out the cancelled races", () => {
    expect(getRoundCount(2026)).toBe(23);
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

// https://www.formula1.com/en/racing/2027 (checked 25 Dec 2026).
describe("the 2027 calendar", () => {
  it("has 24 rounds numbered in date order, none cancelled", () => {
    expect(ROUND_COUNT).toBe(24);
    expect(CIRCUIT_LIST.map(getRoundNumber)).toEqual(CIRCUIT_LIST.map((_, index) => index + 1));
    expect(CIRCUIT_LIST.map((c) => c.raceDate)).toEqual(CIRCUIT_LIST.map((c) => c.raceDate).sort());
    expect(CIRCUIT_LIST[0]).toMatchObject({ slug: "bahrain-gp", raceDate: "2027-03-14" });
    expect(CIRCUIT_LIST[23]).toMatchObject({ slug: "abu-dhabi-gp", raceDate: "2027-12-12" });
  });

  it("runs ten sprint weekends, each with a sprint timetable", () => {
    const sprints = CIRCUIT_LIST.filter((c) => c.isSprint);
    expect(sprints).toHaveLength(10);
    for (const c of CIRCUIT_LIST) expect(Boolean(WEEKEND_SCHEDULES[c.raceDate]?.sprint), c.slug).toBe(c.isSprint);
  });

  it("keeps slugs and dates unique within a season and dates unique across both", () => {
    expect(new Set(CIRCUIT_LIST.map((c) => c.slug)).size).toBe(24);
    const dates = [...CIRCUIT_LIST, ...CALENDAR_2026].map((c) => c.raceDate);
    expect(new Set(dates).size).toBe(dates.length);
  });

  it("brings in Portugal and Turkey and drops Barcelona, Zandvoort and Sepang", () => {
    const slugs = CIRCUIT_LIST.map((c) => c.slug);
    expect(slugs).toEqual(expect.arrayContaining(["portuguese-gp", "turkish-gp"]));
    for (const gone of ["spanish-gp", "dutch-gp", "bahrain-gp-malaysia"]) expect(slugs).not.toContain(gone);
  });
});
