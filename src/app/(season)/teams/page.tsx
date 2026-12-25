import { CURRENT_SEASON } from "@/lib/season";
import { TeamsView, teamsMetadata } from "./teams-view";

// Post-session-sensitive data (results/standings/grid); see AGENTS.md caching rules.
export const revalidate = 300;

export const metadata = teamsMetadata(CURRENT_SEASON);

export default function Page() {
  return <TeamsView season={CURRENT_SEASON} />;
}
