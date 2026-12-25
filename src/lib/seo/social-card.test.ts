import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { getCircuitBySlug } from "@/lib/constants/circuits";
import { getDriverBySlug, getDrivers } from "@/lib/constants/drivers";
import { getTeams } from "@/lib/constants/teams";
import { GARAGE_LEGENDS } from "@/lib/garage/legends";
import { CURRENT_SEASON, SEASONS } from "@/lib/season";
import { createPageMetadata } from "./metadata";
import { driverSchema, raceSchema } from "./schema";
import { contrast, fitWords, readableOn } from "./social-art";
import { loadSocialPicture } from "./social-assets";
import { cleanSocialText, socialCardModel } from "./social-card";
import { renderSocialImage } from "./social-image";
import { socialImagePath, versionedImagePath, SOCIAL_IMAGE_VERSION } from "./social-url";

describe("social image URLs", () => {
  it("versions URLs and changes them with the title or selected exhibit", () => {
    const input = { path: "/garage", title: "The Garage" };
    expect(socialImagePath(input)).not.toBe(socialImagePath({ ...input, title: "Ten cars" }));
    expect(socialImagePath(input)).not.toBe(socialImagePath({ ...input, path: "/garage?car=r25" }));
    expect(new URL(socialImagePath(input), "https://f1lytics.com").searchParams.get("v")).toBe(SOCIAL_IMAGE_VERSION);
    expect(versionedImagePath("/api/og/lockin?share=abc")).toContain("share=abc&v=");
  });
  it("keeps the canonical stable while sharing a specific Garage car", () => {
    const metadata = createPageMetadata({ title: "R25", description: "Alonso", path: "/garage", imageContext: "/garage?car=r25" });
    expect(metadata.alternates?.canonical).toBe("https://f1lytics.com/garage");
    expect(JSON.stringify(metadata.openGraph?.images)).toContain("car%3Dr25");
  });
  it("lets crawlers fetch the images although the rest of the API is closed", () => {
    expect(robots().rules).toEqual([expect.objectContaining({ allow: expect.arrayContaining(["/api/og"]), disallow: ["/api/"] })]);
  });
});

describe("social card content", () => {
  it("opens the home card on the first race of the current season", () => {
    expect(socialCardModel()).toMatchObject({ kind: "home", season: CURRENT_SEASON, opener: { venue: "bahrain", round: 1, date: "14 Mar" } });
  });
  it("keeps the two seasons apart", () => {
    expect(socialCardModel({ path: "/races/bahrain-gp" })).toMatchObject({ season: 2027, race: { cancelled: false, sprint: true } });
    expect(socialCardModel({ path: "/2026/races/bahrain-gp" })).toMatchObject({ season: 2026, race: { cancelled: true, round: undefined } });
    expect(socialCardModel({ path: "/standings" }).kind).toBe("standings");
    expect(socialCardModel({ path: "/2026/standings" })).toMatchObject({ kind: "result", standings: [{ position: 1 }, { position: 2 }, { position: 3 }] });
    expect(socialCardModel({ path: "/2026" })).toMatchObject({ kind: "archive", champion: { position: 1, driver: { id: "antonelli" }, points: 442 } });
  });
  it.each(GARAGE_LEGENDS)("shares the correct $name exhibit", async (car) => {
    expect(socialCardModel({ path: `/garage?car=${car.id}` })).toMatchObject({ kind: "garage", car: { id: car.id }, collection: null });
    // A share card is a new use of the picture, so only openly licensed models may supply one.
    const picture = await loadSocialPicture(`garage-${car.id}`);
    if (car.credit.startsWith("CC ")) expect(picture).toMatch(/^data:image\/png/);
    else expect(picture).toBeUndefined();
  });
  it("has a picture for every driver of every season, and none for unknown ids", async () => {
    for (const driver of SEASONS.flatMap(getDrivers)) expect(await loadSocialPicture(driver.id), driver.id).toMatch(/^data:image\/png/);
    expect(await loadSocialPicture("__proto__")).toBeUndefined();
  });
  it("puts a league's own name on its invitation", () => {
    expect(socialCardModel({ path: "/lockin/l/ABC123", title: "Paddock Club: Lock In League" })).toMatchObject({ kind: "podium", title: "Paddock Club" });
    expect(socialCardModel({ path: "/lockin/monaco-gp" })).toMatchObject({ title: "Call Monaco" });
    expect(socialCardModel({ path: "/lockin/__proto__" })).toMatchObject({ title: "Call the podium" });
  });
  it("bounds public inputs and falls back to an honest card", () => {
    expect(cleanSocialText("Häkkinen Pérez", 30)).toBe("Häkkinen Pérez");
    expect(cleanSocialText("😀\n  PÉREZ", 30)).toBe("PÉREZ");
    expect(cleanSocialText("x".repeat(500), 112)).toHaveLength(112);
    expect(socialCardModel({ path: "https://untrusted.example" }).kind).toBe("home");
    expect(socialCardModel({ path: "/\\[invalid" }).kind).toBe("home");
    expect(socialCardModel({ path: "/drivers/nobody", title: "Nobody" })).toMatchObject({ kind: "page", title: "Nobody" });
    expect(socialCardModel({ path: "/garage?car=__proto__" })).toMatchObject({ car: { id: "rb19" } });
  });
});

