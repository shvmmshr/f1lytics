import { getWeekendSchedule, SESSION_DURATIONS_MS } from "@/lib/constants/sessions";
import { describe, expect, it } from "vitest";
import { publishedGridSnapshot } from "@/lib/api/published-grids";
import { DRIVER_LIST, getApiRound, getCircuits } from "@/lib/constants";
import type { GridRow, RecentRace } from "@/lib/api/weekend";
import { HEADLINE_MAX_EM, fitsHeadline, headlineWidthEm, heroCopy, properName, type HeroCopyInput } from "./hero-copy";

const monza = getCircuits(2026).find((c) => c.slug === "italian-gp")!;
const madrid = getCircuits(2026).find((c) => c.slug === "madrid-gp")!;
const sprintRound = getCircuits(2026).find((c) => c.isSprint && !c.cancelled)!;

const row = (position: number, driverName: string, teamName: string, time: string | null = "1:21.786"): GridRow => ({
  position,
  driverName,
  familyName: driverName.split(" ").pop()!,
  teamName,
  teamColor: "#000000",
  time,
});

const monzaGrid = [row(1, "Pierre Gasly", "Alpine"), row(2, "George Russell", "Mercedes"), row(3, "Oscar Piastri", "McLaren")];

const monzaResult: RecentRace = {
  raceDate: monza.raceDate,
  slug: "italian-gp",
  name: monza.name,
  round: getApiRound(monza),
  podium: [row(1, "George Russell", "Mercedes", "25 PTS"), row(2, "Kimi Antonelli", "Mercedes", "18 PTS"), row(3, "Oscar Piastri", "McLaren", "15 PTS")],
};

const standings = { leader: { name: "Andrea Kimi Antonelli", points: 242 }, runnerUp: { name: "George Russell", points: 183 } };

const base: HeroCopyInput = {
  liveSession: null,
  nextRace: monza,
  eventType: "race",
  weekend: { raceSlug: "italian-gp", isSprint: false },
  recentRace: null,
  ...standings,
};

describe("headline width rule", () => {
  it("reproduces the browser measurements (Antonio Bold, -0.04em tracking)", () => {
    const measured: Array<[string, number]> = [
      ["LIGHTS OUT", 3.548],
      ["WINS MADRID.", 4.756],
      ["HULKENBERG", 4.244],
      ["SPRINT QUALI.", 4.53],
      ["LEADS BY 159.", 4.436],
    ];
    for (const [text, em] of measured) expect(Math.abs(headlineWidthEm(text) - em)).toBeLessThan(0.005);
  });

  it("keeps the limit under the narrowest desktop column (4.77em)", () => {
    expect(HEADLINE_MAX_EM).toBeLessThan(4.77);
  });

  it("accepts every 2026 surname and the fixed lines, rejects the known overflows", () => {
    for (const d of DRIVER_LIST) expect(fitsHeadline(d.lastName), d.lastName).toBe(true);
    for (const line of ["LIGHTS OUT", "IN 1D 05:25", "IN 21:35:46", "ON POLE.", "WINS SPRINT.", "WINS MONZA.", "LEADS BY 159.", "QUALIFYING.", "SPRINT QUALI."]) {
      expect(fitsHeadline(line), line).toBe(true);
    }
    expect(fitsHeadline("SPRINT QUALIFYING.")).toBe(false);
    expect(fitsHeadline("WINS MADRID.")).toBe(false);
  });
});

