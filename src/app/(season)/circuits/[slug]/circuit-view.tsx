import { ARCHIVE_SEASON, seasonPath, type Season } from "@/lib/season";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRaceResults } from "@/lib/api/jolpica";
import type { RaceResult } from "@/lib/api/types";
import { formatRound, getCircuits, getTeams, getApiRound, getCircuitBySlug, getRoundNumber } from "@/lib/constants";
import { getWeekendSchedule } from "@/lib/constants/sessions";
import { getCircuitFacts } from "@/lib/circuits/facts";
import { CIRCUIT_GUIDES } from "@/lib/circuits/guides";
import { circuitLapRecord, circuitWeekendState, matchingCircuitRace } from "@/lib/circuits/weekend";
import { nowMs } from "@/lib/clock";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriverFromJolpica, profilePath } from "@/lib/driver-map";
import { PageTransition } from "@/components/layout/page-transition";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/breadcrumbs";
import { Brackets, F1, Mono, PosPill, SectionHeader } from "@/components/shared/broadcast";
import { CircuitMap } from "@/components/shared/circuit-map";
import { SessionSchedule } from "@/components/shared/session-schedule";
import { JsonLd } from "@/components/shared/json-ld";
import { createPageMetadata } from "@/lib/seo/metadata";
import { circuitCopy } from "@/lib/seo/page-copy";
import { breadcrumbSchema, circuitSchema } from "@/lib/seo/schema";

const SECTION = "scroll-mt-20 border-t border-line px-[var(--page-gutter)] py-10";
/* Mono roles. LABEL carries no colour so each use states its own. */
const LABEL = "font-mono text-[11px] uppercase leading-normal tracking-[0.16em]";
const ROUND = "shrink-0 whitespace-nowrap font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-signal-red";
const FACTS = "flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs uppercase leading-relaxed tracking-[0.16em] text-text-secondary";
const CHIP = "inline-flex items-center whitespace-nowrap border border-current px-[7px] py-px font-mono text-[10px] uppercase leading-normal tracking-[0.18em]";
const LINK = "inline-flex min-h-11 items-center font-mono text-[11px] uppercase tracking-[0.16em] text-text-secondary transition-colors hover:text-signal-red";
const VALUE = "mt-2 font-display text-[clamp(30px,3.4vw,44px)] font-semibold uppercase leading-none tabular-nums";
const TH = "py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-text-muted";
const stateLabels = { upcoming: "Upcoming", weekend: "Race weekend", completed: "Results published", awaiting: "Awaiting classification", cancelled: "Cancelled" };


export async function circuitMetadata(slug: string, season: Season): Promise<Metadata> {
  const circuit = getCircuitBySlug(slug, season);
  if (!circuit) return { title: "Not Found" };
  return createPageMetadata({
    ...circuitCopy(circuit),
    path: seasonPath(season, `/circuits/${circuit.slug}`),
  });
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}


