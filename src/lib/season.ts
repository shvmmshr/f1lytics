/** Seasons the site holds in full. Older years appear only as history inside profiles. */
export const SEASONS = [2027, 2026] as const;
export type Season = (typeof SEASONS)[number];

export const CURRENT_SEASON: Season = 2027;
export const ARCHIVE_SEASON: Season = 2026;

export function isSeason(year: number): year is Season {
  return SEASONS.some((season) => season === year);
}

/** The season a race date ("YYYY-MM-DD") belongs to, if the site holds it. */
export function seasonOf(raceDate: string): Season | undefined {
  const year = Number(raceDate.slice(0, 4));
  return isSeason(year) ? year : undefined;
}

/** The current season owns the plain URLs; an archived one lives under its year. */
export function seasonPath(season: Season, path: `/${string}`): `/${string}` {
  return season === CURRENT_SEASON ? path : `/${season}${path}`;
}
