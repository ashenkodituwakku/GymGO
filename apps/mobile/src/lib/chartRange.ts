/**
 * How far back a chart looks: the last 3 months, the last year, or all
 * time, as a training app's charts offer. Only the ranges that would show
 * something different are offered: none when everything is from the last
 * 3 months, no year when nothing is older than one.
 */

export type ChartRange = '3m' | '1y' | 'all';

export const CHART_RANGES: ReadonlyArray<{ id: ChartRange; label: string; spoken: string; months: number | null }> = [
  { id: '3m', label: '3 months', spoken: 'the last 3 months', months: 3 },
  { id: '1y', label: 'Year', spoken: 'the last year', months: 12 },
  { id: 'all', label: 'All time', spoken: 'all time', months: null },
];

/** The moment a range starts, counting back from `now`; none for all time. */
export function rangeStart(range: ChartRange, now: Date = new Date()): number | null {
  const months = CHART_RANGES.find((item) => item.id === range)!.months;
  if (months === null) return null;
  const start = new Date(now);
  start.setMonth(start.getMonth() - months);
  return start.getTime();
}

/** The points from a range, oldest first as given. */
export function inRange<T extends { date: string }>(points: readonly T[], range: ChartRange, now: Date = new Date()): T[] {
  const start = rangeStart(range, now);
  return start === null ? [...points] : points.filter((point) => Date.parse(point.date) >= start);
}

/** The ranges worth offering for these points, each showing more than the one before it. */
export function rangesFor(points: ReadonlyArray<{ date: string }>, now: Date = new Date()): ChartRange[] {
  const offered: ChartRange[] = [];
  let shown = -1;
  for (const { id } of CHART_RANGES) {
    const count = inRange(points, id, now).length;
    // A range with nothing in it (after a long break) isn't offered; one that shows no more than
    // the last stands in for it (All time for a Year that holds everything).
    if (count > 0 && count === shown) offered[offered.length - 1] = id;
    else if (count > shown && count > 0) offered.push(id);
    shown = Math.max(shown, count);
  }
  // A single range is no choice.
  return offered.length > 1 ? offered : [];
}

/**
 * The range a chart opens on: the shortest that has at least two points to
 * draw a line between (the last 3 months, usually), else all time.
 */
export function defaultRange(points: ReadonlyArray<{ date: string }>, now: Date = new Date()): ChartRange {
  const offered = rangesFor(points, now);
  return offered.find((range) => inRange(points, range, now).length >= 2) ?? 'all';
}
