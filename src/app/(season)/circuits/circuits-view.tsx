import { seasonPath, type Season } from "@/lib/season";
import { PageHeader } from "@/components/shared/page-header";
import Link from "next/link";
import { CircuitMap } from "@/components/shared/circuit-map";
import { getCircuits, formatRound } from "@/lib/constants";
import { CIRCUIT_GUIDES } from "@/lib/circuits/guides";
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

const LABEL = "font-mono text-[11px] uppercase leading-normal tracking-[0.16em]";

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

  const circuits = getCircuits(season);
  const streets = circuits.filter((circuit) => CIRCUIT_GUIDES[circuit.id].kind === "Street circuit").length;
  const sprints = circuits.filter((circuit) => circuit.isSprint && !circuit.cancelled).length;

  return (
    <PageTransition>
      <JsonLd
        data={collectionSchema(
          `${season} F1 circuits`,
          sectionCopy("circuits", season).description,
          seasonPath(season, "/circuits"),
          circuits.map((circuit) => ({
            name: circuit.name,
            path: seasonPath(season, `/circuits/${circuit.slug}`),
          })),
        )}
      />
      <div className="relative">
        <PageHeader
          label="Circuits"
          meta={`${season} season · ${circuits.length} circuits · ${streets} street circuits · ${sprints} sprint weekends`}
          title="Circuits"
          description={`The ${circuits.length} circuits of the ${season} season. Spin the globe, or pick one below for a corner guide.`}
        />

        <CircuitGlobeWrapper circuits={globeCircuits} />

        <CircuitsGrid>
          {circuits.map((circuit) => (
            <Link key={circuit.id} href={seasonPath(season, `/circuits/${circuit.slug}`)} data-circuit-card className="group flex flex-col bg-bg-primary transition-colors hover:bg-bg-secondary">
              <div className="flex items-baseline justify-between gap-3 border-b border-line px-5 py-2.5">
                <span className={`${LABEL} font-bold ${circuit.cancelled ? "text-signal-red" : "text-text-secondary"}`}>{circuit.cancelled ? "Cancelled" : `Round ${formatRound(circuit)}`}</span>
                <span className={`${LABEL} whitespace-nowrap text-text-muted`}>{circuit.cancelled ? `No ${season} race` : formatRaceDate(circuit.raceDate)}</span>
              </div>
              <CircuitMap circuit={circuit} className={circuit.cancelled ? "opacity-50" : ""} sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" />
              <div className="flex flex-1 flex-col px-5 pb-4">
                <h2 className="font-display text-[26px] font-bold uppercase leading-[1.05] tracking-[-0.01em] group-hover:text-signal-red">{circuit.name}</h2>
                <p className={`${LABEL} mt-2 text-text-muted`}>{circuit.city}, {circuit.country}</p>
                {circuit.isSprint && !circuit.cancelled && <p className="mt-2"><span className="inline-flex border border-current px-[7px] py-px font-mono text-[10px] uppercase leading-normal tracking-[0.18em] text-signal-amber">Sprint weekend</span></p>}
              </div>
              <dl className="grid grid-cols-3 gap-px border-t border-line bg-line">
                {[["Length", `${circuit.length.toFixed(3)} km`], ["Corners", String(circuit.turns)], ["Type", CIRCUIT_GUIDES[circuit.id].kind.replace(" circuit", "")]].map(([label, value]) => (
                  <div key={label} className="bg-bg-secondary px-3 py-2.5 first:pl-5 group-hover:bg-bg-tertiary">
                    <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">{label}</dt>
                    <dd className="mt-1 font-display text-xl font-semibold uppercase leading-none tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </Link>
          ))}
        </CircuitsGrid>
      </div>
    </PageTransition>
  );
}
