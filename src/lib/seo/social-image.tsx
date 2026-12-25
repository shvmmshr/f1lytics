import type { ReactNode } from "react";
import { ImageResponse } from "next/og";
import { F1 } from "@/components/shared/broadcast";
import { ARCHIVE_SEASON } from "@/lib/season";
import { fitWords, readableOn, svgDataUri, textOn, trackArt } from "./social-art";
import { loadSocialAssets, loadSocialPicture } from "./social-assets";
import { socialCardModel, type CardDriver, type CardRace, type CardStanding, type SocialCardInput, type SocialCardModel } from "./social-card";

export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 };

const WIDTH = SOCIAL_IMAGE_SIZE.width;
/** Every card ends in the same black band, so the brand reads on any team colour. */
const BAND = 78;
const STAGE = SOCIAL_IMAGE_SIZE.height - BAND;
const EDGE = 52;
const LEFT_COLUMN = 540;
const TRACK_BOX = { x: 660, y: 48, width: 480, height: STAGE - 96 };
const PORTRAIT_RATIO = 1.45;
/** The leader and two followers, in colours that belong to no team in particular. */
const CARS = [F1.red, F1.amber, F1.cyan] as const;

type CardOf<K extends SocialCardModel["kind"]> = Extract<SocialCardModel, { kind: K }>;

