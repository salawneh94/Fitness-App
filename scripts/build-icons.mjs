// Draws the app icon, loading-screen logo and favicon in a theme's colours:
//   node scripts/build-icons.mjs ember      (or aurora, classic)
// Then set the same background in apps/mobile/app.json, which this prints. Icons only change in a
// new native build. The Android monochrome icon has no colour and is left alone.
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(join(root, 'apps/mobile/package.json'))('playwright');

const LOOKS = {
  classic: { from: '#22d3ee', to: '#fbbf24', track: '#1c2942', glow: '#111d36', base: '#0a0e17' },
  ember: { from: '#ff2d6f', to: '#ffb03a', track: '#3b2a23', glow: '#2b1712', base: '#0e0b0a' },
  aurora: { from: '#8b6bff', to: '#4de8ff', track: '#262d5a', glow: '#161d45', base: '#070a18' },
};
const name = process.argv[2];
const look = LOOKS[name];
if (!look) throw new Error(`Which theme? ${Object.keys(LOOKS).join(', ')}`);

const R = 300;
const around = 2 * Math.PI * R;
const filled = 0.78; // a ring most of the way closed
const background = `<radialGradient id="g" cx="0.3" cy="0.25" r="0.85"><stop offset="0" stop-color="${look.glow}"/><stop offset="1" stop-color="${look.base}"/></radialGradient>`;
const ring = `<circle cx="512" cy="512" r="${R}" fill="none" stroke="${look.track}" stroke-width="88"/>
  <circle cx="512" cy="512" r="${R}" fill="none" stroke="url(#r)" stroke-width="88" stroke-linecap="round" stroke-dasharray="${around * filled} ${around}" transform="rotate(-90 512 512)"/>`;
// The ring is turned a quarter, so its gradient is too: bottom-left to top-right as seen.
const svg = (size, parts) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024"><defs>${background}
  <linearGradient id="r" gradientUnits="userSpaceOnUse" x1="270" y1="270" x2="754" y2="754"><stop offset="0" stop-color="${look.from}"/><stop offset="1" stop-color="${look.to}"/></linearGradient></defs>
  ${parts.includes('bg') ? '<rect width="1024" height="1024" fill="url(#g)"/>' : ''}${parts.includes('ring') ? ring : ''}</svg>`;

const files = [
  ['icon.png', 1024, ['bg', 'ring']],
  ['favicon.png', 512, ['bg', 'ring']],
  ['android-icon-background.png', 1024, ['bg']],
  ['android-icon-foreground.png', 1024, ['ring']],
  ['splash-icon.png', 400, ['ring']],
];
// Cloud sessions come with a browser at this path; elsewhere Playwright finds its own.
const preinstalled = '/opt/pw-browsers/chromium';
const browser = await chromium.launch(existsSync(preinstalled) ? { executablePath: preinstalled } : {});
for (const [file, size, parts] of files) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0}svg{display:block}</style>${svg(size, parts)}`);
  await page.screenshot({ path: join(root, 'apps/mobile/assets/images', file), omitBackground: !parts.includes('bg') });
  await page.close();
}
await browser.close();
console.log(`${files.length} images drawn in ${name}. Background for app.json: ${look.base}`);
