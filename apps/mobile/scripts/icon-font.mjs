/**
 * Cut Material Symbols (Apache License 2.0, © Google) down to the icons GymGO draws in a browser, into
 * assets/fonts/MaterialSymbolsGymGO.ttf, with the list of them beside it. The whole font is almost a megabyte
 * (426 KB sent compressed), a fifth of what a first visit downloaded, for the hundred icons the app uses;
 * this is about 16 KB. In a browser, components/SymbolGlyph.web.tsx draws each icon from it by the character
 * written beside it here (lib/iconFont.ts loads it), in place of expo-symbols' SymbolView and its table of
 * every icon's character; a phone keeps SymbolView.
 *
 *   node scripts/icon-font.mjs
 *
 * Rerun after adding an icon to ICONS in src/components/Icon.tsx: lib/iconFont.test.ts fails until you do.
 * Needs Python with fonttools (`pip install fonttools`); set PYTHON to the one that has it if it isn't python3.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..');
const fromApp = createRequire(join(app, 'package.json'));
// The expo-symbols the app itself imports: its table of names to characters, and the font it would load.
const symbolsPackage = fromApp.resolve('expo-symbols/package.json');
const fromSymbols = createRequire(symbolsPackage);
const table = JSON.parse(readFileSync(join(dirname(symbolsPackage), 'build', 'android', 'symbols.json'), 'utf8'));
const font = fromSymbols.resolve('@expo-google-fonts/material-symbols/400Regular/MaterialSymbols_400Regular.ttf');

// The web names in Icon.tsx's ICONS, the ones a browser draws.
const source = readFileSync(join(app, 'src', 'components', 'Icon.tsx'), 'utf8');
const start = source.indexOf('const ICONS = {');
const block = source.slice(start, source.indexOf('} as const', start));
const names = [...new Set([...block.matchAll(/web:\s*'([a-z0-9_]+)'/g)].map((match) => match[1]))].sort();
const unknown = names.filter((name) => !(name in table));
if (unknown.length) throw new Error(`Not in Material Symbols: ${unknown.join(', ')}`);
const codepoints = [...new Set(names.map((name) => table[name]))].sort((a, b) => a - b);

const out = join(app, 'assets', 'fonts', 'MaterialSymbolsGymGO.ttf');
execFileSync(
  process.env.PYTHON ?? 'python3',
  [
    '-m',
    'fontTools.subset',
    font,
    `--unicodes=${codepoints.map((point) => `U+${point.toString(16).toUpperCase()}`).join(',')}`,
    // Drawn by character, never by typing a name (no ligatures), and at icon sizes (no hinting).
    '--layout-features=',
    '--no-hinting',
    // Its names as they were, the licence's among them.
    '--name-IDs=*',
    `--output-file=${out}`,
  ],
  { stdio: 'inherit' },
);
writeFileSync(
  join(app, 'assets', 'fonts', 'MaterialSymbolsGymGO.json'),
  `${JSON.stringify({ about: 'The icons in MaterialSymbolsGymGO.ttf, and each one\'s character, written by scripts/icon-font.mjs.', names, codepoints: Object.fromEntries(names.map((name) => [name, table[name]])) }, null, 2)}\n`,
);
console.log(`${names.length} icons, ${codepoints.length} characters → ${out}`);
