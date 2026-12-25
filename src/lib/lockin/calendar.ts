import type { RoundSummary } from "./rounds";

function escape(value: string): string { return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;"); }
function utc(ms: number): string { return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
/** Fold at 75 UTF-8 octets per RFC 5545, keeping Unicode characters intact. */
function fold(line: string): string {
  let length = 0, output = "";
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    if (length + size > 75) { output += "\r\n "; length = 1; }
    output += char; length += size;
  }
  return output;
}
export function buildLockCalendar(round: RoundSummary, now: number): string {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//F1lytics//Lock In//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:lockin-${round.raceDate}@f1lytics.com`, `DTSTAMP:${utc(now)}`, `DTSTART:${utc(round.lockAtMs)}`, `DTEND:${utc(round.lockAtMs + 60_000)}`, `SUMMARY:${escape(`Lock In closes: ${round.fullName}`)}`, `DESCRIPTION:${escape(`Save your free F1 predictions before ${round.isSprint ? "sprint qualifying" : "qualifying"}. All calls lock at this time. Check the race schedule for changes.\nhttps://f1lytics.com/lockin/${round.slug}`)}`, `URL:https://f1lytics.com/lockin/${round.slug}`, "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", "DESCRIPTION:One hour left to save your Lock In calls", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].map(fold).join("\r\n");
}
