import { ARCHIVE_SEASON } from "@/lib/season";
import { CalendarView, calendarMetadata } from "@/app/(season)/calendar/calendar-view";

// A finished season, read from the repository. Only optional telemetry panels ever refetch.
export const revalidate = 86400;

export const metadata = calendarMetadata(ARCHIVE_SEASON);

export default function Page() {
  return <CalendarView season={ARCHIVE_SEASON} />;
}
