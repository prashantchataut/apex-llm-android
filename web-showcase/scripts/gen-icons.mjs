// Regenerates every launcher / PWA icon from public/favicon.svg.
// Usage: node scripts/gen-icons.mjs   (needs `sharp`, already present as a Next.js dependency)
import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const svg = readFileSync(join(root, "public/favicon.svg"), "utf8");
const BG = "#09090B";
// The glyph group of the favicon without its rounded-square background.
const glyph = svg.match(/<g [\s\S]*<\/g>/)?.[0];
if (!glyph) throw new Error("favicon.svg: glyph group not found");
const glyphSvg = (size, glyphBox, bg) => {
  const off = (size - glyphBox) / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ""}<svg x="${off}" y="${off}" width="${glyphBox}" height="${glyphBox}" viewBox="0 0 64 64">${glyph}</svg></svg>`,
  );
};
const out = (p, buf) => (mkdirSync(dirname(p), { recursive: true }), sharp(buf).png({ compressionLevel: 9 }).toFile(p));
const res = join(root, "../app-ui/src-tauri/gen/android/app/src/main/res");
const legacy = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

for (const [d, px] of Object.entries(legacy)) {
  const sq = await sharp(Buffer.from(svg)).resize(px, px).png().toBuffer();
  // legacy square icon: favicon with its own rounded corners
  await out(join(res, `mipmap-${d}`, "ic_launcher.png"), sq);
  // round icon: circle crop of a full-bleed background
  const full = await sharp(glyphSvg(px * 4, px * 4 * 0.62, BG)).resize(px, px).png().toBuffer();
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}"><circle cx="${px / 2}" cy="${px / 2}" r="${px / 2}"/></svg>`);
  await out(join(res, `mipmap-${d}`, "ic_launcher_round.png"), await sharp(full).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer());
  // adaptive foreground: 108dp canvas, glyph inside the 66% safe zone
  const fg = Math.round((px / 48) * 108);
  await out(join(res, `mipmap-${d}`, "ic_launcher_foreground.png"), await sharp(glyphSvg(fg * 2, fg * 2 * 0.62, null)).resize(fg, fg).png().toBuffer());
}

// PWA + store icons
const pub = join(root, "public");
for (const px of [192, 512]) await out(join(pub, `icon-${px}.png`), await sharp(Buffer.from(svg)).resize(px, px).png().toBuffer());
await out(join(pub, "icon-512-maskable.png"), await sharp(glyphSvg(1024, 1024 * 0.56, BG)).resize(512, 512).png().toBuffer());
await out(join(pub, "apple-touch-icon.png"), await sharp(glyphSvg(720, 720 * 0.62, BG)).resize(180, 180).png().toBuffer());

// Tauri desktop / bundle icons
const ti = join(root, "../app-ui/src-tauri/icons");
for (const [n, px] of [["32x32.png", 32], ["64x64.png", 64], ["128x128.png", 128], ["128x128@2x.png", 256], ["icon.png", 512]]) {
  await out(join(ti, n), await sharp(Buffer.from(svg)).resize(px, px).png().toBuffer());
}
console.log("icons regenerated from public/favicon.svg");
