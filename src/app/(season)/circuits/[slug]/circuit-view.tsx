import { ARCHIVE_SEASON, seasonPath, type Season } from "@/lib/season";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRaceResults } from "@/lib/api/jolpica";
import type { RaceResult } from "@/lib/api/types";
import { getCircuits, getTeams, getApiRound, getCircuitBySlug, getRoundNumber } from "@/lib/constants";
import { getWeekendSchedule } from "@/lib/constants/sessions";
import { getCircuitFacts } from "@/lib/circuits/facts";
import { CIRCUIT_GUIDES } from "@/lib/circuits/guides";
import { circuitLapRecord, circuitWeekendState, matchingCircuitRace } from "@/lib/circuits/weekend";
import { nowMs } from "@/lib/clock";
import { mapConstructorToTeamId } from "@/lib/constructor-map";
import { getDriverFromJolpica, profilePath } from "@/lib/driver-map";
import { PageTransition } from "@/components/layout/page-transition";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/breadcrumbs";
import { CircuitMap } from "@/components/shared/circuit-map";
import { SessionSchedule } from "@/components/shared/session-schedule";
import { JsonLd } from "@/components/shared/json-ld";
import { createPageMetadata } from "@/lib/seo/metadata";
import { circuitCopy } from "@/lib/seo/page-copy";
import { breadcrumbSchema, circuitSchema } from "@/lib/seo/schema";

