import { Trophy } from "lucide-react";
import { getConfirmedDriverChampionship } from "@/lib/championship";
import { cn } from "@/lib/utils";

export function WorldChampionBadge({
  season,
  driverId,
  className,
}: {
  season: number;
  driverId: string;
  className?: string;
}) {
  const title = getConfirmedDriverChampionship(season, driverId);
  if (!title) return null;

  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 border border-[#D8BA7240] bg-[#171710] px-2 py-1 text-xs font-medium leading-4 text-[#E4C77E]",
        className,
      )}
    >
      <Trophy size={12} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
      <span>{title.season} world champion</span>
    </span>
  );
}
