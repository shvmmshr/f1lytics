import { CURRENT_SEASON, seasonPath, type Season } from "@/lib/season";
import { getStatsSeason } from "@/lib/season-state";
import { SeasonNotice } from "@/components/shared/season-notice";
import { nowMs } from "@/lib/clock";
import { PageHeader } from "@/components/shared/page-header";
import Link from "next/link";
import { getConstructorStandings, getDriverStandings } from "@/lib/api/jolpica";
import { getDrivers, getTeams } from "@/lib/constants";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriverFromJolpica, jolpicaDriverCode } from "@/lib/driver-map";
import { PageTransition } from "@/components/layout/page-transition";
import {
  F1,
  Mono,
  StatValue,
  PosPill,
  SectionHeader,
  Grid as BroadcastGrid,
} from "@/components/shared/broadcast";
import { DataNotice } from "@/components/shared/data-notice";
import { AnimatedBar } from "@/components/shared/animated-bar";
import { createPageMetadata } from "@/lib/seo/metadata";
import { JsonLd } from "@/components/shared/json-ld";
import { collectionSchema } from "@/lib/seo/schema";
import { WorldChampionBadge } from "@/components/shared/world-champion-badge";

const describe = (season: Season) => `Follow the ${season} F1 driver and constructor standings with points, wins, leader gaps, and team contributions, updated after each round.`;

export function standingsMetadata(season: Season) {
  return createPageMetadata({
    title: `${season} F1 Standings: Drivers & Constructors`,
    description: describe(season),
    path: seasonPath(season, "/standings"),
    imageEyebrow: "CHAMPIONSHIP STANDINGS",
  });
}


