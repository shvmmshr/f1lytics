import { readFile } from "node:fs/promises";
import { join } from "node:path";

const toDataUri = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;

/**
 * The renderer cannot decode WebP, so it has its own PNG copies: portraits are the top
 * half of public/drivers/*.webp at waist length, exhibits are public/garage/*.webp at 928 by 522.
 * Paths stay literal so the production file tracer keeps every one.
 */
const IMAGES: Record<string, (() => Promise<Buffer>) | undefined> = {
  "albon": () => readFile(join(process.cwd(), "src/lib/seo/portraits/albon.png")),
  "alonso": () => readFile(join(process.cwd(), "src/lib/seo/portraits/alonso.png")),
  "antonelli": () => readFile(join(process.cwd(), "src/lib/seo/portraits/antonelli.png")),
  "antonelli-champion-2026": () => readFile(join(process.cwd(), "src/lib/seo/portraits/antonelli-champion-2026.png")),
  "bearman": () => readFile(join(process.cwd(), "src/lib/seo/portraits/bearman.png")),
  "bortoleto": () => readFile(join(process.cwd(), "src/lib/seo/portraits/bortoleto.png")),
  "bottas": () => readFile(join(process.cwd(), "src/lib/seo/portraits/bottas.png")),
  "camara": () => readFile(join(process.cwd(), "src/lib/seo/portraits/camara.png")),
  "colapinto": () => readFile(join(process.cwd(), "src/lib/seo/portraits/colapinto.png")),
  "gasly": () => readFile(join(process.cwd(), "src/lib/seo/portraits/gasly.png")),
  "hadjar": () => readFile(join(process.cwd(), "src/lib/seo/portraits/hadjar.png")),
  "hamilton": () => readFile(join(process.cwd(), "src/lib/seo/portraits/hamilton.png")),
  "hulkenberg": () => readFile(join(process.cwd(), "src/lib/seo/portraits/hulkenberg.png")),
  "lawson": () => readFile(join(process.cwd(), "src/lib/seo/portraits/lawson.png")),
  "leclerc": () => readFile(join(process.cwd(), "src/lib/seo/portraits/leclerc.png")),
  "lindblad": () => readFile(join(process.cwd(), "src/lib/seo/portraits/lindblad.png")),
  "norris": () => readFile(join(process.cwd(), "src/lib/seo/portraits/norris.png")),
  "ocon": () => readFile(join(process.cwd(), "src/lib/seo/portraits/ocon.png")),
  "perez": () => readFile(join(process.cwd(), "src/lib/seo/portraits/perez.png")),
  "piastri": () => readFile(join(process.cwd(), "src/lib/seo/portraits/piastri.png")),
  "russell": () => readFile(join(process.cwd(), "src/lib/seo/portraits/russell.png")),
  "sainz": () => readFile(join(process.cwd(), "src/lib/seo/portraits/sainz.png")),
  "stroll": () => readFile(join(process.cwd(), "src/lib/seo/portraits/stroll.png")),
  "verstappen": () => readFile(join(process.cwd(), "src/lib/seo/portraits/verstappen.png")),
  // Only exhibits under a Creative Commons licence; the rest share a card without a picture.
  "garage-bgp001": () => readFile(join(process.cwd(), "src/lib/seo/exhibits/bgp001.png")),
  "garage-f2004": () => readFile(join(process.cwd(), "src/lib/seo/exhibits/f2004.png")),
  "garage-r25": () => readFile(join(process.cwd(), "src/lib/seo/exhibits/r25.png")),
  "garage-rb19": () => readFile(join(process.cwd(), "src/lib/seo/exhibits/rb19.png")),
  "garage-rb9": () => readFile(join(process.cwd(), "src/lib/seo/exhibits/rb9.png")),
};

const loaded = new Map<string, Promise<string>>();

/** A picture as a data URI, read once per warm process. Undefined when there is no copy of it. */
export async function loadSocialPicture(id: string): Promise<string | undefined> {
  const cached = loaded.get(id);
  if (cached) return cached;
  const read = Object.hasOwn(IMAGES, id) ? IMAGES[id] : undefined;
  if (!read) return undefined;
  const pending = read().then(toDataUri);
  loaded.set(id, pending);
  // A failed read must not poison the process: the next request tries again.
  pending.catch(() => loaded.delete(id));
  return pending;
}

/** One disk read per asset per warm process, shared by every social image route. */
const assets = Promise.all([
  readFile(join(process.cwd(), "src/app/_fonts/Antonio-Bold.ttf")),
  readFile(join(process.cwd(), "src/app/_fonts/Antonio-SemiBold.ttf")),
  readFile(join(process.cwd(), "public/brand/f1lytics-wordmark-dark.png")),
]).then(([bold, semibold, wordmark]) => ({
  bold, semibold, wordmark: toDataUri(wordmark),
}));

export function loadSocialAssets() { return assets; }
