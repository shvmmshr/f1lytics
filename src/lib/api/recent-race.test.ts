import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getRecentRace } from "./weekend";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

// Read from the frozen 2026 archive, so no feed is called.
it("still finds a season finale after the site has moved to the next calendar", async () => {
  vi.setSystemTime("2026-12-07T12:00:00Z");
  const recent = await getRecentRace();
  expect(recent?.raceDate).toBe("2026-12-06");
  expect(recent?.slug).toBe("abu-dhabi-gp");
  expect(recent?.podium.map((row) => row.position)).toEqual([1, 2, 3]);
});

it("finds nothing between seasons", async () => {
  vi.setSystemTime("2026-12-25T12:00:00Z");
  expect(await getRecentRace()).toBeNull();
});