export async function StandingsView({ season }: { season: Season }) {
  const shown = getStatsSeason(season, nowMs());
  let driverStandings: Awaited<ReturnType<typeof getDriverStandings>> = [];
  let constructorStandings: Awaited<ReturnType<typeof getConstructorStandings>> = [];

  try {
    [driverStandings, constructorStandings] = await Promise.all([
      getDriverStandings(String(shown)).catch((error) => { console.warn("[f1lytics] driver standings unavailable:", error); return []; }),
      getConstructorStandings(String(shown)).catch((error) => { console.warn("[f1lytics] constructor standings unavailable:", error); return []; }),
    ]);
  } catch (err) {
    console.error("[f1lytics] standings fetch failed:", err);
    // Empty arrays render the empty-state row.
  }

  const drivers = driverStandings
    .map((s) => {
      const localDriver = getDriverFromJolpica(s.Driver);
      const seasonTeams = s.Constructors.map(constructor => {
        const id = mapConstructorToTeamId(constructor.constructorId, constructor.name);
        return { name: id ? getTeams(season)[id].name : constructor.name, color: id ? getTeams(season)[id].color : F1.fg3 };
      });
      return {
        id: s.Driver.driverId,
        code: jolpicaDriverCode(s.Driver),
        first: s.Driver.givenName,
        last: s.Driver.familyName,
        number: getDrivers(shown).find((driver) => driver.id === localDriver?.id)?.number ?? s.Driver.permanentNumber ?? "",
        position: Number.parseInt(s.position, 10),
        points: Number.parseFloat(s.points),
        wins: Number.parseInt(s.wins, 10),
        teamName: [...new Set(seasonTeams.map(team => team.name))].join(" / "),
        color: seasonTeams.length === 1 ? seasonTeams[0].color : F1.fg3,
        slug: localDriver?.slug,
      };
    })
    .sort((a, b) => a.position - b.position);

  const constructors = constructorStandings
    .map((s) => {
      const teamId = mapConstructorToTeamId(s.Constructor.constructorId, s.Constructor.name);
      const team = teamId ? getTeams(season)[teamId] : undefined;
      return {
        id: s.Constructor.constructorId,
        position: Number.parseInt(s.position, 10),
        name: team?.name ?? s.Constructor.name,
        short: team?.id?.slice(0, 3).toUpperCase() ?? s.Constructor.name.slice(0, 3).toUpperCase(),
        points: Number.parseFloat(s.points),
        wins: Number.parseInt(s.wins, 10),
        color: team?.color ?? "#6B7280",
        slug: team?.slug,
      };
    })
    .sort((a, b) => a.position - b.position);

  const maxDriverPts = Math.max(drivers[0]?.points ?? 0, 1);
  const maxConstructorPts = Math.max(constructors[0]?.points ?? 0, 1);

  return (
    <PageTransition>
      {drivers.length > 0 && (
        <JsonLd
          data={collectionSchema(
            `${season} F1 standings`,
            describe(season),
            seasonPath(season, "/standings"),
            drivers.map((driver) => ({
              name: `${driver.first} ${driver.last}`,
              ...(driver.slug ? { path: seasonPath(season, `/drivers/${driver.slug}`) } : {}),
              ...(!driver.slug ? { url: "https://f1lytics.com/standings" } : {}),
            })),
          )[1]}
        />
      )}
      <div style={{ background: F1.bg, color: F1.fg, position: "relative" }}>
        <BroadcastGrid color={F1.line} size={64} opacity={0.18} />

        {/* Page header */}
        <PageHeader title="Standings" description={shown === season && season === CURRENT_SEASON ? `The ${season} drivers’ and constructors’ championships after every round.` : `The final ${shown} drivers’ and constructors’ championships.`} meta={`${drivers.length} drivers, ${constructors.length} teams`} />

        <SeasonNotice season={season} shown={shown} className="relative mx-4 mt-5 sm:mx-6" />
        <div className={`relative px-4 pt-5 sm:px-6 ${drivers.length && constructors.length ? "lg:hidden" : ""}`}>
          {(!drivers.length || !constructors.length) && <DataNotice unavailable>Some standings are unavailable. Try again shortly; results can take time to appear after a session.</DataNotice>}
          <nav aria-label="Standings sections" className="mb-5 grid grid-cols-2 gap-3 text-sm lg:hidden"><a className="border border-line-hi px-3 py-3 text-center hover:bg-bg-hover" href="#driver-standings">Drivers</a><a className="border border-line-hi px-3 py-3 text-center hover:bg-bg-hover" href="#constructor-standings">Constructors</a></nav>
        </div>
        {/* MAIN — drivers table + constructors sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] hairline-cells">
          {/* DRIVERS table */}
          <div id="driver-standings" className="scroll-mt-20" style={{ background: F1.bg, padding: 0 }}>
            <div
              className="standings-grid grid items-center"
              style={{
                gap: 10,
                padding: "12px clamp(14px, 3vw, 24px)",
                borderBottom: `1px solid ${F1.line}`,
                background: F1.bg2,
              }}
            >
              {["POS", "", "CODE", "DRIVER · TEAM", "PTS", "WINS"].map((h, i) => (
                <Mono
                  key={i}
                  // Hide colour strip (1), CODE (2) and WINS (5) on mobile so the
                  // name column gets real room; show from md up.
                  className={i === 1 || i === 2 || i === 5 ? "hidden md:block" : ""}
                  style={{
                    fontSize: 11,
                    color: F1.fg3,
                    letterSpacing: "0.18em",
                    textAlign: i >= 4 ? "right" : "left",
                  }}
                >
                  {h}
                </Mono>
              ))}
            </div>

            {drivers.length === 0 && (
              <div className="p-6">
                <Mono style={{ color: F1.fg3, fontSize: 12, letterSpacing: "0.18em" }}>
                  STANDINGS WILL APPEAR ONCE RACE RESULTS ARE AVAILABLE.
                </Mono>
              </div>
            )}

            {drivers.map((d, i) => {
              const ptsPct = (d.points / maxDriverPts) * 100;
              return (
                <div
                  key={d.id}
                  className="standings-grid relative grid items-center"
                  style={{
                    gap: 10,
                    padding: "14px clamp(14px, 3vw, 24px)",
                    borderBottom: `1px solid ${F1.line}`,
                    background: i % 2 === 0 ? F1.bg : F1.bg2,
                    overflow: "hidden",
                  }}
                >
                  <div
                    aria-hidden
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: "100%",
                      pointerEvents: "none",
                      overflow: "hidden",
                    }}
                  >
                    <AnimatedBar
                      widthPercent={ptsPct}
                      color={`linear-gradient(90deg, ${d.color}26 0%, transparent 100%)`}
                      height="100%"
                      track="transparent"
                    />
                  </div>
                  <span style={{ position: "relative" }}>
                    <PosPill pos={d.position} size={d.position <= 3 ? "md" : "sm"} />
                  </span>
                  <span
                    className="hidden md:block"
                    style={{
                      width: 4,
                      height: 36,
                      background: d.color,
                      alignSelf: "center",
                      position: "relative",
                    }}
                  />
                  <Mono
                    className="hidden md:block"
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      position: "relative",
                    }}
                  >
                    {d.code}
                  </Mono>
                  <div className="relative flex flex-col min-w-0">
                    {d.slug ? <Link
                      href={seasonPath(season, `/drivers/${d.slug}`)}
                      className="control-md justify-start font-display truncate hover:underline"
                      style={{
                        fontSize: 22,
                        fontWeight: 600,
                        letterSpacing: "-0.01em",
                        // lineHeight 1 + truncate's overflow:hidden clips
                        // descenders (the g in "George", "Sergio"). Loosen the
                        // line box and pad the bottom so they clear the clip.
                        lineHeight: 1.2,
                        paddingBottom: 2,
                      }}
                    >
                      {d.first} {d.last.toUpperCase()}
                    </Link> : <span className="font-display truncate" style={{ fontSize: 22, fontWeight: 600 }}>
                      {d.first} {d.last.toUpperCase()}
                    </span>}
                    <Mono
                      style={{
                        fontSize: 11,
                        color: F1.fg3,
                        letterSpacing: "0.14em",
                        marginTop: 4,
                      }}
                    >
                      {d.teamName.toUpperCase()}
                      {d.number && ` · #${d.number}`}
                    </Mono>
                    <WorldChampionBadge season={shown} driverId={d.id} className="mt-2 self-start" />
                  </div>
                  <div style={{ position: "relative", textAlign: "right" }}>
                    <StatValue size={28} color={F1.fg}>
                      {d.points}
                    </StatValue>
                  </div>
                  <Mono
                    className="hidden md:block"
                    style={{
                      fontSize: 14,
                      color: d.wins ? F1.amber : F1.fg3,
                      textAlign: "right",
                      fontVariantNumeric: "tabular-nums",
                      position: "relative",
                    }}
                  >
                    {d.wins}
                  </Mono>
                </div>
              );
            })}
          </div>

          {/* CONSTRUCTORS sidebar */}
          <div id="constructor-standings" className="scroll-mt-20" style={{ background: F1.bg, padding: 24 }}>
            <SectionHeader
              label="CONSTRUCTORS"
              right={
                <Mono style={{ fontSize: 11, color: F1.fg3 }}>
                  {constructors.length} TEAMS · {shown}
                </Mono>
              }
            />

            {constructors.length === 0 && (
              <Mono style={{ color: F1.fg3, fontSize: 12, letterSpacing: "0.18em" }}>
                CONSTRUCTOR STANDINGS UNAVAILABLE.
              </Mono>
            )}

            {constructors.map((c, i) => {
              const ptsPct = (c.points / maxConstructorPts) * 100;
              // Gap to leader. No trend arrow — we have no previous-round data,
              // so an up/flat glyph would be decoration pretending to be data.
              const gap = i === 0 ? "LEADER" : `−${(maxConstructorPts - c.points).toFixed(0)}`;
              return (
                <div
                  key={c.id}
                  className="relative"
                  style={{
                    padding: "12px 0",
                    borderBottom:
                      i < constructors.length - 1 ? `1px solid ${F1.line}` : "none",
                  }}
                >
                  <div className="flex items-center gap-3">
                    <Mono
                      style={{
                        fontSize: 12,
                        color: F1.fg3,
                        fontWeight: 600,
                        width: 18,
                      }}
                    >
                      {String(c.position).padStart(2, "0")}
                    </Mono>
                    <span style={{ width: 4, height: 28, background: c.color }} />
                    <div className="flex-1 min-w-0">
                      {c.slug ? <Link
                        href={seasonPath(season, `/teams/${c.slug}`)}
                        className="font-display truncate inline-block max-w-full"
                        style={{
                          fontSize: 18,
                          fontWeight: 600,
                          letterSpacing: "-0.01em",
                        }}
                      >
                        {c.name.toUpperCase()}
                      </Link> : <span className="font-display truncate inline-block max-w-full" style={{ fontSize: 18, fontWeight: 600 }}>
                        {c.name.toUpperCase()}
                      </span>}
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <StatValue size={20}>{c.points}</StatValue>
                    </div>
                    <div style={{ width: 50, textAlign: "right" }}>
                      <Mono
                        style={{
                          fontSize: 11,
                          color: i === 0 ? F1.amber : F1.fg3,
                          letterSpacing: i === 0 ? "0.08em" : undefined,
                          fontWeight: i === 0 ? 700 : 400,
                        }}
                      >
                        {gap}
                      </Mono>
                    </div>
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <AnimatedBar widthPercent={ptsPct} color={c.color} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="relative border-t border-line px-4 py-2 sm:px-6">
          <DataNotice>Points include sprint results. Standings are provided by Jolpica and may take time to update after a session.</DataNotice>
        </div>
      </div>
    </PageTransition>
  );
}
