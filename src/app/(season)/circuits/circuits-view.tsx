import { seasonPath, type Season } from "@/lib/season";
import { PageHeader } from "@/components/shared/page-header";
import Link from "next/link";
import { countryCodeToFlag } from "@/lib/utils";
import { CircuitMap } from "@/components/shared/circuit-map";
import { getCircuits, formatRound } from "@/lib/constants";
import { PageTransition } from "@/components/layout/page-transition";
import { F1, Mono, Grid as BroadcastGrid } from "@/components/shared/broadcast";
import { CircuitGlobeWrapper } from "./circuit-globe-wrapper";
import { CircuitsGrid } from "./circuits-grid";
import { JsonLd } from "@/components/shared/json-ld";
import { createPageMetadata } from "@/lib/seo/metadata";
import { collectionSchema } from "@/lib/seo/schema";

const describe = (season: Season) => `Explore ${season} F1 circuit maps, lap records, track lengths, turns, race dates, weekend schedules, and results.`;

export function circuitsMetadata(season: Season) {
  return createPageMetadata({
    title: `${season} F1 Circuits: Track Guides & Calendar`,
    description: describe(season),
    path: seasonPath(season, "/circuits"),
  });
}

function formatRaceDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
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
          describe(season),
          seasonPath(season, "/circuits"),
          getCircuits(season).map((circuit) => ({
            name: circuit.name,
            path: seasonPath(season, `/circuits/${circuit.slug}`),
          })),
        )}
      />
      <div style={{ background: F1.bg, color: F1.fg, position: "relative" }}>
        <BroadcastGrid color={F1.line} size={64} opacity={0.18} />

        <PageHeader title="Circuits" description={`The ${getCircuits(season).length} circuits of the ${season} season. Spin the globe, or pick one below for a corner guide.`} />

        <CircuitGlobeWrapper circuits={globeCircuits} />

        <CircuitsGrid>
          {getCircuits(season).map((circuit) => (
            <Link
              key={circuit.id}
              href={seasonPath(season, `/circuits/${circuit.slug}`)}
              data-circuit-card
              className="group relative block transition-shadow hover:shadow-[inset_0_0_0_999px_rgba(255,255,255,0.03)]"
              style={{
                background: F1.bg,
                borderTop: circuit.isSprint
                  ? `2px solid ${F1.amber}`
                  : `2px solid ${F1.line}`,
                overflow: "hidden",
              }}
            >
              <div
                className="relative"
                style={{
                  height: 168,
                  background: F1.bg2,
                  borderBottom: `1px solid ${F1.line}`,
                }}
              >
                <CircuitMap circuit={circuit} className="h-full" sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" />
                <div
                  className="absolute"
                  style={{ top: 12, left: 12, display: "flex", gap: 6 }}
                >
                  <Mono
                    style={{
                      fontSize: 10,
                      color: F1.fg,
                      background: F1.bg,
                      border: `1px solid ${F1.line}`,
                      padding: "2px 8px",
                      letterSpacing: "0.14em",
                      fontWeight: 700,
                    }}
                  >
                    R{formatRound(circuit)}
                  </Mono>
                </div>
                {circuit.isSprint && !circuit.cancelled && (
                  <div className="absolute" style={{ top: 12, right: 12 }}>
                    <Mono
                      style={{
                        fontSize: 11,
                        background: F1.amber,
                        color: F1.ink,
                        padding: "3px 8px",
                        letterSpacing: "0.18em",
                        fontWeight: 700,
                      }}
                    >
                      SPRINT
                    </Mono>
                  </div>
                )}
                {circuit.cancelled && (
                  <div className="absolute" style={{ top: 12, right: 12 }}>
                    <Mono
                      style={{
                        fontSize: 11,
                        background: F1.red,
                        color: F1.fg,
                        padding: "3px 8px",
                        letterSpacing: "0.18em",
                        fontWeight: 700,
                      }}
                    >
                      CANCELLED
                    </Mono>
                  </div>
                )}
              </div>
              <div style={{ padding: 18 }}>
                <h2
                  className="font-display"
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    letterSpacing: "-0.02em",
                    lineHeight: 1.05,
                    color: F1.fg,
                  }}
                >
                  {circuit.fullName.toUpperCase()}
                </h2>
                <Mono
                  style={{
                    fontSize: 10,
                    color: F1.fg3,
                    letterSpacing: "0.14em",
                    marginTop: 6,
                    display: "block",
                  }}
                >
                  {countryCodeToFlag(circuit.countryCode)} {circuit.city.toUpperCase()} ·{" "}
                  {circuit.country.toUpperCase()}
                </Mono>
                <div className="flex items-center gap-3" style={{ marginTop: 12 }}>
                  <Mono
                    style={{
                      fontSize: 11,
                      color: F1.fg2,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {circuit.length.toFixed(3)} KM
                  </Mono>
                  <span style={{ width: 1, height: 12, background: F1.line }} />
                  <Mono style={{ fontSize: 11, color: F1.fg2 }}>
                    {circuit.turns} TURNS
                  </Mono>
                  <span style={{ width: 1, height: 12, background: F1.line }} />
                  <Mono style={{ fontSize: 11, color: F1.fg2 }}>
                    {circuit.isSprint && circuit.sprintDate
                      ? `${formatRaceDate(circuit.sprintDate)} / ${formatRaceDate(circuit.raceDate)}`
                      : formatRaceDate(circuit.raceDate)}
                  </Mono>
                </div>
              </div>
            </Link>
          ))}
        </CircuitsGrid>
      </div>
    </PageTransition>
  );
}
