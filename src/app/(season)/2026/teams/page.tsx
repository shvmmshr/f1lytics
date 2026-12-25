import { ARCHIVE_SEASON } from "@/lib/season";
import { TeamsView, teamsMetadata } from "@/app/(season)/teams/teams-view";

// A finished season, read from the repository. Only optional telemetry panels ever refetch.
export const revalidate = 86400;

export const metadata = teamsMetadata(ARCHIVE_SEASON);

export default function Page() {
  return <TeamsView season={ARCHIVE_SEASON} />;
}
