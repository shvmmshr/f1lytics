import { ARCHIVE_SEASON } from "@/lib/season";
import { StandingsView, standingsMetadata } from "@/app/(season)/standings/standings-view";

// A finished season, read from the repository. Only optional telemetry panels ever refetch.
export const revalidate = 86400;

export const metadata = standingsMetadata(ARCHIVE_SEASON);

export default function Page() {
  return <StandingsView season={ARCHIVE_SEASON} />;
}
