"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DeferredPanel } from "@/components/shared/deferred-panel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/shared/broadcast-controls";
import type { ConstructorStat, DriverStat, RecentFormEntry } from "@/lib/analytics/comparison";
import { trackInteraction } from "@/lib/analytics/events";
import type { Driver, Team } from "@/lib/constants";
import { getTeamTextColor } from "@/lib/design/team-color";
import type { Season } from "@/lib/season";
import { getEntrants, parseSelection, type ComparisonSelection, type Entrants } from "./entrants";
import styles from "./compare.module.css";

const PointsChart = dynamic(() => import("@/components/charts/comparison-charts").then((m) => m.PointsProgressionChart), { ssr: false });

const HEADING = "font-display text-3xl font-bold sm:text-4xl";
const NEUTRAL = "#F4F4F5";
const EMPTY_DRIVER: DriverStat = {
  position: null, points: 0, wins: 0, podiums: 0, races: 0, bestFinish: null,
  recentForm: [], pointsPerRace: [], raceHistory: [], qualifyingHistory: [], avgQualifying: null,
};
const EMPTY_TEAM: ConstructorStat = { position: null, points: 0, wins: 0, pointsPerRound: [] };

type Update = (key: keyof ComparisonSelection, value: string) => void;
type Paint = readonly [string, string];

/** Bars and lines need to stand out on black, and teammates need two different ones. */
function paints(a: string, b: string): Paint {
  return [getTeamTextColor(a), a === b ? NEUTRAL : getTeamTextColor(b)];
}

type Stat =
  | { kind: "total"; label: string; values: readonly [number, number] }
  /** Lower is better, and null means there is nothing to compare. */
  | { kind: "place"; label: string; values: readonly [number | null, number | null] };

function StatRow({ stat, paint }: { stat: Stat; paint: Paint }) {
  const [a, b] = stat.values;
  const known = a !== null && b !== null;
  const lead = !known || a === b ? 0 : (stat.kind === "place" ? a < b : a > b) ? -1 : 1;
  const share = (value: number | null) => {
    if (value === null || value <= 0) return 0;
    if (stat.kind === "place") return known ? Math.min(a, b) / value : 0.5;
    return value / Math.max(a ?? 0, b ?? 0, 1);
  };
  const show = (value: number | null) => value === null ? "—" : stat.kind === "place" ? `P${value}` : value;
  return (
    <div className={styles.stat}>
      <dt>{stat.label}</dt>
      <dd className={styles.value} data-ahead={lead === -1}>{show(a)}</dd>
      <dd className={`${styles.value} ${styles.second}`} data-ahead={lead === 1}>{show(b)}</dd>
      <dd className={styles.bars} aria-hidden>
        {[a, b].map((value, i) => <span key={i}><i style={{ "--share": share(value), "--paint": paint[i] } as React.CSSProperties} /></span>)}
      </dd>
    </div>
  );
}

function StatList({ stats, paint }: { stats: readonly Stat[]; paint: Paint }) {
  return <dl className={styles.stats}>{stats.map((stat) => <StatRow key={stat.label} stat={stat} paint={paint} />)}</dl>;
}

