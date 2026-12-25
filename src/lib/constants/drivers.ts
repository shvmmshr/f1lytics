import CURRENT_REFERENCE from "@/lib/data/driver-reference.json";
import ARCHIVE_REFERENCE from "@/lib/data/archive/2026/driver-reference.json";
import { CURRENT_SEASON, type Season } from "@/lib/season";

// Identities outlive a seat: someone who raced only in 2026 keeps that number.
const DRIVER_REFERENCE = { ...ARCHIVE_REFERENCE, ...CURRENT_REFERENCE };

export interface Driver {
  id: string;
  firstName: string;
  lastName: string;
  abbreviation: string;
  number: number;
  teamId: string;
  nationality: string;
  countryCode: string;
  dateOfBirth: string;
  image: string;
  slug: string;
}

/** Every driver the site knows, whichever season they raced in. Use getDrivers for an entry list. */
export const DRIVERS: Record<string, Driver> = {
  verstappen: {
    ...DRIVER_REFERENCE.verstappen,
    id: "verstappen",
    firstName: "Max",
    lastName: "Verstappen",
    abbreviation: "VER",
    teamId: "red_bull",
    nationality: "Dutch",
    countryCode: "NL",
    dateOfBirth: "1997-09-30",
    image: "/drivers/verstappen.webp",
    slug: "max-verstappen",
  },
  norris: {
    ...DRIVER_REFERENCE.norris,
    id: "norris",
    firstName: "Lando",
    lastName: "Norris",
    abbreviation: "NOR",
    teamId: "mclaren",
    nationality: "British",
    countryCode: "GB",
    dateOfBirth: "1999-11-13",
    image: "/drivers/norris.webp",
    slug: "lando-norris",
  },
  leclerc: {
    ...DRIVER_REFERENCE.leclerc,
    id: "leclerc",
    firstName: "Charles",
    lastName: "Leclerc",
    abbreviation: "LEC",
    teamId: "ferrari",
    nationality: "Monegasque",
    countryCode: "MC",
    dateOfBirth: "1997-10-16",
    image: "/drivers/leclerc.webp",
    slug: "charles-leclerc",
  },
  hamilton: {
    ...DRIVER_REFERENCE.hamilton,
    id: "hamilton",
    firstName: "Lewis",
    lastName: "Hamilton",
    abbreviation: "HAM",
    teamId: "ferrari",
    nationality: "British",
    countryCode: "GB",
    dateOfBirth: "1985-01-07",
    image: "/drivers/hamilton.webp",
    slug: "lewis-hamilton",
  },
  piastri: {
    ...DRIVER_REFERENCE.piastri,
    id: "piastri",
    firstName: "Oscar",
    lastName: "Piastri",
    abbreviation: "PIA",
    teamId: "mclaren",
    nationality: "Australian",
    countryCode: "AU",
    dateOfBirth: "2001-04-06",
    image: "/drivers/piastri.webp",
    slug: "oscar-piastri",
  },
  russell: {
    ...DRIVER_REFERENCE.russell,
    id: "russell",
    firstName: "George",
    lastName: "Russell",
    abbreviation: "RUS",
    teamId: "mercedes",
    nationality: "British",
    countryCode: "GB",
    dateOfBirth: "1998-02-15",
    image: "/drivers/russell.webp",
    slug: "george-russell",
  },
  antonelli: {
    ...DRIVER_REFERENCE.antonelli,
    id: "antonelli",
    firstName: "Kimi",
    lastName: "Antonelli",
    abbreviation: "ANT",
    teamId: "mercedes",
    nationality: "Italian",
    countryCode: "IT",
    dateOfBirth: "2006-08-25",
    image: "/drivers/antonelli.webp",
    slug: "kimi-antonelli",
  },
  alonso: {
    ...DRIVER_REFERENCE.alonso,
    id: "alonso",
    firstName: "Fernando",
    lastName: "Alonso",
    abbreviation: "ALO",
    teamId: "aston_martin",
    nationality: "Spanish",
    countryCode: "ES",
    dateOfBirth: "1981-07-29",
    image: "/drivers/alonso.webp",
    slug: "fernando-alonso",
  },
  stroll: {
    ...DRIVER_REFERENCE.stroll,
    id: "stroll",
    firstName: "Lance",
    lastName: "Stroll",
    abbreviation: "STR",
    teamId: "aston_martin",
    nationality: "Canadian",
    countryCode: "CA",
    dateOfBirth: "1998-10-29",
    image: "/drivers/stroll.webp",
    slug: "lance-stroll",
  },
  gasly: {
    ...DRIVER_REFERENCE.gasly,
    id: "gasly",
    firstName: "Pierre",
    lastName: "Gasly",
    abbreviation: "GAS",
    teamId: "alpine",
    nationality: "French",
    countryCode: "FR",
    dateOfBirth: "1996-02-07",
    image: "/drivers/gasly.webp",
    slug: "pierre-gasly",
  },
  colapinto: {
    ...DRIVER_REFERENCE.colapinto,
    id: "colapinto",
    firstName: "Franco",
    lastName: "Colapinto",
    abbreviation: "COL",
    teamId: "alpine",
    nationality: "Argentine",
    countryCode: "AR",
    dateOfBirth: "2003-05-27",
    image: "/drivers/colapinto.webp",
    slug: "franco-colapinto",
  },
  albon: {
    ...DRIVER_REFERENCE.albon,
    id: "albon",
    firstName: "Alex",
    lastName: "Albon",
    abbreviation: "ALB",
    teamId: "williams",
    nationality: "Thai",
    countryCode: "TH",
    dateOfBirth: "1996-03-23",
    image: "/drivers/albon.webp",
    slug: "alex-albon",
  },
  sainz: {
    ...DRIVER_REFERENCE.sainz,
    id: "sainz",
    firstName: "Carlos",
    lastName: "Sainz",
    abbreviation: "SAI",
    teamId: "williams",
    nationality: "Spanish",
    countryCode: "ES",
    dateOfBirth: "1994-09-01",
    image: "/drivers/sainz.webp",
    slug: "carlos-sainz",
  },
  lawson: {
    ...DRIVER_REFERENCE.lawson,
    id: "lawson",
    firstName: "Liam",
    lastName: "Lawson",
    abbreviation: "LAW",
    teamId: "racing_bulls",
    nationality: "New Zealander",
    countryCode: "NZ",
    dateOfBirth: "2002-02-11",
    image: "/drivers/lawson.webp",
    slug: "liam-lawson",
  },
  lindblad: {
    ...DRIVER_REFERENCE.lindblad,
    id: "lindblad",
    firstName: "Arvid",
    lastName: "Lindblad",
    abbreviation: "LIN",
    teamId: "racing_bulls",
    nationality: "British",
    countryCode: "GB",
    dateOfBirth: "2006-10-17",
    image: "/drivers/lindblad.webp",
    slug: "arvid-lindblad",
  },
  ocon: {
    ...DRIVER_REFERENCE.ocon,
    id: "ocon",
    firstName: "Esteban",
    lastName: "Ocon",
    abbreviation: "OCO",
    teamId: "haas",
    nationality: "French",
    countryCode: "FR",
    dateOfBirth: "1996-09-17",
    image: "/drivers/ocon.webp",
    slug: "esteban-ocon",
  },
  camara: {
    ...DRIVER_REFERENCE.camara,
    id: "camara",
    firstName: "Rafael",
    lastName: "Câmara",
    abbreviation: "CAM",
    teamId: "haas",
    nationality: "Brazilian",
    countryCode: "BR",
    dateOfBirth: "2005-05-05",
    image: "/drivers/camara.webp",
    slug: "rafael-camara",
  },
  bearman: {
    ...DRIVER_REFERENCE.bearman,
    id: "bearman",
    firstName: "Oliver",
    lastName: "Bearman",
    abbreviation: "BEA",
    teamId: "haas",
    nationality: "British",
    countryCode: "GB",
    dateOfBirth: "2005-05-08",
    image: "/drivers/bearman.webp",
    slug: "ollie-bearman",
  },
  hulkenberg: {
    ...DRIVER_REFERENCE.hulkenberg,
    id: "hulkenberg",
    firstName: "Nico",
    lastName: "Hulkenberg",
    abbreviation: "HUL",
    teamId: "audi",
    nationality: "German",
    countryCode: "DE",
    dateOfBirth: "1987-08-19",
    image: "/drivers/hulkenberg.webp",
    slug: "nico-hulkenberg",
  },
  bortoleto: {
    ...DRIVER_REFERENCE.bortoleto,
    id: "bortoleto",
    firstName: "Gabriel",
    lastName: "Bortoleto",
    abbreviation: "BOR",
    teamId: "audi",
    nationality: "Brazilian",
    countryCode: "BR",
    dateOfBirth: "2004-10-14",
    image: "/drivers/bortoleto.webp",
    slug: "gabriel-bortoleto",
  },
  hadjar: {
    ...DRIVER_REFERENCE.hadjar,
    id: "hadjar",
    firstName: "Isack",
    lastName: "Hadjar",
    abbreviation: "HAD",
    teamId: "red_bull",
    nationality: "French",
    countryCode: "FR",
    dateOfBirth: "2004-09-28",
    image: "/drivers/hadjar.webp",
    slug: "isack-hadjar",
  },
  bottas: {
    ...DRIVER_REFERENCE.bottas,
    id: "bottas",
    firstName: "Valtteri",
    lastName: "Bottas",
    abbreviation: "BOT",
    teamId: "cadillac",
    nationality: "Finnish",
    countryCode: "FI",
    dateOfBirth: "1989-08-28",
    image: "/drivers/bottas.webp",
    slug: "valtteri-bottas",
  },
  perez: {
    ...DRIVER_REFERENCE.perez,
    id: "perez",
    firstName: "Sergio",
    lastName: "Perez",
    abbreviation: "PER",
    teamId: "cadillac",
    nationality: "Mexican",
    countryCode: "MX",
    dateOfBirth: "1990-01-26",
    image: "/drivers/perez.webp",
    slug: "sergio-perez",
  },
} as const;

const LEFT_AFTER_2026: ReadonlySet<string> = new Set(["ocon"]);

const ENTRIES: Record<Season, Driver[]> = {
  2027: Object.values(DRIVERS).filter((driver) => !LEFT_AFTER_2026.has(driver.id)),
  // Car numbers can change between seasons, so each entry list carries its own.
  2026: Object.values(DRIVERS).map((driver) => ({
    ...driver,
    number: ARCHIVE_REFERENCE[driver.id as keyof typeof ARCHIVE_REFERENCE].number,
  })),
};

export function getDrivers(season: Season): Driver[] {
  return ENTRIES[season];
}

/** The current season's entrants. */
export const DRIVER_LIST: Driver[] = getDrivers(CURRENT_SEASON);

export function getDriverBySlug(slug: string, season: Season = CURRENT_SEASON): Driver | undefined {
  return getDrivers(season).find((driver) => driver.slug === slug);
}

export function getDriversByTeam(teamId: string, season: Season = CURRENT_SEASON): Driver[] {
  return getDrivers(season).filter((driver) => driver.teamId === teamId);
}
