import type { MetadataRoute } from "next";
import { getCircuits, getDrivers, getTeams } from "@/lib/constants";
import { ARCHIVE_SEASON, SEASONS, seasonPath, type Season } from "@/lib/season";
import { SESSION_DURATIONS_MS } from "@/lib/constants/sessions";
import { SITE_URL } from "@/lib/seo/metadata";
import { env } from "@/lib/env";

export const revalidate = 86400;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = Date.now();
  const staticPaths = [
    "/",
    "/standings",
    "/calendar",
    "/drivers",
    "/teams",
    "/circuits",
    "/races",
    "/live",
    "/compare",
    "/garage",
    "/news",
    "/about",
    "/privacy",
    "/support",
    "/lockin",
    "/lockin/daily",
    "/lockin/rules",
    ...(env.lockInEnabled ? (["/lockin/leaderboard", "/lockin/leagues"] as const) : []),
    `/${ARCHIVE_SEASON}`,
    ...(["/standings", "/calendar", "/drivers", "/teams", "/circuits", "/races"] as const).map((path) => seasonPath(ARCHIVE_SEASON, path)),
  ];

  const staticPages = staticPaths.map((path) => ({
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
  }));
  return [...staticPages, ...SEASONS.flatMap((season) => detailPages(season, now))];
}

function detailPages(season: Season, now: number): MetadataRoute.Sitemap {
  const page = (path: `/${string}`) => ({ url: `${SITE_URL}${seasonPath(season, path)}` });
  return [
    ...getCircuits(season).map((circuit) => page(`/circuits/${circuit.slug}`)),
    ...getDrivers(season).map((driver) => page(`/drivers/${driver.slug}`)),
    ...Object.values(getTeams(season)).map((team) => page(`/teams/${team.slug}`)),
    ...getCircuits(season).filter((circuit) => !circuit.cancelled).map((circuit) => {
      // A race page last changes when its result arrives. Other pages have no date we can stand behind.
      const finished = Date.parse(`${circuit.raceDate}T${circuit.raceTime}`) + SESSION_DURATIONS_MS.race;
      return { ...page(`/races/${circuit.slug}`), lastModified: finished < now ? new Date(finished) : undefined };
    }),
  ];
}
