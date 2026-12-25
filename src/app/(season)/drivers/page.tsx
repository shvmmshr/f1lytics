import { CURRENT_SEASON } from "@/lib/season";
import { DriversView, driversMetadata } from "./drivers-view";

// Post-session-sensitive data (results/standings/grid); see AGENTS.md caching rules.
export const revalidate = 300;

export const metadata = driversMetadata(CURRENT_SEASON);

export default function Page() {
  return <DriversView season={CURRENT_SEASON} />;
}
