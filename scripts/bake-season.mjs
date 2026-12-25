/**
 * Freeze a finished season's results and standings into the repository. Lap and
 * tyre charts on archive pages still come from OpenF1. Usage: node scripts/bake-season.mjs 2026
 *
 * Fails before writing anything if a page is short, a round is missing its
 * classification, or the points in the standings do not match the results.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const season = process.argv[2];
if (!/^20\d{2}$/.test(season ?? "")) throw new Error("Usage: node scripts/bake-season.mjs <year>");
const BASE = "https://api.jolpi.ca/ergast/f1";
// The API terms require clients to identify themselves; it answers 403 otherwise.
const USER_AGENT = "season-archive-script/1.0";
const PAGE = 100;
const PAUSE_MS = 1200;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(path) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`${BASE}${path}`, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(20_000) });
    if (response.ok) { await pause(PAUSE_MS); return (await response.json()).MRData; }
    if (attempt >= 5 || (response.status !== 429 && response.status < 500)) throw new Error(`${response.status} for ${path}`);
    await pause(PAUSE_MS * 2 ** attempt);
  }
}

/** Pages are counted in rows, so one race can straddle two of them. */
async function races(kind, rowsKey) {
  const byRound = new Map();
  let total = Infinity;
  let rows = 0;
  for (let offset = 0; offset < total; offset += PAGE) {
    const data = await get(`/${season}/${kind}.json?limit=${PAGE}&offset=${offset}`);
    total = Number(data.total);
    for (const race of data.RaceTable.Races) {
      const seen = byRound.get(race.round);
      rows += race[rowsKey].length;
      if (seen) seen[rowsKey].push(...race[rowsKey]);
      else byRound.set(race.round, structuredClone(race));
    }
  }
  if (rows !== total) throw new Error(`${kind}: read ${rows} of ${total} rows`);
  return [...byRound.values()].sort((a, b) => Number(a.round) - Number(b.round));
}

const results = await races("results", "Results");
const qualifying = await races("qualifying", "QualifyingResults");
const sprints = await races("sprint", "SprintResults");
const drivers = (await get(`/${season}/driverStandings.json?limit=${PAGE}`)).StandingsTable.StandingsLists[0];
const constructors = (await get(`/${season}/constructorStandings.json?limit=${PAGE}`)).StandingsTable.StandingsLists[0];

const points = new Map();
for (const race of results) for (const row of race.Results) points.set(row.Driver.driverId, (points.get(row.Driver.driverId) ?? 0) + Number(row.points));
for (const race of sprints) for (const row of race.SprintResults) points.set(row.Driver.driverId, (points.get(row.Driver.driverId) ?? 0) + Number(row.points));
for (const row of drivers.DriverStandings) {
  if ((points.get(row.Driver.driverId) ?? 0) !== Number(row.points)) throw new Error(`Points mismatch for ${row.Driver.driverId}: ${points.get(row.Driver.driverId)} vs ${row.points}`);
}
if (results.some((race) => !race.Results.some((row) => row.position === "1"))) throw new Error("A round has no winner");

const directory = join(process.cwd(), "src/lib/data/archive", season);
await mkdir(directory, { recursive: true });
const files = { results, qualifying, sprints, "driver-standings": drivers.DriverStandings, "constructor-standings": constructors.ConstructorStandings };
for (const [name, value] of Object.entries(files)) await writeFile(join(directory, `${name}.json`), `${JSON.stringify(value)}\n`);
console.log(`${season}: ${results.length} races, ${qualifying.length} qualifying, ${sprints.length} sprints, ${drivers.DriverStandings.length} drivers, ${constructors.ConstructorStandings.length} teams; every driver's points match race plus sprint rows`);
