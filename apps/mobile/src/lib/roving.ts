import { Platform } from 'react-native';

/**
 * A grid of days that's one stop for the Tab key in a browser (Progress's
 * weeks, a calendar month): Tab goes in to one day and out again, and the
 * arrow keys move between its days in date order, Home and End to the
 * first and last (app/_layout.tsx). Without it every trained day was a Tab
 * stop of its own, 14 of them before the rest of Progress.
 */
export function rovingDays(): object {
  return Platform.OS === 'web' ? { dataSet: { roving: 'days' } } : {};
}
