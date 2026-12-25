/**
 * Cuts the site's brand files from the approved logo artwork in design/brand/source,
 * so the wordmark, the app icons and the favicon all come from the same two pictures.
 * Usage: node scripts/build-brand.mjs
 *
 * The artwork is white and red lettering on near-black. The background is keyed out
 * by brightness, which also leaves the "1" inside the red box see-through.
 */
import { realpathSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// sharp ships with Next; resolve it from there instead of adding a dependency.
const sharp = createRequire(realpathSync(join(root, "node_modules/next/package.json")))("sharp");

const INK = { r: 8, g: 8, b: 10 };
/** Brightness below FLOOR is background; above CEILING is solid artwork. */
const FLOOR = 34;
const CEILING = 150;

/** The artwork with its dark background turned transparent, cropped to the lettering. */
async function cutOut(path) {
  const { data, info } = await sharp(join(root, path)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, o = 0; i < data.length; i += 3, o += 4) {
    const peak = Math.max(data[i], data[i + 1], data[i + 2]);
    const alpha = Math.min(1, Math.max(0, (peak - FLOOR) / (CEILING - FLOOR)));
    // Edge pixels are artwork mixed with background: divide the mix back out.
    const scale = alpha > 0 ? Math.min(255 / Math.max(peak, 1), 1 / alpha) : 0;
    out[o] = Math.min(255, data[i] * scale);
    out[o + 1] = Math.min(255, data[i + 1] * scale);
    out[o + 2] = Math.min(255, data[i + 2] * scale);
    out[o + 3] = Math.round(alpha * 255);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer();
}

/** The monogram centred on an ink tile, filling `share` of its width. */
async function tile(mark, pixels, share) {
  const inner = await sharp(mark).resize({ width: Math.round(pixels * share), fit: "inside" }).toBuffer();
  return sharp({ create: { width: pixels, height: pixels, channels: 4, background: { ...INK, alpha: 1 } } })
    .composite([{ input: inner, gravity: "centre" }]).png().toBuffer();
}

/** An .ico is a small directory followed by ordinary PNG files. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

const wordmark = await sharp(await cutOut("design/brand/source/wordmark.jpg")).resize({ width: 1040 }).png().toBuffer();
const mark = await cutOut("design/brand/source/monogram.jpg");
const size = await sharp(wordmark).metadata();

const files = [
  ["public/brand/f1lytics-wordmark.png", wordmark],
  ["src/app/icon.png", await tile(mark, 512, 0.7)],
  ["src/app/apple-icon.png", await tile(mark, 180, 0.7)],
  ["design/brand/f1lytics-icon.png", await tile(mark, 1024, 0.7)],
  // Small sizes fill more of the tile: at 16 pixels every pixel of lettering counts.
  ["src/app/favicon.ico", ico(await Promise.all([16, 32, 48].map(async (pixels) => ({ size: pixels, data: await tile(mark, pixels, 0.9) }))))],
];

for (const [path, data] of files) {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), data);
  console.log(`${path} ${data.length} bytes`);
}
console.log(`wordmark ${size.width} x ${size.height}: set WORDMARK_RATIO in src/components/shared/logo.tsx to match`);
