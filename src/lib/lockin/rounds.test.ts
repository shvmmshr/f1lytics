import { describe, expect, it } from "vitest";
import { WEEKEND_SCHEDULES } from "@/lib/constants/sessions";
import { firstPhaseEndsAtMs, getOpenRound, getRoundBySlug, getRoundState, getRounds, getWeekendRound, phaseEndsAtMs, roundPhases } from "./rounds";

const ms = (iso: string) => new Date(iso).getTime();

describe("rounds", () => {
  it("skips cancelled races and keeps calendar order", () => {
    const slugs = getRounds(2026).map((r) => r.slug);
    expect(slugs).not.toContain("bahrain-gp");
    expect(slugs).not.toContain("saudi-arabian-gp");
    expect(slugs[0]).toBe("australian-gp");
    expect(slugs[slugs.length - 1]).toBe("abu-dhabi-gp");
  });

  it("numbers rounds officially, without the cancelled races", () => {
    expect(getRounds(2026).map((r) => r.round)).toEqual(getRounds(2026).map((_, i) => i + 1));
    expect(getRoundBySlug("qatar-gp", 2026)!.round).toBe(22);
    expect(getRoundBySlug("abu-dhabi-gp", 2026)!.round).toBe(23);
  });

  it("locks at sprint qualifying on sprint weekends and qualifying otherwise", () => {
    const china = getRoundBySlug("chinese-gp", 2026)!;
    const japan = getRoundBySlug("japanese-gp", 2026)!;
    expect(china.lockAtMs).toBe(ms(WEEKEND_SCHEDULES["2026-03-15"].sprintQualifying!));
    expect(japan.lockAtMs).toBe(ms(WEEKEND_SCHEDULES["2026-03-29"].qualifying!));
    expect(roundPhases(china)).toEqual(["quali", "sprint", "race"]);
    expect(roundPhases(japan)).toEqual(["quali", "race"]);
  });

  it("opens exactly one round: the earliest whose lock is ahead", () => {
    const spain = getRoundBySlug("madrid-gp", 2026)!;
    const italy = getRoundBySlug("italian-gp", 2026)!;
    expect(getOpenRound(ms("2026-09-05T13:59:59Z"))?.slug).toBe("italian-gp");
    expect(getOpenRound(ms("2026-09-05T14:00:00Z"))?.slug).toBe("madrid-gp");
    expect(getRoundState(italy, ms("2026-09-05T14:00:00Z"), false)).toBe("locked");
    expect(getRoundState(spain, ms("2026-09-05T14:00:00Z"), false)).toBe("open");
    expect(getRoundState(getRoundBySlug("azerbaijan-gp", 2026)!, ms("2026-09-05T14:00:00Z"), false)).toBe("upcoming");
  });

  it("can settle from the sprint on a sprint weekend, and from qualifying otherwise", () => {
    const bahrain = getRoundBySlug("bahrain-gp", 2027)!;
    expect(firstPhaseEndsAtMs(bahrain)).toBe(bahrain.sprintEndsAtMs);
    expect(firstPhaseEndsAtMs(bahrain)).toBeLessThan(bahrain.qualiEndsAtMs);
    const italy = getRoundBySlug("italian-gp", 2026)!;
    expect(firstPhaseEndsAtMs(italy)).toBe(italy.qualiEndsAtMs);
  });

  it("moves to settling after the race ends and settled when told so", () => {
    const italy = getRoundBySlug("italian-gp", 2026)!;
    expect(getRoundState(italy, italy.raceEndsAtMs, false)).toBe("settling");
    expect(getRoundState(italy, italy.raceEndsAtMs, true)).toBe("settled");
    expect(phaseEndsAtMs(italy, "race")).toBe(italy.raceEndsAtMs);
    expect(phaseEndsAtMs(italy, "quali")).toBe(ms("2026-09-05T14:00:00Z") + 75 * 60_000);
  });

  it("finds the weekend round for the live overlay", () => {
    expect(getWeekendRound(ms("2026-09-06T13:30:00Z"))?.slug).toBe("italian-gp");
    expect(getWeekendRound(ms("2026-09-09T12:00:00Z"))).toBeUndefined();
  });

  it("carries over the winter to the next season's opener, locked at its sprint qualifying", () => {
    const opener = getOpenRound(ms("2026-12-25T00:00:00Z"));
    expect(opener).toMatchObject({ slug: "bahrain-gp", season: 2027, round: 1, isSprint: true });
    expect(opener?.lockAtMs).toBe(ms(WEEKEND_SCHEDULES["2027-03-14"].sprintQualifying!));
  });

  it("has no round after the last season held ends", () => {
    expect(getOpenRound(ms("2027-12-12T00:00:00Z"))).toBeUndefined();
  });
});
