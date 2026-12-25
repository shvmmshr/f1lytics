import { ARCHIVE_SEASON, seasonPath, type Season } from "@/lib/season";
import { getStatsSeason } from "@/lib/season-state";
import { SeasonNotice } from "@/components/shared/season-notice";
import { nowMs } from "@/lib/clock";
import { historyYears } from "@/lib/analytics/history-years";
import { getTeamTextColor } from "@/lib/design/team-color";
import { ScrollableRegion } from "@/components/shared/scrollable-region";
import { isRaceFinisher } from "@/lib/analytics/results";
import { profileRaceRound } from "@/lib/analytics/profile-results";
import { getDriverFromJolpica } from "@/lib/driver-map";
import type { Metadata } from "next";
import { countryCodeToFlag } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRaceResults, getDriverStandings } from "@/lib/api/jolpica";
import { getDrivers, getDriverBySlug, getTeams } from "@/lib/constants";
import { PageTransition } from "@/components/layout/page-transition";
import {
  F1,
  Mono,
  Brackets,
  Grid as BroadcastGrid,
  StatValue,
  PosPill,
  SectionHeader,
} from "@/components/shared/broadcast";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/breadcrumbs";
import { JsonLd } from "@/components/shared/json-ld";
import { createPageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema, driverSchema } from "@/lib/seo/schema";
import { WorldChampionBadge } from "@/components/shared/world-champion-badge";

export async function driverMetadata(slug: string, season: Season): Promise<Metadata> {
  const driver = getDriverBySlug(slug, season);
  if (!driver) return { title: "Not Found" };
  const team = getTeams(season)[driver.teamId];
  return createPageMetadata({
    title: `${driver.firstName} ${driver.lastName} F1 Stats, Results & Profile (${season})`,
    description: `${driver.firstName} ${driver.lastName}, car ${driver.number}, ${team.name} ${season} season entrant. Follow ${season} standings, race form, wins, podiums, teammate comparison, and career history.`,
    path: seasonPath(season, `/drivers/${driver.slug}`),
    imageEyebrow: `DRIVER PROFILE · ${team.name.toUpperCase()}`,
  });
}


function calculateAge(dob: string): number {
  const birth = new Date(dob);
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < birth.getUTCDate())) {
    age--;
  }
  return age;
}

