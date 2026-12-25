import CURRENT_CIRCUITS from "@/lib/data/circuit-reference.json";
import CURRENT_SESSIONS from "@/lib/data/session-reference.json";
import ARCHIVE_CIRCUITS from "@/lib/data/archive/2026/circuit-reference.json";
import ARCHIVE_SESSIONS from "@/lib/data/archive/2026/session-reference.json";
import { CURRENT_SEASON, seasonOf, type Season } from "@/lib/season";
import { VENUES, type VenueId } from "./venues";

export interface Circuit {
  id: VenueId;
  /** The championship this event belongs to. A venue has one record per season. */
  season: Season;
  name: string;
  fullName: string;
  country: string;
  countryCode: string;
  city: string;
  length: number;
  turns: number;
  lapRecord: string;
  lapRecordHolder: string;
  /** Race-lap record for the current layout, verified against the circuit guide. */
  lapRecordYear?: number;
  coordinates: { lat: number; lng: number };
  raceDate: string;
  /** Race start time in UTC, e.g. "13:00:00Z" (from Jolpica schedule) */
  raceTime: string;
  /** Qualifying start time in UTC */
  qualifyingTime?: string;
  /** Sprint race date (Saturday), only present for sprint weekends */
  sprintDate?: string;
  /** Sprint race start time in UTC (sprint weekends only) */
  sprintTime?: string;
  /**
   * Position in our reviewed calendar, counting cancelled slots. Use it only to
   * order events; show people getRoundNumber/formatRound, the official round.
   */
  round: number;
  isSprint: boolean;
  slug: string;
  trackImage: string;
  /** Whether this race has been cancelled for the season */
  cancelled?: boolean;
}

interface CalendarEntry {
  venue: VenueId;
  fullName: string;
  slug: string;
  raceDate: string;
  isSprint?: true;
  cancelled?: true;
  /** Only a cancelled race needs one; the rest read the session timetable. */
  raceTime?: string;
}

interface CircuitFacts {
  length: number;
  turns: number;
  lapRecord: string;
  lapRecordHolder: string;
  lapRecordYear?: number;
  trackImage: string;
}

type Timetable = Record<string, { race: string; qualifying: string; sprint?: string } | undefined>;

