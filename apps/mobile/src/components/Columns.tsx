/**
 * Two columns side by side on a computer's wide window, where one column down
 * the middle left most of the page empty: what you came for on the left, the
 * rest beside it. A phone, or a narrower window, keeps its one column, in its
 * own order (the screen says which with useTwoColumns).
 */

import { Children, type ReactNode } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSidebarInset } from './Sidebar';
import { space } from '@/lib/theme';

/** Room beside the sidebar for two columns, each still wide enough to read well. */
const ROOM = 980;
/** How wide a page of two columns goes. */
export const TWO_COLUMNS_WIDE = 1120;
/** On a page's content, last: as wide as its two columns go, when there's the room (null leaves it as it was). */
export const useWideContent = () => (useTwoColumns() ? styles.wide : null);

export function useTwoColumns(): boolean {
  const { width } = useWindowDimensions();
  return width - useSidebarInset() >= ROOM;
}

/**
 * `even`: both as wide as each other; otherwise the second is narrower. `stay` (web): the first holds still at the top
 * while the second scrolls past it, for a picture the second one picks (Your medals).
 */
export function Columns({ main, beside, gap, even = false, stay = false }: { main: ReactNode; beside: ReactNode; gap: number; even?: boolean; stay?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={[styles.main, !stay && { gap }, stay && styles.tall]}>{stay ? <View style={[STAY, { gap }]}>{main}</View> : main}</View>
      <View style={[even ? styles.main : styles.beside, { gap }]}>{beside}</View>
    </View>
  );
}

/** Two halves of a page: side by side where there's room, one after the other where there isn't. */
export function Halves(props: { first: ReactNode; second: ReactNode; gap: number; stay?: boolean }) {
  const two = useTwoColumns();
  return two ? <Columns even gap={props.gap} main={props.first} beside={props.second} stay={props.stay} /> : <>{props.first}{props.second}</>;
}

/** Cards in a row of two where there's room, read across; one under another where there isn't. */
export function Pairs({ children, gap }: { children: ReactNode; gap: number }) {
  const two = useTwoColumns();
  if (!two) return <>{children}</>;
  return (
    <View style={[styles.pairs, { marginHorizontal: -gap / 2, rowGap: gap }]}>
      {Children.map(children, (child) => (child ? <View style={[styles.pair, { paddingHorizontal: gap / 2 }]}>{child}</View> : null))}
    </View>
  );
}

const STAY = Platform.OS === 'web' ? ({ position: 'sticky', top: space[4] } as object) : null;

const styles = StyleSheet.create({
  wide: { maxWidth: TWO_COLUMNS_WIDE },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space[6] },
  main: { flex: 1, minWidth: 0 },
  tall: { alignSelf: 'stretch' },
  beside: { width: 336 },
  pairs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  pair: { width: '50%' },
});