describe("social card drawing", () => {
  it("fits any headline inside its column", () => {
    expect(fitWords("CIRCUIT DE MONACO", 500, 400, 200).lines).toEqual(["CIRCUIT DE", "MONACO"]);
    expect(fitWords("X".repeat(60), 500, 400, 200).size).toBeLessThan(20);
  });
  it("lifts only the team colours that would vanish on black", () => {
    for (const { color } of Object.values(getTeams(CURRENT_SEASON))) expect(contrast(readableOn(color, "#08080A"), "#08080A")).toBeGreaterThanOrEqual(3);
    expect(readableOn("#FF8000", "#08080A")).toBe("#FF8000");
  });
  it.each(["/", "/2026", "/teams/aston-martin", "/garage?car=w11", "/lockin", "/news"])("renders %s as a small PNG", async (path) => {
    const png = Buffer.from(await (await renderSocialImage({ path })).arrayBuffer());
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(png.length).toBeLessThan(600 * 1024);
  }, 20_000);
});

describe("structured data and sitemap", () => {
  it("names a country, not a demonym, and marks a cancelled race", () => {
    const driver = getDriverBySlug("max-verstappen");
    const race = getCircuitBySlug("bahrain-gp", 2026);
    if (!driver || !race) throw new Error("fixture missing");
    expect(driverSchema(driver, getTeams(2027)[driver.teamId], 2027)).toMatchObject({ nationality: { "@type": "Country", name: "Netherlands" } });
    expect(raceSchema(race, "")).toMatchObject({ eventStatus: "https://schema.org/EventCancelled", startDate: "2026-04-12T14:00:00Z" });
  });
  it("dates only finished races and leaves cancelled ones out", () => {
    const entries = sitemap();
    const dated = entries.filter((entry) => entry.lastModified);
    expect(dated.length).toBeGreaterThan(0);
    for (const entry of dated) {
      expect(entry.url).toContain("/races/");
      expect(new Date(entry.lastModified ?? 0).getTime()).toBeLessThan(Date.now());
    }
    expect(entries.map((entry) => entry.url)).not.toContain("https://f1lytics.com/2026/races/bahrain-gp");
    expect(new Set(entries.map((entry) => entry.url)).size).toBe(entries.length);
  });
});

it("puts the drivers who raced for a team that season on its archive card", () => {
  const card = socialCardModel({ path: "/2026/teams/haas" });
  expect(card?.kind === "team" && card.drivers.map((driver) => driver.id)).toEqual(["bearman", "ocon"]);
});
