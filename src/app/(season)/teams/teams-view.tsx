import { seasonPath, type Season } from "@/lib/season";
import { getStatsSeason } from "@/lib/season-state";
import { SeasonNotice } from "@/components/shared/season-notice";
import { nowMs } from "@/lib/clock";
import { PageHeader } from "@/components/shared/page-header";
import { getTeamTextColor } from "@/lib/design/team-color";
import Link from "next/link";
import Image from "next/image";
import { getConstructorStandings } from "@/lib/api/jolpica";
import { getTeams } from "@/lib/constants";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriversByTeam } from "@/lib/constants/drivers";
import { PageTransition } from "@/components/layout/page-transition";
import {
  F1,
  Mono,
  Grid as BroadcastGrid,
  StatValue,
} from "@/components/shared/broadcast";
import { TeamsGrid } from "./teams-grid";
import { JsonLd } from "@/components/shared/json-ld";
import { createPageMetadata } from "@/lib/seo/metadata";
import { collectionSchema } from "@/lib/seo/schema";

const describe = (season: Season) => `Explore ${season} F1 team lineups, constructor points, race results, engines, bases, team principals, and history.`;

export function teamsMetadata(season: Season) {
  return createPageMetadata({
    title: `${season} F1 Teams: Drivers, Standings & Results`,
    description: describe(season),
    path: seasonPath(season, "/teams"),
  });
}


