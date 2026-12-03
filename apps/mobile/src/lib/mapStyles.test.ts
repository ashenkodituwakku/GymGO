import { describe, expect, it } from 'vitest';
import { FREE_MAP_STYLE, MAP_STYLES, darkMapInLight, darkMapShown, isMapStyle, mapStyleFor, mapStyleUrl, setDarkMapShown, subscribeDarkMap } from './mapStyles';

describe('map styles', () => {
  it('loads the standard map as before, light and dark', () => {
    expect(mapStyleUrl('standard', 'light')).toBe('https://tiles.openfreemap.org/styles/liberty');
    expect(mapStyleUrl('standard', 'dark')).toBe('https://tiles.openfreemap.org/styles/dark');
  });

  it('uses the dark map in dark mode for every style but Deep blue, which is dark either way', () => {
    expect(mapStyleUrl('muted', 'light')).toBe('https://tiles.openfreemap.org/styles/positron');
    expect(mapStyleUrl('classic', 'light')).toBe('https://tiles.openfreemap.org/styles/bright');
    expect(mapStyleUrl('muted', 'dark')).toBe('https://tiles.openfreemap.org/styles/dark');
    expect(mapStyleUrl('deep', 'light')).toBe('https://tiles.openfreemap.org/styles/fiord');
    expect(mapStyleUrl('deep', 'dark')).toBe('https://tiles.openfreemap.org/styles/fiord');
  });

  it('keeps every style but Standard for Pro', () => {
    expect(mapStyleFor('deep', true)).toBe('deep');
    expect(mapStyleFor('deep', false)).toBe(FREE_MAP_STYLE);
    expect(mapStyleFor('standard', false)).toBe('standard');
  });

  it('knows its own names, and nothing else', () => {
    expect(MAP_STYLES.map((style) => style.id)).toEqual(['standard', 'muted', 'classic', 'deep']);
    expect(isMapStyle('muted')).toBe(true);
    expect(isMapStyle('satellite')).toBe(false);
    expect(isMapStyle(undefined)).toBe(false);
  });
});

describe('a dark map under light glass', () => {
  it('is only Deep blue, and only in light mode', () => {
    expect(darkMapInLight('deep', 'light')).toBe(true);
    expect(darkMapInLight('deep', 'dark')).toBe(false);
    for (const id of ['standard', 'muted', 'classic'] as const) expect(darkMapInLight(id, 'light')).toBe(false);
  });
});

describe('the dark map on screen', () => {
  it('tells the glass when it comes and goes, once each', () => {
    let heard = 0;
    const stop = subscribeDarkMap(() => heard++);
    setDarkMapShown(true);
    setDarkMapShown(true);
    expect(darkMapShown()).toBe(true);
    setDarkMapShown(false);
    expect(darkMapShown()).toBe(false);
    expect(heard).toBe(2);
    stop();
    setDarkMapShown(true);
    expect(heard).toBe(2);
    setDarkMapShown(false);
  });
});