describe("heroCopy phases", () => {
  it("live: names the session, links the timing screen and that race's page", () => {
    const copy = heroCopy({ ...base, liveSession: { raceDate: monza.raceDate, session: "qualifying" } });
    expect(copy.phase).toBe("live");
    expect(copy.eyebrow).toBe("Scheduled now, Italian Grand Prix");
    expect(copy.line1).toBe("ON TRACK");
    expect(copy.line2).toBe("QUALIFYING.");
    expect(copy.srSuffix).toContain("Italian Grand Prix");
    expect(copy.clock).toBeNull();
    expect(copy.description).toContain("Qualifying is scheduled now at Monza");
    expect(copy.primary).toEqual({ label: "Watch live timing", href: "/live" });
    expect(copy.secondary.href).toBe("/2026/races/italian-gp");
  });

  it("live: sprint qualifying gets the short label that fits", () => {
    const copy = heroCopy({ ...base, nextRace: sprintRound, weekend: null, liveSession: { raceDate: sprintRound.raceDate, session: "sprintQualifying" } });
    expect(copy.line2).toBe("SPRINT QUALI.");
    expect(fitsHeadline(copy.line2!)).toBe(true);
  });

  it("live wins over a set grid", () => {
    const copy = heroCopy({ ...base, weekend: { ...base.weekend!, grid: { status: "published", rows: monzaGrid } }, liveSession: { raceDate: monza.raceDate, session: "race" } });
    expect(copy.phase).toBe("live");
    expect(copy.description).toContain("The race is scheduled now at Monza");
  });

  it("grid set: pole sitter in the headline, labelled clock, grid button", () => {
    const copy = heroCopy({ ...base, weekend: { ...base.weekend!, grid: { status: "published", rows: monzaGrid } } });
    expect(copy.phase).toBe("grid-set");
    expect(copy.eyebrow).toBe("Starting grid for round 13, Italian Grand Prix");
    expect(copy.line1).toBe("GASLY");
    expect(copy.line2).toBe("ON POLE.");
    expect(copy.srSuffix).toBe(" · Italian Grand Prix");
    expect(copy.clock).toEqual({ label: "Lights out in" });
    expect(copy.description).toBe(
      "Pierre Gasly takes pole for Alpine, ahead of Russell and Piastri. The published grid includes applied penalties. Full order, schedule and live timing in one place."
    );
    expect(copy.primary).toEqual({ label: "Starting grid", href: "/2026/races/italian-gp#starting-grid" });
    expect(copy.secondary.href).toBe("/standings");
  });

  it("never declares the qualifying leader to be on pole in the provisional preview", () => {
    const copy = heroCopy({
      ...base,
      weekend: { ...base.weekend!, grid: { status: "qualifying-preview", rows: monzaGrid } },
    });
    expect(copy.phase).toBe("qualifying-preview");
    expect(copy.eyebrow).toContain("Provisional grid");
    expect(copy.line2).toBe("QUICKEST.");
    expect(fitsHeadline(copy.line2!)).toBe(true);
    expect(copy.primary.label).toBe("Grid preview");
  });

  it("uses Verstappen for pole and keeps the published Vegas grid marked provisional", () => {
    const vegas = getCircuits(2026).find((c) => c.slug === "las-vegas-gp")!;
    const grid = publishedGridSnapshot(vegas.raceDate, Date.parse("2026-11-21T08:00:00Z"))!;
    const copy = heroCopy({
      ...base,
      nextRace: vegas,
      weekend: { raceSlug: vegas.slug, isSprint: false, grid },
    });
    expect(copy.line1).toBe("VERSTAPPEN");
    expect(copy.line2).toBe("ON POLE.");
    expect(copy.eyebrow).toContain("Published grid, still provisional");
    expect(copy.primary.href).toBe("/2026/races/las-vegas-gp#starting-grid");
  });

  it("grid set: OpenF1's capitalised surnames read as names in the sentence", () => {
    const openF1Grid = [row(1, "Pierre GASLY", "Alpine"), row(2, "George RUSSELL", "Mercedes"), row(3, "Nyck DE VRIES", "Audi")];
    const copy = heroCopy({ ...base, weekend: { ...base.weekend!, grid: { status: "published", rows: openF1Grid } } });
    expect(copy.line1).toBe("GASLY");
    expect(copy.description.startsWith("Pierre Gasly takes pole for Alpine, ahead of Russell and Vries.")).toBe(true);
    expect(properName("Pato O'WARD")).toBe("Pato O'Ward");
    expect(properName("Kimi Antonelli")).toBe("Kimi Antonelli");
    expect(properName("Nyck DE VRIES")).toBe("Nyck De Vries");
  });

  it("grid set: a short classification still reads correctly", () => {
    const copy = heroCopy({ ...base, weekend: { ...base.weekend!, grid: { status: "published", rows: [monzaGrid[0]] } } });
    expect(copy.description).toContain("takes pole for Alpine. The published grid");
  });

  it("sprint done: winner in the headline until the grid is set", () => {
    const weekend = { raceSlug: sprintRound.slug, isSprint: true, sprintWinner: { name: "Verstappen" } };
    const copy = heroCopy({ ...base, nextRace: sprintRound, weekend });
    expect(copy.phase).toBe("sprint-done");
    expect(copy.line1).toBe("VERSTAPPEN");
    expect(copy.line2).toBe("WINS SPRINT.");
    expect(copy.eyebrow.startsWith("Sprint finished at round ")).toBe(true);
    expect(copy.clock).toEqual({ label: "Lights out in" });
    expect(copy.description).toContain("Verstappen wins the sprint");
    expect(copy.primary.href).toBe(`/2026/races/${sprintRound.slug}`);
  });

  it("grid set beats sprint done", () => {
    const weekend = { raceSlug: sprintRound.slug, isSprint: true, sprintWinner: { name: "Verstappen" }, grid: { status: "published" as const, rows: monzaGrid } };
    expect(heroCopy({ ...base, nextRace: sprintRound, weekend }).phase).toBe("grid-set");
  });

  it("weekend under way: LIGHTS OUT with the inline clock and the race centre", () => {
    const copy = heroCopy(base);
    expect(copy.phase).toBe("weekend");
    expect(copy.eyebrow).toBe("Race weekend, round 13, Italian Grand Prix");
    expect(copy.line1).toBe("LIGHTS OUT");
    expect(copy.line2).toBeNull();
    expect(copy.clock).toEqual({ label: null });
    expect(copy.srSuffix).toBe(" · Italian Grand Prix");
    expect(copy.description).toContain("The Italian Grand Prix from Monza. Qualifying sets the grid");
    expect(copy.primary).toEqual({ label: "Race centre", href: "/2026/races/italian-gp" });
    expect(copy.secondary).toEqual({ label: "View standings", href: "/standings" });
  });

  it("weekend under way: sprint weekends count down to the sprint first", () => {
    const copy = heroCopy({ ...base, nextRace: sprintRound, eventType: "sprint", weekend: { raceSlug: sprintRound.slug, isSprint: true } });
    expect(copy.line1).toBe("LIGHTS OUT");
    expect(copy.description).toContain("A sprint weekend from");
  });

  it("ignores weekend data for a race that is no longer next (post-race rollover)", () => {
    const stale = { raceSlug: "italian-gp", isSprint: false, grid: { status: "published" as const, rows: monzaGrid } };
    const afterRace = heroCopy({ ...base, nextRace: madrid, weekend: stale, recentRace: monzaResult });
    expect(afterRace.phase).toBe("post-race");
    const noResultYet = heroCopy({ ...base, nextRace: madrid, weekend: stale });
    expect(noResultYet.phase).toBe("season");
  });

  it("post-race: winner in the headline, city when it fits, full results button", () => {
    const copy = heroCopy({ ...base, nextRace: madrid, weekend: null, recentRace: monzaResult });
    expect(copy.phase).toBe("post-race");
    expect(copy.eyebrow).toBe("Chequered flag, round 13, Italian Grand Prix");
    expect(copy.line1).toBe("RUSSELL");
    expect(copy.line2).toBe("WINS MONZA.");
    expect(copy.srSuffix).toBe(" · Italian Grand Prix");
    expect(copy.description).toBe(
      "George Russell wins the Italian Grand Prix for Mercedes, ahead of Antonelli and Piastri. View the classification and explore the race analysis."
    );
    expect(copy.primary).toEqual({ label: "Full results", href: "/2026/races/italian-gp" });
  });

  it("post-race: a provisional (OpenF1) result says so", () => {
    const provisional: RecentRace = { ...monzaResult, podium: monzaResult.podium.map((p) => ({ ...p, time: null })) };
    const copy = heroCopy({ ...base, nextRace: madrid, weekend: null, recentRace: provisional });
    expect(copy.eyebrow.startsWith("Provisional result")).toBe(true);
    expect(copy.description).toContain("Provisional until the official classification");
  });

  it("post-race: a long city falls back to the round number", () => {
    const madridResult: RecentRace = { ...monzaResult, raceDate: madrid.raceDate, slug: "madrid-gp", name: madrid.name, round: getApiRound(madrid) };
    const copy = heroCopy({ ...base, nextRace: null, weekend: null, recentRace: madridResult });
    expect(copy.line2).toBe("WINS RD 14.");
    expect(fitsHeadline(copy.line2!)).toBe(true);
  });

  it("season: the gap, rounds to go and the next race with its date", () => {
    const copy = heroCopy({ ...base, nextRace: madrid, weekend: null });
    const toGo = getCircuits(2026).filter((c) => !c.cancelled && c.round >= madrid.round).length;
    expect(copy.phase).toBe("season");
    expect(copy.eyebrow).toBe(`Next is round 14, ${madrid.fullName}`);
    expect(copy.line1).toBe("ANTONELLI");
    expect(copy.line2).toBe("LEADS BY 59.");
    expect(copy.clock).toBeNull();
    expect(copy.description).toBe(
      `Antonelli leads Russell by 59 points with ${toGo} rounds to go. Next up: the ${madrid.fullName} at Madrid, Sunday 13 September.`
    );
    expect(copy.primary).toEqual({ label: "View standings", href: "/standings" });
    expect(copy.secondary).toEqual({ label: "Next race", href: "/2026/races/madrid-gp" });
  });

  it("season: a one-point lead is singular and a huge lead still fits", () => {
    const one = heroCopy({ ...base, nextRace: madrid, weekend: null, leader: { name: "Lando Norris", points: 100 }, runnerUp: { name: "Max Verstappen", points: 99 } });
    expect(one.description).toContain("by 1 point with");
    const huge = heroCopy({ ...base, nextRace: madrid, weekend: null, leader: { name: "Max Verstappen", points: 400 }, runnerUp: { name: "Lando Norris", points: 241 } });
    expect(huge.line2).toBe("LEADS BY 159.");
    expect(fitsHeadline(huge.line2!)).toBe(true);
  });

  it("fallback: no standings story means no invented story", () => {
    const tied = heroCopy({ ...base, nextRace: madrid, weekend: null, leader: { name: "A B", points: 0 }, runnerUp: { name: "C D", points: 0 } });
    expect(tied.phase).toBe("fallback");
    expect(tied.line1).toBe("FORMULA 1,");
    expect(tied.line2).toBe("DECODED.");
    expect(tied.description).toContain(`Next up: the ${madrid.fullName}`);
    const seasonOver = heroCopy({ ...base, nextRace: null, weekend: null, leader: undefined, runnerUp: undefined });
    expect(seasonOver.eyebrow).toBe("The 2027 season");
    expect(seasonOver.secondary).toEqual({ label: "Explore races", href: "/races" });
  });
});


