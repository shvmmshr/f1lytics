import { CURRENT_SEASON } from "@/lib/season";
import { CalendarView, calendarMetadata } from "./calendar-view";

// Post-session-sensitive data (results/standings/grid); see AGENTS.md caching rules.
export const revalidate = 300;

export const metadata = calendarMetadata(CURRENT_SEASON);

export default function Page() {
  return <CalendarView season={CURRENT_SEASON} />;
}