const HEADING = "font-display text-[clamp(32px,4.4vw,60px)] font-bold leading-[1.02] tracking-[-0.03em]";
const SECTION = "scroll-mt-20 border-t border-line px-[var(--page-gutter)] py-14 sm:py-20";
const TEXT_LINK = "inline-flex min-h-11 items-center underline decoration-signal-red decoration-2 underline-offset-[6px] hover:decoration-current";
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
        <header className="px-[var(--page-gutter)] pb-14 pt-7">
          <Breadcrumbs items={breadcrumbs} />
          <h1 className="mt-5 text-balance font-display text-[clamp(44px,7.4vw,112px)] font-bold uppercase leading-[0.96] tracking-[-0.045em]">{circuit.name}</h1>
          <p className="mt-4 text-lg text-text-secondary">{guide.kind} in {circuit.city}, {circuit.country}. {circuit.cancelled ? <span className="text-signal-red">Its {season} race was cancelled.</span> : `Round ${getRoundNumber(circuit)} of ${season}.`}</p>
          <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
            <figure className="min-w-0 bg-bg-secondary">
              <CircuitMap circuit={circuit} priority />
              <figcaption className="px-4 text-sm text-text-secondary"><a href={circuit.trackImage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-text-primary">Open the {facts.mapYear} map full size<span className="sr-only"> (opens in a new tab)</span></a></figcaption>
            </figure>
            <div className="min-w-0">
              <dl className="grid grid-cols-2 gap-x-8 gap-y-7" aria-label="Circuit facts">
                {[["One lap", `${circuit.length.toFixed(3)} km`], ["Corners", String(circuit.turns)], [circuit.cancelled ? "Usual race" : "Race", `${facts.raceLaps} laps`], ["First Grand Prix", String(facts.firstGrandPrix)]].map(([label, value]) => <div key={label}><dt className="text-text-secondary">{label}</dt><dd className="mt-1 font-display text-4xl font-bold leading-none sm:text-5xl">{value}</dd></div>)}
                <div className="col-span-2">
                  <dt className="text-text-secondary">Race lap record</dt>
                  <dd className="mt-1 font-display text-4xl font-bold leading-none text-signal-purple sm:text-5xl">{record?.time ?? "Not set yet"}</dd>
                  {record && <dd className="mt-2 text-text-secondary">{record.holder}{record.year ? `, ${record.year}` : ""}</dd>}
                </div>
              </dl>
              <p className="mt-8 max-w-[60ch] leading-relaxed text-text-secondary">{guide.intro}</p>
              <p className="mt-4 flex flex-wrap gap-x-7">
                <Link href={racePath} className={TEXT_LINK}>{state === "completed" ? "Race result" : circuit.cancelled ? "About the cancelled race" : "Race page"}</Link>
                {!circuit.cancelled && <a href="#weekend" className={TEXT_LINK}>{season} race weekend</a>}
              </p>
            </div>
          </div>
        </header>

        <section id="lap" className={SECTION} aria-labelledby="lap-heading">
          <h2 id="lap-heading" className={HEADING}>Where the lap is won</h2>
          <ol className="mt-8 border-t border-line-hi">
            {guide.sections.map(([turns, name, detail]) => (
              <li key={turns} className="grid gap-x-8 gap-y-2 border-b border-line py-7 md:grid-cols-[150px_minmax(0,1fr)_minmax(0,1.4fr)] md:items-baseline">
                <span className="font-display text-4xl font-bold text-signal-red">{turns.replaceAll("–", " to ")}</span>
                <h3 className="font-display text-2xl font-bold leading-tight">{name}</h3>
                <p className="max-w-[60ch] leading-relaxed text-text-secondary">{detail}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 grid gap-x-16 gap-y-8 md:grid-cols-2">
            <div><h3 className="font-display text-2xl font-bold">Setup</h3><p className="mt-2 max-w-[60ch] leading-relaxed text-text-secondary">{guide.setup}</p></div>
            <div><h3 className="font-display text-2xl font-bold">Racing</h3><p className="mt-2 max-w-[60ch] leading-relaxed text-text-secondary">{guide.racing}</p></div>
          </div>
        </section>

        <section id="weekend" className={SECTION} aria-labelledby="weekend-heading">
          <div className={`grid items-start gap-12 ${schedule ? "lg:grid-cols-2 lg:gap-20" : ""}`}>
            <div className="min-w-0">
              <h2 id="weekend-heading" className={HEADING}>{season} {circuit.fullName}</h2>
              <p className="mb-6 mt-4 leading-relaxed text-text-secondary">
                {stateLabels[state]}. {circuit.cancelled ? "It was scheduled for " : ""}<time dateTime={circuit.raceDate}>{formatDate(circuit.raceDate)}</time>{circuit.cancelled ? "." : `, ${facts.raceDistance.toFixed(3)} km.`}
                {circuit.isSprint && !circuit.cancelled && <span className="text-signal-amber"> A sprint weekend.</span>}
              </p>
              {topResults.length > 0 ? <table className="w-full table-fixed border-collapse" data-circuit-results>
                <caption className="sr-only">Top five finishers, {season} {circuit.fullName}</caption>
                <thead><tr className="border-b border-line"><th scope="col" className="w-12 py-3 pl-4 text-left sm:w-14 text-sm font-normal text-text-muted">Pos</th><th scope="col" className="py-3 pl-2 text-left text-sm font-normal text-text-muted">Driver</th><th scope="col" className="w-24 py-3 pr-4 text-right sm:w-28 text-sm font-normal text-text-muted">Time</th></tr></thead>
                <tbody>{topResults.map(result => {
                  const driver = getDriverFromJolpica(result.Driver);
                  const teamId = mapConstructorToTeamId(result.Constructor?.constructorId ?? "", result.Constructor?.name ?? "");
                  const team = teamId ? getTeams(season)[teamId] : undefined;
                  const name = `${result.Driver.givenName} ${result.Driver.familyName}`;
                  return <tr key={result.Driver.driverId} className="border-b border-line last:border-b-0">
                    <td className={`py-3 pl-4 align-top font-display text-2xl font-bold ${result.position === "1" ? "text-signal-amber" : "text-text-primary"}`}>{result.position}</td>
                    <td className="px-2 py-2"><div className="text-lg font-semibold leading-tight">{driver ? <Link href={profilePath(driver, season)} className="inline-flex min-h-11 items-center hover:underline">{name}</Link> : name}</div><p className="-mt-1 pb-1 text-sm text-text-muted">{team?.name ?? result.Constructor?.name}</p></td>
                    <td className="break-words py-3 pr-4 text-right align-top text-sm leading-6 tabular-nums text-text-secondary">{result.Time?.time ?? result.status}</td>
                  </tr>;
                })}</tbody>
              </table> : <p className="max-w-[60ch] leading-relaxed text-text-secondary">{circuit.cancelled ? `This round was cancelled. There is no ${season} race classification or active session schedule for this venue.` : resultsUnavailable ? "Race results are temporarily unavailable. The circuit guide and published weekend schedule remain available." : state === "awaiting" ? "A race classification has not been published here yet. Check the race centre for the latest session information." : state === "weekend" ? "The weekend is under way. Follow practice, qualifying and race-session coverage in the race centre; the race classification will appear here when published." : "Use the schedule to plan your weekend. The race centre brings together session information, qualifying and results as they become available."}</p>}
              <p className="mt-4"><Link href={racePath} className={TEXT_LINK}>{topResults.length ? "Full result and race analysis" : circuit.cancelled ? "About the cancelled race" : "Open the race page"}</Link></p>
            </div>
            {schedule && <div className="min-w-0"><SessionSchedule schedule={schedule} showTitle={false} /></div>}
          </div>
        </section>

        <footer className="border-t border-line px-[var(--page-gutter)] pb-8 pt-4">
          <details className="mb-6 text-sm leading-7 text-text-secondary">
            <summary className="w-fit cursor-pointer py-3 underline underline-offset-4">Sources & circuit notes</summary>
            <div className="max-w-3xl space-y-2 pb-3">
              <p>Facts and map: <a href={facts.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Formula 1 circuit guide</a>. The first Grand Prix year refers to the venue’s World Championship history; its layout may have changed since.</p>
              <p>The lap record is a race lap, not a qualifying lap. {record?.source === "classification" ? `The published ${season} classification supplies the newest record shown here.` : "Current-season race laps can update the reference record once the classification is available."} Race results come from Jolpica; the track notes are F1lytics’ editorial guide.</p>
              {facts.mapYear < season && <p>This cancelled venue uses a {facts.mapYear} reference map. Any DRS markings belong to that earlier season.</p>}
              {circuit.id === "madrid" && <p>Corner names and layout details also reference the <a href="https://www.madring.com/en/circuit" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Madring technical guide</a>.</p>}
            </div>
          </details>
          <nav aria-label="Browse circuits" className="grid gap-x-8 border-t border-line sm:grid-cols-2">
            {[[previous, "Previous circuit"] as const, [next, "Next circuit"] as const].map(([neighbour, label], i) => (
              <Link key={label} href={seasonPath(season, neighbour ? `/circuits/${neighbour.slug}` : "/circuits")} className={`block py-6 text-sm text-text-secondary hover:text-text-primary ${i === 1 ? "text-right" : ""}`}>
                {neighbour ? label : "Back to"}<b className="mt-1 block font-display text-2xl text-text-primary">{neighbour?.name ?? "All circuits"}</b>
              </Link>
            ))}
          </nav>
        </footer>
      </article>
    </PageTransition>
  );
}
