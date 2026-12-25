import { afterEach, describe, expect, it, vi } from "vitest";
import { getLatestCompletedRaceKey } from "./openf1";

const race = (session_key: number, day: string) => ({ session_key, session_type: "Race", date_start: `${day}T13:00:00+00:00`, date_end: `${day}T15:00:00+00:00` });

describe("getLatestCompletedRaceKey", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("keeps offering last season's finale until the new season has a finished race", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-02T00:00:00Z"), toFake: ["Date"] });
    vi.stubGlobal("fetch", vi.fn(async (url: string | URL) => Response.json(String(url).includes("year=2027") ? [race(3, "2027-03-14")] : [race(2, "2026-12-06"), race(1, "2026-11-29")])));
    expect(await getLatestCompletedRaceKey()).toBe(2);
    vi.setSystemTime(new Date("2027-03-15T00:00:00Z"));
    expect(await getLatestCompletedRaceKey()).toBe(3);
  });
});
