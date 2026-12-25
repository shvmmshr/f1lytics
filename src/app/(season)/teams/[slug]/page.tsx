import type { Metadata } from "next";
import { getTeams } from "@/lib/constants";
import { CURRENT_SEASON } from "@/lib/season";
import { TeamView, teamMetadata } from "./team-view";

interface PageProps { params: Promise<{ slug: string }> }

// Post-session-sensitive data (results/standings/grid); see AGENTS.md caching rules.
export const revalidate = 300;

export function generateStaticParams() {
  return Object.values(getTeams(CURRENT_SEASON)).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return teamMetadata((await params).slug, CURRENT_SEASON);
}

export default async function Page({ params }: PageProps) {
  return <TeamView slug={(await params).slug} season={CURRENT_SEASON} />;
}
