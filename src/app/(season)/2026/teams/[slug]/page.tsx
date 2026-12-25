import type { Metadata } from "next";
import { getTeams } from "@/lib/constants";
import { ARCHIVE_SEASON } from "@/lib/season";
import { TeamView, teamMetadata } from "@/app/(season)/teams/[slug]/team-view";

interface PageProps { params: Promise<{ slug: string }> }

// A finished season, read from the repository. Only optional telemetry panels ever refetch.
export const revalidate = 86400;

export function generateStaticParams() {
  return Object.values(getTeams(ARCHIVE_SEASON)).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return teamMetadata((await params).slug, ARCHIVE_SEASON);
}

export default async function Page({ params }: PageProps) {
  return <TeamView slug={(await params).slug} season={ARCHIVE_SEASON} />;
}
