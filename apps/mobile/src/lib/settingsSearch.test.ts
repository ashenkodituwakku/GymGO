import { describe, expect, it } from 'vitest';
import { SETTINGS, searchSettings, type SettingContext } from './settingsSearch';

// The app's screens, by file (Vite's import.meta.glob, declared in cssGradients.test.ts), to check each result opens one.
const screens = Object.keys(import.meta.glob('../app/**/*.tsx', { query: '?raw', import: 'default', eager: true }));

const everyone: SettingContext = { signedIn: true, phone: true, full: true, moderator: false, subscribed: false, gymPalOn: true, privacyChoices: false };
const titles = (query: string, context: SettingContext = everyone) => searchSettings(query, context).map((entry) => entry.title);

describe('searching settings', () => {
  it('puts a name that starts with what’s typed first', () => {
    expect(titles('dark')[0]).toBe('Dark mode');
    expect(titles('dark')).toContain('Light or dark');
    expect(titles('acc')[0]).toBe('Accent colour');
  });

  it('finds a setting by the words people use for it', () => {
    expect(titles('vibration')).toEqual(['Haptics']);
    expect(titles('1rm')).toEqual(['1-rep max']);
    expect(titles('font')).toEqual(['Text size']);
    expect(titles('log out')).toContain('Sign out');
    expect(titles('street view')).toEqual(['Google content']);
    expect(titles('countdown')).toContain('Count in timed holds');
  });

  it('finds a page’s settings by the page’s name', () => {
    const appearance = titles('appearance');
    expect(appearance[0]).toBe('Appearance');
    expect(appearance).toContain('Accent colour');
    expect(titles('rest')).toEqual(expect.arrayContaining(['Rest for exercises you add', 'Start rest after each set']));
  });

  it('ignores case, accents and apostrophes, and needs every word', () => {
    expect(titles('GYMPAL’S BUTTON')[0]).toBe('GymPal’s button');
    expect(titles('gympals button')[0]).toBe('GymPal’s button');
    expect(titles('dark zebra')).toEqual([]);
    expect(titles('   ')).toEqual([]);
  });

  it('only offers what this person has, as Profile shows its rows', () => {
    expect(titles('password', { ...everyone, signedIn: false })).toEqual([]);
    expect(titles('reminders', { ...everyone, phone: false })).not.toContain('Reminders');
    expect(titles('moderation')).toEqual([]);
    expect(titles('moderation', { ...everyone, moderator: true })).toEqual(['Moderation']);
    expect(titles('cancel')).not.toContain('Manage subscription');
    expect(titles('cancel', { ...everyone, subscribed: true })).toContain('Manage subscription');
    expect(titles('demo', { ...everyone, full: false })).toEqual([]);
  });

  it('opens pages that exist, each setting once', () => {
    expect(screens.length).toBeGreaterThan(30);
    const exists = (route: string) => {
      const name = route.replace(/^\//, '');
      return [`${name}.tsx`, `${name}/index.tsx`, `(tabs)/${name}.tsx`].some((file) => screens.includes(`../app/${file}`));
    };
    for (const entry of SETTINGS) if ('route' in entry.go) expect(exists(entry.go.route), `${entry.id} → ${entry.go.route}`).toBe(true);
    expect(new Set(SETTINGS.map((entry) => entry.id)).size).toBe(SETTINGS.length);
  });

  it('sends Appearance results to their part of the page', () => {
    const accent = searchSettings('accent', everyone)[0]!;
    expect(accent.go).toEqual({ route: '/appearance', params: { section: 'accent' } });
  });
});