export async function TeamsView({ season }: { season: Season }) {
  const shown = getStatsSeason(season, nowMs());
  let constructorStandings: Awaited<ReturnType<typeof getConstructorStandings>> = [];
  try {
    constructorStandings = await getConstructorStandings(String(shown));
  } catch (err) {
    console.error("[f1lytics] teams constructor standings fetch failed:", err);
  }

  const standingsByTeam = new Map<string, { position: number; points: number; wins: number }>();

  constructorStandings.forEach((s) => {
    const teamId = mapConstructorToTeamId(s.Constructor.constructorId, s.Constructor.name);
    if (!teamId) return;
    const pos = Number.parseInt(s.position, 10);
    const pts = Number.parseFloat(s.points) || 0;
    const wins = Number.parseInt(s.wins, 10) || 0;
    if (!Number.isNaN(pos)) standingsByTeam.set(teamId, { position: pos, points: pts, wins });
  });

  const sortedTeams = [...Object.values(getTeams(season))].sort((a, b) => {
    const aS = standingsByTeam.get(a.id);
    const bS = standingsByTeam.get(b.id);
    if (aS && bS) return aS.position - bS.position;
    if (aS) return -1;
    if (bS) return 1;
    return 0;
  });

  const maxPoints = Math.max(...sortedTeams.map((t) => standingsByTeam.get(t.id)?.points ?? 0), 1);

  return (
    <PageTransition>
      <JsonLd
        data={collectionSchema(
          `${season} F1 teams`,
          describe(season),
          seasonPath(season, "/teams"),
          Object.values(getTeams(season)).map((team) => ({ name: team.name, path: seasonPath(season, `/teams/${team.slug}`) })),
        )}
      />
      <div style={{ background: F1.bg, color: F1.fg, position: "relative" }}>
        <BroadcastGrid color={F1.line} size={64} opacity={0.18} />

        {/* Page header */}
        <PageHeader title="Teams" description={`The ${sortedTeams.length} constructors of ${season}, in championship order.`} />
        <SeasonNotice season={season} shown={shown} className="relative mx-4 mt-5 sm:mx-6" />

        {/* Team tile grid */}
        <TeamsGrid>
          {sortedTeams.map((team) => {
            const standing = standingsByTeam.get(team.id);
            const teamDrivers = getDriversByTeam(team.id, season).filter((driver) => team.drivers.includes(driver.id));
            const barPct = standing ? (standing.points / maxPoints) * 100 : 0;
            return (
              <Link
                key={team.id}
                href={seasonPath(season, `/teams/${team.slug}`)}
                data-team-card
                className="group relative block"
                style={{
                  background: F1.bg,
                  borderTop: `2px solid ${team.color}`,
                  padding: 20,
                  overflow: "hidden",
                }}
              >
                {/* Sweep on hover */}
                <div
                  aria-hidden
                  className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100"
                  style={{
                    background: `linear-gradient(135deg, ${team.color}18 0%, transparent 60%)`,
                    transition: "opacity 200ms",
                  }}
                />

                {/* Top row: rank + logo (left) · points (right) */}
                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {/* Position pill */}
                    <div
                      className="flex items-center justify-center shrink-0"
                      style={{
                        width: 40,
                        height: 40,
                        background: standing ? `${team.color}22` : F1.bg2,
                        border: `1px solid ${team.color}55`,
                      }}
                    >
                      <Mono
                        style={{
                          fontSize: 15,
                          fontWeight: 700,
                          color: getTeamTextColor(team.color),
                          letterSpacing: "0.04em",
                        }}
                      >
                        {standing ? String(standing.position).padStart(2, "0") : "—"}
                      </Mono>
                    </div>

                    {/* Logo */}
                    <div
                      className="flex items-center justify-center shrink-0"
                      style={{
                        width: 40,
                        height: 40,
                        background: F1.bg2,
                        border: `1px solid ${F1.line}`,
                        padding: 7,
                      }}
                    >
                      <Image
                        src={team.logo}
                        alt={team.name}
                        width={26}
                        height={26}
                        className="object-contain"
                      />
                    </div>
                  </div>

                  {/* Points */}
                  <div style={{ textAlign: "right" }}>
                    <StatValue size={30} color={F1.fg}>
                      {standing
                        ? standing.points % 1 === 0
                          ? standing.points
                          : standing.points.toFixed(1)
                        : "—"}
                    </StatValue>
                    <Mono
                      style={{
                        fontSize: 11,
                        color: F1.fg3,
                        letterSpacing: "0.18em",
                        display: "block",
                        marginTop: 2,
                      }}
                    >
                      PTS{standing && standing.wins > 0 ? ` · ${standing.wins}W` : ""}
                    </Mono>
                  </div>
                </div>

                {/* Name + engine — spans the full card width below the icons */}
                <div className="relative mt-3.5 min-w-0">
                  <h2
                    className="font-display truncate"
                    style={{
                      fontSize: 22,
                      fontWeight: 600,
                      letterSpacing: "-0.02em",
                      lineHeight: 1,
                    }}
                  >
                    {team.name.toUpperCase()}
                  </h2>
                  <Mono
                    style={{
                      fontSize: 11,
                      color: F1.fg3,
                      letterSpacing: "0.18em",
                      marginTop: 5,
                      display: "block",
                    }}
                  >
                    {team.engine.toUpperCase()}
                  </Mono>
                </div>

                {/* Points bar — relative to the championship leader */}
                <div className="relative mt-3.5" style={{ height: 3, background: F1.bg3 }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${barPct}%`,
                      background: team.color,
                    }}
                  />
                </div>

                {/* Drivers — two chips filling the full card width */}
                <div className="relative flex gap-1 mt-3.5">
                  {teamDrivers.map((d) => (
                    <div
                      key={d.id}
                      className="flex flex-1 items-center gap-2 min-w-0"
                      style={{
                        background: F1.bg2,
                        border: `1px solid ${F1.line}`,
                        padding: "7px 9px",
                      }}
                    >
                      <div
                        className="relative shrink-0 overflow-hidden"
                        style={{
                          width: 28,
                          height: 28,
                          background: F1.bg,
                          border: `1px solid ${F1.line}`,
                        }}
                      >
                        <Image
                          src={d.image}
                          alt={`${d.firstName} ${d.lastName}`}
                          fill
                          sizes="28px"
                          className="object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Mono
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: F1.fg,
                            letterSpacing: "0.04em",
                            display: "block",
                          }}
                          className="truncate"
                        >
                          {d.lastName.toUpperCase()}
                        </Mono>
                        <Mono
                          style={{
                            fontSize: 11,
                            color: F1.fg3,
                            letterSpacing: "0.14em",
                          }}
                        >
                          #{d.number}
                        </Mono>
                      </div>
                    </div>
                  ))}
                </div>
              </Link>
            );
          })}
        </TeamsGrid>
      </div>
    </PageTransition>
  );
}
