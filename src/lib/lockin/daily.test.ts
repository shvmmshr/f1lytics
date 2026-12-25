import { describe, expect, it } from "vitest";
import { dailyScore, dailyStreak, getDailyChallenge, readDailyProgress } from "./daily";

describe("daily pit wall", () => {
  it("gives everyone the same puzzle until midnight UTC", () => {
    expect(getDailyChallenge(Date.parse("2026-09-12T00:01Z"))).toEqual(getDailyChallenge(Date.parse("2026-09-12T23:59Z")));
    expect(getDailyChallenge(Date.parse("2026-09-13T00:00Z"))).not.toEqual(getDailyChallenge(Date.parse("2026-09-12T23:59Z")));
  });
  it("keeps scoring correct for every generated rotation", () => {
    for (let d = 0; d < 120; d++) {
      const challenge = getDailyChallenge(Date.UTC(2026, 0, 1 + d));
      expect(new Set(challenge.calls.map((call) => call.id)).size).toBe(3);
      expect(dailyScore(challenge, challenge.calls.map((call) => call.answer))).toBe(3);
      expect(dailyScore(challenge, challenge.calls.map((call) => (call.answer + 1) % 3))).toBe(0);
      expect(dailyScore(challenge, [])).toBe(0);
      for (const call of challenge.calls) {
        expect(call.options[call.answer]).toBeTruthy();
        const a = parseInt(call.facts[0].value), b = parseInt(call.facts[1].value), c = parseInt(call.facts[2].value);
        const expected = call.id === "pit-window" ? (a > b ? "Yes, still ahead" : "No, behind P3") : call.id === "undercut" ? (b > a ? "Yes, ahead" : "No, still behind") : a * b > c ? "Box for fresh tyres" : a * b < c ? "Stay out" : "Both take the same time";
        expect(call.options[call.answer]).toBe(expected);
        // The bars must tell the same story as the answer.
        const [first, second] = call.race;
        expect(first.seconds > second.seconds).toBe(["Yes, still ahead", "Yes, ahead", "Box for fresh tyres"].includes(expected));
      }
    }
  });
  it("rejects corrupt, stale and out-of-range progress", () => {
    for (const raw of ["null", "oops", '{"day":"2026-09-11","choices":[1]}', '{"day":"2026-09-12","choices":[9]}']) expect(readDailyProgress(raw, "2026-09-12").choices).toEqual([]);
    expect(readDailyProgress('{"day":"2026-09-12","choices":[0,2]}', "2026-09-12").choices).toEqual([0, 2]);
  });
  it("counts completed days once and gives a day of grace before a streak expires", () => {
    const days = ["2026-09-10", "2026-09-11", "2026-09-11"];
    expect(dailyStreak(days, "2026-09-12")).toBe(2);
    expect(dailyStreak(days, "2026-09-13")).toBe(0);
    expect(dailyStreak([...days, "2026-09-12"], "2026-09-12")).toBe(3);
  });
});