function formatDOB(dob: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${dob}T00:00:00Z`));
}


export async function DriverView({ slug, season }: { slug: string; season: Season }) {
  const driver = getDriverBySlug(slug, season);
  if (!driver) notFound();

  const team = getTeams(season)[driver.teamId];
  const breadcrumbs: readonly BreadcrumbItem[] = [
    { name: "Home", href: "/" },
    { name: "Drivers", href: seasonPath(season, "/drivers") },
    { name: `${driver.firstName} ${driver.lastName}` },
  ];

  const shown = getStatsSeason(season, nowMs());
  const pastYears = historyYears(shown);
  const historicalStandings: { year: string; position: number | null; points: number; wins: number }[] = [];

  // Start both groups together so an uncached render does not wait for the
  // current season before requesting history. Historical seasons are complete,
  // so a one-day cache is sufficient and avoids needless five-minute refreshes.
  const currentDataPromise = Promise.all([
    getRaceResults(String(shown)).catch((err) => {
      console.warn("[f1lytics] driver race results fetch failed:", err);
      return [];
    }),
    getDriverStandings(String(shown)).catch((err) => {
      console.warn("[f1lytics] driver standings fetch failed:", err);
      return [];
    }),
  ] as const);
  const historyDataPromise = Promise.all(
    pastYears.map((y) => getDriverStandings(y, 86_400).catch(() => []))
  );

  const [[raceResults, standings], histResults] = await Promise.all([
    currentDataPromise,
    historyDataPromise,
  ]);

  try {
    for (let i = 0; i < pastYears.length; i++) {
      const yearStandings = histResults[i];
      const entry = yearStandings.find(
        (s) => getDriverFromJolpica(s.Driver)?.id === driver.id
      );
      if (entry) {
        const pos = Number.parseInt(entry.position, 10);
        historicalStandings.push({
          year: pastYears[i],
          position: Number.isNaN(pos) ? null : pos,
          points: Number.parseFloat(entry.points) || 0,
          wins: Number.parseInt(entry.wins, 10) || 0,
        });
      }
    }
  } catch (err) {
    console.error("[f1lytics] driver historical standings fetch failed:", err);
  }

  const driverStanding = standings.find(
    (s) => getDriverFromJolpica(s.Driver)?.id === driver.id
  );

  // Former entrants keep their history without borrowing the current pairing.
  const teammate = team.drivers.includes(driver.id) ? getDrivers(season).find(
    (d) => d.id !== driver.id && team.drivers.includes(d.id)
  ) : undefined;
  const teammateStanding = teammate
    ? standings.find((s) => getDriverFromJolpica(s.Driver)?.id === teammate.id)
    : undefined;

  const driverRaceResults = raceResults
    .map((race) => {
      const result = race.Results?.find(
        (e) => getDriverFromJolpica(e.Driver)?.id === driver.id
      );
      if (!result) return null;
      const pos = Number.parseInt(result.position, 10);
      return {
        round: profileRaceRound(race),
        raceName: race.raceName,
        position: Number.isNaN(pos) ? null : pos,
        points: Number.parseFloat(result.points) || 0,
        finished: isRaceFinisher(result.status),
        grid: (() => { const g = Number.parseInt(result.grid, 10); return Number.isNaN(g) ? null : g; })(),
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const wins = driverRaceResults.filter((r) => r.position === 1).length;
  const podiums = driverRaceResults.filter((r) => r.position !== null && r.position <= 3).length;
  const totalPoints = driverStanding ? Number.parseFloat(driverStanding.points) || 0 : 0;
  const champPos = driverStanding ? Number.parseInt(driverStanding.position, 10) : null;
  const finishedRaces = driverRaceResults.filter((r) => r.position !== null && r.finished);
  // Guard on finished races, not raced entries — a driver who DNF'd every
  // round has results but no classified position, and Math.min of an empty
  // list is Infinity ("PInfinity" in the UI).
  const bestFinish = finishedRaces.length
    ? Math.min(...finishedRaces.map((r) => r.position!))
    : null;
  const avgFinish =
    finishedRaces.length > 0
      ? (finishedRaces.reduce((sum, r) => sum + r.position!, 0) / finishedRaces.length).toFixed(1)
      : null;

  const driverPts = driverStanding ? Number.parseFloat(driverStanding.points) || 0 : 0;
  const teammatePts = teammateStanding ? Number.parseFloat(teammateStanding.points) || 0 : 0;
  const maxPairPts = Math.max(driverPts, teammatePts, 1);

  const stats = [
    { label: "CHAMPIONSHIP", value: champPos ? `P${champPos}` : "—", accent: true },
    { label: `POINTS · ${shown}`, value: String(totalPoints) },
    { label: `WINS · ${shown}`, value: String(wins), highlight: wins > 0 },
    { label: "PODIUMS", value: String(podiums) },
    { label: "BEST FINISH", value: bestFinish ? `P${bestFinish}` : "—" },
    { label: "AVG FINISH", value: avgFinish ?? "—" },
  ];

  return (
    <PageTransition>
      <JsonLd data={[breadcrumbSchema(breadcrumbs), driverSchema(driver, team, season)]} />
      <div style={{ background: F1.bg, color: F1.fg, position: "relative" }}>
        <BroadcastGrid color={F1.line} size={64} opacity={0.18} />

        {/* HERO BAND — team-color sweep + giant number watermark */}
        <div
          className="relative overflow-hidden"
          style={{
            minHeight: 460,
            borderBottom: `1px solid ${F1.line}`,
            background: `linear-gradient(110deg, ${team.color}55 0%, ${team.color}10 35%, transparent 60%), ${F1.bg}`,
          }}
        >
          {/* Radial glow */}
          <div
            aria-hidden
            style={{
              position: "absolute",
              top: -200,
              left: -200,
              width: 800,
              height: 800,
              background: `radial-gradient(circle, ${team.color}30 0%, transparent 60%)`,
              filter: "blur(40px)",
              pointerEvents: "none",
            }}
          />

          {/* Giant number watermark */}
          <div
            aria-hidden
            className="font-display absolute select-none pointer-events-none"
            style={{
              right: -40,
              top: -60,
              fontSize: "clamp(180px, 55vw, 640px)",
              fontWeight: 700,
              lineHeight: 0.8,
              color: team.color,
              opacity: 0.16,
              letterSpacing: "-0.06em",
            }}
          >
            {driver.number}
          </div>

          <div
            className="relative"
            style={{ padding: "20px clamp(16px, 4vw, 32px) 0" }}
          >
            <Breadcrumbs items={breadcrumbs} />
          </div>

          {/* Identity */}
          <div
            className="relative grid grid-cols-1 sm:grid-cols-[minmax(220px,300px)_minmax(0,1fr)]"
            style={{
              gap: "clamp(20px, 4vw, 32px)",
              padding: "32px clamp(16px, 4vw, 32px) 40px",
              alignItems: "end",
            }}
          >
            <div
              className="relative"
              style={{
                width: "100%",
                aspectRatio: "3/4",
                maxHeight: 400,
                background: F1.bg2,
                border: `1px solid ${F1.line}`,
                overflow: "hidden",
              }}
            >
              <div
                aria-hidden
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 3,
                  background: team.color,
                  zIndex: 2,
                }}
              />
              <Image
                src={driver.image}
                alt={`${driver.firstName} ${driver.lastName}`}
                fill
                className="object-cover object-top"
                sizes="(max-width: 768px) 100vw, 320px"
                priority
              />
              <div
                aria-hidden
                className="absolute inset-x-0 bottom-0"
                style={{
                  height: "40%",
                  background: "linear-gradient(to top, rgba(8,8,10,0.9), transparent)",
                }}
              />
            </div>

            <div className="min-w-0">
              <WorldChampionBadge season={ARCHIVE_SEASON} driverId={driver.id} className="mb-5" />
              <div className="flex items-center gap-3 mb-3">
                <span
                  style={{
                    width: 4,
                    height: 28,
                    background: team.color,
                    display: "inline-block",
                  }}
                />
                <Mono style={{ fontSize: 11, color: F1.fg2, letterSpacing: "0.18em" }}>
                  {team.name.toUpperCase()} · {team.engine.toUpperCase()}
                </Mono>
              </div>
              <div
                className="font-display"
                style={{
                  fontSize: "clamp(28px, 3vw, 40px)",
                  fontWeight: 500,
                  letterSpacing: "-0.02em",
                  lineHeight: 0.9,
                  color: F1.fg2,
                }}
              >
                {driver.firstName.toUpperCase()}
              </div>
              <h1
                className="font-display uppercase m-0"
                style={{
                  fontSize: "clamp(72px, 10vw, 156px)",
                  fontWeight: 700,
                  lineHeight: 0.85,
                  letterSpacing: "-0.05em",
                  color: F1.fg,
                }}
              >
                {driver.lastName}
                <span style={{ color: team.color }}>.</span>
              </h1>

              {/* Identity strip */}
              <div
                className="flex flex-wrap items-center mt-5"
                style={{ gap: "0 24px", rowGap: 8 }}
              >
                {[
                  { label: "BORN", value: formatDOB(driver.dateOfBirth) },
                  { label: "AGE", value: `${calculateAge(driver.dateOfBirth)}` },
                  { label: "NATIONALITY", value: `${countryCodeToFlag(driver.countryCode)} ${driver.nationality}` },
                  { label: "CAR", value: `#${driver.number}` },
                  { label: "CODE", value: driver.abbreviation },
                ].map((row) => (
                  <div key={row.label} className="flex items-baseline gap-2">
                    <Mono
                      style={{
                        fontSize: 11,
                        color: F1.fg3,
                        letterSpacing: "0.18em",
                      }}
                    >
                      {row.label}
                    </Mono>
                    <Mono
                      style={{
                        fontSize: 13,
                        color: F1.fg,
                        letterSpacing: "0.04em",
                      }}
                    >
                      {row.value}
                    </Mono>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <SeasonNotice season={season} shown={shown} className="relative m-4 sm:mx-8" />

        {/* STAT TILES — 3×2 grid with corner brackets */}
        <div
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 hairline-cells"
          style={{
            borderBottom: `1px solid ${F1.line}`,
          }}
        >
          {stats.map((s) => (
            <div
              key={s.label}
              className="relative"
              style={{
                background: F1.bg,
                padding: "24px 20px",
                minHeight: 124,
              }}
            >
              <Brackets color={F1.fg4} size={8} />
              <Mono
                style={{
                  fontSize: 11,
                  color: F1.fg3,
                  letterSpacing: "0.18em",
                  display: "block",
                }}
              >
                {s.label}
              </Mono>
              <StatValue
                size="clamp(32px, 7vw, 48px)"
                color={s.accent ? team.color : s.highlight ? F1.amber : F1.fg}
                style={{ marginTop: 12, display: "block" }}
              >
                {s.value}
              </StatValue>
            </div>
          ))}
        </div>

        {/* MAIN CONTENT — season results + side panel */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] hairline-cells">
          {/* SEASON FORM (race results) */}
          <div style={{ background: F1.bg, padding: "28px clamp(16px, 4vw, 32px)" }}>
            <SectionHeader
              label={`SEASON FORM · ${shown}`}
              right={
                <Mono style={{ fontSize: 10, color: F1.fg3 }}>
                  {driverRaceResults.length} ROUNDS COMPLETED
                </Mono>
              }
            />

            {driverRaceResults.length === 0 ? (
              <div className="mt-6">
                <Mono style={{ color: F1.fg3, fontSize: 12, letterSpacing: "0.18em" }}>
                  NO RACE RESULTS FOR {shown}.
                </Mono>
              </div>
            ) : (
              <ScrollableRegion label="Driver season results" className="mt-6 overflow-x-auto scroll-fade-x">
                <div style={{ minWidth: 480 }}>
                {/* Header row */}
                <div
                  className="grid items-center"
                  style={{
                    gridTemplateColumns: "44px minmax(0, 1fr) 60px 60px 60px 50px",
                    gap: 12,
                    padding: "10px 12px",
                    background: F1.bg2,
                    borderBottom: `1px solid ${F1.line}`,
                  }}
                >
                  {["RND", "GRAND PRIX", "GRID", "FIN", "Δ", "PTS"].map((h, i) => (
                    <Mono
                      key={h}
                      style={{
                        fontSize: 11,
                        color: F1.fg3,
                        letterSpacing: "0.18em",
                        textAlign: i >= 2 ? "right" : "left",
                      }}
                    >
                      {h}
                    </Mono>
                  ))}
                </div>

                {driverRaceResults.map((r, i) => {
                  // grid === 0 means pit-lane start — valid but delta is meaningless
                  const isPitLane = r.grid === 0;
                  const gained =
                    r.grid !== null && !isPitLane && r.position !== null
                      ? r.grid - r.position
                      : null;
                  return (
                    <div
                      key={r.round}
                      className="grid items-center"
                      style={{
                        gridTemplateColumns: "44px minmax(0, 1fr) 60px 60px 60px 50px",
                        gap: 12,
                        padding: "12px",
                        background: i % 2 === 0 ? F1.bg : F1.bg2,
                        borderBottom: `1px solid ${F1.line}`,
                      }}
                    >
                      <Mono style={{ fontSize: 11, color: F1.fg3, letterSpacing: "0.08em" }}>
                        R{String(r.round).padStart(2, "0")}
                      </Mono>
                      <span
                        className="font-display truncate"
                        style={{
                          fontSize: 16,
                          fontWeight: 500,
                          letterSpacing: "-0.01em",
                        }}
                      >
                        {r.raceName.replace(/Grand Prix/i, "GP").toUpperCase()}
                      </span>
                      <Mono
                        style={{
                          fontSize: 13,
                          color: F1.fg2,
                          textAlign: "right",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {r.grid === null ? "—" : r.grid === 0 ? "PL" : r.grid}
                      </Mono>
                      <div style={{ textAlign: "right" }}>
                        {r.position !== null ? (
                          <PosPill pos={r.position} size="sm" />
                        ) : (
                          <Mono style={{ fontSize: 13, color: F1.fg3 }}>DNF</Mono>
                        )}
                      </div>
                      <Mono
                        style={{
                          fontSize: 11,
                          color:
                            isPitLane
                              ? F1.fg3
                              : gained === null
                                ? F1.fg3
                                : gained > 0
                                  ? F1.green
                                  : gained < 0
                                    ? F1.red
                                    : F1.fg3,
                          textAlign: "right",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {isPitLane ? "PL" : gained === null ? "—" : gained > 0 ? `+${gained}` : gained === 0 ? "=" : `−${Math.abs(gained)}`}
                      </Mono>
                      <Mono
                        style={{
                          fontSize: 13,
                          color: r.points > 0 ? F1.fg : F1.fg3,
                          textAlign: "right",
                          fontVariantNumeric: "tabular-nums",
                          fontWeight: 600,
                        }}
                      >
                        {r.points > 0 ? r.points : "—"}
                      </Mono>
                    </div>
                  );
                })}
                </div>
              </ScrollableRegion>
            )}

            {/* CAREER TIMELINE */}
            {historicalStandings.length > 0 && (
              <div className="mt-10">
                <SectionHeader
                  label="CAREER TIMELINE"
                  right={
                    <Mono style={{ fontSize: 10, color: F1.fg3 }}>
                      LAST {historicalStandings.length + 1} SEASONS
                    </Mono>
                  }
                />
                <ScrollableRegion label="Driver career results" className="overflow-x-auto scroll-fade-x mt-6">
                <div
                  className="grid"
                  style={{
                    gridTemplateColumns: `repeat(${historicalStandings.length + 1}, minmax(90px, 1fr))`,
                    minWidth: (historicalStandings.length + 1) * 90,
                    gap: 1,
                    background: F1.line,
                    border: `1px solid ${F1.line}`,
                  }}
                >
                  {historicalStandings.map((h) => (
                    <div
                      key={h.year}
                      style={{ background: F1.bg, padding: "16px 12px", textAlign: "center" }}
                    >
                      <Mono style={{ fontSize: 10, color: F1.fg3, letterSpacing: "0.18em" }}>
                        {h.year}
                      </Mono>
                      <StatValue size={28} style={{ display: "block", marginTop: 6 }}>
                        {h.position ? `P${h.position}` : "—"}
                      </StatValue>
                      <Mono style={{ fontSize: 10, color: F1.fg3, marginTop: 4, display: "block" }}>
                        {h.points} PTS · {h.wins}W
                      </Mono>
                    </div>
                  ))}
                  <div
                    style={{
                      background: F1.bg,
                      padding: "16px 12px",
                      textAlign: "center",
                      borderTop: `2px solid ${team.color}`,
                    }}
                  >
                    <Mono style={{ fontSize: 10, color: getTeamTextColor(team.color), letterSpacing: "0.18em", fontWeight: 600 }}>
                      {shown}
                    </Mono>
                    <StatValue size={28} color={team.color} style={{ display: "block", marginTop: 6 }}>
                      {champPos ? `P${champPos}` : "—"}
                    </StatValue>
                    <Mono style={{ fontSize: 10, color: F1.fg3, marginTop: 4, display: "block" }}>
                      {totalPoints} PTS · {wins}W
                    </Mono>
                  </div>
                </div>
                </ScrollableRegion>
              </div>
            )}
          </div>

          {/* SIDE PANEL — teammate H2H + team card */}
          <div style={{ background: F1.bg, padding: "28px clamp(16px, 4vw, 24px)" }}>
            {teammate && (
              <>
                <SectionHeader label="TEAMMATE H2H" />
                <div className="mt-5 space-y-4">
                  {[
                    { d: driver, s: driverStanding, pts: driverPts, isFocus: true },
                    { d: teammate, s: teammateStanding, pts: teammatePts, isFocus: false },
                  ].map(({ d, s, pts, isFocus }) => {
                    const pos = s?.position ? Number.parseInt(s.position, 10) : null;
                    return (
                      <Link
                        key={d.id}
                        href={seasonPath(season, `/drivers/${d.slug}`)}
                        className="block group transition-shadow hover:shadow-[inset_0_0_0_999px_rgba(255,255,255,0.03)]"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="relative shrink-0"
                            style={{
                              width: 40,
                              height: 40,
                              background: F1.bg2,
                              border: `1px solid ${F1.line}`,
                              overflow: "hidden",
                            }}
                          >
                            <Image
                              src={d.image}
                              alt={`${d.firstName} ${d.lastName}`}
                              fill
                              sizes="40px"
                              className="object-cover object-top"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div
                              className="font-display truncate"
                              style={{
                                fontSize: 16,
                                fontWeight: 600,
                                letterSpacing: "-0.01em",
                                color: isFocus ? F1.fg : F1.fg2,
                              }}
                            >
                              {d.lastName.toUpperCase()}
                            </div>
                            <Mono style={{ fontSize: 11, color: F1.fg3, letterSpacing: "0.14em" }}>
                              #{d.number} · {d.abbreviation}
                            </Mono>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <StatValue size={20} color={isFocus ? team.color : F1.fg2}>
                              {pos ? `P${pos}` : "—"}
                            </StatValue>
                            <Mono style={{ fontSize: 10, color: F1.fg3, display: "block" }}>
                              {pts} PTS
                            </Mono>
                          </div>
                        </div>
                        {/* mirrored bar */}
                        <div
                          style={{
                            marginTop: 8,
                            height: 4,
                            background: F1.bg3,
                            position: "relative",
                          }}
                        >
                          <div
                            style={{
                              height: "100%",
                              width: `${(pts / maxPairPts) * 100}%`,
                              background: team.color,
                              opacity: isFocus ? 1 : 0.45,
                            }}
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </>
            )}

            {/* TEAM CARD */}
            <div className="mt-8">
              <SectionHeader label="CONSTRUCTOR" />
              <Link
                href={seasonPath(season, `/teams/${team.slug}`)}
                className="block mt-5 group transition-shadow hover:shadow-[inset_0_0_0_999px_rgba(255,255,255,0.03)]"
                style={{
                  background: F1.bg2,
                  border: `1px solid ${F1.line}`,
                  borderTop: `2px solid ${team.color}`,
                  padding: 20,
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      background: F1.bg,
                      border: `1px solid ${F1.line}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 8,
                    }}
                  >
                    <Image
                      src={team.logo}
                      alt={team.name}
                      width={28}
                      height={28}
                      className="object-contain"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div
                      className="font-display"
                      style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.01em" }}
                    >
                      {team.name.toUpperCase()}
                    </div>
                    <Mono style={{ fontSize: 11, color: F1.fg3, letterSpacing: "0.14em" }}>
                      {team.fullName.toUpperCase()}
                    </Mono>
                  </div>
                  <Mono style={{ fontSize: 16, color: F1.fg3 }}>→</Mono>
                </div>
                <div
                  className="grid mt-4"
                  style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}
                >
                  {[
                    { label: "ENGINE", value: team.engine },
                    { label: "BASE", value: team.base },
                    { label: "PRINCIPAL", value: team.principal },
                    { label: "LINEUP", value: team.drivers.join(" · ") },
                  ].map((row) => (
                    <div key={row.label}>
                      <Mono style={{ fontSize: 11, color: F1.fg3, letterSpacing: "0.18em" }}>
                        {row.label}
                      </Mono>
                      <div
                        style={{
                          fontSize: 12,
                          color: F1.fg,
                          marginTop: 2,
                          letterSpacing: "0.02em",
                        }}
                      >
                        {row.value}
                      </div>
                    </div>
                  ))}
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
