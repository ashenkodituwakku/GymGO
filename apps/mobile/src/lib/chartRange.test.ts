import { describe, expect, it } from 'vitest';
import { defaultRange, inRange, rangeStart, rangesFor } from './chartRange';

const NOW = new Date('2026-12-16T12:00:00Z');
const at = (iso: string) => ({ date: iso });

describe('how far back a chart looks', () => {
  it('counts months back from now', () => {
    expect(new Date(rangeStart('3m', NOW)!).toISOString()).toBe('2026-09-16T12:00:00.000Z');
    expect(new Date(rangeStart('1y', NOW)!).toISOString()).toBe('2025-12-16T12:00:00.000Z');
    expect(rangeStart('all', NOW)).toBeNull();
  });

  it('offers no choice when everything is recent', () => {
    expect(rangesFor([at('2026-11-01T10:00:00Z'), at('2026-12-01T10:00:00Z')], NOW)).toEqual([]);
    expect(defaultRange([at('2026-11-01T10:00:00Z'), at('2026-12-01T10:00:00Z')], NOW)).toBe('all');
  });

  it('offers only the ranges that show more, and opens on the shortest with a line to draw', () => {
    const log = [at('2025-03-01T10:00:00Z'), at('2026-06-01T10:00:00Z'), at('2026-11-01T10:00:00Z'), at('2026-12-01T10:00:00Z')];
    expect(rangesFor(log, NOW)).toEqual(['3m', '1y', 'all']);
    expect(defaultRange(log, NOW)).toBe('3m');
    expect(inRange(log, '3m', NOW)).toHaveLength(2);
    expect(inRange(log, '1y', NOW)).toHaveLength(3);
    expect(inRange(log, 'all', NOW)).toHaveLength(4);
    // Nothing older than a year: no Year, as it would match All time.
    expect(rangesFor(log.slice(1), NOW)).toEqual(['3m', 'all']);
  });

  it('skips an empty range after a break, and opens wider when the last 3 months have one point', () => {
    const away = [at('2025-01-01T10:00:00Z'), at('2025-02-01T10:00:00Z'), at('2026-03-01T10:00:00Z')];
    expect(rangesFor(away, NOW)).toEqual(['1y', 'all']);
    expect(defaultRange(away, NOW)).toBe('all');
    const back = [...away, at('2026-12-10T10:00:00Z')];
    expect(rangesFor(back, NOW)).toEqual(['3m', '1y', 'all']);
    expect(defaultRange(back, NOW)).toBe('1y');
  });
});
