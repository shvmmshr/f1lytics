import type { ReactNode } from "react";
import { ImageResponse } from "next/og";
import { F1 } from "@/components/shared/broadcast";
import { ARCHIVE_SEASON } from "@/lib/season";
import { fitWords, gridArt, readableOn, svgDataUri, textOn, trackMap, trackOutline } from "./social-art";
import { loadSocialAssets, loadSocialPicture, loadSocialPlate, type SocialPlate } from "./social-assets";
import { socialCardModel, type CardDriver, type CardRace, type CardStanding, type SocialCardInput, type SocialCardModel } from "./social-card";

export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 };

const WIDTH = SOCIAL_IMAGE_SIZE.width;
const HEIGHT = SOCIAL_IMAGE_SIZE.height;
/** Content sits above this line; the logo row sits below it. Pictures may run to the bottom edge. */
const SHELF = 552;
const EDGE = 56;
const TOP = 58;
const LEFT_COLUMN = 540;
const TRACK_BOX = { x: 650, y: 70, width: 480, height: HEIGHT - 140 };
const PORTRAIT_RATIO = 1.45;
/** Width of the logo in the bottom row; its artwork is 1040 by 127. */
const LOGO = { width: 246, height: 30 };

/** What a card is drawn on: one of the approved pictures, or the timing grid circuit cards use. */
type Backdrop = SocialPlate | "grid";

type CardOf<K extends SocialCardModel["kind"]> = Extract<SocialCardModel, { kind: K }>;

