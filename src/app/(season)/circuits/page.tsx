import { CURRENT_SEASON } from "@/lib/season";
import { CircuitsView, circuitsMetadata } from "./circuits-view";

// Post-session-sensitive data (results/standings/grid); see AGENTS.md caching rules.
export const revalidate = 300;

export const metadata = circuitsMetadata(CURRENT_SEASON);

export default function Page() {
  return <CircuitsView season={CURRENT_SEASON} />;
}
