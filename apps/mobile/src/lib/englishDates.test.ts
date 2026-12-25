import { describe, expect, it } from 'vitest';
import { applyEnglishDates, englishLocale } from './englishDates';

describe('dates in English, in the device’s region', () => {
  it('leaves a device in English as it is', () => {
    expect(englishLocale('en-AU')).toBeNull();
    expect(englishLocale('en-US')).toBeNull();
    expect(englishLocale('en')).toBeNull();
  });

  it('gives English in the region of a device in another language', () => {
    expect(englishLocale('de-DE')).toBe('en-DE');
    expect(englishLocale('fr_FR')).toBe('en-FR');
    expect(englishLocale('zh-Hans-CN')).toBe('en-CN');
    expect(englishLocale('es-419')).toBe('en-419');
  });

  it('falls back to British English with no region', () => {
    expect(englishLocale('de')).toBe('en-GB');
  });

  it('writes those dates in English', () => {
    const day = new Date(2026, 11, 9, 17, 5);
    expect(day.toLocaleDateString(englishLocale('de-DE')!, { weekday: 'long', day: 'numeric', month: 'long' })).toBe('Wednesday, 9 December');
    expect(day.toLocaleDateString(englishLocale('fr-FR')!, { weekday: 'long', day: 'numeric', month: 'long' })).toBe('Wednesday, 9 December');
  });
});

describe('applied on a device in German', () => {
  it('writes dates with no locale given in English, and leaves a locale that is given', () => {
    applyEnglishDates('de-DE');
    const day = new Date(2026, 11, 9, 17, 5);
    const long = { weekday: 'long', day: 'numeric', month: 'long' } as const;
    expect(day.toLocaleDateString(undefined, long)).toBe('Wednesday, 9 December');
    expect(new Intl.DateTimeFormat(undefined, long).format(day)).toBe('Wednesday, 9 December');
    expect(Intl.DateTimeFormat(undefined, long).format(day)).toBe('Wednesday, 9 December');
    expect(new Intl.DateTimeFormat(undefined, long)).toBeInstanceOf(Intl.DateTimeFormat);
    expect(day.toLocaleDateString('de-DE', long)).toBe('Mittwoch, 9. Dezember');
    expect(day.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })).toBe('17:05');
  });
});
