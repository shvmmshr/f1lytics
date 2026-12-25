/** The season being synced: the latest year a published record can carry. A test keeps it equal to CURRENT_SEASON. */
export const REFERENCE_SEASON = 2027;

export interface CircuitReference {
  firstGrandPrix: number; raceLaps: number; raceDistance: number;
  source: string; mapYear: number; length: number; turns: number;
  lapRecord: string; lapRecordHolder: string; lapRecordYear?: number; trackImage: string;
}
export interface TeamReference { fullName: string; base: string; principal: string; engine: string }

export function referenceText(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/&#(?:x([a-f\d]+)|(\d+));/gi, (_, hex, decimal) => {
    const n = Number.parseInt(hex ?? decimal, hex ? 16 : 10);
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : " ";
  }).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

/** Parse labelled public facts, never execute page scripts or copy biography HTML. */
export function referenceGrid(html: string) {
  const fields = new Map<string, { value: string; extra: string }>();
  for (const match of html.matchAll(/<dt\b[^>]*>([\s\S]*?)<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>(?:<span[^>]*>([\s\S]*?)<\/span>)?/g)) {
    fields.set(referenceText(match[1]), { value: referenceText(match[2]), extra: referenceText(match[3] ?? "") });
  }
  return fields;
}

function boundedNumber(value: string | undefined, minimum: number, maximum: number) {
  if (!value || !/^\d+(?:\.\d+)?(?:km)?$/.test(value)) throw new Error("Missing or malformed numeric reference fact");
  const n = Number.parseFloat(value);
  if (n < minimum || n > maximum) throw new Error("Reference fact outside expected range");
  return n;
}

/** Formula 1 leaves race laps and distance blank until an event is confirmed; that is not a correction. */
const isBlank = (value: string | undefined) => value !== undefined && /^(?:|--|—|N\/A|TBC)(?:km)?$/i.test(value);

export function parseCircuitReference(html: string, previous: CircuitReference, options?: {
  /** Explicit opt-in: retain a verified fact only if the source marks it unavailable. */
  onPreserved: (warning: string) => void;
}): CircuitReference {
  const fields = referenceGrid(html);
  const raceFact = (label: string, saved: number, minimum: number, maximum: number) => {
    const value = fields.get(label)?.value;
    if (!options || !isBlank(value)) return boundedNumber(value, minimum, maximum);
    options.onPreserved(`Official source leaves "${label}" blank; preserved ${saved}`);
    return saved;
  };
  const next = {
    ...previous,
    length: boundedNumber(fields.get("Circuit Length")?.value, 2, 10),
    firstGrandPrix: boundedNumber(fields.get("First Grand Prix")?.value, 1950, REFERENCE_SEASON),
    raceLaps: raceFact("Number of Laps", previous.raceLaps, 30, 100),
    raceDistance: raceFact("Race Distance", previous.raceDistance, 250, 330),
  };
  if (!Number.isInteger(next.firstGrandPrix) || !Number.isInteger(next.raceLaps)) throw new Error("Expected whole years and laps");
  const lap = fields.get("Fastest lap time");
  if (!lap) throw new Error("Lap record field missing");
  if (/^\d:[0-5]\d\.\d{3}$/.test(lap.value)) {
    const holder = lap.extra.match(/^(.{2,70}) \((\d{4})\)$/);
    if (!holder || Number(holder[2]) > REFERENCE_SEASON || Number(holder[2]) < 1950) throw new Error("Lap record holder/year missing");
    next.lapRecord = lap.value;
    next.lapRecordHolder = holder[1];
    next.lapRecordYear = Number(holder[2]);
  } else if (!/^(?:--|—|N\/A)$/.test(lap.value) || lap.extra) {
    throw new Error("Unrecognised empty lap record");
  } else if (previous.lapRecord !== "—") {
    if (!options) throw new Error("Refusing to erase an established lap record");
    if (next.firstGrandPrix !== previous.firstGrandPrix || next.length !== previous.length) throw new Error("Cannot preserve a lap record across circuit identity or layout changes");
    if (!/^\d:[0-5]\d\.\d{3}$/.test(previous.lapRecord) || previous.lapRecord === "0:00.000" ||
      !/^.{2,70}$/.test(previous.lapRecordHolder.trim()) || /^(?:--|—|N\/A)$/.test(previous.lapRecordHolder.trim()) ||
      !Number.isInteger(previous.lapRecordYear) || previous.lapRecordYear! < 1950 || previous.lapRecordYear! > REFERENCE_SEASON) throw new Error("Cannot preserve an invalid saved lap record");
    options.onPreserved(`Official source marks the lap record unavailable (${lap.value}); preserved verified ${previous.lapRecord} by ${previous.lapRecordHolder} (${previous.lapRecordYear})`);
  }
  // Turn counts are not a consistently structured upstream field. Preserve the
  // reviewed value; a geometry change is reported for review by the sync job.
  return next;
}

export function parseTeamReference(html: string): TeamReference {
  const fields = referenceGrid(html);
  const read = (key: string) => {
    const value = fields.get(key)?.value;
    if (!value || value.length < 2 || value.length > 100 || /^(?:N\/A|TBC|--|—)$/i.test(value)) throw new Error(`Missing team reference: ${key}`);
    return value;
  };
  return { fullName: read("Full Team Name"), base: read("Base"), principal: read("Team Chief"), engine: read("Power Unit") };
}