/* The renderer needs plain <img> elements: next/image has no meaning inside a PNG. */
function Picture({ src, x, y, width, height, opacity }: { src: string; x: number; y: number; width: number; height: number; opacity?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={width} height={height} style={{ position: "absolute", left: x, top: y, width, height, opacity: opacity ?? 1 }} />;
}

function Art({ body }: { body: string }) {
  return <Picture src={svgDataUri(WIDTH, HEIGHT, body)} x={0} y={0} width={WIDTH} height={HEIGHT} />;
}

/** The small capital line that opens a card, like a caption on a timing screen. */
function Label({ children, color = F1.red, size = 22 }: { children: ReactNode; color?: string; size?: number }) {
  return <div style={{ display: "flex", alignItems: "center", fontFamily: "Mono", fontWeight: 500, fontSize: size, lineHeight: 1.2, letterSpacing: size * 0.2, color, textTransform: "uppercase", whiteSpace: "nowrap" }}>{children}</div>;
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

const Gap = ({ size }: { size: number }) => <div style={{ display: "flex", height: size }} />;

/** A team's colour as a short bar under a name. */
const ColorBar = ({ color, width = 180 }: { color: string; width?: number }) => <div style={{ display: "flex", width, height: 8, background: color }} />;

/** The text column: label at the top, headline under it. */
function Block({ children, width = LEFT_COLUMN }: { children: ReactNode; width?: number }) {
  return <div style={{ position: "absolute", left: EDGE, top: TOP, width, display: "flex", flexDirection: "column" }}>{children}</div>;
}

/** Left column set on the shelf like a broadcast lower third; player cards use it. */
function Column({ children, width = LEFT_COLUMN }: { children: ReactNode; width?: number }) {
  return <div style={{ position: "absolute", left: EDGE, top: 0, width, height: SHELF - 30, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>{children}</div>;
}

/** A dark bordered box over a busy backdrop, so a table of small things stays readable. */
function Panel({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  return <div style={{ position: "absolute", left: x, top: y, width, display: "flex", flexWrap: "wrap", background: "rgba(8,8,10,0.9)", borderTop: `1px solid ${F1.lineHi}`, borderLeft: `1px solid ${F1.lineHi}` }}>{children}</div>;
}

const rect = (x: number, y: number, width: number, height: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;

/** The home picture carries the logo; the card only says what the site is. */
function HomeCard({ season }: CardOf<"home">) {
  return <>
    <div style={{ position: "absolute", left: 138, top: 404, display: "flex", fontWeight: 600, fontSize: 37, lineHeight: 1.2, color: F1.fg }}>Formula 1 stats, standings and live timing</div>
    <div style={{ position: "absolute", left: 138, top: 470, display: "flex" }}><Label color={F1.fg2} size={19}>{`${season} season · every ${ARCHIVE_SEASON} result`}</Label></div>
  </>;
}

function Chip({ children, color }: { children: string; color: string }) {
  return <div style={{ display: "flex", marginLeft: 20, padding: "3px 11px", border: `2px solid ${color}`, fontFamily: "Mono", fontWeight: 500, fontSize: 18, lineHeight: 1.2, letterSpacing: 3.5, color, textTransform: "uppercase" }}>{children}</div>;
}

const roundLabel = (race: CardRace) => (race.round === undefined ? "" : `Round ${String(race.round).padStart(2, "0")} · `);

function RaceCard({ season, race }: CardOf<"race">) {
  const ink = race.cancelled ? F1.fg2 : F1.fg;
  return <>
    <Art body={trackMap(race.venue, TRACK_BOX, race.cancelled
      ? { width: 20, edge: F1.lineHi, marks: F1.lineHi, ground: F1.ink }
      : { width: 20, edge: F1.fg, lane: F1.red, marks: F1.fg3, ground: F1.ink })} />
    <Block>
      <div style={{ display: "flex", alignItems: "center" }}>
        <Label color={race.cancelled ? F1.fg3 : F1.red}>{`${roundLabel(race)}${race.date} ${season}`}</Label>
        {race.cancelled ? <Chip color={F1.fg2}>Cancelled</Chip> : race.sprint ? <Chip color={F1.amber}>Sprint</Chip> : null}
      </div>
      <Gap size={26} />
      <Words text={race.name} width={LEFT_COLUMN} height={250} max={170} color={ink} />
      <Line size={60} color={ink}>Grand Prix</Line>
      <Gap size={18} />
      <Label color={F1.fg2} size={20}>{race.circuit}</Label>
    </Block>
  </>;
}

function CircuitCard({ venue, name, place, facts }: CardOf<"circuit">) {
  return <>
    <Art body={trackMap(venue, TRACK_BOX, { width: 20, edge: F1.red, lane: F1.fg, marks: F1.fg3, ground: F1.ink })} />
    <Block>
      <Label>{`Circuit · ${place}`}</Label>
      <Gap size={26} />
      <Words text={name} width={LEFT_COLUMN} height={300} max={170} />
      <Gap size={10} />
      <Line size={48}>{facts}</Line>
    </Block>
  </>;
}

/** A driver cut out at the waist, standing on the bottom edge. */
function Portrait({ src, x, width }: { src: string; x: number; width: number }) {
  const height = width * PORTRAIT_RATIO;
  return <Picture src={src} x={x} y={HEIGHT - height} width={width} height={height} />;
}

function DriverCard({ season, driver, picture }: { season: number; driver: CardDriver; picture?: string }) {
  return <>
    {picture ? <Portrait src={picture} x={770} width={400} /> : null}
    <Block width={700}>
      <Label>{`${driver.team} · Car ${driver.number}`}</Label>
      <Gap size={40} />
      <Line size={58}>{driver.firstName}</Line>
      <Gap size={6} />
      <Words text={driver.lastName} width={660} height={170} max={170} />
      <Gap size={16} />
      <ColorBar color={driver.color} />
      <Gap size={22} />
      <Label color={F1.fg2} size={20}>{`${season} season`}</Label>
    </Block>
  </>;
}

function TeamCard({ season, name, color, drivers, pictures }: CardOf<"team"> & { pictures: readonly (string | undefined)[] }) {
  return <>
    {pictures.map((picture, i) => picture ? <Portrait key={i} src={picture} x={i === 0 ? 610 : 870} width={i === 0 ? 360 : 320} /> : null).reverse()}
    <Block width={560}>
      <Label>{`Team · ${season} season`}</Label>
      <Gap size={30} />
      <Words text={name} width={520} height={290} max={180} />
      <Gap size={14} />
      <ColorBar color={color} />
      <Gap size={18} />
      <Line size={46}>{drivers.map((driver) => driver.lastName).join(" and ")}</Line>
    </Block>
  </>;
}

function DriversCard({ season, drivers }: CardOf<"drivers">) {
  const columns = 6;
  const cell = { width: 108, height: 108 };
  const rows = Math.ceil(drivers.length / columns);
  return <>
    <Panel x={WIDTH - EDGE - cell.width * columns} y={Math.round((SHELF + 30 - rows * cell.height) / 2)} width={cell.width * columns + 1}>
      {drivers.map((driver) => <div key={driver.id} style={{ display: "flex", width: cell.width, height: cell.height, alignItems: "center", justifyContent: "center", borderRight: `1px solid ${F1.lineHi}`, borderBottom: `1px solid ${F1.lineHi}`, fontWeight: 700, fontSize: 70, lineHeight: 1, letterSpacing: "-0.03em", color: readableOn(driver.color, F1.ink) }}>{driver.number}</div>)}
    </Panel>
    <Block width={420}>
      <Label>{`${drivers.length} on the grid`}</Label>
      <Gap size={30} />
      <Words text={`${season} drivers`} width={390} height={330} max={170} />
    </Block>
  </>;
}

function TeamsCard({ season, teams }: CardOf<"teams">) {
  const row = Math.min(46, Math.floor((SHELF - 40) / teams.length));
  const width = 500;
  return <>
    <Panel x={WIDTH - EDGE - width} y={Math.round((SHELF + 30 - teams.length * row) / 2)} width={width + 1}>
      {teams.map((team) => (
        <div key={team.name} style={{ display: "flex", alignItems: "center", width, height: row, borderRight: `1px solid ${F1.lineHi}`, borderBottom: `1px solid ${F1.lineHi}`, fontWeight: 600, fontSize: 30, lineHeight: 1, color: F1.fg }}>
          <div style={{ display: "flex", width: 8, height: row - 14, margin: "0 18px 0 16px", background: team.color }} />
          {team.name}
        </div>
      ))}
    </Panel>
    <Block width={460}>
      <Label>{`${teams.length} teams`}</Label>
      <Gap size={30} />
      <Words text={`${season} teams`} width={420} height={330} max={180} />
      <Gap size={8} />
      <Line size={46}>Drivers and results</Line>
    </Block>
  </>;
}

/** Before the order is known the card only asks the question; a strip of team colours stands for the field. */
function StandingsCard({ season, colors }: CardOf<"standings">) {
  return (
    <Block width={600}>
      <Label>{`${season} standings`}</Label>
      <Gap size={30} />
      <Words text="Who leads?" width={520} height={270} max={200} />
      <Gap size={16} />
      <div style={{ display: "flex" }}>
        {colors.map((color, i) => <div key={i} style={{ display: "flex", width: 38, height: 10, marginRight: 6, background: color }} />)}
      </div>
      <Gap size={16} />
      <Line size={42}>Drivers and constructors</Line>
    </Block>
  );
}

/** The final top three, with bars drawn to their real points. */
function ResultCard({ season, standings }: CardOf<"result">) {
  const top = Math.max(...standings.map((row) => row.points));
  const height = 112;
  return <>
    <div style={{ position: "absolute", left: EDGE, top: TOP, display: "flex" }}><Label>{`${season} final standings`}</Label></div>
    <div style={{ position: "absolute", left: EDGE, top: 118, display: "flex", flexDirection: "column", gap: 12 }}>
      {standings.map(({ driver, position, points }) => {
        const ink = textOn(driver.color, F1.fg, F1.ink);
        return (
          <div key={driver.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height, width: (points / top) * (WIDTH - EDGE * 2), background: driver.color, color: ink, padding: "0 28px", fontWeight: 700, fontSize: 84, lineHeight: 1, letterSpacing: "-0.02em" }}>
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
    {picture ? <Portrait src={picture} x={770} width={400} /> : null}
    <Block width={700}>
      <Label>{`${season} season · every result`}</Label>
      <Gap size={40} />
      <Line size={58}>{driver.firstName}</Line>
      <Gap size={6} />
      <Words text={driver.lastName} width={660} height={170} max={170} />
      <Gap size={16} />
      <ColorBar color={driver.color} />
      <Gap size={18} />
      <Line size={46}>{`World champion, ${points} points`}</Line>
    </Block>
  </>;
}

function TracksCard({ title, detail, tracks }: CardOf<"tracks">) {
  const columns = 6;
  const rows = Math.ceil(tracks.length / columns);
  const cell = { width: 112, height: Math.min(124, (SHELF - 20) / rows) };
  const left = WIDTH - EDGE - columns * cell.width;
  const top = (SHELF + 30 - rows * cell.height) / 2;
  const art = tracks.map(({ venue, sprint }, i) => trackOutline(venue, {
    x: left + (i % columns) * cell.width + 14, y: top + Math.floor(i / columns) * cell.height + 14, width: cell.width - 28, height: cell.height - 28,
  }, 6, sprint ? F1.amber : F1.fg));
  return <>
    <Art body={art.join("")} />
    <Block width={430}>
      <Label>{detail}</Label>
      <Gap size={30} />
      <Words text={title} width={400} height={340} max={180} />
    </Block>
  </>;
}

const EXHIBIT = { x: WIDTH - 860, width: 928, height: 522 };

function GarageCard({ car, collection, picture }: CardOf<"garage"> & { picture?: string }) {
  return <>
    {picture ? <>
      <Picture src={picture} x={EXHIBIT.x} y={0} width={EXHIBIT.width} height={EXHIBIT.height} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 400, height: HEIGHT, display: "flex", background: F1.ink }} />
      <div style={{ position: "absolute", left: 0, top: EXHIBIT.height, width: WIDTH, height: HEIGHT - EXHIBIT.height, display: "flex", background: F1.ink, borderTop: `8px solid ${car.accent}` }} />
    </> : null}
    <Block width={picture ? 320 : 560}>
      <Label>{collection === null ? "The Garage" : `${collection} legends in 3D`}</Label>
      <Gap size={30} />
      <Words text={collection === null ? car.name : "The Garage"} width={picture ? 310 : 520} height={270} max={180} />
      {picture ? null : <><Gap size={14} /><ColorBar color={car.accent} /></>}
      <Gap size={14} />
      <Line size={42}>{collection === null ? car.driver : "Explore the cars"}</Line>
      {collection === null ? <Line size={42} color={F1.fg2}>{car.year}</Line> : null}
    </Block>
  </>;
}

/** Second, first, third: the shape everybody knows. Steps stand on the bottom edge. */
const STEPS = [{ place: 2, x: 580, rise: 240 }, { place: 1, x: 780, rise: 330 }, { place: 3, x: 980, rise: 170 }] as const;
const STEP_WIDTH = 192;

function PodiumCard({ title, detail }: CardOf<"podium">) {
  const fills = { 1: F1.red, 2: F1.fg, 3: F1.fg2 } as const;
  return <>
    <Art body={STEPS.map(({ place, x, rise }) => rect(x, SHELF - rise, STEP_WIDTH, HEIGHT - SHELF + rise, fills[place])).join("")} />
    {STEPS.map(({ place, x, rise }) => <div key={place} style={{ position: "absolute", left: x, top: SHELF - rise, width: STEP_WIDTH, display: "flex", justifyContent: "center", fontWeight: 700, fontSize: 150, lineHeight: 1.1, color: F1.ink }}>{place}</div>)}
    {STEPS.map(({ place, x, rise }) => <div key={place} style={{ position: "absolute", left: x, top: SHELF - rise - 158, width: STEP_WIDTH, display: "flex", justifyContent: "center", fontWeight: 700, fontSize: 130, lineHeight: 1.1, color: F1.fg3 }}>?</div>)}
    <Block width={500}>
      <Label>{detail.includes("Lock In") ? detail : `Lock In · ${detail}`}</Label>
      <Gap size={30} />
      <Words text={title} width={460} height={380} max={170} />
    </Block>
  </>;
}

function PageCard({ title, label }: CardOf<"page">) {
  return (
    <Block width={640}>
      <Label>{label}</Label>
      <Gap size={30} />
      <Words text={title} width={600} height={400} max={180} />
    </Block>
  );
}

/** Draws one card. Pictures load here so the compositions above stay plain functions. */
async function drawCard(card: SocialCardModel): Promise<{ stage: ReactNode; backdrop: Backdrop }> {
  switch (card.kind) {
    case "home": return { stage: <HomeCard {...card} />, backdrop: "home" };
    case "race": return { stage: <RaceCard {...card} />, backdrop: "grid" };
    case "circuit": return { stage: <CircuitCard {...card} />, backdrop: "grid" };
    case "tracks": return { stage: <TracksCard {...card} />, backdrop: "grid" };
    case "driver": return { stage: <DriverCard season={card.season} driver={card.driver} picture={await loadSocialPicture(card.driver.id)} />, backdrop: "speed" };
    case "team": return { stage: <TeamCard {...card} pictures={await Promise.all(card.drivers.map((driver) => loadSocialPicture(driver.id)))} />, backdrop: "speed" };
    case "drivers": return { stage: <DriversCard {...card} />, backdrop: "speed" };
    case "teams": return { stage: <TeamsCard {...card} />, backdrop: "speed" };
    case "archive": return {
      stage: <ArchiveCard season={card.season} champion={card.champion}
        picture={await loadSocialPicture(`${card.champion.driver.id}-champion-${card.season}`) ?? await loadSocialPicture(card.champion.driver.id)} />,
      backdrop: "speed",
    };
    case "garage": return { stage: <GarageCard {...card} picture={await loadSocialPicture(`garage-${card.car.id}`)} />, backdrop: "speed" };
    case "standings": return { stage: <StandingsCard {...card} />, backdrop: "telemetry" };
    case "result": return { stage: <ResultCard {...card} />, backdrop: "telemetry" };
    case "podium": return { stage: <PodiumCard {...card} />, backdrop: "telemetry" };
    case "page": return { stage: <PageCard {...card} />, backdrop: "telemetry" };
  }
}

export interface PodiumStep { place: 1 | 2 | 3; name: string; color: string; picture?: string; verdict?: { text: string; color: string } }
export interface PlayerCard { player: string; race: string; result: string; others: readonly string[]; podium: readonly PodiumStep[] }

/** A player's calls: their own podium, drawn with the drivers they picked. */
export function PlayerStage({ player, race, result, others, podium }: PlayerCard) {
  return <>
    {STEPS.map(({ place, x, rise }) => {
      const step = podium.find((entry) => entry.place === place);
      if (!step) return null;
      const top = SHELF - rise + 60;
      const ink = textOn(step.color, F1.fg, F1.ink);
      const portraitHeight = Math.min(270, top - 10);
      return (
        <div key={place} style={{ display: "flex", position: "absolute", left: x, top: 0, width: STEP_WIDTH, height: HEIGHT }}>
          {step.picture ? <Picture src={step.picture} x={(STEP_WIDTH - portraitHeight / PORTRAIT_RATIO) / 2} y={top - portraitHeight} width={portraitHeight / PORTRAIT_RATIO} height={portraitHeight} /> : null}
          <div style={{ position: "absolute", left: 0, top, width: STEP_WIDTH, height: HEIGHT - top, background: step.color, color: ink, display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 10 }}>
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

/** How far the left-hand shade reaches, so a headline stays readable over any picture. */
const SHADE = 780;

async function backdropLayers(backdrop: Backdrop): Promise<ReactNode> {
  if (backdrop === "grid") return <Art body={gridArt(WIDTH, HEIGHT, F1.fg)} />;
  const plate = <Picture src={await loadSocialPlate(backdrop)} x={0} y={0} width={WIDTH} height={HEIGHT} />;
  if (backdrop === "home") return plate;
  return <>
    {plate}
    <div style={{ position: "absolute", left: 0, top: 0, width: SHADE, height: HEIGHT, display: "flex", backgroundImage: "linear-gradient(90deg, rgba(8,8,10,0.94) 0%, rgba(8,8,10,0.8) 62%, rgba(8,8,10,0) 100%)" }} />
  </>;
}

/** The shared frame: backdrop, the card, then the logo row. The home picture already has the logo in it. */
export async function respondWithCard(stage: ReactNode, options: { backdrop?: Backdrop; note?: string; cacheControl: string }) {
  const backdrop = options.backdrop ?? "telemetry";
  const [{ bold, semibold, mono, wordmark }, layers] = await Promise.all([loadSocialAssets(), backdropLayers(backdrop)]);
  return new ImageResponse(
    <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", overflow: "hidden", background: F1.ink, color: F1.fg, fontFamily: "Antonio" }}>
      {layers}
      {stage}
      {backdrop === "home" ? null : (
        <div style={{ position: "absolute", left: EDGE, top: SHELF, height: HEIGHT - SHELF, display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={wordmark} alt="" width={LOGO.width} height={LOGO.height} />
          <div style={{ display: "flex", width: 1, height: 24, margin: "0 18px", background: F1.lineHi }} />
          <Label color={F1.fg2} size={15}>{options.note ?? "Independent fan site"}</Label>
        </div>
      )}
    </div>,
    {
      ...SOCIAL_IMAGE_SIZE,
      fonts: [
        { name: "Antonio", data: bold, weight: 700, style: "normal" },
        { name: "Antonio", data: semibold, weight: 600, style: "normal" },
        { name: "Mono", data: mono, weight: 500, style: "normal" },
      ],
      headers: { "Cache-Control": options.cacheControl },
    },
  );
}

function cardNote(card: SocialCardModel): string | undefined {
  if (card.kind === "garage") return card.car.credit.startsWith("CC ") ? `Model by ${card.car.creator}, ${card.car.credit}` : `Model by ${card.car.creator}`;
  if (card.kind === "podium") return "Free to play";
  if ("season" in card && card.season === ARCHIVE_SEASON) return `${ARCHIVE_SEASON} season archive`;
  return undefined;
}

export async function renderSocialImage(input: SocialCardInput = {}) {
  const card = socialCardModel(input);
  const { stage, backdrop } = await drawCard(card);
  return respondWithCard(stage, {
    backdrop,
    note: cardNote(card),
    cacheControl: "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
  });
}
