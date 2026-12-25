import type { Metadata } from "next";
import { getDrivers } from "@/lib/constants";
import { ARCHIVE_SEASON } from "@/lib/season";
import { DriverView, driverMetadata } from "@/app/(season)/drivers/[slug]/driver-view";

interface PageProps { params: Promise<{ slug: string }> }

// A finished season, read from the repository. Only optional telemetry panels ever refetch.
export const revalidate = 86400;

export function generateStaticParams() {
  return getDrivers(ARCHIVE_SEASON).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return driverMetadata((await params).slug, ARCHIVE_SEASON);
}

export default async function Page({ params }: PageProps) {
  return <DriverView slug={(await params).slug} season={ARCHIVE_SEASON} />;
}
