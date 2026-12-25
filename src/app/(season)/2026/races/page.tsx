import { ARCHIVE_SEASON } from "@/lib/season";
import { RacesView, racesMetadata } from "@/app/(season)/races/races-view";

// A finished season, read from the repository. Only optional telemetry panels ever refetch.
export const revalidate = 86400;

export const metadata = racesMetadata(ARCHIVE_SEASON);

export default function Page() {
  return <RacesView season={ARCHIVE_SEASON} />;
}
