import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it, vi } from "vitest";
import { SeasonNotice } from "@/components/shared/season-notice";

vi.stubGlobal("React", React);
afterAll(() => vi.unstubAllGlobals());

describe("season notice", () => {
  it("names the opening sprint when that is where points start", () => {
    expect(renderToStaticMarkup(SeasonNotice({ season: 2027, shown: 2026 }))).toContain("Bahrain Grand Prix sprint on 13 March");
  });
  it("names the race when the opener has no sprint", () => {
    expect(renderToStaticMarkup(SeasonNotice({ season: 2026, shown: 2027 }))).toContain("Australian Grand Prix on 8 March");
  });
  it("is silent when a page shows its own season", () => {
    expect(SeasonNotice({ season: 2027, shown: 2027 })).toBeNull();
  });
});
