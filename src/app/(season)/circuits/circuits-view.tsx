import { seasonPath, type Season } from "@/lib/season";
import { PageHeader } from "@/components/shared/page-header";
import Link from "next/link";
import { CircuitMap } from "@/components/shared/circuit-map";
import { getCircuits, formatRound, getRoundNumber } from "@/lib/constants";
import { PageTransition } from "@/components/layout/page-transition";
import { CircuitGlobeWrapper } from "./circuit-globe-wrapper";
import { CircuitsGrid } from "./circuits-grid";
import { JsonLd } from "@/components/shared/json-ld";
import { createPageMetadata } from "@/lib/seo/metadata";
import { sectionCopy } from "@/lib/seo/page-copy";
import { collectionSchema } from "@/lib/seo/schema";

export function circuitsMetadata(season: Season) {
  return createPageMetadata({
    ...sectionCopy("circuits", season),
    path: seasonPath(season, "/circuits"),
  });
}

function formatRaceDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}


export function CircuitsView({ season }: { season: Season }) {
  const globeCircuits = getCircuits(season).map((circuit) => ({
    id: circuit.id,
    lat: circuit.coordinates.lat,
    lng: circuit.coordinates.lng,
    name: circuit.name,
    fullName: circuit.fullName,
    country: circuit.country,
    roundLabel: formatRound(circuit),
    raceDate: circuit.raceDate,
    isSprint: circuit.isSprint,
  }));

  return (
    <PageTransition>
      <JsonLd
        data={collectionSchema(
          `${season} F1 circuits`,
          sectionCopy("circuits", season).description,
          seasonPath(season, "/circuits"),
          getCircuits(season).map((circuit) => ({
            name: circuit.name,
            path: seasonPath(season, `/circuits/${circuit.slug}`),
          })),
        )}
      />
      <div className="relative">
        <PageHeader title="Circuits" description={`The ${getCircuits(season).length} circuits of the ${season} season. Spin the globe, or pick one below for a corner guide.`} />

        <CircuitGlobeWrapper circuits={globeCircuits} />

        <CircuitsGrid>
          {getCircuits(season).map((circuit) => (
            <Link key={circuit.id} href={seasonPath(season, `/circuits/${circuit.slug}`)} data-circuit-card className="group block bg-bg-primary transition-colors hover:bg-bg-secondary">
              <CircuitMap circuit={circuit} className={circuit.cancelled ? "opacity-50" : ""} sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" />
              <div className="px-6 pb-7">
                <h2 className="font-display text-3xl font-bold leading-tight tracking-tight">{circuit.name}</h2>
                <p className="mt-2 text-text-secondary">{circuit.city}, {circuit.country}</p>
                <p className="mt-1 text-sm tabular-nums text-text-muted">{circuit.length.toFixed(3)} km, {circuit.turns} corners</p>
                <p className="mt-3 text-sm">
                  {circuit.cancelled ? <span className="text-signal-red">{season} race cancelled</span> : <>Round {getRoundNumber(circuit)}, {formatRaceDate(circuit.raceDate)}{circuit.isSprint && <span className="text-signal-amber">, sprint weekend</span>}</>}
                </p>
              </div>
            </Link>
          ))}
        </CircuitsGrid>
      </div>
    </PageTransition>
  );
}
