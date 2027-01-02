// Draws the logo — a kettlebell that is also a padlock, lit from inside — everywhere it is an image:
//   node scripts/build-icons.mjs ember      (or aurora, classic)
// App icon, Android layers, loading screen, favicons, and the marks components/ui/logo.tsx shows.
// Then set the same background in apps/mobile/app.json, which this prints. The app icon and
// loading screen only change in a new native build.
import { existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(join(root, 'apps/mobile/package.json'))('playwright');

// from → mid → to: the body, bottom-left to top-right. shade: its dark edge. light: the glow inside.
const LOOKS = {
  ember: { from: '#ff2467', mid: '#ff6244', to: '#ffb03a', shade: '#8f0438', light: ['#fff0b8', '#ffc35c'], steel: ['#fffaf5', '#f3d3bf', '#7a3a24'], halo: '#ff4a2e', glow: '#2b1712', base: '#0e0b0a' },
  aurora: { from: '#7c4dff', mid: '#5b8cff', to: '#4de8ff', shade: '#1b1470', light: ['#eafcff', '#9fe9ff'], steel: ['#f8faff', '#c9d3f5', '#2a3270'], halo: '#6a5cff', glow: '#161d45', base: '#070a18' },
  classic: { from: '#0e7490', mid: '#22b8d3', to: '#67e8f9', shade: '#06364a', light: ['#f0feff', '#a5f3fc'], steel: ['#f8fdff', '#c3d5e6', '#1e3a52'], halo: '#22d3ee', glow: '#111d36', base: '#0a0e17' },
};
const name = process.argv[2];
const look = LOOKS[name];
if (!look) throw new Error(`Which theme? ${Object.keys(LOOKS).join(', ')}`);

const BODY = 'M512 400 C664 400 780 510 780 652 C780 736 742 808 686 856 Q670 870 648 870 L376 870 Q354 870 338 856 C282 808 244 736 244 652 C244 510 360 400 512 400 Z';
const HANDLE = 'M392 500 C384 444 336 390 336 312 C336 218 414 168 512 168 C610 168 688 218 688 312 C688 390 640 444 632 500';
const KEYHOLE = 'M512 536 A78 78 0 0 1 556 678 L578 776 Q582 796 562 796 L462 796 Q442 796 446 776 L468 678 A78 78 0 0 1 512 536 Z';
const MIDDLE = 494; // the mark runs from 118 to 870

const stops = (list) => list.map(([at, color, alpha = 1]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${alpha}"/>`).join('');
const linear = (id, x1, y1, x2, y2, list) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
const radial = (id, cx, cy, r, list) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${stops(list)}</radialGradient>`;
const defs = `<defs>
  ${radial('ground', 307, 256, 870, [[0, look.glow], [1, look.base]])}
  ${radial('halo', 512, 620, 520, [[0, look.halo, 0.4], [1, look.halo, 0]])}
  ${linear('body', 270, 870, 740, 400, [[0, look.from], [0.55, look.mid], [1, look.to]])}
  ${radial('edge', 470, 560, 360, [[0.55, look.shade, 0], [1, look.shade, 0.5]])}
  ${radial('light', 512, 650, 250, [[0, look.light[0], 0.95], [0.45, look.light[1], 0.5], [1, look.to, 0]])}
  ${linear('steel', 0, 118, 0, 500, [[0, look.steel[0]], [1, look.steel[1]]])}
  ${linear('shadow', 0, 400, 0, 500, [[0, look.steel[2], 0], [1, look.steel[2], 0.55]])}
  <mask id="gap" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="#fff"/><path d="${BODY}" fill="#000" stroke="#000" stroke-width="48"/></mask>
  <mask id="hole" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="#fff"/><path d="${KEYHOLE}" fill="#000"/></mask></defs>`;
const handle = (paint) => `<path d="${HANDLE}" fill="none" stroke="${paint}" stroke-width="100"/>`;
const ART = {
  ground: '<rect width="1024" height="1024" fill="url(#ground)"/>',
  halo: '<circle cx="512" cy="620" r="520" fill="url(#halo)"/>',
  mark: `<g mask="url(#gap)">${handle('url(#steel)')}${handle('url(#shadow)')}</g>
    <path d="${BODY}" fill="url(#body)"/><path d="${BODY}" fill="url(#edge)"/><path d="${BODY}" fill="url(#light)"/><path d="${KEYHOLE}" fill="#fffaf2"/>`,
  // The same mark in moving parts, for components/opening-animation.tsx. Stacked at rest they look
  // exactly like `mark`. The handle's legs run on behind the body, so lifting it shows more leg.
  handle: `<path d="${HANDLE} L618 640 M392 500 L406 640" fill="none" stroke="url(#steel)" stroke-width="100"/><path d="${HANDLE} L618 640 M392 500 L406 640" fill="none" stroke="url(#shadow)" stroke-width="100"/>`,
  gap: `<path d="${BODY}" fill="#fff" stroke="#fff" stroke-width="48"/>`,
  unlit: `<path d="${BODY}" fill="url(#body)"/><path d="${BODY}" fill="url(#edge)"/><path d="${KEYHOLE}" fill="#170d0b"/>`,
  lit: `<path d="${BODY}" fill="url(#light)"/><path d="${KEYHOLE}" fill="#fffaf2"/>`,
  // One colour, with the keyhole cut right through: Android's themed icon, and on coloured cards.
  white: `<g mask="url(#gap)">${handle('#fff')}</g><path d="${BODY}" fill="#fff" mask="url(#hole)"/>`,
};
/** ground stays full size; everything else is scaled about the middle of the mark. */
const svg = (size, parts, scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${defs}${parts.includes('ground') ? ART.ground : ''}<g transform="translate(512 512) scale(${scale}) translate(-512 -${MIDDLE})">${parts.filter((p) => p !== 'ground').map((p) => ART[p]).join('')}</g></svg>`;

const APP = 'apps/mobile/assets/images/';
const WEB = 'apps/web/public/';
const files = [
  [APP + 'icon.png', 1024, ['ground', 'halo', 'mark'], 1],
  [APP + 'favicon.png', 512, ['ground', 'halo', 'mark'], 1.08],
  // Android may crop its layers to a circle 66/108 as wide: the mark has to fit inside that.
  [APP + 'android-icon-background.png', 1024, ['ground', 'halo'], 0.8],
  [APP + 'android-icon-foreground.png', 1024, ['mark'], 0.7],
  [APP + 'android-icon-monochrome.png', 1024, ['white'], 0.7],
  [APP + 'splash-icon.png', 480, ['mark'], 1.28],
  [APP + 'logo-mark.png', 480, ['mark'], 1.28],
  [APP + 'logo-mark-white.png', 240, ['white'], 1.28],
  ...['handle', 'gap', 'unlit', 'lit'].map((part) => [`${APP}logo-${part}.png`, 480, [part], 1.28]),
  [WEB + 'apple-touch-icon.png', 180, ['ground', 'halo', 'mark'], 1],
  [WEB + 'icon-192.png', 192, ['ground', 'halo', 'mark'], 1],
  [WEB + 'icon-512.png', 512, ['ground', 'halo', 'mark'], 1],
  [WEB + 'icon-512-maskable.png', 512, ['ground', 'halo', 'mark'], 0.9],
];
// Cloud sessions come with a browser at this path; elsewhere Playwright finds its own.
const preinstalled = '/opt/pw-browsers/chromium';
const browser = await chromium.launch(existsSync(preinstalled) ? { executablePath: preinstalled } : {});
for (const [file, size, parts, scale] of files) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0}svg{display:block}</style>${svg(size, parts, scale)}`);
  await page.screenshot({ path: join(root, file), omitBackground: !parts.includes('ground') });
  await page.close();
}
await browser.close();
writeFileSync(join(root, WEB, 'favicon.svg'), svg(64, ['mark'], 1.28));
console.log(`${files.length + 1} images drawn in ${name}. Background for app.json: ${look.base}`);
