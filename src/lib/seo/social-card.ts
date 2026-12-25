import { getCircuits, getRoundNumber, type Circuit } from "@/lib/constants/circuits";
import { getDrivers, type Driver } from "@/lib/constants/drivers";
import { getTeams } from "@/lib/constants/teams";
import type { VenueId } from "@/lib/constants/venues";
import archiveStandings from "@/lib/data/archive/2026/driver-standings.json";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriverFromJolpica } from "@/lib/driver-map";
import { GARAGE_LEGENDS, getGarageLegend, type GarageLegend } from "@/lib/garage/legends";
import { ARCHIVE_SEASON, CURRENT_SEASON, type Season } from "@/lib/season";

export interface SocialCardInput { path?: string | null; title?: string | null }

export interface CardDriver { id: string; firstName: string; lastName: string; number: number; color: string; team: string }
export interface CardRace { venue: VenueId; name: string; date: string; round: number | undefined; sprint: boolean; cancelled: boolean }
export interface CardStanding { driver: CardDriver; position: number; points: number }

/** One composition per kind of page. Text is final: the renderer only draws it. */
export type SocialCardModel =
  | { kind: "home"; season: Season; opener: CardRace }
  | { kind: "race"; season: Season; race: CardRace }
  | { kind: "circuit"; season: Season; venue: VenueId; name: string; facts: string }
  | { kind: "driver"; season: Season; driver: CardDriver }
  | { kind: "team"; season: Season; name: string; color: string; drivers: readonly CardDriver[] }
  | { kind: "drivers"; season: Season; drivers: readonly CardDriver[] }
  | { kind: "teams"; season: Season; teams: readonly { name: string; color: string }[] }
  | { kind: "standings"; season: Season; colors: readonly string[] }
  | { kind: "result"; season: Season; standings: readonly CardStanding[] }
  | { kind: "archive"; season: Season; champion: CardStanding }
  | { kind: "tracks"; season: Season; title: string; detail: string; onRed: boolean; tracks: readonly { venue: VenueId; sprint: boolean }[] }
  | { kind: "garage"; car: GarageLegend; collection: number | null }
  | { kind: "podium"; title: string; detail: string }
  | { kind: "page"; title: string; venue: VenueId };

