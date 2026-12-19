import { afterEach, describe, expect, it } from 'vitest';
import { formatDate } from './dates';

const was = process.env.TZ;
afterEach(() => {
  process.env.TZ = was;
});

describe('formatDate', () => {
  it('writes a date as toLocaleDateString does', () => {
    const date = new Date(2026, 9, 15, 9, 30);
    for (const options of [{ day: 'numeric', month: 'short' }, { weekday: 'long', day: 'numeric', month: 'long' }, { month: 'long', year: 'numeric' }] as Intl.DateTimeFormatOptions[]) {
      expect(formatDate(date, options)).toBe(date.toLocaleDateString(undefined, options));
      expect(formatDate(date.toISOString(), options)).toBe(date.toLocaleDateString(undefined, options));
    }
    expect(formatDate(date, { day: 'numeric', month: 'short' }, 'en-AU')).toBe(date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }));
  });

  it('follows the phone into another time zone', () => {
    process.env.TZ = 'Australia/Melbourne';
    expect(formatDate('2026-10-15T20:00:00Z', { day: 'numeric' })).toBe('16');
    process.env.TZ = 'America/Los_Angeles';
    expect(formatDate('2026-10-15T20:00:00Z', { day: 'numeric' })).toBe('15');
    process.env.TZ = 'Australia/Melbourne';
    expect(formatDate('2026-10-15T20:00:00Z', { day: 'numeric' })).toBe('16');
  });
});
