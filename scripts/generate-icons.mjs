import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import sharp from "sharp";

// Les fichiers de public/ sont les icônes fournies pour MiamBox.
// Ce script ne redessine les placeholders qu'à la demande explicite.
if (process.env.MIAMBOX_REGENERATE_PLACEHOLDERS !== "1") {
  console.error(
    "Refusé : npm run icons régénère les placeholders (cocotte), pas les icônes du dépôt. Relancer avec MIAMBOX_REGENERATE_PLACEHOLDERS=1 seulement pour retrouver ces placeholders.",
  );
  process.exit(1);
}

const pot = `
  <path d="M200 158c14-18 6-30-8-48" fill="none" stroke="#f4d78a" stroke-width="10" stroke-linecap="round"/>
  <path d="M256 146c16-20 6-34-10-52" fill="none" stroke="#f4d78a" stroke-width="10" stroke-linecap="round"/>
  <path d="M312 158c14-18 6-30-8-48" fill="none" stroke="#f4d78a" stroke-width="10" stroke-linecap="round"/>
  <rect x="118" y="292" width="46" height="18" rx="9" fill="#e0b44c"/>
  <rect x="348" y="292" width="46" height="18" rx="9" fill="#e0b44c"/>
  <path d="M168 268h176c14 0 22 12 20 24l-18 104c-6 40-36 64-76 64h-28c-40 0-70-24-76-64l-18-104c-2-12 6-24 20-24z" fill="#e0b44c"/>
  <rect x="176" y="246" width="160" height="24" rx="8" fill="#f4d78a"/>
  <rect x="232" y="224" width="48" height="24" rx="8" fill="#f4d78a"/>
`;

function tile(maskable) {
  if (maskable) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <rect width="512" height="512" fill="#0a1f44"/>
      <g transform="translate(76 76) scale(0.70)">${pot}</g>
    </svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="#0a1f44"/>
    <rect x="36" y="36" width="440" height="440" rx="88" fill="none" stroke="#e0b44c" stroke-width="14"/>
    ${pot}
  </svg>`;
}

function pngToIco(images) {
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  let offset = 6 + 16 * count;
  const entries = [];
  for (const image of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(image.size >= 256 ? 0 : image.size, 0);
    entry.writeUInt8(image.size >= 256 ? 0 : image.size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(image.buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += image.buffer.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.buffer)]);
}

async function raster(svg, size) {
  return sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
}

const root = process.cwd();
await mkdir(join(root, "public/icons"), { recursive: true });
const any = tile(false);
const mask = tile(true);
await writeFile(join(root, "public/favicon.svg"), any);
await writeFile(join(root, "public/icons/logo.svg"), any);
const outputs = [
  ["public/icons/icon-192.png", any, 192],
  ["public/icons/icon-512.png", any, 512],
  ["public/icons/icon-maskable-192.png", mask, 192],
  ["public/icons/icon-maskable-512.png", mask, 512],
  ["public/apple-touch-icon.png", any, 180],
];
for (const [file, svg, size] of outputs) {
  const buffer = await raster(svg, size);
  await mkdir(dirname(join(root, file)), { recursive: true });
  await writeFile(join(root, file), buffer);
}
const ico = pngToIco(
  await Promise.all([16, 32, 48].map(async (size) => ({ size, buffer: await raster(any, size) }))),
);
await writeFile(join(root, "public/favicon.ico"), ico);
console.log("Icônes écrites.");
