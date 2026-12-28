// Verifies WCAG 2.1 contrast for the BudgetBuddy palette from src/index.css
// and writes the results table to docs/design-contrast.md.
// Usage: node scripts/check-contrast.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(resolve(root, 'src/index.css'), 'utf8');

const readBlock = (selector) => {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Missing ${selector} block in src/index.css`);
  const body = css.slice(start + selector.length + 2, css.indexOf('\n  }', start));
  const tokens = {};
  for (const [, name, value] of body.matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gim)) tokens[name] = value.trim();
  return tokens;
};

const resolveTokens = (raw) => {
  const out = { ...raw };
  const resolveOne = (value, depth = 0) => {
    if (depth > 10) throw new Error('var() cycle');
    const match = /^var\(--([a-z0-9-]+)\)$/.exec(value.trim());
    return match ? resolveOne(out[match[1]] ?? '', depth + 1) : value.trim();
  };
  for (const key of Object.keys(out)) out[key] = resolveOne(out[key]);
  return out;
};

const parseHsl = (value) => {
  const match = /^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/.exec(value);
  if (!match) throw new Error(`Not an HSL triplet: "${value}"`);
  return match.slice(1).map(Number);
};

const hslToRgb = ([h, s, l]) => {
  const [hn, sn, ln] = [h / 360, s / 100, l / 100];
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const channel = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return [channel(hn + 1 / 3), channel(hn), channel(hn - 1 / 3)];
};

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const toHex = (hsl) =>
  '#' + hslToRgb(hsl).map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');

const contrast = (a, b) => {
  const [hi, lo] = [luminance(hslToRgb(a)), luminance(hslToRgb(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const mix = (fg, bg, alpha) => fg.map((c, i) => c * alpha + bg[i] * (1 - alpha));

const pairs = [
  ['Body text', 'foreground', 'background', 4.5],
  ['Body text on card', 'foreground', 'surface', 4.5],
  ['Muted text on background', 'muted-foreground', 'background', 4.5],
  ['Muted text / placeholder on card', 'muted-foreground', 'surface', 4.5],
  ['Muted text on hover row', 'muted-foreground', 'surface-hover', 4.5],
  ['Subtle text on background', 'subtle-foreground', 'background', 4.5],
  ['Subtle text on card', 'subtle-foreground', 'surface', 4.5],
  ['Link text on background', 'link', 'background', 4.5],
  ['Link text on card', 'link', 'surface', 4.5],
  ['Brand text / icon on background', 'primary', 'background', 3],
  ['Brand text / icon on card', 'primary', 'surface', 3],
  ['Button label on brand', 'primary-foreground', 'primary', 4.5],
  ['Button label on brand hover', 'primary-foreground', 'primary-hover', 4.5],
  ['Brand button against page', 'primary', 'background', 3],
  ['Active nav text on brand tint', 'on-primary-light', 'primary-light', 4.5],
  ['Secondary button label', 'secondary-foreground', 'secondary', 4.5],
  ['Secondary button label on hover', 'secondary-foreground', 'secondary-hover', 4.5],
  ['Accent button label', 'accent-foreground', 'accent', 4.5],
  ['Accent button label on hover', 'accent-foreground', 'accent-hover', 4.5],
  ['Danger button label', 'primary-foreground', 'error', 4.5],
  ['Display accent (large heading) on background', 'display-accent', 'background', 3],
  ['Display accent (large heading) on card', 'display-accent', 'surface', 3],
  ['Text on brand panel', 'brand-panel-foreground', 'brand-panel', 4.5],
  ['Button label on brand panel (accent)', 'accent-foreground', 'accent', 4.5],
  ['Light button label', 'light-foreground', 'light', 4.5],
  ['Success icon on card', 'success', 'surface', 3],
  ['Success text on card', 'success-foreground', 'surface', 4.5],
  ['Success text on success tint', 'success-foreground', 'success-light', 4.5],
  ['Warning icon on card', 'warning', 'surface', 3],
  ['Warning text on card', 'warning-foreground', 'surface', 4.5],
  ['Warning text on warning tint', 'warning-foreground', 'warning-light', 4.5],
  ['Error icon on card', 'error', 'surface', 3],
  ['Error text on card', 'error-foreground', 'surface', 4.5],
  ['Error text on error tint', 'error-foreground', 'error-light', 4.5],
  ['Info icon on card', 'info', 'surface', 3],
  ['Info text on card', 'info-foreground', 'surface', 4.5],
  ['Info text on info tint', 'info-foreground', 'info-light', 4.5],
  ['Accent badge text on accent tint', 'accent', 'accent-light', 4.5],
  ['Secondary badge text on secondary tint', 'secondary', 'secondary-light', 4.5],
  ['Border on background', 'border', 'background', 3],
  ['Border on card', 'border', 'surface', 3],
  ['Border on hover row', 'border', 'surface-hover', 3],
  ['Focus ring on background', 'ring', 'background', 3],
  ['Focus ring on card', 'ring', 'surface', 3],
  ['Chart tick / axis label on card', 'muted-foreground', 'surface', 4.5],
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`Chart series ${n} on card`, `chart-${n}`, 'surface', 3]),
  ['Income chart line on card', 'success', 'surface', 3],
  ['Expense chart line on card', 'error', 'surface', 3],
];

const themes = [
  ['Light', resolveTokens(readBlock(':root'))],
  ['Dark', resolveTokens(readBlock('.dark'))],
];

const lines = [];
lines.push('# Design contrast check');
lines.push('');
lines.push('Generated by `node scripts/check-contrast.mjs` from the tokens in `src/index.css`.');
lines.push('WCAG 2.1 AA: 4.5:1 for normal text, 3:1 for large text, icons, borders, focus rings and chart graphics.');
lines.push('Income and expense are also distinguished without colour by `+`/`-` signs, arrows and text labels.');
lines.push('');
let failures = 0;

for (const [theme, t] of themes) {
  lines.push(`## ${theme}`);
  lines.push('');
  lines.push('| Pair | Foreground | Background | Ratio | Required | Result |');
  lines.push('| --- | --- | --- | ---: | ---: | --- |');
  for (const [label, fg, bg, min] of pairs) {
    const fgHsl = parseHsl(t[fg]);
    const bgHsl = parseHsl(t[bg]);
    const ratio = contrast(fgHsl, bgHsl);
    const pass = ratio >= min;
    if (!pass) failures += 1;
    lines.push(`| ${label} | \`${toHex(fgHsl)}\` | \`${toHex(bgHsl)}\` | ${ratio.toFixed(2)}:1 | ${min}:1 | ${pass ? 'Pass' : '**FAIL**'} |`);
  }
  const bgHsl = parseHsl(t.background);
  const disabledBg = mix(hslToRgb(parseHsl(t.primary)), hslToRgb(bgHsl), 0.5);
  const disabledFg = mix(hslToRgb(parseHsl(t['primary-foreground'])), hslToRgb(bgHsl), 0.5);
  const [hi, lo] = [luminance(disabledFg), luminance(disabledBg)].sort((x, y) => y - x);
  const disabledRatio = (hi + 0.05) / (lo + 0.05);
  lines.push('');
  lines.push(`Disabled primary button (50% opacity, composited over background): ${disabledRatio.toFixed(2)}:1 — ` +
    'exempt under WCAG 1.4.3 (inactive control); disabled state is never the only way to read information.');
  lines.push('');
}

lines.push('## Notes');
lines.push('');
lines.push('- Chart palette is Okabe–Ito-inspired (blue, orange, bluish green, reddish purple, vermilion, cerulean, ochre, indigo) for colour-blind distinguishability.');
lines.push('- Chart fills use 10% opacity under a 2px solid line; labels and the screen-reader data table carry the values.');
lines.push('- Placeholder text uses the muted token and meets 4.5:1; focus rings use the `ring` token at 2px with a 2px offset.');
lines.push('');

const outPath = resolve(root, 'docs/design-contrast.md');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, lines.join('\n') + '\n');
console.log(`Wrote ${outPath}. ${failures === 0 ? 'All checks passed.' : failures + ' FAILED.'}`);
if (failures > 0) process.exit(1);