/** The announced 2027 calendar, in running order. Source: formula1.com/en/racing/2027 (24 December 2026). */
const CALENDAR_2027: readonly CalendarEntry[] = [
  { venue: "bahrain", fullName: "Bahrain Grand Prix", slug: "bahrain-gp", raceDate: "2027-03-14", isSprint: true },
  { venue: "jeddah", fullName: "Saudi Arabian Grand Prix", slug: "saudi-arabian-gp", raceDate: "2027-03-21" },
  { venue: "albert_park", fullName: "Australian Grand Prix", slug: "australian-gp", raceDate: "2027-04-04", isSprint: true },
  { venue: "suzuka", fullName: "Japanese Grand Prix", slug: "japanese-gp", raceDate: "2027-04-11", isSprint: true },
  { venue: "shanghai", fullName: "Chinese Grand Prix", slug: "chinese-gp", raceDate: "2027-04-18" },
  { venue: "miami", fullName: "Miami Grand Prix", slug: "miami-gp", raceDate: "2027-05-02" },
  { venue: "montreal", fullName: "Canadian Grand Prix", slug: "canadian-gp", raceDate: "2027-05-23", isSprint: true },
  { venue: "monaco", fullName: "Monaco Grand Prix", slug: "monaco-gp", raceDate: "2027-06-06", isSprint: true },
  { venue: "portimao", fullName: "Portuguese Grand Prix", slug: "portuguese-gp", raceDate: "2027-06-20" },
  { venue: "silverstone", fullName: "British Grand Prix", slug: "british-gp", raceDate: "2027-07-04", isSprint: true },
  { venue: "spielberg", fullName: "Austrian Grand Prix", slug: "austrian-gp", raceDate: "2027-07-11" },
  { venue: "spa", fullName: "Belgian Grand Prix", slug: "belgian-gp", raceDate: "2027-07-25" },
  { venue: "budapest", fullName: "Hungarian Grand Prix", slug: "hungarian-gp", raceDate: "2027-08-01" },
  { venue: "monza", fullName: "Italian Grand Prix", slug: "italian-gp", raceDate: "2027-09-05", isSprint: true },
  { venue: "madrid", fullName: "Spanish Grand Prix", slug: "madrid-gp", raceDate: "2027-09-12" },
  { venue: "baku", fullName: "Azerbaijan Grand Prix", slug: "azerbaijan-gp", raceDate: "2027-09-26" },
  { venue: "istanbul", fullName: "Turkish Grand Prix", slug: "turkish-gp", raceDate: "2027-10-03" },
  { venue: "singapore", fullName: "Singapore Grand Prix", slug: "singapore-gp", raceDate: "2027-10-10" },
  { venue: "austin", fullName: "United States Grand Prix", slug: "us-gp", raceDate: "2027-10-24" },
  { venue: "mexico_city", fullName: "Mexico City Grand Prix", slug: "mexico-city-gp", raceDate: "2027-10-31" },
  { venue: "interlagos", fullName: "Sao Paulo Grand Prix", slug: "sao-paulo-gp", raceDate: "2027-11-07", isSprint: true },
  { venue: "las_vegas", fullName: "Las Vegas Grand Prix", slug: "las-vegas-gp", raceDate: "2027-11-21" },
  { venue: "lusail", fullName: "Qatar Grand Prix", slug: "qatar-gp", raceDate: "2027-12-05", isSprint: true },
  { venue: "yas_marina", fullName: "Abu Dhabi Grand Prix", slug: "abu-dhabi-gp", raceDate: "2027-12-12", isSprint: true },
];

/** The completed 2026 calendar. Cancelled slots keep their place so round numbers can be derived. */
const CALENDAR_2026: readonly CalendarEntry[] = [
  { venue: "albert_park", fullName: "Australian Grand Prix", slug: "australian-gp", raceDate: "2026-03-08" },
  { venue: "shanghai", fullName: "Chinese Grand Prix", slug: "chinese-gp", raceDate: "2026-03-15", isSprint: true },
  { venue: "suzuka", fullName: "Japanese Grand Prix", slug: "japanese-gp", raceDate: "2026-03-29" },
  { venue: "bahrain", fullName: "Bahrain Grand Prix", slug: "bahrain-gp", raceDate: "2026-04-12", cancelled: true, raceTime: "14:00:00Z" },
  { venue: "jeddah", fullName: "Saudi Arabian Grand Prix", slug: "saudi-arabian-gp", raceDate: "2026-04-19", cancelled: true, raceTime: "14:00:00Z" },
  { venue: "miami", fullName: "Miami Grand Prix", slug: "miami-gp", raceDate: "2026-05-03", isSprint: true },
  { venue: "montreal", fullName: "Canadian Grand Prix", slug: "canadian-gp", raceDate: "2026-05-24", isSprint: true },
  { venue: "monaco", fullName: "Monaco Grand Prix", slug: "monaco-gp", raceDate: "2026-06-07" },
  { venue: "barcelona", fullName: "Barcelona Grand Prix", slug: "spanish-gp", raceDate: "2026-06-14" },
  { venue: "spielberg", fullName: "Austrian Grand Prix", slug: "austrian-gp", raceDate: "2026-06-28" },
  { venue: "silverstone", fullName: "British Grand Prix", slug: "british-gp", raceDate: "2026-07-05", isSprint: true },
  { venue: "spa", fullName: "Belgian Grand Prix", slug: "belgian-gp", raceDate: "2026-07-19" },
  { venue: "budapest", fullName: "Hungarian Grand Prix", slug: "hungarian-gp", raceDate: "2026-07-26" },
  { venue: "zandvoort", fullName: "Dutch Grand Prix", slug: "dutch-gp", raceDate: "2026-08-23", isSprint: true },
  { venue: "monza", fullName: "Italian Grand Prix", slug: "italian-gp", raceDate: "2026-09-06" },
  { venue: "madrid", fullName: "Spanish Grand Prix", slug: "madrid-gp", raceDate: "2026-09-13" },
  { venue: "baku", fullName: "Azerbaijan Grand Prix", slug: "azerbaijan-gp", raceDate: "2026-09-26" },
  { venue: "sepang", fullName: "Bahrain Grand Prix in Malaysia", slug: "bahrain-gp-malaysia", raceDate: "2026-10-04" },
  { venue: "singapore", fullName: "Singapore Grand Prix", slug: "singapore-gp", raceDate: "2026-10-11", isSprint: true },
  { venue: "austin", fullName: "United States Grand Prix", slug: "us-gp", raceDate: "2026-10-25" },
  { venue: "mexico_city", fullName: "Mexico City Grand Prix", slug: "mexico-city-gp", raceDate: "2026-11-01" },
  { venue: "interlagos", fullName: "Sao Paulo Grand Prix", slug: "sao-paulo-gp", raceDate: "2026-11-08" },
  { venue: "las_vegas", fullName: "Las Vegas Grand Prix", slug: "las-vegas-gp", raceDate: "2026-11-22" },
  { venue: "lusail", fullName: "Qatar Grand Prix", slug: "qatar-gp", raceDate: "2026-11-29" },
  { venue: "yas_marina", fullName: "Abu Dhabi Grand Prix", slug: "abu-dhabi-gp", raceDate: "2026-12-06" },
];

