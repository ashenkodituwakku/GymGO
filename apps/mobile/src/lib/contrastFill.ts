import { Platform } from 'react-native';

/**
 * Something shown only by its fill (a trained day in Progress's weeks or
 * the calendar, a month's bar in the year in review), marked for Windows'
 * High Contrast themes. Those replace every fill with the page's colour, so
 * the days you trained vanished into the rest and the bars went altogether;
 * app/_layout.tsx draws a marked one in the system's highlight colour
 * (`on`), outlined in grey (`off`) or dashed (`future`). Nothing elsewhere.
 */
export function contrastFill(state: 'on' | 'off' | 'future'): object {
  return Platform.OS === 'web' ? { dataSet: { hcFill: state } } : {};
}
