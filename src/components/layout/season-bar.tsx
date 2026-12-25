"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ARCHIVE_SEASON, SEASONS } from "@/lib/season";
import { seasonOfPath, switchSeasonHref } from "@/lib/season-links";

/** Sits above the navigation on every page so last season is always one click away. */
export function SeasonBar() {
  const pathname = usePathname();
  const active = seasonOfPath(pathname);
  return (
    <nav aria-label="Season" className="flex h-11 items-stretch gap-5 border-b border-line bg-[#0f0f12] px-5 text-sm">
      {SEASONS.map((season) => (
        <Link
          key={season}
          href={switchSeasonHref(pathname, season)}
          aria-current={season === active ? "true" : undefined}
          className="flex items-center border-b-2 border-transparent text-text-muted hover:text-text-primary aria-[current=true]:border-signal-red aria-[current=true]:text-text-primary"
        >
          {season} season
        </Link>
      ))}
      <Link href={`/${ARCHIVE_SEASON}`} className="ml-auto hidden items-center text-text-secondary hover:text-text-primary sm:flex">
        {ARCHIVE_SEASON} champion: Kimi Antonelli
      </Link>
    </nav>
  );
}