function Picker({ label, value, exclude, options, onChange }: { label: string; value: string; exclude: string; options: readonly { id: string; name: string }[]; onChange: (id: string) => void }) {
  return (
    <div className="min-w-0">
      <span className="mb-2 block text-sm text-text-secondary">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="w-full border-line-hi bg-bg-secondary"><SelectValue /></SelectTrigger>
        <SelectContent className="border-line-hi bg-bg-secondary">
          {options.map((option) => <SelectItem key={option.id} value={option.id} disabled={option.id === exclude}>{option.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function RecentForm({ name, form, paint }: { name: string; form: readonly RecentFormEntry[]; paint: string }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-3 text-base text-text-secondary">{name}</h3>
      {form.length === 0 ? <p className="text-sm text-text-muted">No races yet.</p> : (
        <ol className={styles.form} style={{ "--paint": paint } as React.CSSProperties}>
          {form.map((entry) => (
            <li key={entry.round} data-podium={entry.position !== null && entry.position <= 3} title={entry.raceName}>
              <b>{entry.position === null ? "DNF" : `P${entry.position}`}</b>
              <span>{entry.raceName.replace(/ Grand Prix.*$/, "")}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Progression(props: React.ComponentProps<typeof PointsChart>) {
  return (
    <section>
      <h2 className={HEADING}>Points through the season</h2>
      <div className="mt-6"><DeferredPanel height={224} label="Championship points progression"><PointsChart {...props} /></DeferredPanel></div>
    </section>
  );
}

function Facts({ title, rows }: { title: string; rows: readonly (readonly [string, string | number])[] }) {
  return (
    <div className="border-t border-line-hi pt-5">
      <h3 className="mb-4 font-display text-2xl font-bold">{title}</h3>
      <dl className={styles.facts}>{rows.map(([label, value]) => <div key={label} className="contents"><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </div>
  );
}

const birthday = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Races both finished: who was ahead more often. */
function headToHead(a: DriverStat, b: DriverStat): [number, number] {
  const positions = new Map(a.raceHistory.map((race) => [race.round, race.position]));
  const wins: [number, number] = [0, 0];
  for (const { round, position } of b.raceHistory) {
    const other = positions.get(round) ?? null;
    if (other === null || position === null || other === position) continue;
    wins[other < position ? 0 : 1]++;
  }
  return wins;
}

function DriverComparison({ stats, pair, entrants, update }: { stats: Record<string, DriverStat>; pair: readonly [Driver, Driver]; entrants: Entrants; update: Update }) {
  const [a, b] = pair;
  const teams = [entrants.teamOf(a), entrants.teamOf(b)] as const;
  const paint = paints(teams[0].color, teams[1].color);
  const statA = stats[a.abbreviation] ?? EMPTY_DRIVER;
  const statB = stats[b.abbreviation] ?? EMPTY_DRIVER;
  const h2h = useMemo(() => headToHead(statA, statB), [statA, statB]);
  const options = entrants.drivers.map((driver) => ({ id: driver.id, name: `${driver.firstName} ${driver.lastName}` }));
  return (
    <div className="space-y-14">
      <div>
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-6">
          <Picker label="First driver" value={a.id} exclude={b.id} options={options} onChange={(id) => update("driverA", id)} />
          <Picker label="Second driver" value={b.id} exclude={a.id} options={options} onChange={(id) => update("driverB", id)} />
        </div>
        <div className={styles.faceoff}>
          {pair.map((driver, i) => (
            <div key={driver.id} className={styles.side} style={{ "--team": teams[i].color } as React.CSSProperties}>
              <Image src={driver.image} alt="" width={300} height={862} sizes="(max-width: 640px) 150px, 300px" className={styles.portrait} />
              <h2 className={styles.name}>{driver.lastName}</h2>
              <p className={styles.under}>{teams[i].name}<br />Car {driver.number}</p>
            </div>
          ))}
        </div>
        <StatList paint={paint} stats={[
          { kind: "place", label: "Championship", values: [statA.position, statB.position] },
          { kind: "total", label: "Points", values: [statA.points, statB.points] },
          { kind: "total", label: "Finished ahead", values: h2h },
          { kind: "total", label: "Wins", values: [statA.wins, statB.wins] },
          { kind: "total", label: "Podiums", values: [statA.podiums, statB.podiums] },
          { kind: "place", label: "Best finish", values: [statA.bestFinish, statB.bestFinish] },
          { kind: "place", label: "Average qualifying", values: [statA.avgQualifying, statB.avgQualifying] },
          { kind: "total", label: "Races", values: [statA.races, statB.races] },
        ]} />
      </div>
      <section>
        <h2 className={HEADING}>Last five races</h2>
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <RecentForm name={a.lastName} form={statA.recentForm} paint={paint[0]} />
          <RecentForm name={b.lastName} form={statB.recentForm} paint={paint[1]} />
        </div>
      </section>
      <Progression dataA={statA.pointsPerRace} dataB={statB.pointsPerRace} colorA={paint[0]} colorB={paint[1]} nameA={a.lastName} nameB={b.lastName} />
      <div className="grid gap-10 md:grid-cols-2">
        {pair.map((driver, i) => <Facts key={driver.id} title={`${driver.firstName} ${driver.lastName}`} rows={[["Nationality", driver.nationality], ["Born", birthday.format(new Date(`${driver.dateOfBirth}T00:00:00Z`))], ["Team", teams[i].name], ["Engine", teams[i].engine]]} />)}
      </div>
    </div>
  );
}

function TeamComparison({ stats, pair, entrants, update }: { stats: Record<string, ConstructorStat>; pair: readonly [Team, Team]; entrants: Entrants; update: Update }) {
  const [a, b] = pair;
  const paint = paints(a.color, b.color);
  const statA = stats[a.id] ?? EMPTY_TEAM;
  const statB = stats[b.id] ?? EMPTY_TEAM;
  return (
    <div className="space-y-14">
      <div>
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-6">
          <Picker label="First team" value={a.id} exclude={b.id} options={entrants.teams} onChange={(id) => update("teamA", id)} />
          <Picker label="Second team" value={b.id} exclude={a.id} options={entrants.teams} onChange={(id) => update("teamB", id)} />
        </div>
        <div className={styles.faceoff}>
          {pair.map((team) => (
            <div key={team.id} className={styles.side} style={{ "--team": team.color } as React.CSSProperties}>
              <Image src={team.logo} alt="" width={170} height={170} className={styles.logo} />
              <h2 className={styles.name}>{team.name}</h2>
              <p className={styles.under}>{entrants.driversOf(team).map((driver) => driver.lastName).join(", ")}</p>
            </div>
          ))}
        </div>
        <StatList paint={paint} stats={[
          { kind: "place", label: "Championship", values: [statA.position, statB.position] },
          { kind: "total", label: "Points", values: [statA.points, statB.points] },
          { kind: "total", label: "Wins", values: [statA.wins, statB.wins] },
        ]} />
      </div>
      <Progression dataA={statA.pointsPerRound} dataB={statB.pointsPerRound} colorA={paint[0]} colorB={paint[1]} nameA={a.name} nameB={b.name} />
      <div className="grid gap-10 md:grid-cols-2">
        {pair.map((team) => <Facts key={team.id} title={team.name} rows={[["Full name", team.fullName], ["Engine", team.engine], ["Base", team.base], ["Principal", team.principal]]} />)}
      </div>
    </div>
  );
}

interface CompareToolProps {
  /** The season the statistics belong to; it decides who can be compared. */
  season: Season;
  driverStats: Record<string, DriverStat>;
  constructorStats: Record<string, ConstructorStat>;
}

export function CompareTool({ season, driverStats, constructorStats }: CompareToolProps) {
  const params = useSearchParams();
  const entrants = useMemo(() => getEntrants(season), [season]);
  const { selection, drivers, teams } = parseSelection(params, entrants);
  const selectionQuery = new URLSearchParams({ ...selection }).toString();
  useEffect(() => {
    const next = new URLSearchParams(params.toString());
    new URLSearchParams(selectionQuery).forEach((value, key) => next.set(key, value));
    if (next.toString() !== params.toString()) window.history.replaceState(null, "", `/compare?${next}${window.location.hash}`);
  }, [params, selectionQuery]);
  const [shareMessage, setShareMessage] = useState("");
  const update: Update = (key, value) => {
    const next = new URLSearchParams(params.toString());
    next.set(key, value);
    window.history.pushState(null, "", `/compare?${next}`);
    setShareMessage("");
    trackInteraction("comparison_changed", { mode: key === "mode" ? value : selection.mode });
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/compare?${selectionQuery}`);
      setShareMessage("Comparison link copied.");
      trackInteraction("comparison_shared", { mode: selection.mode });
    } catch { setShareMessage("Copy the comparison URL from your address bar."); }
  };
  return (
    <Tabs value={selection.mode} onValueChange={(value) => update("mode", value)} className="w-full">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <TabsList className="min-h-11 border border-line-hi bg-bg-secondary p-1">
          <TabsTrigger value="drivers" className="px-5 text-base">Drivers</TabsTrigger>
          <TabsTrigger value="teams" className="px-5 text-base">Teams</TabsTrigger>
        </TabsList>
        <button type="button" onClick={share} className="min-h-11 px-2 text-text-secondary underline underline-offset-4 hover:text-text-primary">Copy link</button>
        <span role="status" className={shareMessage ? "w-full text-sm text-text-secondary" : "sr-only"}>{shareMessage}</span>
      </div>
      <TabsContent value="drivers"><DriverComparison stats={driverStats} pair={drivers} entrants={entrants} update={update} /></TabsContent>
      <TabsContent value="teams"><TeamComparison stats={constructorStats} pair={teams} entrants={entrants} update={update} /></TabsContent>
    </Tabs>
  );
}
