/**
 * Draws the F1lytics brand files from one definition, so the wordmark, the app
 * icons and the favicon cannot drift apart. Usage: node scripts/build-brand.mjs
 *
 * The mark is the site's display face with the "1" set in a red position
 * square, the same square the timing towers use for places.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const INK = "#08080A";
const WHITE = "#F4F4F5";
const RED = "#FF1801";

const antonio = await readFile(join(root, "src/app/_fonts/Antonio-Bold.ttf"));
const fonts = [{ name: "Antonio", data: antonio, weight: 700, style: "normal" }];

/** Antonio's capitals are this share of the font size tall, and sit this far below the line box top. */
const CAP_HEIGHT = 0.735;
const CAP_TOP = 0.215;

/** One run of capitals, cropped to the cap height so boxes and letters share edges. */
function caps(text, size, color, letterSpacing = 0) {
  return h("div", { style: { display: "flex", height: size * CAP_HEIGHT, overflow: "hidden" } },
    h("div", { style: { display: "flex", marginTop: -size * CAP_TOP, fontFamily: "Antonio", fontWeight: 700, fontSize: size, lineHeight: 1, letterSpacing, color } }, text));
}

/** The red square holding the "1", as tall as the capitals plus a little air. */
function square(size) {
  const pad = size * 0.085;
  return h("div", { style: { display: "flex", alignItems: "center", justifyContent: "center", background: RED, padding: `${pad}px ${size * 0.13}px`, margin: `0 ${size * 0.075}px` } },
    caps("1", size, INK));
}

function wordmark(size) {
  return h("div", { style: { display: "flex", alignItems: "center" } },
    caps("F", size, WHITE),
    square(size),
    caps("LYTICS", size, WHITE, size * 0.012));
}

/** One corner of the frame the site draws around its hero panels. */
function bracket(pixels, corner) {
  const arm = pixels * 0.085;
  const weight = Math.max(2, Math.round(pixels * 0.012));
  const inset = pixels * 0.115;
  const [vertical, horizontal] = corner.split("-");
  return h("div", { key: corner, style: { position: "absolute", [vertical]: inset, [horizontal]: inset, width: arm, height: arm, [`border${vertical === "top" ? "Top" : "Bottom"}`]: `${weight}px solid ${WHITE}`, [`border${horizontal === "left" ? "Left" : "Right"}`]: `${weight}px solid ${WHITE}`, opacity: 0.55 } });
}

/** The app tile. Small sizes drop the frame: at 16 pixels it would only be noise. */
function tile(pixels) {
  const framed = pixels >= 128;
  const size = pixels * (framed ? 0.5 : 0.62);
  return h("div", { style: { display: "flex", position: "relative", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: INK } },
    ...(framed ? ["top-left", "top-right", "bottom-left", "bottom-right"].map((corner) => bracket(pixels, corner)) : []),
    h("div", { style: { display: "flex", alignItems: "center" } }, caps("F", size, WHITE), square(size)));
}

async function png(element, width, height) {
  return Buffer.from(await new ImageResponse(element, { width, height, fonts }).arrayBuffer());
}

/** An .ico is a small directory followed by ordinary PNG files. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(size === 256 ? 0 : size, entry);
    header.writeUInt8(size === 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

/** Wordmark canvas: measured once at this size; change both together. */
const MARK = { size: 240, width: 826, height: 218 };

const files = [
  ["public/brand/f1lytics-wordmark-dark.png", await png(h("div", { style: { display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center" } }, wordmark(MARK.size)), MARK.width, MARK.height)],
  ["src/app/icon.png", await png(tile(512), 512, 512)],
  ["src/app/apple-icon.png", await png(tile(180), 180, 180)],
  ["design/brand/f1lytics-icon.png", await png(tile(1024), 1024, 1024)],
  ["src/app/favicon.ico", ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(tile(size), size, size) }))))],
];

for (const [path, data] of files) {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), data);
  console.log(`${path} ${data.length} bytes`);
}
