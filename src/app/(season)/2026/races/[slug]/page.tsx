import type { Metadata } from "next";
import { getCircuits } from "@/lib/constants";
import { ARCHIVE_SEASON } from "@/lib/season";
import { RaceView, raceMetadata } from "@/app/(season)/races/[slug]/race-view";

interface PageProps { params: Promise<{ slug: string }> }

// A finished season, read from the repository. Only optional telemetry panels ever refetch.
export const revalidate = 86400;

export function generateStaticParams() {
  return getCircuits(ARCHIVE_SEASON).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return raceMetadata((await params).slug, ARCHIVE_SEASON);
}

export default async function Page({ params }: PageProps) {
  return <RaceView slug={(await params).slug} season={ARCHIVE_SEASON} />;
}
