import type { CSSProperties } from "react";
import { getTeamTextColor } from "@/lib/design/team-color";

const DARK_INK = "#08080A";
const LIGHT_INK = "#FFFFFF";
/** Below this a team colour is close to the black race suits, so its scene is lightened instead of shaded. */
const NEAR_BLACK_LUMINANCE = 0.06;

export interface TeamPaint extends CSSProperties {
  "--team": string;
  /** The team colour, lightened only as far as it needs to be read on a dark surface. */
  "--team-text": string;
  /** Text on a solid field of the team colour. */
  "--ink": string;
  /** What the scene behind a portrait is mixed towards, so a suit never matches its background. */
  "--shade": string;
}

export function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

export function hasDarkInk(teamColor: string): boolean {
  return contrast(teamColor, DARK_INK) > contrast(teamColor, LIGHT_INK);
}

export function teamPaint(color: string): TeamPaint {
  return {
    "--team": color,
    "--team-text": getTeamTextColor(color),
    "--ink": hasDarkInk(color) ? DARK_INK : LIGHT_INK,
    "--shade": luminance(color) < NEAR_BLACK_LUMINANCE ? LIGHT_INK : DARK_INK,
  };
}
