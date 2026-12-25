import { ARCHIVE_SEASON, CURRENT_SEASON, seasonPath, type Season } from "@/lib/season";

export type SitePath = `/${string}`;

const SEASON_SECTIONS: readonly SitePath[] = ["/standings", "/drivers", "/teams", "/races", "/calendar", "/circuits"];
const ARCHIVE_ROOT: SitePath = `/${ARCHIVE_SEASON}`;

export function seasonOfPath(pathname: string): Season {
  return pathname === ARCHIVE_ROOT || pathname.startsWith(`${ARCHIVE_ROOT}/`) ? ARCHIVE_SEASON : CURRENT_SEASON;
}

/** Sections that exist in both seasons stay in the season being read; everything else has one home. */
export function sectionHref(href: SitePath, season: Season): SitePath {
  return SEASON_SECTIONS.includes(href) ? seasonPath(season, href) as SitePath : href;
}

/** The same index in the other season, or that season's front page. A driver or race may not exist in both. */
export function switchSeasonHref(pathname: string, to: Season): SitePath {
  const path = seasonOfPath(pathname) === ARCHIVE_SEASON ? pathname.slice(ARCHIVE_ROOT.length) : pathname;
  const section = SEASON_SECTIONS.find((candidate) => candidate === path);
  if (section) return sectionHref(section, to);
  return to === ARCHIVE_SEASON ? ARCHIVE_ROOT : "/";
}
