// Regenerates BudgetBuddy's raster brand assets from the hand-written SVG mark.
// Usage: node scripts/generate-brand-assets.mjs  (after `npm install`, uses the bundled Playwright Chromium)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = resolve(root, 'public');
const iconsDir = resolve(publicDir, 'icons');
mkdirSync(iconsDir, { recursive: true });

const C = {
  tile: '#145c4e',
  page: '#fdfbf7',
  ribbon: '#e79f40',
  paper: '#f8f6f1',
  ink: '#152320',
  muted: '#635c54',
  brass: '#915018',
  panel: '#0c4037',
  panelFg: '#f7f4ed',
  hairline: '#837667',
};

const glyph = (page = C.page, ribbon = C.ribbon) => `
    <rect x="12" y="14" width="19" height="36" rx="3" fill="${page}"/>
    <rect x="33" y="14" width="19" height="36" rx="3" fill="${page}"/>
    <path d="M28.5 11h7v27l-3.5-4.5L28.5 38z" fill="${ribbon}"/>`;

const tileSvg = (size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
    <rect width="64" height="64" rx="14" fill="${C.tile}"/>${glyph()}
  </svg>`;

const fullBleedSvg = (scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="${C.tile}"/>
    <g transform="translate(32 32) scale(${scale}) translate(-32 -30.5)">${glyph()}</g>
  </svg>`;

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <style>
    @media (prefers-color-scheme: dark) {
      .tile { fill: #1f7d6a; }
    }
  </style>
  <rect class="tile" width="64" height="64" rx="14" fill="#145c4e"/>
  <rect x="12" y="14" width="19" height="36" rx="3" fill="#fdfbf7"/>
  <rect x="33" y="14" width="19" height="36" rx="3" fill="#fdfbf7"/>
  <path d="M28.5 11h7v27l-3.5-4.5L28.5 38z" fill="#e79f40"/>
</svg>
`;

const font = (file) => `data:font/woff2;base64,${readFileSync(resolve(publicDir, 'fonts', file)).toString('base64')}`;

const ogHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face { font-family: 'PJS'; font-weight: 600; src: url(${font('plus-jakarta-sans-600-latin.woff2')}) format('woff2'); }
  @font-face { font-family: 'Inter'; font-weight: 400; src: url(${font('inter-400-latin.woff2')}) format('woff2'); }
  @font-face { font-family: 'Inter'; font-weight: 500; src: url(${font('inter-500-latin.woff2')}) format('woff2'); }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body {
    position: relative; background: ${C.paper}; color: ${C.ink};
    font-family: 'Inter', sans-serif;
  }
  .rules {
    position: absolute; inset: 0;
    background-image: repeating-linear-gradient(to bottom, transparent 0 39px, rgba(131,118,103,0.16) 39px 40px);
  }
  .wrap { position: relative; padding: 66px 72px; width: 780px; }
  .brand { display: flex; align-items: center; gap: 14px; font-family: 'PJS'; font-weight: 600; font-size: 30px; letter-spacing: -0.02em; }
  .brand svg { width: 56px; height: 56px; display: block; }
  h1 { margin: 56px 0 0; font-family: 'PJS'; font-weight: 600; font-size: 72px; line-height: 1.06; letter-spacing: -0.03em; }
  h1 .brass { color: ${C.brass}; }
  .sub { margin: 26px 0 0; font-size: 24px; line-height: 1.5; color: ${C.muted}; max-width: 580px; }
  .foot { position: absolute; left: 72px; top: 548px; font-size: 16px; font-weight: 500; letter-spacing: 0.01em; color: ${C.muted}; }
  .panel {
    position: absolute; right: 64px; top: 66px; width: 296px; height: 498px; border-radius: 28px;
    background: ${C.panel}; display: flex; align-items: center; justify-content: center;
  }
  .panel svg { width: 248px; height: 248px; display: block; }
</style></head><body>
  <div class="rules"></div>
  <div class="wrap">
    <div class="brand">
      ${tileSvg(56)}
      BudgetBuddy
    </div>
    <h1>Your money, kept in <span class="brass">one ledger.</span></h1>
    <p class="sub">Track income, budgets, savings goals and bills. Offline-first and self-hostable.</p>
    <div class="foot">Open source&nbsp;&nbsp;·&nbsp;&nbsp;Free&nbsp;&nbsp;·&nbsp;&nbsp;No tracking</div>
  </div>
  <div class="panel">
    <svg viewBox="5 5 54 50" xmlns="http://www.w3.org/2000/svg">${glyph(C.panelFg, C.ribbon)}</svg>
  </div>
</body></html>`;

const browser = await chromium.launch();

const renderSvg = async (svg, size) => {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  await page.close();
  return png;
};

const icoPngs = [];
for (const size of [16, 32, 48]) icoPngs.push({ size, png: await renderSvg(tileSvg(64), size) });

writeFileSync(resolve(publicDir, 'favicon.svg'), faviconSvg);
writeFileSync(resolve(iconsDir, 'icon-192.png'), await renderSvg(tileSvg(64), 192));
writeFileSync(resolve(iconsDir, 'icon-512.png'), await renderSvg(tileSvg(64), 512));
writeFileSync(resolve(iconsDir, 'icon-maskable-512.png'), await renderSvg(fullBleedSvg(0.86), 512));
writeFileSync(resolve(publicDir, 'apple-touch-icon.png'), await renderSvg(fullBleedSvg(1.06), 180));

// ICO container with PNG-encoded 16/32/48 frames.
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(icoPngs.length, 4);
const dir = Buffer.alloc(16 * icoPngs.length);
let offset = 6 + dir.length;
icoPngs.forEach(({ size, png }, i) => {
  const o = i * 16;
  dir.writeUInt8(size, o);
  dir.writeUInt8(size, o + 1);
  dir.writeUInt8(0, o + 2);
  dir.writeUInt8(0, o + 3);
  dir.writeUInt16LE(1, o + 4);
  dir.writeUInt16LE(32, o + 6);
  dir.writeUInt32LE(png.length, o + 8);
  dir.writeUInt32LE(offset, o + 12);
  offset += png.length;
});
writeFileSync(resolve(publicDir, 'favicon.ico'), Buffer.concat([header, dir, ...icoPngs.map((i) => i.png)]));

const ogPage = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await ogPage.setContent(ogHtml, { waitUntil: 'load' });
await ogPage.evaluate(() => document.fonts.ready);
await ogPage.screenshot({ path: resolve(publicDir, 'og-image.png'), clip: { x: 0, y: 0, width: 1200, height: 630 } });
await ogPage.close();
await browser.close();

console.log('Generated favicon.svg, favicon.ico, apple-touch-icon.png, PWA icons and og-image.png');
