/**
 * Two columns side by side on a computer's wide window, where one column down
 * the middle left most of the page empty: what you came for on the left, the
 * rest beside it. A phone, or a narrower window, keeps its one column, in its
 * own order (the screen says which with useTwoColumns).
 */

import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSidebarInset } from './Sidebar';
import { space } from '@/lib/theme';

/** Room beside the sidebar for two columns, each still wide enough to read well. */
const ROOM = 980;
/** How wide a page of two columns goes. */
export const TWO_COLUMNS_WIDE = 1120;

export function useTwoColumns(): boolean {
  const { width } = useWindowDimensions();
  return width - useSidebarInset() >= ROOM;
}

/** `even`: both as wide as each other; otherwise the second is narrower. */
export function Columns({ main, beside, gap, even = false }: { main: ReactNode; beside: ReactNode; gap: number; even?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={[styles.main, { gap }]}>{main}</View>
      <View style={[even ? styles.main : styles.beside, { gap }]}>{beside}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space[6] },
  main: { flex: 1, minWidth: 0 },
  beside: { width: 336 },
});
