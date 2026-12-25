import { describe, expect, it } from "vitest";
import { seasonOfPath, sectionHref, switchSeasonHref } from "./season-links";

describe("links between seasons", () => {
  it("reads the season from the path, not from anything that starts with the digits", () => {
    expect(seasonOfPath("/2026")).toBe(2026);
    expect(seasonOfPath("/2026/drivers/kimi-antonelli")).toBe(2026);
    expect(seasonOfPath("/20260")).toBe(2027);
    expect(seasonOfPath("/standings")).toBe(2027);
  });
  it("keeps section links inside the archive and leaves shared tools alone", () => {
    expect(sectionHref("/standings", 2026)).toBe("/2026/standings");
    expect(sectionHref("/standings", 2027)).toBe("/standings");
    expect(sectionHref("/lockin", 2026)).toBe("/lockin");
  });
  it("switches an index to the same index, and a detail page to the front page", () => {
    expect(switchSeasonHref("/standings", 2026)).toBe("/2026/standings");
    expect(switchSeasonHref("/2026/teams", 2027)).toBe("/teams");
    expect(switchSeasonHref("/2026/drivers/esteban-ocon", 2027)).toBe("/");
    expect(switchSeasonHref("/news", 2026)).toBe("/2026");
  });
});
