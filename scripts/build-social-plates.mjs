/**
 * Cuts the share-image backgrounds from the approved artwork in design/social/source
 * to the exact card size, so the image renderer never has to scale a picture.
 * Usage: node scripts/build-social-plates.mjs
 */
import { realpathSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// sharp ships with Next; resolve it from there instead of adding a dependency.
const sharp = createRequire(realpathSync(join(root, "node_modules/next/package.json")))("sharp");

const CARD = { width: 1200, height: 630 };
/** Per picture: brightness at or under `floor` is treated as plain background. */
const PLATES = { home: { floor: 30 }, speed: { floor: 30 }, telemetry: { floor: 20 } };
const INK = [8, 8, 10];
const COLOURS = 40;
const out = join(root, "src/lib/seo/plates");

await mkdir(out, { recursive: true });
for (const [name, { floor }] of Object.entries(PLATES)) {
  const { data, info: raw } = await sharp(join(root, `design/social/source/${name}.jpg`))
    .resize({ ...CARD, fit: "cover", position: "centre" })
    .median(3)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // The artwork is flat colour on near-black, but the source carries faint texture and
  // compression noise in the dark areas. Flattening those and keeping a short palette lets
  // the finished card, which is always a PNG, stay small enough for chat apps to preview.
  for (let i = 0; i < data.length; i += 3) {
    if (Math.max(data[i], data[i + 1], data[i + 2]) <= floor) data.set(INK, i);
  }
  const info = await sharp(data, { raw: { width: raw.width, height: raw.height, channels: 3 } })
    .png({ palette: true, colours: COLOURS, dither: 0, effort: 10 })
    .toFile(join(out, `${name}.png`));
  console.log(`${name}.png ${info.width}x${info.height} ${Math.round(info.size / 1024)} KB`);
}