export function trustedCircuitImage(html: string, season: number): string | null {
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    try {
      const url = new URL(match[1].replaceAll("&amp;", "&"));
      if (url.protocol === "https:" && url.hostname === "media.formula1.com" && !url.username && !url.password && url.pathname.includes(`/common/f1/${season}/track/`) && /detailed\.(?:webp|png)$/.test(url.pathname)) return url.toString();
    } catch { /* Relative/non-image URLs are not candidates. */ }
  }
  return null;
}

const UPSTREAM_SESSIONS = [["FirstPractice", "fp1"], ["SecondPractice", "fp2"], ["ThirdPractice", "fp3"], ["SprintQualifying", "sprintQualifying"], ["Sprint", "sprint"], ["Qualifying", "qualifying"]] as const;
interface UpstreamSlot { date?: string; time?: string }
type UpstreamEvent = UpstreamSlot & Partial<Record<(typeof UPSTREAM_SESSIONS)[number][0], UpstreamSlot>>;

/** An event's timetable, or null while any listed session (or the timetable itself) is still without a time. */
export function publishedSessions(event: UpstreamEvent): Record<string, string> | null {
  const stamp = (slot: UpstreamSlot) => (slot.date && slot.time ? `${slot.date}T${slot.time}` : null);
  const race = stamp(event);
  if (!race || !event.Qualifying) return null;
  const sessions: Record<string, string> = { race };
  for (const [upstream, local] of UPSTREAM_SESSIONS) {
    const slot = event[upstream];
    if (!slot) continue;
    const time = stamp(slot);
    if (!time) return null;
    sessions[local] = time;
  }
  return sessions;
}

/** Routine timetable corrections must not move race identities or reopen picks. */
export function validateScheduleRefresh(previous: Record<string, string>, candidate: Record<string, string>, raceDate: string, now: number) {
  if (!candidate.race?.startsWith(`${raceDate}T`)) throw new Error("Race date changed; manual calendar reconciliation required");
  if (Object.keys(previous).sort().join() !== Object.keys(candidate).sort().join()) throw new Error("Weekend format changed");
  for (const time of Object.values(candidate)) {
    if (!time.startsWith(raceDate.slice(0, 5)) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(time) || !Number.isFinite(Date.parse(time)) || new Date(time).toISOString().replace(".000Z", "Z") !== time || Math.abs(Date.parse(time) - Date.parse(candidate.race)) > 4 * 86400000) throw new Error("Invalid weekend timestamp");
  }
  const lockKey = previous.sprintQualifying ? "sprintQualifying" : "qualifying";
  const locking = previous[lockKey];
  if (!locking || (Date.parse(locking) <= now && previous[lockKey] !== candidate[lockKey])) throw new Error("An elapsed pick deadline cannot change automatically");
  const order = candidate.sprint ? ["fp1", "sprintQualifying", "sprint", "qualifying", "race"] : ["fp1", "fp2", "fp3", "qualifying", "race"];
  for (let i = 1; i < order.length; i++) if (Date.parse(candidate[order[i]]) <= Date.parse(candidate[order[i - 1]])) throw new Error("Invalid session order");
  return candidate;
}

interface DriverIdentity {
  givenName: string;
  familyName: string;
  dateOfBirth: string;
}

/** Debutants may not have a Jolpica ID yet. Match only a reviewed full identity,
 * including birth date, instead of guessing an ID or using a surname alone. */
export function matchesDriverReference(
  entry: { sourceId: string | null; identity?: DriverIdentity },
  driver: Partial<DriverIdentity> & { driverId?: string },
): boolean {
  if (entry.sourceId) return entry.sourceId === driver.driverId;
  const identity = entry.identity;
  if (!identity || !driver.givenName || !driver.familyName || !driver.dateOfBirth) return false;
  const normalized = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return normalized(identity.givenName) === normalized(driver.givenName)
    && normalized(identity.familyName) === normalized(driver.familyName)
    && identity.dateOfBirth === driver.dateOfBirth;
}

/** A race number is not automatically a permanent number. When the upstream
 * bio is incomplete, only corroborate a previously reviewed reference value.
 * Present-but-invalid data must never silently fall back to saved data. */
export function resolveDriverReferenceNumber(permanentNumber: unknown, raceNumber: unknown, previousNumber: unknown): number {
  const parse = (value: unknown): number => {
    if (typeof value !== "string" || !/^[1-9][0-9]?$/.test(value)) throw new Error("Invalid driver number");
    return Number(value);
  };
  if (permanentNumber !== undefined && permanentNumber !== null) {
    const number = parse(permanentNumber);
    if (raceNumber !== undefined && parse(raceNumber) !== number) throw new Error("Driver number conflicts with race entry");
    return number;
  }
  if (typeof previousNumber !== "number" || !Number.isInteger(previousNumber) || previousNumber < 1 || previousNumber > 99) {
    throw new Error("Missing reviewed driver number");
  }
  if (parse(raceNumber) !== previousNumber) throw new Error("Race number differs from reviewed driver number");
  return previousNumber;
}
