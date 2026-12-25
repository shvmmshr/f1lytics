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
    <nav aria-label="Season" className="flex h-11 items-stretch border-b border-line bg-bg-ink font-mono text-[11px] uppercase tracking-[0.16em]">
      {SEASONS.map((season) => (
        <Link
          key={season}
          href={switchSeasonHref(pathname, season)}
          aria-current={season === active ? "true" : undefined}
          className="flex items-center border-r border-t-2 border-line border-t-transparent px-4 text-text-muted transition-colors hover:bg-bg-secondary hover:text-text-primary aria-[current=true]:border-t-signal-red aria-[current=true]:bg-bg-secondary aria-[current=true]:text-text-primary sm:px-5"
        >
          {season} season
        </Link>
      ))}
      <Link href={`/${ARCHIVE_SEASON}`} className="ml-auto hidden items-center gap-2.5 border-l border-line px-5 text-text-muted transition-colors hover:bg-bg-secondary hover:text-text-primary sm:flex">
        <span aria-hidden className="h-2 w-2 bg-signal-amber" />
        {ARCHIVE_SEASON} champion · <span className="text-text-secondary">Kimi Antonelli</span>
      </Link>
    </nav>
  );
}