/* The renderer needs plain <img> elements: next/image has no meaning inside a PNG. */
function Picture({ src, x, y, width, height, opacity }: { src: string; x: number; y: number; width: number; height: number; opacity?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={width} height={height} style={{ position: "absolute", left: x, top: y, width, height, opacity: opacity ?? 1 }} />;
}

function Art({ body }: { body: string }) {
  return <Picture src={svgDataUri(WIDTH, STAGE, body)} x={0} y={0} width={WIDTH} height={STAGE} />;
}

function Words({ text, width, height, max, color = F1.fg }: { text: string; width: number; height: number; max: number; color?: string }) {
  const { lines, size } = fitWords(text.toUpperCase(), width, height, max);
  return (
    <div style={{ display: "flex", flexDirection: "column", color, fontWeight: 700, fontSize: size, lineHeight: 1.02, letterSpacing: "-0.02em", marginBottom: Math.round(size * 0.08) }}>
      {lines.map((line, i) => <div key={i} style={{ display: "flex", whiteSpace: "nowrap" }}>{line}</div>)}
    </div>
  );
}

function Line({ children, size = 50, color = F1.fg }: { children: ReactNode; size?: number; color?: string }) {
  return <div style={{ display: "flex", alignItems: "center", fontWeight: 600, fontSize: size, lineHeight: 1.2, color }}>{children}</div>;
}

/** Left column, set on the bottom edge like a broadcast lower third. */
function Column({ children, width = LEFT_COLUMN }: { children: ReactNode; width?: number }) {
  return <div style={{ position: "absolute", left: EDGE, top: 0, width, height: STAGE - 30, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>{children}</div>;
}

const rect = (x: number, y: number, width: number, height: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;

function HomeCard({ season, opener }: CardOf<"home">) {
  return <>
    <Art body={trackArt(opener.venue, { ...TRACK_BOX, x: 700, width: 440 }, { line: 24, track: F1.fg, lap: F1.red, ring: F1.ink, cars: CARS })} />
    <Column width={660}>
      <div style={{ display: "flex", fontWeight: 700, fontSize: 330, lineHeight: 1, letterSpacing: "-0.03em", marginBottom: 22 }}>{season}</div>
      <Line size={54}>{`Round 1: ${opener.name}, ${opener.date}`}</Line>
    </Column>
  </>;
}

function Tag({ children, color }: { children: string; color: string }) {
  return <div style={{ display: "flex", background: color, color: F1.ink, fontWeight: 700, fontSize: 38, lineHeight: 1, padding: "10px 16px 12px" }}>{children}</div>;
}

function raceTag(race: CardRace): { text: string; color: string } {
  if (race.cancelled) return { text: "Cancelled", color: F1.fg3 };
  return race.sprint ? { text: `Round ${race.round} with sprint`, color: F1.amber } : { text: `Round ${race.round}`, color: F1.fg };
}

function RaceCard({ season, race }: CardOf<"race">) {
  const tag = raceTag(race);
  return <>
    <Art body={trackArt(race.venue, TRACK_BOX, race.cancelled
      ? { line: 24, track: F1.lineHi, ring: F1.ink }
      : { line: 24, track: F1.fg, lap: F1.red, ring: F1.ink, cars: CARS })} />
    <Column>
      <div style={{ display: "flex", marginBottom: 14 }}><Tag color={tag.color}>{tag.text}</Tag></div>
      <Words text={race.name} width={LEFT_COLUMN} height={330} max={230} color={race.cancelled ? F1.fg2 : F1.fg} />
      <Line size={54} color={race.cancelled ? F1.fg2 : F1.fg}>{`Grand Prix, ${race.date} ${season}`}</Line>
    </Column>
  </>;
}

function CircuitCard({ venue, name, facts }: CardOf<"circuit">) {
  return <>
    <Art body={trackArt(venue, { ...TRACK_BOX, y: 40, height: STAGE - 80 }, { line: 30, track: F1.ink, lap: F1.fg, ring: F1.red, cars: [F1.fg] })} />
    <Column>
      <Words text={name} width={LEFT_COLUMN} height={390} max={190} color={F1.ink} />
      <Line size={54} color={F1.ink}>{facts}</Line>
    </Column>
  </>;
}

/** A driver cut out at the waist, standing on the bottom band. */
function Portrait({ src, x, width }: { src: string; x: number; width: number }) {
  const height = width * PORTRAIT_RATIO;
  return <Picture src={src} x={x} y={Math.max(24, STAGE - height)} width={width} height={height} />;
}

function DriverCard({ driver, picture }: { driver: CardDriver; picture?: string }) {
  return <>
    <Art body={rect(780, 0, WIDTH - 780, STAGE, driver.color)} />
    <div style={{ position: "absolute", left: EDGE - 8, top: -8, display: "flex", fontWeight: 700, fontSize: 250, lineHeight: 1.1, letterSpacing: "-0.04em", color: readableOn(driver.color, F1.ink) }}>{driver.number}</div>
    {picture ? <Portrait src={picture} x={775} width={400} /> : null}
    <Column width={730}>
      <Line size={46}>{driver.firstName}</Line>
      <div style={{ display: "flex", height: 20 }} />
      <Words text={driver.lastName} width={680} height={160} max={160} />
    </Column>
  </>;
}

function TeamCard({ name, color, drivers, pictures }: CardOf<"team"> & { pictures: readonly (string | undefined)[] }) {
  const ink = textOn(color, F1.fg, F1.ink);
  return <>
    {pictures.map((picture, i) => picture ? <Portrait key={i} src={picture} x={i === 0 ? 600 : 880} width={i === 0 ? 370 : 330} /> : null).reverse()}
    <Column width={570}>
      <Words text={name} width={540} height={340} max={210} color={ink} />
      <Line size={48} color={ink}>{drivers.map((driver) => driver.lastName).join(" and ")}</Line>
    </Column>
  </>;
}

function DriversCard({ season, drivers }: CardOf<"drivers">) {
  const columns = 6;
  const cell = { width: 112, height: Math.floor((STAGE - 40) / Math.ceil(drivers.length / columns)) };
  return <>
    <div style={{ position: "absolute", left: WIDTH - EDGE - cell.width * columns, top: 20, width: cell.width * columns, display: "flex", flexWrap: "wrap" }}>
      {drivers.map((driver) => <div key={driver.id} style={{ display: "flex", width: cell.width, height: cell.height, alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 104, lineHeight: 1, letterSpacing: "-0.04em", color: readableOn(driver.color, F1.ink) }}>{driver.number}</div>)}
    </div>
    <Column width={400}>
      <Words text={`${season} drivers`} width={380} height={330} max={170} />
      <Line>{`${drivers.length} on the grid`}</Line>
    </Column>
  </>;
}

function TeamsCard({ season, teams }: CardOf<"teams">) {
  const height = STAGE / teams.length;
  const left = 520;
  return <>
    <Art body={teams.map((team, i) => rect(left, i * height, WIDTH - left, height + 1, team.color)).join("")} />
    <div style={{ position: "absolute", left: left + 28, top: 0, display: "flex", flexDirection: "column" }}>
      {teams.map((team) => <div key={team.name} style={{ display: "flex", height, alignItems: "center", fontWeight: 700, fontSize: 38, lineHeight: 1, color: textOn(team.color, F1.fg, F1.ink) }}>{team.name}</div>)}
    </div>
    <Column width={440}>
      <Words text={`${season} teams`} width={420} height={330} max={190} />
      <Line>Drivers and results</Line>
    </Column>
  </>;
}

/** Eleven equal lanes: the field before the order is known, so no bar implies a score. */
function StandingsCard({ season, colors }: CardOf<"standings">) {
  const lean = 150;
  const lane = (WIDTH - 590 - lean) / colors.length;
  const lanes = colors.map((color, i) => {
    const x = 590 + i * lane;
    return `<polygon points="${x + lean},0 ${x + lean + lane - 10},0 ${x + lane - 10},${STAGE} ${x},${STAGE}" fill="${color}"/>`;
  });
  return <>
    <Art body={lanes.join("")} />
    <Column width={560}>
      <Words text="Who leads?" width={480} height={350} max={210} />
      <Line size={54}>{`${season} standings`}</Line>
    </Column>
  </>;
}

/** The final top three, with bars drawn to their real points. */
function ResultCard({ season, standings }: CardOf<"result">) {
  const top = Math.max(...standings.map((row) => row.points));
  const height = 128;
  return <>
    <div style={{ position: "absolute", left: EDGE, top: 26, display: "flex" }}><Line size={60}>{`${season} final standings`}</Line></div>
    <div style={{ position: "absolute", left: 0, top: 122, display: "flex", flexDirection: "column", gap: 12 }}>
      {standings.map(({ driver, position, points }) => {
        const ink = textOn(driver.color, F1.fg, F1.ink);
        return (
          <div key={driver.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height, width: (points / top) * (WIDTH - EDGE), background: driver.color, color: ink, padding: `0 32px 0 ${EDGE}px`, fontWeight: 700, fontSize: 96, lineHeight: 1, letterSpacing: "-0.02em" }}>
            <div style={{ display: "flex" }}>{`${position} ${driver.lastName.toUpperCase()}`}</div>
            <div style={{ display: "flex" }}>{points}</div>
          </div>
        );
      })}
    </div>
  </>;
}

function ArchiveCard({ season, champion, picture }: { season: number; champion: CardStanding; picture?: string }) {
  const { driver, points } = champion;
  return <>
    <div style={{ position: "absolute", left: 0, top: -46, width: WIDTH, display: "flex", justifyContent: "center", fontWeight: 700, fontSize: 610, lineHeight: 1.1, letterSpacing: "-0.03em", color: driver.color }}>{season}</div>
    {picture ? <Portrait src={picture} x={400} width={400} /> : null}
    <div style={{ position: "absolute", left: 0, top: STAGE - 118, width: WIDTH, height: 118, background: F1.ink, display: "flex", alignItems: "center", justifyContent: "space-between", padding: `0 ${EDGE}px` }}>
      <div style={{ display: "flex", fontWeight: 700, fontSize: 82, lineHeight: 1, letterSpacing: "-0.02em" }}>{driver.lastName.toUpperCase()}</div>
      <Line size={54}>{`World champion, ${points} points`}</Line>
    </div>
  </>;
}

function TracksCard({ title, detail, tracks, onRed }: CardOf<"tracks">) {
  const columns = 6;
  const rows = Math.ceil(tracks.length / columns);
  const cell = { width: 116, height: (STAGE - 48) / rows };
  const left = WIDTH - EDGE - columns * cell.width + 8;
  const art = tracks.map(({ venue, sprint }, i) => trackArt(venue, {
    x: left + (i % columns) * cell.width + 13, y: 24 + Math.floor(i / columns) * cell.height + 13, width: cell.width - 26, height: cell.height - 26,
  }, { line: 7, track: onRed ? F1.ink : sprint ? F1.amber : F1.fg, ring: F1.ink }));
  return <>
    <Art body={art.join("")} />
    <Column width={430}>
      <Words text={title} width={390} height={340} max={190} color={onRed ? F1.ink : F1.fg} />
      <Line size={44} color={onRed ? F1.ink : F1.fg}>{detail}</Line>
    </Column>
  </>;
}

function GarageCard({ car, collection, picture }: CardOf<"garage"> & { picture?: string }) {
  return <>
    {picture ? <Picture src={picture} x={WIDTH - 860} y={0} width={(STAGE - 30) * (16 / 9)} height={STAGE - 30} /> : null}
    <div style={{ position: "absolute", left: 0, top: 0, width: 400, height: STAGE, display: "flex", background: F1.ink }} />
    <div style={{ position: "absolute", left: 0, top: STAGE - 30, width: WIDTH, height: 30, display: "flex", background: car.accent }} />
    <div style={{ position: "absolute", left: EDGE, top: 0, width: 330, height: STAGE - 60, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <Words text={collection === null ? car.name : "The Garage"} width={310} height={300} max={200} />
      <Line size={42}>{collection === null ? car.driver : `${collection} legends in 3D`}</Line>
      {collection === null ? <Line size={42}>{car.year}</Line> : null}
    </div>
  </>;
}

/** Second, first, third: the shape everybody knows. */
const STEPS = [{ place: 2, x: 560, rise: 240 }, { place: 1, x: 760, rise: 330 }, { place: 3, x: 960, rise: 170 }] as const;
const STEP_WIDTH = 192;

function PodiumCard({ title, detail }: CardOf<"podium">) {
  const fills = { 1: F1.red, 2: F1.fg, 3: F1.fg2 } as const;
  return <>
    <Art body={STEPS.map(({ place, x, rise }) => rect(x, STAGE - rise, STEP_WIDTH, rise, fills[place])).join("")} />
    {STEPS.map(({ place, x, rise }) => <div key={place} style={{ position: "absolute", left: x, top: STAGE - rise, width: STEP_WIDTH, display: "flex", justifyContent: "center", fontWeight: 700, fontSize: 150, lineHeight: 1.1, color: F1.ink }}>{place}</div>)}
    {STEPS.map(({ place, x, rise }) => <div key={place} style={{ position: "absolute", left: x, top: STAGE - rise - 158, width: STEP_WIDTH, display: "flex", justifyContent: "center", fontWeight: 700, fontSize: 130, lineHeight: 1.1, color: F1.lineHi }}>?</div>)}
    <Column width={500}>
      <Words text={title} width={430} height={390} max={180} />
      <Line size={44}>{detail}</Line>
    </Column>
  </>;
}

function PageCard({ title, venue }: CardOf<"page">) {
  return <>
    <Art body={trackArt(venue, { x: 560, y: -150, width: 760, height: STAGE + 330 }, { line: 44, track: F1.fg, lap: F1.red, ring: F1.ink, cars: [F1.red, F1.amber] })} />
    <Column width={620}>
      <Words text={title} width={560} height={450} max={190} />
    </Column>
  </>;
}

/** Draws one card. Pictures load here so the compositions above stay plain functions. */
async function drawCard(card: SocialCardModel): Promise<{ stage: ReactNode; background?: string }> {
  switch (card.kind) {
    case "home": return { stage: <HomeCard {...card} /> };
    case "race": return { stage: <RaceCard {...card} /> };
    case "circuit": return { stage: <CircuitCard {...card} />, background: F1.red };
    case "driver": return { stage: <DriverCard driver={card.driver} picture={await loadSocialPicture(card.driver.id)} /> };
    case "team": return { stage: <TeamCard {...card} pictures={await Promise.all(card.drivers.map((driver) => loadSocialPicture(driver.id)))} />, background: card.color };
    case "drivers": return { stage: <DriversCard {...card} /> };
    case "teams": return { stage: <TeamsCard {...card} /> };
    case "standings": return { stage: <StandingsCard {...card} /> };
    case "result": return { stage: <ResultCard {...card} /> };
    case "archive": return {
      stage: <ArchiveCard season={card.season} champion={card.champion}
        picture={await loadSocialPicture(`${card.champion.driver.id}-champion-${card.season}`) ?? await loadSocialPicture(card.champion.driver.id)} />,
    };
    case "tracks": return { stage: <TracksCard {...card} />, background: card.onRed ? F1.red : undefined };
    case "garage": return { stage: <GarageCard {...card} picture={await loadSocialPicture(`garage-${card.car.id}`)} /> };
    case "podium": return { stage: <PodiumCard {...card} /> };
    case "page": return { stage: <PageCard {...card} /> };
  }
}

export interface PodiumStep { place: 1 | 2 | 3; name: string; color: string; picture?: string; verdict?: { text: string; color: string } }
export interface PlayerCard { player: string; race: string; result: string; others: readonly string[]; podium: readonly PodiumStep[] }

/** A player's calls: their own podium, drawn with the drivers they picked. */
export function PlayerStage({ player, race, result, others, podium }: PlayerCard) {
  return <>
    <Art body={STEPS.map(({ place, x, rise }) => rect(x, STAGE - rise + 60, STEP_WIDTH, rise - 60, podium.find((step) => step.place === place)?.color ?? F1.bg4)).join("")} />
    {STEPS.map(({ place, x, rise }) => {
      const step = podium.find((entry) => entry.place === place);
      if (!step) return null;
      const top = STAGE - rise + 60;
      const ink = textOn(step.color, F1.fg, F1.ink);
      const portraitHeight = Math.min(270, top - 10);
      return (
        <div key={place} style={{ display: "flex", position: "absolute", left: x, top: 0, width: STEP_WIDTH, height: STAGE }}>
          {step.picture ? <Picture src={step.picture} x={(STEP_WIDTH - portraitHeight / PORTRAIT_RATIO) / 2} y={top - portraitHeight} width={portraitHeight / PORTRAIT_RATIO} height={portraitHeight} /> : null}
          <div style={{ position: "absolute", left: 0, top, width: STEP_WIDTH, height: STAGE - top, background: step.color, color: ink, display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 10 }}>
            <Words text={step.name} width={STEP_WIDTH - 20} height={56} max={50} color={ink} />
            {step.verdict ? <div style={{ display: "flex", marginTop: 6, background: F1.ink, color: step.verdict.color, fontWeight: 700, fontSize: 28, lineHeight: 1, padding: "7px 12px 9px" }}>{step.verdict.text}</div> : null}
          </div>
        </div>
      );
    })}
    <Column width={480}>
      <Line size={44}>{`${player} called`}</Line>
      <Words text={race} width={460} height={230} max={170} />
      <div style={{ display: "flex", flexDirection: "column", marginTop: 6 }}>
        {others.map((line) => <Line key={line} size={32} color={F1.fg2}>{line}</Line>)}
      </div>
      <Line size={60} color={F1.fg}>{result}</Line>
    </Column>
  </>;
}

/** The shared frame: stage above, brand band below. */
export async function respondWithCard(stage: ReactNode, options: { background?: string; note?: string; cacheControl: string }) {
  const { bold, semibold, wordmark } = await loadSocialAssets();
  return new ImageResponse(
    <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", background: F1.ink, color: F1.fg, fontFamily: "Antonio" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: STAGE, display: "flex", overflow: "hidden", background: options.background ?? F1.ink }}>{stage}</div>
      <div style={{ position: "absolute", left: 0, top: STAGE, width: WIDTH, height: BAND, display: "flex", alignItems: "center", justifyContent: "space-between", padding: `0 ${EDGE}px`, background: F1.ink }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={wordmark} alt="" width={325} height={32} />
        <div style={{ display: "flex", fontWeight: 600, fontSize: 26, color: F1.fg2 }}>{options.note ?? "Independent fan site"}</div>
      </div>
    </div>,
    {
      ...SOCIAL_IMAGE_SIZE,
      fonts: [{ name: "Antonio", data: bold, weight: 700, style: "normal" }, { name: "Antonio", data: semibold, weight: 600, style: "normal" }],
      headers: { "Cache-Control": options.cacheControl },
    },
  );
}

function cardNote(card: SocialCardModel): string | undefined {
  if (card.kind === "garage") return card.car.credit.startsWith("CC ") ? `Model by ${card.car.creator}, ${card.car.credit}` : `Model by ${card.car.creator}`;
  if ("season" in card && card.season === ARCHIVE_SEASON) return `${ARCHIVE_SEASON} season, independent fan site`;
  return undefined;
}

export async function renderSocialImage(input: SocialCardInput = {}) {
  const card = socialCardModel(input);
  const { stage, background } = await drawCard(card);
  return respondWithCard(stage, {
    background,
    note: cardNote(card),
    cacheControl: "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
  });
}
