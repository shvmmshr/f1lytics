import type { VenueId } from "@/lib/constants/venues";
import OUTLINES from "@/lib/data/circuit-outlines.json";
import { boundsOf, buildLap, outlinePath, positionAt, type Shape } from "@/lib/track/geometry";

/** The image renderer has no canvas and only draws SVG through an <img>, so art is built as SVG text. */
export function svgDataUri(width: number, height: number, body: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export interface Box { x: number; y: number; width: number; height: number }

/** The outline scaled into a box, centred, keeping its proportions. */
export function fitOutline(shape: Shape, box: Box): number[] {
  const bounds = boundsOf(shape);
  const scale = Math.min(box.width / (bounds.maxX - bounds.minX), box.height / (bounds.maxY - bounds.minY));
  const offsetX = box.x + box.width / 2 - (scale * (bounds.minX + bounds.maxX)) / 2;
  const offsetY = box.y + box.height / 2 - (scale * (bounds.minY + bounds.maxY)) / 2;
  return Array.from(shape, (value, i) => value * scale + (i % 2 ? offsetY : offsetX));
}

/** Long thin circuits (Jeddah, Baku) need a finer line, or both sides of the track merge. */
function lineFor(shape: Shape, line: number): number {
  const { minX, minY, maxX, maxY } = boundsOf(shape);
  return Math.max(line * 0.6, Math.min(line, Math.min(maxX - minX, maxY - minY) / 7));
}

const STROKE = `fill="none" stroke-linejoin="round" stroke-linecap="round"`;

/** A plain outline, for the small tracks on calendar cards. */
export function trackOutline(venue: VenueId, box: Box, line: number, color: string): string {
  const shape = fitOutline(OUTLINES[venue], box);
  return `<path d="${outlinePath(shape)}" ${STROKE} stroke="${color}" stroke-width="${lineFor(shape, line)}"/>`;
}

export interface MapStyle {
  /** Width of the road between its two edges. */
  width: number;
  edge: string;
  /** The racing line down the middle; omit for a track that is not being raced. */
  lane?: string;
  marks: string;
  /** Colour behind the drawing, used to hollow the road out. */
  ground: string;
}

const MARKS = 12;
const MARK_LOOKAHEAD = 0.004;

/** The real circuit as a timing map: both edges of the road, the racing line, and marker ticks around the lap. */
export function trackMap(venue: VenueId, box: Box, style: MapStyle): string {
  const shape = fitOutline(OUTLINES[venue], box);
  const width = lineFor(shape, style.width);
  const d = outlinePath(shape);
  const lap = buildLap(shape);
  let art = `<path d="${d}" ${STROKE} stroke="${style.edge}" stroke-width="${width}"/>`
    + `<path d="${d}" ${STROKE} stroke="${style.ground}" stroke-width="${width * 0.56}"/>`;
  if (style.lane) art += `<path d="${d}" ${STROKE} stroke="${style.lane}" stroke-width="${width * 0.16}"/>`;
  for (let i = 0; i < MARKS; i++) {
    const [x, y] = positionAt(lap, i / MARKS);
    const [aheadX, aheadY] = positionAt(lap, i / MARKS + MARK_LOOKAHEAD);
    const length = Math.hypot(aheadX - x, aheadY - y) || 1;
    const normal = [-(aheadY - y) / length, (aheadX - x) / length];
    // The first mark is the start line: it crosses the road. The rest sit outside it.
    const [from, to] = i === 0 ? [-1.5, 1.5] : [1.1, i % 3 === 0 ? 1.9 : 1.5];
    const point = (reach: number) => `${(x + normal[0] * width * reach).toFixed(1)},${(y + normal[1] * width * reach).toFixed(1)}`;
    art += `<polyline points="${point(from)} ${point(to)}" ${STROKE} stroke="${i === 0 ? (style.lane ?? style.marks) : style.marks}" stroke-width="${i === 0 ? width * 0.3 : Math.max(2, width * 0.14)}"/>`;
  }
  return art;
}

const GRID_STEP = 100;

/** The faint timing grid behind circuit cards, with a cross on alternate intersections. */
export function gridArt(width: number, height: number, color: string): string {
  let art = "";
  const top = (height % GRID_STEP) / 2;
  for (let x = GRID_STEP; x < width; x += GRID_STEP) art += `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${color}" stroke-opacity="0.06"/>`;
  for (let y = top; y < height; y += GRID_STEP) art += `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${color}" stroke-opacity="0.06"/>`;
  for (let x = GRID_STEP; x < width; x += GRID_STEP * 2) {
    for (let y = top; y < height; y += GRID_STEP * 2) {
      art += `<path d="M${x - 7} ${y}H${x + 7}M${x} ${y - 7}V${y + 7}" stroke="${color}" stroke-opacity="0.22"/>`;
    }
  }
  return art;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** White on a team colour while it stays readable at display size, otherwise black. */
export function textOn(color: string, light: string, dark: string): string {
  return contrast(color, light) >= 3 ? light : dark;
}

/** A team colour as display text: lifted towards white only if it would sink into the background. */
export function readableOn(color: string, background: string): string {
  let mixed = color;
  for (let step = 1; step <= 10 && contrast(mixed, background) < 3; step++) {
    mixed = `#${[1, 3, 5].map((i) => {
      const channel = Number.parseInt(color.slice(i, i + 2), 16);
      return Math.round(channel + ((255 - channel) * step) / 10).toString(16).padStart(2, "0");
    }).join("")}`;
  }
  return mixed;
}

/** Average advance of Antonio Bold capitals, with room for wide letters such as M and W. */
const ADVANCE = 0.47;

/** The largest size at which a headline, one word per line, fits its column. */
export function fitWords(text: string, width: number, height: number, max: number): { lines: string[]; size: number } {
  const lines: string[] = [];
  const words = text.split(" ");
  const longest = Math.max(...words.map((word) => word.length));
  // Short words share a line when that is no wider than the longest word already is.
  for (const word of words) {
    const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && joined.length <= Math.max(longest, 7) + (word.length <= 3 ? word.length + 1 : 0)) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  const widest = Math.max(...lines.map((line) => line.length));
  return { lines, size: Math.floor(Math.min(max, width / (widest * ADVANCE), height / (lines.length * 1.02))) };
}
