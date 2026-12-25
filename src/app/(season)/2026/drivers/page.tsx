import { ARCHIVE_SEASON } from "@/lib/season";
import { DriversView, driversMetadata } from "@/app/(season)/drivers/drivers-view";

// A finished season, read from the repository. Only optional telemetry panels ever refetch.
export const revalidate = 86400;

export const metadata = driversMetadata(ARCHIVE_SEASON);

export default function Page() {
  return <DriversView season={ARCHIVE_SEASON} />;
}
