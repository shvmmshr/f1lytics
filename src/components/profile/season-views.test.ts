import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DriversView } from "@/app/(season)/drivers/drivers-view";
import { DriverView } from "@/app/(season)/drivers/[slug]/driver-view";
import { StandingsView } from "@/app/(season)/standings/standings-view";
import { TeamView } from "@/app/(season)/teams/[slug]/team-view";
import { TeamsView } from "@/app/(season)/teams/teams-view";

// Vitest's node transform uses classic JSX; Next uses its automatic runtime.
vi.stubGlobal("React", React);

/** The real 2026 archive, with no network for older seasons. */
vi.mock("@/lib/api/jolpica", async (importOriginal) => {
  const api = await importOriginal<typeof import("@/lib/api/jolpica")>();
  return {
    ...api,
    getDriverStandings: async (year: string) => year === "2026" ? api.getDriverStandings(year) : [],
    getConstructorStandings: async (year: string) => year === "2026" ? api.getConstructorStandings(year) : [],
  };
});

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-25T12:00:00Z"));
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("winter: 2027 pages showing 2026 numbers", () => {
  it("does not present 2026 substitutes as 2027 entrants", async () => {
    const html = renderToStaticMarkup(await DriversView({ season: 2027 }));
    expect(html).not.toContain("Additional 2027 race entrants");
    expect(html).not.toContain("Hirakawa");
    const archive = renderToStaticMarkup(await DriversView({ season: 2026 }));
    expect(archive).toContain("Additional 2026 race entrants");
    expect(archive).toContain("Hirakawa");
  });
  it("links departed drivers to the archive, in the table and in structured data", async () => {
    const html = renderToStaticMarkup(await StandingsView({ season: 2027 }));
    expect(html).toContain('href="/2026/drivers/esteban-ocon"');
    expect(html).not.toContain('"/drivers/esteban-ocon"');
    expect(html).toContain("https://f1lytics.com/2026/drivers/esteban-ocon");
    expect(html).not.toContain("https://f1lytics.com/drivers/esteban-ocon");
    expect(html).toContain('href="/drivers/max-verstappen"');
    expect(html).toContain("2026 World Champion");
  });
  it("points unknown entrants in the archive table at the archive page", async () => {
    const html = renderToStaticMarkup(await StandingsView({ season: 2026 }));
    expect(html).toContain("https://f1lytics.com/2026/standings");
    expect(html).not.toContain("https://f1lytics.com/standings");
  });
});

describe("Haas 2026", () => {
  it("lists Ocon as a driver, a results column and an athlete", async () => {
    const html = renderToStaticMarkup(await TeamView({ slug: "haas", season: 2026 }));
    expect(html).toContain('href="/2026/drivers/esteban-ocon"');
    expect(html).toContain('title="Ocon"');
    expect(html).toContain('title="Hirakawa"');
    expect(html).toContain('"name":"Esteban Ocon"');
    const current = renderToStaticMarkup(await TeamView({ slug: "haas", season: 2027 }));
    expect(current).not.toContain('"name":"Esteban Ocon"');
    expect(renderToStaticMarkup(await TeamsView({ season: 2026 }))).toContain("esteban-ocon");
  });
  it("compares Ocon with the team mate he raced beside", async () => {
    const html = renderToStaticMarkup(await DriverView({ slug: "esteban-ocon", season: 2026 }));
    expect(html).toContain("Head to head");
    expect(html).toContain('href="/2026/drivers/ollie-bearman"');
  });
});

describe("page weight", () => {
  it.each([
    ["driver", () => DriverView({ slug: "max-verstappen", season: 2027 })],
    ["team", () => TeamView({ slug: "ferrari", season: 2027 })],
  ] as const)("loads only one image early on the %s page", async (_name, view) => {
    const html = renderToStaticMarkup(await view());
    expect(html.match(/<img\b[^>]*>/g)?.filter((tag) => !tag.includes('loading="lazy"'))).toHaveLength(1);
  });
});
