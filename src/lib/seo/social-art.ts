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

export interface TrackStyle {
  line: number;
  track: string;
  /** Colour of the part of the lap already driven; omit for a plain outline. */
  lap?: string;
  /** Ring that separates cars from the track, normally the background colour. */
  ring: string;
  cars?: readonly string[];
}

const LAP_DRIVEN = 0.38;
const CAR_GAP = 0.06;
const LAP_STEPS = 90;

/** Long thin circuits (Jeddah, Baku) need a finer line, or both sides of the track merge. */
function lineFor(shape: Shape, line: number): number {
  const { minX, minY, maxX, maxY } = boundsOf(shape);
  return Math.max(line * 0.6, Math.min(line, Math.min(maxX - minX, maxY - minY) / 7));
}

/** The site's signature: a circuit, the lap in progress, and the cars on it. */
export function trackArt(venue: VenueId, box: Box, style: TrackStyle): string {
  const shape = fitOutline(OUTLINES[venue], box);
  const line = lineFor(shape, style.line);
  const stroke = `fill="none" stroke-linejoin="round" stroke-linecap="round"`;
  let art = `<path d="${outlinePath(shape)}" ${stroke} stroke="${style.track}" stroke-width="${line}"/>`;
  const lap = buildLap(shape);
  if (style.lap) {
    const driven = Array.from({ length: LAP_STEPS + 1 }, (_, i) => positionAt(lap, (LAP_DRIVEN * i) / LAP_STEPS));
    const points = driven.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    art += `<polyline points="${points}" ${stroke} stroke="${style.lap}" stroke-width="${line}"/>`;
  }
  const radius = line * 0.95;
  return art + (style.cars ?? []).map((color, i) => {
    const [x, y] = positionAt(lap, LAP_DRIVEN - i * CAR_GAP);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" fill="${color}" stroke="${style.ring}" stroke-width="${line * 0.4}"/>`;
  }).reverse().join("");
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
