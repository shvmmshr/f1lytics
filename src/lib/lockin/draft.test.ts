import { describe, expect, it } from "vitest";
import { getEligibleDriverIds } from "./eligibility";
import { assignDriver, decodeDraft, describeChoice, draftFromPicks, emptyDraft, isMarginInvalid, picksFromDraft, type Draft } from "./draft";

const eligible = getEligibleDriverIds("2027-03-14");
const full: Draft = { pole: "norris", p1: "antonelli", p2: "norris", p3: "russell", fastestLap: "leclerc", sprintWinner: "piastri", marginSeconds: "4.25" };

describe("the prediction draft", () => {
  it("turns a finished card into picks", () => {
    expect(picksFromDraft(full, true, eligible)).toEqual({ pole: "norris", p1: "antonelli", p2: "norris", p3: "russell", fastestLap: "leclerc", sprintWinner: "piastri", marginMs: 4250 });
    expect(picksFromDraft(full, false, eligible)?.sprintWinner).toBeNull();
  });
  it.each(["", " ", "1e2", "4.2567", "-1", "601", "5s"])("does not read the margin %j as a prediction", (marginSeconds) => {
    expect(picksFromDraft({ ...full, marginSeconds }, true, eligible)).toBeNull();
  });
  it.each(["601", "4.2567", "5s", "4,25", "-1"])("flags the margin %j", (margin) => {
    expect(isMarginInvalid(margin)).toBe(true);
  });
  it.each(["", " ", "4.", "0", "600", "4.25"])("does not flag %j", (margin) => {
    expect(isMarginInvalid(margin)).toBe(false);
  });
  it("describes a choice, the step it emptied and what comes next", () => {
    const first = assignDriver(emptyDraft(), "p1", "norris");
    expect(describeChoice(emptyDraft(), first, "p1", "Lando Norris", false)).toBe("Lando Norris set for Winner. Next: Second.");
    expect(describeChoice(full, assignDriver(full, "p1", "norris"), "p1", "Lando Norris", true)).toBe("Lando Norris set for Winner. Second is empty again. Next: Second.");
    expect(describeChoice(full, assignDriver(full, "pole", "russell"), "pole", "George Russell", true)).toBe("George Russell set for Pole. Every driver is chosen.");
  });
  it("accepts a real zero", () => {
    expect(picksFromDraft({ ...full, marginSeconds: "0" }, true, eligible)?.marginMs).toBe(0);
  });
  it("moves a driver between podium steps but leaves pole alone", () => {
    const moved = assignDriver(full, "p1", "norris");
    expect(moved).toMatchObject({ p1: "norris", p2: null, pole: "norris" });
  });
  it("drops drivers who are not entered, duplicate steps and foreign fields", () => {
    const raw = JSON.stringify({ ...full, pole: "ocon", p3: "antonelli", admin: true });
    expect(decodeDraft(raw, true, eligible)).toEqual({ ...full, pole: null, p3: null });
    expect(decodeDraft(JSON.stringify(full), false, eligible)?.sprintWinner).toBeNull();
  });
  it("treats an empty or non-object draft as nothing to restore", () => {
    expect(decodeDraft(JSON.stringify(emptyDraft()), true, eligible)).toBeNull();
    expect(decodeDraft("[1]", true, eligible)).toBeNull();
  });
  it("reopens a saved slot whose driver has left", () => {
    expect(draftFromPicks({ pole: "ocon", p1: "antonelli", p2: "norris", p3: "russell", fastestLap: "leclerc", sprintWinner: null, marginMs: 1500 }, eligible)).toMatchObject({ pole: null, p1: "antonelli", marginSeconds: "1.500" });
  });
});
