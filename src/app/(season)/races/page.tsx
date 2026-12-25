import { CURRENT_SEASON } from "@/lib/season";
import { RacesView, racesMetadata } from "./races-view";

// Post-session-sensitive data (results/standings/grid); see AGENTS.md caching rules.
export const revalidate = 300;

export const metadata = racesMetadata(CURRENT_SEASON);

export default function Page() {
  return <RacesView season={CURRENT_SEASON} />;
}
