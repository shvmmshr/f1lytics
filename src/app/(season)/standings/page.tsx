import { CURRENT_SEASON } from "@/lib/season";
import { StandingsView, standingsMetadata } from "./standings-view";

// Post-session-sensitive data (results/standings/grid); see AGENTS.md caching rules.
export const revalidate = 300;

export const metadata = standingsMetadata(CURRENT_SEASON);

export default function Page() {
  return <StandingsView season={CURRENT_SEASON} />;
}
