import { describe, expect, it } from "vitest";
import { getCircuits } from "@/lib/constants/circuits";
import { getDrivers } from "@/lib/constants/drivers";
import { getTeams } from "@/lib/constants/teams";
import { SEASONS } from "@/lib/season";
import { ROOT_DESCRIPTION, ROOT_TITLE } from "./metadata";
import { circuitCopy, driverCopy, raceCopy, sectionCopy, teamCopy, type PageCopy } from "./page-copy";

const SECTIONS = ["standings", "calendar", "drivers", "teams", "circuits", "races"] as const;
const SUFFIX = " · F1lytics";

const pages: [string, PageCopy][] = SEASONS.flatMap((season) => {
  const teams = getTeams(season);
  const drivers = getDrivers(season);
  return [
    ...SECTIONS.map((section): [string, PageCopy] => [`${season} ${section}`, sectionCopy(section, season)]),
    ...drivers.map((driver): [string, PageCopy] => [`${season} ${driver.slug}`, driverCopy(driver, teams[driver.teamId], season)]),
    ...Object.values(teams).map((team): [string, PageCopy] => [`${season} ${team.slug}`, teamCopy(team, drivers.filter((driver) => team.drivers.includes(driver.id)), season)]),
    ...getCircuits(season).flatMap((circuit): [string, PageCopy][] => [
      [`${season} circuit ${circuit.slug}`, circuitCopy(circuit)],
      ...(circuit.cancelled ? ["cancelled"] as const : ["upcoming", "weekend", "completed"] as const)
        .map((state): [string, PageCopy] => [`${season} race ${circuit.slug} ${state}`, raceCopy(circuit, state)]),
    ]),
  ];
});

describe("search copy", () => {
  it.each(pages)("%s fits a results page and names its season", (name, { title, description }) => {
    expect(`${title}${SUFFIX}`.length, title).toBeLessThanOrEqual(65);
    expect(description.length, description).toBeGreaterThanOrEqual(120);
    expect(description.length, description).toBeLessThanOrEqual(160);
    expect(title).toContain(name.slice(0, 4));
    expect(description).toContain(name.slice(0, 4));
  });
  it("never repeats a title or description, so the archive stays distinct from the current season", () => {
    expect(new Set(pages.map(([, copy]) => copy.title)).size).toBe(pages.length);
    expect(new Set(pages.map(([, copy]) => copy.description)).size).toBe(pages.length);
  });
  it("keeps the site-wide copy within the same limits", () => {
    expect(ROOT_TITLE.length).toBeLessThanOrEqual(65);
    expect(ROOT_DESCRIPTION.length).toBeLessThanOrEqual(165);
  });
});
