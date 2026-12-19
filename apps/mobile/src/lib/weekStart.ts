/**
 * The day your weeks start on (Workout settings → First day of the week):
 * Monday, Sunday or Saturday. The calendar's grids, the weekly bars, the
 * week goal, streaks and the year in review all count weeks from it.
 *
 * Set once from your settings (lib/app-state.tsx), as the distance unit
 * is, so the week sums needn't each be told it. No React here, so it's
 * unit-tested in Node.
 */

/** The day as JavaScript numbers it: 0 Sunday, 1 Monday, 6 Saturday. */
export type WeekStart = 0 | 1 | 6;

export const WEEK_STARTS: ReadonlyArray<{ day: WeekStart; label: string }> = [
  { day: 1, label: 'Monday' },
  { day: 0, label: 'Sunday' },
  { day: 6, label: 'Saturday' },
];

let first: WeekStart = 1;

/** The day weeks start on now; Monday until your settings are read. */
export const firstWeekday = (): WeekStart => first;

export function setFirstWeekday(day: WeekStart): void {
  first = day;
}

/** A kept choice, as read back: one of the three, else none. */
export const cleanWeekStart = (value: unknown): WeekStart | null => (value === 0 || value === 1 || value === 6 ? value : null);

/** How many days `date` is into its week: 0 on the week's first day. */
export const daysIntoWeek = (date: Date, start: WeekStart = first): number => (date.getDay() - start + 7) % 7;

/** The first day of the week `date` falls in, at local midnight. */
export function weekStartOf(date: Date, start: WeekStart = first): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysIntoWeek(date, start));
}

const INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The weekdays' initials in week order: "M T W T F S S" from Monday, "S M T W T F S" from Sunday. */
export const weekdayInitials = (start: WeekStart = first): string[] => Array.from({ length: 7 }, (_, at) => INITIALS[(start + at) % 7]!);

/** The weekdays' names in week order, for screen readers. */
export const weekdayNames = (start: WeekStart = first): string[] => Array.from({ length: 7 }, (_, at) => NAMES[(start + at) % 7]!);