/** Identity, dates and format are reviewed here; every start time comes from the one timetable file. */
function buildCalendar(
  season: Season,
  calendar: readonly CalendarEntry[],
  facts: Partial<Record<VenueId, CircuitFacts>>,
  timetable: Timetable,
): Circuit[] {
  return calendar.map((entry, index) => {
    const circuitFacts = facts[entry.venue];
    const sessions = timetable[entry.raceDate];
    const raceTime = sessions?.race.slice(11) ?? entry.raceTime;
    if (!circuitFacts || !raceTime) throw new Error(`Incomplete ${season} calendar entry: ${entry.slug}`);
    return {
      ...VENUES[entry.venue],
      length: circuitFacts.length,
      turns: circuitFacts.turns,
      lapRecord: circuitFacts.lapRecord,
      lapRecordHolder: circuitFacts.lapRecordHolder,
      lapRecordYear: circuitFacts.lapRecordYear,
      trackImage: circuitFacts.trackImage,
      id: entry.venue,
      season,
      fullName: entry.fullName,
      slug: entry.slug,
      raceDate: entry.raceDate,
      raceTime,
      qualifyingTime: sessions?.qualifying.slice(11),
      sprintDate: sessions?.sprint?.slice(0, 10),
      sprintTime: sessions?.sprint?.slice(11),
      round: index + 1,
      isSprint: entry.isSprint ?? false,
      cancelled: entry.cancelled,
    };
  });
}

const CALENDARS: Record<Season, Circuit[]> = {
  2027: buildCalendar(2027, CALENDAR_2027, CURRENT_CIRCUITS, CURRENT_SESSIONS),
  2026: buildCalendar(2026, CALENDAR_2026, ARCHIVE_CIRCUITS, ARCHIVE_SESSIONS),
};

export function getCircuits(season: Season): Circuit[] {
  return CALENDARS[season];
}

/** The current season's calendar. Archive pages ask getCircuits for their own year. */
export const CIRCUIT_LIST: Circuit[] = getCircuits(CURRENT_SEASON);

