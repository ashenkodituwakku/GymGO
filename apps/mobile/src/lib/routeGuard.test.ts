import { describe, expect, it } from 'vitest';

/**
 * GymGO needs an account: every page sits inside app/_layout.tsx's
 * <Stack.Protected guard={signedIn}> except signing in, the legal pages
 * and Report a bug. A page not listed there at all is open to anyone, so
 * a new one must be listed (a routine link's page, and Build with GymPal,
 * once weren't).
 */
// Vite's import.meta.glob (declared in cssGradients.test.ts), for this test only.
const files = import.meta.glob(['../app/**/*.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const OPEN = new Set(['sign-in', 'legal/[doc]', 'report-bug']);

describe('pages that need an account', () => {
  it('lists every page behind sign-in, but for the few open ones', () => {
    const layout = files['../app/_layout.tsx']!;
    const guarded = layout.slice(layout.indexOf('<Stack.Protected guard={signedIn}>'), layout.indexOf('</Stack.Protected>'));
    expect(guarded.length).toBeGreaterThan(100);
    const pages = Object.keys(files)
      .map((path) => path.replace(/^\.\.\/app\//, '').replace(/\.tsx$/, ''))
      .filter((page) => !page.startsWith('(tabs)') && !/(^|\/)[_+]/.test(page));
    expect(pages.length).toBeGreaterThan(40);
    expect(pages.filter((page) => !OPEN.has(page) && !guarded.includes(`name="${page}"`))).toEqual([]);
    for (const page of OPEN) expect(guarded.includes(`name="${page}"`), page).toBe(false);
  });

  it('gives each page a bar with a way back (Build with GymPal had none, and no way out in a browser)', () => {
    const layout = files['../app/_layout.tsx']!;
    const OWN = new Set(['(tabs)', 'welcome', 'welcome-back', 'sign-in']);
    const screens = Array.from(layout.matchAll(/<Stack\.Screen\s+name="([^"]+)"([\s\S]*?)\/>/g), ([, name, rest]) => ({ name: name!, rest: rest! }));
    expect(screens.length).toBeGreaterThan(45);
    expect(screens.filter(({ name, rest }) => !OWN.has(name) && !rest.includes('headerShown: true')).map(({ name }) => name)).toEqual([]);
  });
});
