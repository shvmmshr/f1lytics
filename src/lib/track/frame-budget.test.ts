import { describe, expect, it } from "vitest";
import { createFrameBudget, DETAIL_LEVELS } from "./frame-budget";

const run = (milliseconds: number, frames: number, budget = createFrameBudget()) => {
  for (let i = 0; i < frames; i++) budget.record(milliseconds);
  return budget;
};

describe("frame budget", () => {
  it("keeps full detail at 60 and 120 frames a second", () => {
    expect(run(16.7, 1000).detail()).toBe(DETAIL_LEVELS[0]);
    expect(run(8.3, 1000).detail()).toBe(DETAIL_LEVELS[0]);
  });

  it("steps down one level at a time while frames run long, and stops at the last", () => {
    expect(run(30, 70).detail()).toBe(DETAIL_LEVELS[1]);
    expect(run(30, 5000).detail()).toBe(DETAIL_LEVELS[DETAIL_LEVELS.length - 1]);
  });

  it("ignores occasional spikes, stalls and clock steps backwards", () => {
    const budget = createFrameBudget();
    for (let i = 0; i < 1000; i++) budget.record(i % 4 === 0 ? 60 : 16.7);
    expect(budget.detail()).toBe(DETAIL_LEVELS[0]);
    expect(run(2000, 1000).detail()).toBe(DETAIL_LEVELS[0]);
    expect(run(-5, 1000).detail()).toBe(DETAIL_LEVELS[0]);
  });

  it("does not climb back up once a device has struggled", () => {
    const budget = run(30, 70);
    expect(run(8.3, 1000, budget).detail()).toBe(DETAIL_LEVELS[1]);
  });
});