export async function CircuitView({ slug, season }: { slug: string; season: Season }) {
  const circuit = getCircuitBySlug(slug, season);
  if (!circuit) notFound();
  const facts = getCircuitFacts(circuit);
  const guide = CIRCUIT_GUIDES[circuit.id];
  const breadcrumbs: readonly BreadcrumbItem[] = [
    { name: "Home", href: "/" },
    ...(season === ARCHIVE_SEASON ? [{ name: `${ARCHIVE_SEASON} season`, href: `/${ARCHIVE_SEASON}` } as const] : []),
    { name: "Circuits", href: seasonPath(season, "/circuits") }, { name: circuit.name },
  ];
  const index = getCircuits(season).findIndex(c => c.id === circuit.id);
  const previous = getCircuits(season)[index - 1];
  const next = getCircuits(season)[index + 1];
  const now = nowMs();
  let race: RaceResult | undefined;
  let resultsUnavailable = false;
  if (!circuit.cancelled && now >= Date.parse(`${circuit.raceDate}T${circuit.raceTime}`)) {
    try {
      const results = await getRaceResults(String(season), String(getApiRound(circuit)));
      race = matchingCircuitRace(circuit, results[0]);
      if (results.length && !race) console.error("[f1lytics] circuit classification did not match its race date:", circuit.slug);
    } catch (error) {
      resultsUnavailable = true;
      console.warn("[f1lytics] optional circuit results unavailable:", error);
    }
  }
  const state = circuitWeekendState(circuit, now, race);
  const record = circuitLapRecord(circuit, race);
  const schedule = !circuit.cancelled ? getWeekendSchedule(circuit.raceDate) : undefined;
  const topResults = state === "completed" ? [...(race?.Results ?? [])].sort((a, b) => Number(a.position) - Number(b.position)).slice(0, 5) : [];
  const racePath = seasonPath(season, `/races/${circuit.slug}`);

  return (
    <PageTransition>
      <JsonLd data={[breadcrumbSchema(breadcrumbs), circuitSchema(circuit)]} />
      <article className="bg-bg-primary text-text-primary">
        <header className="px-[var(--page-gutter)] pb-10 pt-6">
          <div className="flex flex-wrap items-center gap-x-3.5">
            <span className={ROUND}>{circuit.cancelled ? "Cancelled" : `Round ${formatRound(circuit)}`}</span>
            <span aria-hidden className="hidden h-px w-10 shrink-0 bg-line sm:block" />
            <Breadcrumbs items={breadcrumbs} />
          </div>
          <h1 className="mt-3 text-balance font-display text-[clamp(44px,7vw,96px)] font-bold uppercase leading-[0.92] tracking-[-0.04em]">{circuit.name}<span aria-hidden className="text-signal-red">.</span></h1>
          <p className={`${FACTS} mt-4`}>
            <span>{guide.kind}</span><span aria-hidden className="text-text-faint">·</span>
            <span>{circuit.city}, {circuit.country}</span><span aria-hidden className="text-text-faint">·</span>
            {circuit.cancelled ? <span className="text-signal-red">Its {season} race was cancelled</span> : <span>Round {getRoundNumber(circuit)} of {season}</span>}
            {circuit.isSprint && !circuit.cancelled && <span className={`${CHIP} text-signal-amber`}>Sprint weekend</span>}
          </p>
          <div className="relative mt-7 grid gap-px border border-line bg-line lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <Brackets color={F1.fg3} />
            <figure className="flex min-w-0 flex-col bg-bg-secondary">
              <div className="flex flex-wrap items-center justify-between gap-x-4 border-b border-line px-4 py-2.5">
                <span className={`${LABEL} text-text-muted`}>Circuit map</span>
                <span className={`${LABEL} text-text-muted`}>{facts.mapYear} layout</span>
              </div>
              <div className="flex flex-1 items-center"><CircuitMap circuit={circuit} priority /></div>
              <figcaption className="border-t border-line px-4"><a href={circuit.trackImage} target="_blank" rel="noopener noreferrer" className={LINK}>Open the {facts.mapYear} map full size ↗<span className="sr-only"> (opens in a new tab)</span></a></figcaption>
            </figure>
            <div className="flex min-w-0 flex-col gap-px">
              <dl className="grid grid-cols-2 gap-px" aria-label="Circuit facts">
                {[["One lap", `${circuit.length.toFixed(3)} km`], ["Corners", String(circuit.turns)], [circuit.cancelled ? "Usual race" : "Race", `${facts.raceLaps} laps`], ["First Grand Prix", String(facts.firstGrandPrix)]].map(([label, value]) => (
                  <div key={label} className="min-w-0 bg-bg-primary px-4 py-4 sm:px-5">
                    <dt className={`${LABEL} text-text-muted`}>{label}</dt>
                    <dd className={VALUE}>{value}</dd>
                  </div>
                ))}
                <div className="col-span-2 min-w-0 bg-bg-primary px-4 py-4 sm:px-5">
                  <dt className={`${LABEL} text-text-muted`}>Race lap record</dt>
                  <dd className={`${VALUE} text-signal-purple`}>{record?.time ?? "Not set yet"}</dd>
                  {record && <dd className={`${LABEL} mt-2 text-text-secondary`}>{record.holder}{record.year ? ` · ${record.year}` : ""}</dd>}
                </div>
              </dl>
              <div className="flex-1 bg-bg-primary px-4 pb-2 pt-4 sm:px-5">
                <p className="max-w-[60ch] leading-relaxed text-text-secondary">{guide.intro}</p>
                <p className="mt-2 flex flex-wrap gap-x-7">
                  <Link href={racePath} className={LINK}>{state === "completed" ? "Race result" : circuit.cancelled ? "About the cancelled race" : "Race page"} →</Link>
                  {!circuit.cancelled && <a href="#weekend" className={LINK}>{season} race weekend ↓</a>}
                </p>
              </div>
            </div>
          </div>
        </header>

        <section id="lap" className={SECTION} aria-label="Where the lap is won">
          <SectionHeader label="Where the lap is won" right={<span className={`${LABEL} text-text-muted`}>{guide.sections.length} key sections</span>} />
          <ol className="grid gap-px border border-line bg-line">
            {guide.sections.map(([turns, name, detail]) => (
              <li key={turns} className="grid gap-x-8 gap-y-2 bg-bg-primary px-4 py-5 sm:px-5 md:grid-cols-[150px_minmax(0,1fr)_minmax(0,1.4fr)] md:items-baseline">
                <span className="font-display text-4xl font-bold leading-none text-signal-red">{turns.replaceAll("–", " to ")}</span>
                <h3 className="font-display text-2xl font-semibold uppercase leading-tight tracking-[0.01em]">{name}</h3>
                <p className="max-w-[60ch] leading-relaxed text-text-secondary">{detail}</p>
              </li>
            ))}
          </ol>
          <div className="mt-4 grid gap-px border border-line bg-line md:grid-cols-2">
            {[["Setup", guide.setup] as const, ["Racing", guide.racing] as const].map(([label, text]) => (
              <div key={label} className="bg-bg-secondary px-4 py-4 sm:px-5">
                <Mono as="h3" className={`${LABEL} text-text-muted`}>{label}</Mono>
                <p className="mt-2 max-w-[60ch] leading-relaxed text-text-secondary">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="weekend" className={SECTION} aria-label={`${season} ${circuit.fullName}`}>
          <SectionHeader label={`${season} ${circuit.fullName}`} right={<span className={`${LABEL} ${circuit.cancelled ? "text-signal-red" : "text-text-muted"}`}>{stateLabels[state]}</span>} />
          <div className={`grid items-start gap-8 ${schedule ? "lg:grid-cols-2" : ""}`}>
            <div className="min-w-0">
              <p className={`${FACTS} mb-5`}>
                <span>{circuit.cancelled ? "Was scheduled for " : ""}<time dateTime={circuit.raceDate}>{formatDate(circuit.raceDate)}</time></span>
                {!circuit.cancelled && <><span aria-hidden className="text-text-faint">·</span><span>{facts.raceLaps} laps</span><span aria-hidden className="text-text-faint">·</span><span>{facts.raceDistance.toFixed(3)} km</span></>}
                {circuit.isSprint && !circuit.cancelled && <span className={`${CHIP} text-signal-amber`}>Sprint weekend</span>}
              </p>
              {topResults.length > 0 ? <div className="border border-line"><table className="w-full table-fixed border-collapse" data-circuit-results>
                <caption className="sr-only">Top five finishers, {season} {circuit.fullName}</caption>
                <thead><tr className="border-b border-line bg-bg-secondary"><th scope="col" className={`${TH} w-14 pl-3.5 text-left`}>Pos</th><th scope="col" className={`${TH} pl-2 text-left`}>Driver</th><th scope="col" className={`${TH} w-28 pr-4 text-right sm:w-32`}>Time</th></tr></thead>
                <tbody>{topResults.map(result => {
                  const driver = getDriverFromJolpica(result.Driver);
                  const teamId = mapConstructorToTeamId(result.Constructor?.constructorId ?? "", result.Constructor?.name ?? "");
                  const team = teamId ? getTeams(season)[teamId] : undefined;
                  const name = `${result.Driver.givenName} ${result.Driver.familyName}`;
                  return <tr key={result.Driver.driverId} className="border-b border-line last:border-b-0 hover:bg-bg-secondary">
                    <td className="py-2 pl-3.5 align-middle" style={{ boxShadow: `inset 3px 0 ${team?.color ?? F1.lineHi}` }}><PosPill pos={Number(result.position)} /></td>
                    <td className="px-2 py-1"><div className="font-display text-lg font-semibold uppercase leading-tight tracking-[0.01em]">{driver ? <Link href={profilePath(driver, season)} className="inline-flex min-h-11 items-center hover:text-signal-red">{name}</Link> : <span className="inline-flex min-h-11 items-center">{name}</span>}</div><p className="-mt-2 pb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">{team?.name ?? result.Constructor?.name}</p></td>
                    <td className="break-words py-2 pr-4 text-right align-middle font-mono text-[13px] tabular-nums text-text-secondary">{result.Time?.time ?? result.status}</td>
                  </tr>;
                })}</tbody>
              </table></div> : <p className="max-w-[60ch] border border-line bg-bg-secondary px-4 py-4 leading-relaxed text-text-secondary sm:px-5">{circuit.cancelled ? `This round was cancelled. There is no ${season} race classification or active session schedule for this venue.` : resultsUnavailable ? "Race results are temporarily unavailable. The circuit guide and published weekend schedule remain available." : state === "awaiting" ? "A race classification has not been published here yet. Check the race centre for the latest session information." : state === "weekend" ? "The weekend is under way. Follow practice, qualifying and race-session coverage in the race centre; the race classification will appear here when published." : "Use the schedule to plan your weekend. The race centre brings together session information, qualifying and results as they become available."}</p>}
              <p className="mt-2"><Link href={racePath} className={LINK}>{topResults.length ? "Full result and race analysis" : circuit.cancelled ? "About the cancelled race" : "Open the race page"} →</Link></p>
            </div>
            {schedule && <div className="min-w-0"><SessionSchedule schedule={schedule} /></div>}
          </div>
        </section>

        <footer className="border-t border-line">
          <details className="px-[var(--page-gutter)] pb-2 pt-2 text-sm leading-7 text-text-secondary">
            <summary className="w-fit cursor-pointer py-3 underline underline-offset-4">Sources & circuit notes</summary>
            <div className="max-w-3xl space-y-2 pb-3">
              <p>Facts and map: <a href={facts.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Formula 1 circuit guide</a>. The first Grand Prix year refers to the venue’s World Championship history; its layout may have changed since.</p>
              <p>The lap record is a race lap, not a qualifying lap. {record?.source === "classification" ? `The published ${season} classification supplies the newest record shown here.` : "Current-season race laps can update the reference record once the classification is available."} Race results come from Jolpica; the track notes are F1lytics’ editorial guide.</p>
              {facts.mapYear < season && <p>This cancelled venue uses a {facts.mapYear} reference map. Any DRS markings belong to that earlier season.</p>}
              {circuit.id === "madrid" && <p>Corner names and layout details also reference the <a href="https://www.madring.com/en/circuit" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Madring technical guide</a>.</p>}
            </div>
          </details>
          <nav aria-label="Browse circuits" className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
            {[[previous, "← Previous circuit"] as const, [next, "Next circuit →"] as const].map(([neighbour, label], i) => (
              <Link key={label} href={seasonPath(season, neighbour ? `/circuits/${neighbour.slug}` : "/circuits")} className={`${LABEL} block bg-bg-primary px-[var(--page-gutter)] py-5 text-text-muted transition-colors hover:bg-bg-secondary ${i === 1 ? "text-right" : ""}`}>
                {neighbour ? label : "Back to"}<b className="mt-1.5 block font-display text-2xl font-semibold leading-tight tracking-[0.01em] text-text-primary">{neighbour?.name ?? "All circuits"}</b>
              </Link>
            ))}
          </nav>
        </footer>
      </article>
    </PageTransition>
  );
}
