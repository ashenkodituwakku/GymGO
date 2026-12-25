import { describe, expect, it } from 'vitest';
import { MAPLIBRE_CSS } from '../components/maplibreCss';

// Node's file reader, named in a variable so the app's TypeScript (which has no Node types) doesn't look for it, and
// not an import of the CSS itself, which vitest hands back empty.
const nodeFs = 'node:fs';

describe('the map’s styles (components/maplibreCss.ts)', () => {
  it('are maplibre-gl’s own, as installed: after updating it, run node scripts/maplibre-css.mjs', async () => {
    const fs = (await import(/* @vite-ignore */ nodeFs)) as { readFileSync: (path: URL, encoding: 'utf8') => string };
    const shipped = fs.readFileSync(new URL('../../node_modules/maplibre-gl/dist/maplibre-gl.css', import.meta.url), 'utf8');
    expect(shipped.length).toBeGreaterThan(1000);
    expect(MAPLIBRE_CSS).toBe(shipped);
  });
});
