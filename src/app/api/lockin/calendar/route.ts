import { getRoundByDate, toRoundSummary } from "@/lib/lockin/rounds";
import { buildLockCalendar } from "@/lib/lockin/calendar";

export async function GET(request: Request): Promise<Response> {
  const date = new URL(request.url).searchParams.get("round");
  const round = date ? getRoundByDate(date) : undefined;
  if (!round) return Response.json({ error: "Unknown round" }, { status: 404 });
  return new Response(buildLockCalendar(toRoundSummary(round), Date.now()), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="lockin-${round.raceDate}.ics"`, "Cache-Control": "public, max-age=300" } });
}
