import { ARCHIVE_SEASON } from "@/lib/season";
import { CircuitsView, circuitsMetadata } from "@/app/(season)/circuits/circuits-view";

// A finished season, read from the repository. Only optional telemetry panels ever refetch.
export const revalidate = 86400;

export const metadata = circuitsMetadata(ARCHIVE_SEASON);

export default function Page() {
  return <CircuitsView season={ARCHIVE_SEASON} />;
}
