import { describe, expect, it } from "vitest";
import outlines from "@/lib/data/circuit-outlines.json";
import { getCircuits } from "@/lib/constants/circuits";
import { SEASONS } from "@/lib/season";
import { boundsOf, buildLap, lapsAfterLaunch, morph, outlinePath, positionAt, shapeFromPath, speedProfile } from "./geometry";

// A stadium: two long straights joined by two hairpins.
const stadium: number[] = [];
for (let i = 0; i < 20; i++) stadium.push(-950 + i * 100, -100);
for (let i = 1; i < 6; i++) stadium.push(950 + 100 * Math.sin((i * Math.PI) / 6), -100 * Math.cos((i * Math.PI) / 6));
for (let i = 0; i < 20; i++) stadium.push(950 - i * 100, 100);
for (let i = 1; i < 6; i++) stadium.push(-950 - 100 * Math.sin((i * Math.PI) / 6), 100 * Math.cos((i * Math.PI) / 6));

describe("track geometry", () => {
  it("is slower in a hairpin than on a straight, and brakes before it", () => {
    const speed = speedProfile(stadium);
    expect(speed[22]).toBeLessThan(speed[10] * 0.6);
    expect(speed[18]).toBeLessThan(speed[12]);
  });

  it("starts on the line, closes the loop and never moves backwards", () => {
    const lap = buildLap(stadium);
    expect(positionAt(lap, 0)).toEqual([stadium[0], stadium[1]]);
    expect(positionAt(lap, 3)).toEqual([stadium[0], stadium[1]]);
    expect(lap.arrival[lap.arrival.length - 1]).toBe(1);
    for (let i = 1; i < lap.arrival.length; i++) expect(lap.arrival[i]).toBeGreaterThan(lap.arrival[i - 1]);
  });

  it("places a grid slot just behind the start line", () => {
    const [x, y] = positionAt(buildLap(stadium), -0.01);
    expect(x).toBeLessThan(stadium[0] + 1);
    expect(Math.hypot(x - stadium[0], y - stadium[1])).toBeLessThan(120);
  });

  it("morphs exactly from one shape to the other", () => {
    const other = stadium.map((value) => value * 0.5);
    expect([...morph(stadium, other, 0)]).toEqual([...Float32Array.from(stadium)]);
    expect([...morph(stadium, other, 1)]).toEqual([...Float32Array.from(other)]);
    expect(() => morph(stadium, [0, 0], 0.5)).toThrow(/point counts/);
  });

  it("holds the grid until lights out, then launches smoothly", () => {
    expect(lapsAfterLaunch(-1, 16, 2)).toBe(0);
    expect(lapsAfterLaunch(1.999, 16, 2)).toBeCloseTo(lapsAfterLaunch(2.001, 16, 2), 3);
    expect(lapsAfterLaunch(17, 16, 2)).toBe(1);
  });

  it("has a drawable outline for every venue in every season", () => {
    for (const circuit of SEASONS.flatMap(getCircuits)) {
      const outline = outlines[circuit.id];
      expect(outline, circuit.slug).toHaveLength(400);
      const { minX, maxX, minY, maxY } = boundsOf(outline);
      expect(Math.max(maxX - minX, maxY - minY), circuit.slug).toBeGreaterThan(1900);
    }
  });

  it("reads every outline back from its own path", () => {
    for (const outline of Object.values(outlines)) {
      expect([...shapeFromPath(outlinePath(outline))]).toEqual(outline.map(Math.round));
    }
    expect(shapeFromPath(outlinePath(outlines.monza, 4))).toHaveLength(100);
    expect(() => shapeFromPath("")).toThrow(/outline path/);
  });
});
