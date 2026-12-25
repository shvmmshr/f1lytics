import { expect, it } from "vitest";
import { buildLockCalendar } from "./calendar";
import { getRoundBySlug, toRoundSummary } from "./rounds";

it("exports the actual normal or sprint lock time with a stable UID and an alarm", () => {
  for (const slug of ["madrid-gp", "bahrain-gp"]) {
    const round = toRoundSummary(getRoundBySlug(slug)!);
    const ics = buildLockCalendar(round, Date.UTC(2027, 0, 1));
    expect(ics).toContain(`UID:lockin-${round.raceDate}@f1lytics.com`);
    expect(ics).toContain(`DTSTART:${new Date(round.lockAtMs).toISOString().replace(/[-:]/g, "").replace(".000", "")}`);
    expect(ics).toContain("TRIGGER:-PT1H");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  }
});
it("escapes injected calendar content and folds Unicode lines by bytes", () => {
  const round = { ...toRoundSummary(getRoundBySlug("madrid-gp")!), fullName: `São Paulo, Grand;Prix\nBEGIN:VEVENT${"é".repeat(90)}` };
  const ics = buildLockCalendar(round, 0);
  expect(ics.match(/\r\nBEGIN:VEVENT/g)?.length).toBe(1);
  expect(ics).toContain("Paulo\\, Grand\\;Prix\\n");
  for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});
