/**
 * NOIR — App icon generator.
 *
 * The mark is an original design: a cinematic "N" — two warm off-white
 * verticals joined by a diagonal beam that gradients from green to violet,
 * with a soft violet ambient glow off the top-right corner.
 *
 * Requires `sharp` (devDependency) to rasterize the SVG sources to PNG.
 * Run with: npm run icons
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../public/icons');

const BG = '#0A0E0B';
const BG_DEEP = '#060807';
const ACCENT_STRONG = '#6E8C76';
const VIOLET = '#6B5A8E';
const TEXT = '#F4EFE3';

/**
 * The NOIR mark. `maskable` removes the rounded corners and pads the
 * composition so the icon survives Android's safe-zone cropping.
 */
export function noirSvg(size, { maskable = false } = {}) {
  const s = size;
  const pad = maskable ? s * 0.08 : 0;
  const inner = s - pad * 2;
  const radius = maskable ? 0 : Math.round(s * 0.22);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="${s}" y2="${s}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${BG}"/>
      <stop offset="1" stop-color="${BG_DEEP}"/>
    </linearGradient>
    <linearGradient id="beam" x1="0" y1="1" x2="1" y2="0" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="${ACCENT_STRONG}"/>
      <stop offset="1" stop-color="${VIOLET}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.74" cy="0.22" r="0.6">
      <stop offset="0" stop-color="${VIOLET}" stop-opacity="0.52"/>
      <stop offset="1" stop-color="${VIOLET}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${s}" height="${s}" rx="${radius}" fill="url(#bg)"/>
  <rect width="${s}" height="${s}" rx="${radius}" fill="url(#glow)"/>
  <g transform="translate(${pad}, ${pad})">
    <rect x="${inner * 0.14}" y="${inner * 0.17}" width="${inner * 0.095}" height="${inner * 0.66}" rx="${inner * 0.047}" fill="${TEXT}" opacity="0.94"/>
    <rect x="${inner * 0.765}" y="${inner * 0.17}" width="${inner * 0.095}" height="${inner * 0.66}" rx="${inner * 0.047}" fill="${TEXT}" opacity="0.94"/>
    <path d="M ${inner * 0.235} ${inner * 0.77} L ${inner * 0.765} ${inner * 0.21}" stroke="url(#beam)" stroke-width="${inner * 0.11}" stroke-linecap="round" fill="none"/>
    <circle cx="${inner * 0.77}" cy="${inner * 0.215}" r="${inner * 0.15}" fill="${VIOLET}" opacity="0.3"/>
    <circle cx="${inner * 0.77}" cy="${inner * 0.215}" r="${inner * 0.07}" fill="${ACCENT_STRONG}"/>
  </g>
</svg>`;
}

const TARGETS = [
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'maskable-512.png', size: 512, maskable: true },
  { name: 'apple-touch-icon-180.png', size: 180 },
  { name: 'apple-touch-icon-167.png', size: 167 },
  { name: 'favicon-32.png', size: 32 },
];

async function main() {
  if (!existsSync(OUT_DIR)) {
    mkdirSync(OUT_DIR, { recursive: true });
  }

  const svg512 = noirSvg(512);
  writeFileSync(resolve(OUT_DIR, 'favicon.svg'), svg512, 'utf8');
  writeFileSync(resolve(OUT_DIR, 'icon.svg'), svg512, 'utf8');

  for (const target of TARGETS) {
    const svg = noirSvg(target.size, { maskable: target.maskable ?? false });
    const png = await sharp(Buffer.from(svg))
      .png({ compressionLevel: 9 })
      .toBuffer();
    writeFileSync(resolve(OUT_DIR, target.name), png);
    console.log('wrote', target.name, `${png.length} bytes`);
  }

  console.log('done');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