/** Bound public inputs to the glyphs bundled with the card; no remote font requests. */
export function cleanSocialText(value: string | null | undefined, max: number): string {
  const text = (value ?? "").normalize("NFC").replace(/[^\x20-\x7E\u00A0-\u024F\u2019]/g, " ").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 3).trimEnd()}...` : text;
}

export function shortRaceName(fullName: string): string {
  return fullName.replace(/ Grand Prix\b/, "");
}

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function toCardRace(circuit: Circuit): CardRace {
  return {
    venue: circuit.id,
    name: shortRaceName(circuit.fullName),
    date: dayMonth.format(new Date(`${circuit.raceDate}T00:00:00Z`)),
    round: getRoundNumber(circuit),
    sprint: circuit.isSprint,
    cancelled: circuit.cancelled ?? false,
  };
}

function toCardDriver(driver: Driver, season: Season): CardDriver {
  const team = getTeams(season)[driver.teamId];
  return { id: driver.id, firstName: driver.firstName, lastName: driver.lastName, number: driver.number, color: team.color, team: team.name };
}

/** Final 2026 classification, frozen in the repository. */
function finalStandings(count: number): CardStanding[] {
  return archiveStandings.slice(0, count).flatMap((row) => {
    const known = getDriverFromJolpica(row.Driver);
    const driver = known && getDrivers(ARCHIVE_SEASON).find((entry) => entry.id === known.id);
    return driver ? [{ driver: toCardDriver(driver, ARCHIVE_SEASON), position: Number(row.position), points: Number(row.points) }] : [];
  });
}

/** The two who scored most for a team in 2026; the current line-up can differ (Haas ran Ocon). */
function archiveTeamDrivers(teamId: string): Driver[] {
  return archiveStandings.flatMap((row) => {
    const droveHere = row.Constructors.some((constructor) => mapConstructorToTeamId(constructor.constructorId, constructor.name) === teamId);
    const known = droveHere ? getDriverFromJolpica(row.Driver) : undefined;
    const driver = known && getDrivers(ARCHIVE_SEASON).find((entry) => entry.id === known.id);
    return driver ? [driver] : [];
  }).slice(0, 2);
}

/** Headlines for pages without a sporting subject of their own. */
const PAGES: Record<string, { title: string; venue: VenueId } | undefined> = {
  live: { title: "Live timing", venue: "interlagos" },
  compare: { title: "Head to head", venue: "suzuka" },
  news: { title: "F1 news", venue: "silverstone" },
  about: { title: "How the numbers are made", venue: "spa" },
  support: { title: "Keep it running", venue: "monza" },
  privacy: { title: "Your data", venue: "albert_park" },
};

const LOCKIN_CARDS: Record<string, { title: string; detail: string } | undefined> = {
  rules: { title: "How Lock In works", detail: "Rules and scoring" },
  leaderboard: { title: "Who called it?", detail: "Season leaderboard" },
  leagues: { title: "Beat your friends", detail: "Private Lock In leagues" },
};

function seasonIndex(area: string | undefined, season: Season): SocialCardModel | undefined {
  const circuits = getCircuits(season).filter((circuit) => !circuit.cancelled);
  const tracks = circuits.map((circuit) => ({ venue: circuit.id, sprint: circuit.isSprint }));
  const sprints = circuits.filter((circuit) => circuit.isSprint).length;
  const teams = Object.values(getTeams(season));
  switch (area) {
    case "calendar": return { kind: "tracks", season, title: `${season} calendar`, detail: `${circuits.length} races, ${sprints} sprints`, onRed: false, tracks };
    case "races": return { kind: "tracks", season, title: `${season} races`, detail: "Round by round", onRed: false, tracks };
    case "circuits": return { kind: "tracks", season, title: `${season} circuits`, detail: "Every track explained", onRed: true, tracks };
    case "drivers": return { kind: "drivers", season, drivers: [...getDrivers(season)].sort((a, b) => a.number - b.number).map((driver) => toCardDriver(driver, season)) };
    case "teams": return { kind: "teams", season, teams: teams.map(({ name, color }) => ({ name, color })) };
    case "standings": return season === ARCHIVE_SEASON
      ? { kind: "result", season, standings: finalStandings(3) }
      : { kind: "standings", season, colors: teams.map((team) => team.color) };
    default: return undefined;
  }
}

function seasonDetail(area: string | undefined, slug: string, season: Season): SocialCardModel | undefined {
  if (area === "drivers") {
    const driver = getDrivers(season).find((entry) => entry.slug === slug);
    return driver && { kind: "driver", season, driver: toCardDriver(driver, season) };
  }
  if (area === "teams") {
    const team = Object.values(getTeams(season)).find((entry) => entry.slug === slug);
    if (!team) return undefined;
    const drivers = season === ARCHIVE_SEASON ? archiveTeamDrivers(team.id) : team.drivers.flatMap((id) => getDrivers(season).filter((driver) => driver.id === id));
    return { kind: "team", season, name: team.name, color: team.color, drivers: drivers.map((driver) => toCardDriver(driver, season)) };
  }
  const circuit = getCircuits(season).find((entry) => entry.slug === slug);
  if (!circuit) return undefined;
  if (area === "races") return { kind: "race", season, race: toCardRace(circuit) };
  if (area === "circuits") return { kind: "circuit", season, venue: circuit.id, name: circuit.name, facts: `${circuit.length.toFixed(3)} km, ${circuit.turns} corners` };
  return undefined;
}

function homeCard(): SocialCardModel {
  const opener = getCircuits(CURRENT_SEASON).find((circuit) => !circuit.cancelled);
  if (!opener) throw new Error(`The ${CURRENT_SEASON} calendar has no active race`);
  return { kind: "home", season: CURRENT_SEASON, opener: toCardRace(opener) };
}

function lockInCard(slug: string | undefined, title: string): SocialCardModel {
  if (slug === "daily") return { kind: "page", title: "Daily pit wall", venue: "monza" };
  const known = slug && Object.hasOwn(LOCKIN_CARDS, slug) ? LOCKIN_CARDS[slug] : undefined;
  if (known) return { kind: "podium", ...known };
  // A league preview is the invitation itself, so it carries the league's name.
  if (slug === "l" && title) return { kind: "podium", title: title.replace(/: Lock In League$/, ""), detail: "Join this Lock In league" };
  const race = getCircuits(CURRENT_SEASON).find((circuit) => circuit.slug === slug && !circuit.cancelled);
  if (race) return { kind: "podium", title: `Call ${shortRaceName(race.fullName)}`, detail: "Pole, podium and fastest lap" };
  return { kind: "podium", title: "Call the podium", detail: "Free F1 predictions" };
}

/** Public metadata only. Never fetch classifications or telemetry to draw a preview. */
export function socialCardModel(input: SocialCardInput = {}): SocialCardModel {
  const rawPath = input.path?.startsWith("/") && !input.path.startsWith("//") && !/[\\\x00-\x1F]/.test(input.path) ? input.path : "/";
  const url = new URL(rawPath, "https://f1lytics.com");
  const parts = url.pathname.split("/").filter(Boolean);
  const archived = parts[0] === String(ARCHIVE_SEASON);
  const season: Season = archived ? ARCHIVE_SEASON : CURRENT_SEASON;
  const [area, slug] = archived ? parts.slice(1) : parts;
  const title = cleanSocialText(input.title, 60);

  if (!area) {
    const [champion] = finalStandings(1);
    return archived && champion ? { kind: "archive", season, champion } : homeCard();
  }
  if (area === "garage") {
    const id = url.searchParams.get("car");
    return { kind: "garage", car: getGarageLegend(id), collection: id === null ? GARAGE_LEGENDS.length : null };
  }
  if (area === "lockin") return lockInCard(slug, title);
  const card = slug ? seasonDetail(area, slug, season) : seasonIndex(area, season);
  if (card) return card;
  const page = Object.hasOwn(PAGES, area) ? PAGES[area] : undefined;
  return { kind: "page", ...(page ?? { title: title || "Formula 1, by the numbers", venue: getCircuits(CURRENT_SEASON)[0].id }) };
}
