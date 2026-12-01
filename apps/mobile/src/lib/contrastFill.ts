import { Platform } from 'react-native';

/**
 * A day shown only by its fill (a trained day in Progress's weeks or the
 * calendar), marked for Windows' High Contrast themes. Those replace every
 * fill with the page's colour, so the days you trained vanished into the
 * rest; app/_layout.tsx draws a marked day in the system's highlight colour
 * (`on`), outlined in grey (`off`) or dashed (`future`). Nothing elsewhere.
 */
export function contrastFill(state: 'on' | 'off' | 'future'): object {
  return Platform.OS === 'web' ? { dataSet: { hcFill: state } } : {};
}
