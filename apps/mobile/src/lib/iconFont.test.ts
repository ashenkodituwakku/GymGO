import { describe, expect, it } from 'vitest';

// Vite's import.meta.glob (declared in cssGradients.test.ts), for this test only.
const icon = import.meta.glob('../components/Icon.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const list = import.meta.glob('../../assets/fonts/MaterialSymbolsGymGO.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// The icon font a browser loads is cut down to the icons GymGO draws (scripts/icon-font.mjs): one missing from it
// would draw nothing at all.
describe('the icon font, cut down', () => {
  it('has every icon Icon.tsx draws in a browser', () => {
    const source = Object.values(icon)[0]!;
    const start = source.indexOf('const ICONS = {');
    const block = source.slice(start, source.indexOf('} as const', start));
    const drawn = [...new Set([...block.matchAll(/web:\s*'([a-z0-9_]+)'/g)].map((match) => match[1]!))];
    const { names, codepoints } = JSON.parse(Object.values(list)[0]!) as { names: string[]; codepoints: Record<string, number> };
    expect(drawn.length).toBeGreaterThan(50);
    // Missing ones: run `node scripts/icon-font.mjs`.
    expect(drawn.filter((name) => !names.includes(name))).toEqual([]);
    // And each with the character a browser draws it by (components/SymbolGlyph.web.tsx).
    expect(drawn.filter((name) => !Number.isInteger(codepoints[name]))).toEqual([]);
  });
});