export function getCircuitBySlug(slug: string, season: Season = CURRENT_SEASON): Circuit | undefined {
  return getCircuits(season).find((circuit) => circuit.slug === slug);
}

/** Race date is the join key across seasons, so any date finds its own year's event. */
export function getCircuitByRaceDate(raceDate: string): Circuit | undefined {
  const season = seasonOf(raceDate);
  return season && getCircuits(season).find((circuit) => circuit.raceDate === raceDate);
}

/**
 * Official round number, as formula1.com and the external APIs (Jolpica/Ergast)
 * number it. Cancelled races are removed from the official calendar entirely,
 * so rounds shift down by the number of cancelled slots before this one — e.g.
 * in 2026, with Bahrain (slot 4) and Saudi Arabia (slot 5) cancelled, Miami (slot 6) is
 * round 4.
 */
export function getApiRound(circuit: Circuit): number {
  const cancelledBefore = getCircuits(circuit.season).filter(
    (c) => c.cancelled && c.round < circuit.round
  ).length;
  return circuit.round - cancelledBefore;
}

/** The official round people see, or undefined for a cancelled race (it has none). */
export function getRoundNumber(circuit: Circuit): number | undefined {
  return circuit.cancelled ? undefined : getApiRound(circuit);
}

/** Two-digit official round for display ("04"), or "—" for a cancelled race. */
export function formatRound(circuit: Circuit): string {
  const round = getRoundNumber(circuit);
  return round === undefined ? "—" : String(round).padStart(2, "0");
}

/** How many rounds a season's official calendar has (cancelled races excluded). */
export function getRoundCount(season: Season): number {
  return getCircuits(season).filter((c) => !c.cancelled).length;
}

export const ROUND_COUNT = getRoundCount(CURRENT_SEASON);

export function getNextRace(currentDate: Date = new Date()): Circuit | undefined {
  const dateStr = currentDate.toISOString().split("T")[0];
  return CIRCUIT_LIST.find((circuit) => !circuit.cancelled && circuit.raceDate >= dateStr);
}

export interface NextEvent {
  circuit: Circuit;
  eventType: "sprint" | "race";
  eventDate: string;
  /** UTC time component for the event, e.g. "13:00:00Z" */
  eventTime: string;
}

/** Fallback UTC start time used only if a circuit somehow lacks one. */
const DEFAULT_EVENT_TIME = "14:00:00Z";

/**
 * Returns the next upcoming event (sprint or race), whichever comes first.
 * On sprint weekends, this will return the sprint on Saturday before the race on Sunday.
 */
export function getNextEvent(currentDate: Date = new Date()): NextEvent | undefined {
  // An event stays "next" until ~2h after its start (covers the running
  // session), then we roll over — datetime-based, not date-based, so a sprint
  // that finished Saturday morning yields to Sunday's race the same day.
  const GRACE_MS = 2 * 60 * 60 * 1000;
  const stillUpcoming = (date: string, time: string) =>
    new Date(`${date}T${time}`).getTime() + GRACE_MS > currentDate.getTime();

  for (const circuit of CIRCUIT_LIST) {
    if (circuit.cancelled) continue;
    // Check sprint first — it happens before the race on sprint weekends
    if (
      circuit.isSprint &&
      circuit.sprintDate &&
      stillUpcoming(circuit.sprintDate, circuit.sprintTime ?? DEFAULT_EVENT_TIME)
    ) {
      return {
        circuit,
        eventType: "sprint",
        eventDate: circuit.sprintDate,
        eventTime: circuit.sprintTime ?? DEFAULT_EVENT_TIME,
      };
    }
    if (stillUpcoming(circuit.raceDate, circuit.raceTime ?? DEFAULT_EVENT_TIME)) {
      return {
        circuit,
        eventType: "race",
        eventDate: circuit.raceDate,
        eventTime: circuit.raceTime ?? DEFAULT_EVENT_TIME,
      };
    }
  }
  return undefined;
}