describe("clock-driven weekend transitions", () => {
  const schedule = getWeekendSchedule(monza.raceDate)!;
  const end = Date.parse(schedule.race!) + SESSION_DURATIONS_MS.race;
  const day = 86_400_000;
  const afterRace = { ...base, nextRace: madrid, weekend: null, recentRace: monzaResult };

  it("features the result for two days, then expires at exactly 72 hours even in an open tab", () => {
    expect(heroCopy({ ...afterRace, now: end + 1000 }).eyebrow).toContain("Chequered flag");
    expect(heroCopy({ ...afterRace, now: end + 2 * day }).eyebrow).toContain("Race recap");
    expect(heroCopy({ ...afterRace, now: end + 3 * day - 1 }).phase).toBe("post-race");
    expect(heroCopy({ ...afterRace, now: end + 3 * day }).phase).not.toBe("post-race");
  });

  it.each(["fp1", "fp2", "fp3", "qualifying", "race"] as const)("names %s without promising a working live feed", session => {
    const copy = heroCopy({ ...base, now: Date.parse(schedule[session]!) + 1000 });
    expect(copy.phase).toBe("live");
    expect(copy.description).toContain("is scheduled now");
    expect(copy.description).not.toContain("streaming now");
    expect(fitsHeadline(copy.line1)).toBe(true);
    expect(fitsHeadline(copy.line2!)).toBe(true);
  });

  it("waits for qualifying publication, then uses the available classification", () => {
    const now = Date.parse(schedule.qualifying!) + SESSION_DURATIONS_MS.qualifying + 1;
    expect(heroCopy({ ...base, now }).phase).toBe("awaiting-results");
    expect(heroCopy({ ...base, now, weekend: { ...base.weekend!, grid: { status: "published", rows: monzaGrid } } }).phase).toBe("grid-set");
  });

  it("does not fall back to a championship story when race results are delayed", () => {
    const copy = heroCopy({ ...afterRace, recentRace: null, now: end + 1 });
    expect(copy.phase).toBe("awaiting-results");
    expect(copy.description).toContain("delays");
    expect(fitsHeadline(copy.line2!)).toBe(true);
  });

  it("enters the next weekend without requiring a fresh server prop", () => {
    const now = Date.parse(madrid.raceDate + "T00:00:00Z") - 2 * day;
    expect(heroCopy({ ...afterRace, now }).phase).toBe("weekend");
  });

  it.each(["sprintQualifying", "sprint"] as const)("names a sprint weekend's %s", session => {
    const sprintSchedule = getWeekendSchedule(sprintRound.raceDate)!;
    const copy = heroCopy({ ...base, nextRace: sprintRound, now: Date.parse(sprintSchedule[session]!) + 1000 });
    expect(copy.phase).toBe("live");
    expect(copy.line2).toContain("SPRINT");
  });

  it("never presents fallback results as confirmed or expired results as fresh", () => {
    const provisional = { ...monzaResult, podium: [row(1, "George Russell", "Mercedes", null)] };
    expect(heroCopy({ ...afterRace, recentRace: provisional, now: end + day }).eyebrow).toContain("Provisional");
    expect(heroCopy({ ...afterRace, recentRace: provisional, now: end + 4 * day }).phase).not.toBe("post-race");
  });
});

describe("race links across seasons", () => {
  const finale = getCircuits(2026).find((c) => c.slug === "abu-dhabi-gp")!;
  const opener = getCircuits(2027)[0];
  const afterFinale = Date.parse(getWeekendSchedule(finale.raceDate)!.race) + SESSION_DURATIONS_MS.race + 1000;
  const turnover: HeroCopyInput = { ...base, nextRace: opener, weekend: null, now: afterFinale };

  it("opens the archived page for a finale while the calendar already shows next season", () => {
    const recentRace = { ...monzaResult, raceDate: finale.raceDate, slug: finale.slug, name: finale.name };
    expect(heroCopy({ ...turnover, recentRace }).primary.href).toBe("/2026/races/abu-dhabi-gp");
    expect(heroCopy(turnover).primary.href).toBe("/2026/races/abu-dhabi-gp");
  });

  it("keeps the current season on the plain address", () => {
    const copy = heroCopy({ ...turnover, now: undefined, liveSession: { raceDate: opener.raceDate, session: "race" } });
    expect(copy.secondary.href).toBe(`/races/${opener.slug}`);
  });
});
