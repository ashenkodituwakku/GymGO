/**
 * Reorder exercises, from an exercise's ⋯ menu in a workout or the
 * builder (or My workouts, with `title`, `nameOf` and `tileOf`): every
 * exercise as a short row, to drag by its handle into a new
 * order while the others glide out of the way, as a phone's own lists are
 * edited. Done keeps the new order; Cancel, a tap outside, Escape or
 * Android's back leaves it as it was.
 *
 * Supersets and circuits keep their rail. Dragged away from its group, an
 * exercise leaves it; dropped between two of a group, it joins it
 * (lib/supersets.ts, dragTo).
 *
 * Without dragging: in a browser, each row's up and down buttons show once
 * keyboard focus is in it; a screen reader on a phone has Move up and Move
 * down on each row. Those move a superset as one, as a workout's moves
 * always have (lib/liveEdits.ts, moveExercise).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDialogName } from '@/lib/dialogName';
import { focusKeyWhenDrawn } from '@/lib/focusNext';
import { haptic } from '@/lib/haptics';
import { moveExercise } from '@/lib/liveEdits';
import { dragTo, groupName, groupOf, type GroupInfo, type Groupable } from '@/lib/supersets';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { exerciseName } from '@/lib/workout';
import { Backdrop } from './Backdrop';
import { ExerciseTile } from './ExerciseGlyph';
import { Icon } from './Icon';
import { ARRIVE, LEAVE, Pressable, useCalm } from './motion';
import { SHEET_SIDE } from './SheetBackground';
import { Txt, useAnnouncer } from './ui';

type Orderable = Groupable & { exerciseId: string };

/** A row: room for a name, a line under it, and a thumb on the handle. */
const ROW = 60;
/** How the others make room, and how a dropped row settles into its place. */
const MAKE_ROOM = { duration: 180 };
const SETTLE = { duration: 160 };
/** Above and below the list: the sheet's heading and hint, the screen's edges. */
const AROUND = 150;
/** Narrower than this, "Reorder exercises" won't fit between Cancel and Done. */
const NARROW = 360;

/** In a browser, the up and down buttons wait out of sight until keyboard focus is in their row. */
const KEYS = Platform.OS === 'web';
if (KEYS && typeof document !== 'undefined' && !document.getElementById('gymgo-reorder-steps')) {
  const sheet = document.createElement('style');
  sheet.id = 'gymgo-reorder-steps';
  sheet.textContent = '[data-reorder-row]:not(:has(:focus-visible)) [data-reorder-steps]{opacity:0 !important;pointer-events:none !important;}';
  document.head.appendChild(sheet);
}

const slotsOf = (items: readonly Orderable[]): Record<string, number> => Object.fromEntries(items.map((item, at) => [item.exerciseId, at]));

/** Every row's place once the held one has gone from `from` to `to`, the ones between moving up or down one. */
function shifted(slots: Record<string, number>, id: string, from: number, to: number): Record<string, number> {
  'worklet';
  const next: Record<string, number> = {};
  for (const key of Object.keys(slots)) {
    const at = slots[key]!;
    next[key] = key === id ? to : from < to && at > from && at <= to ? at - 1 : from > to && at >= to && at < from ? at + 1 : at;
  }
  return next;
}

/** What a move did to its group, for a screen reader. */
function groupWords(after: GroupInfo | null, before: GroupInfo | null): string {
  if (after) return `, in ${groupName(after)}`;
  return before ? `, out of ${groupName(before)}` : '';
}

export function ReorderSheet<T extends Orderable>({
  items,
  detail,
  onDone,
  onClose,
  title = 'Reorder exercises',
  nameOf = exerciseName,
  tileOf = (id: string) => id,
}: {
  items: readonly T[];
  /** The line under each name: its sets, say. */
  detail: (item: T) => string;
  onDone: (items: T[]) => void;
  onClose: () => void;
  /** For a list of something else (My workouts): its heading, each row's name, and the exercise drawn on its tile, by `exerciseId` (there, its id). */
  title?: string;
  nameOf?: (id: string) => string;
  tileOf?: (id: string) => string;
}) {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const calm = useCalm();
  const [list, setList] = useState<T[]>(() => [...items]);
  const listNow = useRef(list);
  listNow.current = list;
  // Each row's place, by exercise: the rows sit where these say, so a drop needs no redraw to land.
  const positions = useSharedValue<Record<string, number>>(slotsOf(items));
  const held = useSharedValue('');
  const [dragging, setDragging] = useState(false);
  const { say, region } = useAnnouncer();

  const shown = useSharedValue(0);
  const leaving = useRef(false);
  useEffect(() => {
    shown.value = calm ? 1 : withTiming(1, ARRIVE);
  }, [shown, calm]);
  /** Slides away, then hands over. */
  const leave = useCallback(
    (then: () => void) => {
      if (leaving.current) return;
      leaving.current = true;
      if (calm) return then();
      shown.value = withTiming(0, LEAVE, (finished) => {
        if (finished) runOnJS(then)();
      });
    },
    [shown, calm],
  );
  const cancel = () => leave(onClose);
  const done = () => {
    haptic.select();
    const changed = list.some((item, at) => item.exerciseId !== items[at]?.exerciseId || item.group !== items[at]?.group);
    leave(() => {
      if (changed) onDone(list);
      onClose();
    });
  };

  const grab = useCallback(() => setDragging(true), []);
  const drop = useCallback(
    (id: string, to: number) => {
      setDragging(false);
      const current = listNow.current;
      const from = current.findIndex((item) => item.exerciseId === id);
      if (from < 0 || from === to) return;
      const next = dragTo(current, from, to);
      setList(next);
      say(`${nameOf(id)} moved to ${to + 1} of ${next.length}${groupWords(groupOf(next, to), groupOf(current, from))}`);
    },
    [say, nameOf],
  );
  const step = useCallback(
    (id: string, way: 'up' | 'down') => {
      const current = listNow.current;
      const index = current.findIndex((item) => item.exerciseId === id);
      const moved = moveExercise(current, index, way);
      if (index < 0 || moved.at === index) return;
      haptic.select();
      setList(moved.items);
      positions.value = slotsOf(moved.items);
      const group = groupOf(moved.items, moved.at);
      say(`${moved.group && group ? `${groupName(group)}, with ${nameOf(id)},` : nameOf(id)} moved to ${moved.at + 1} of ${current.length}`);
      // At the top or the bottom, its button that way goes: focus moves to the other one.
      const edge = way === 'up' ? moved.at === 0 : moved.at === current.length - 1;
      focusKeyWhenDrawn(`reorder-${id}-${edge ? (way === 'up' ? 'down' : 'up') : way}`);
    },
    [say, positions, nameOf],
  );

  const dialogName = useDialogName(title);
  // Between Cancel and Done on the narrowest phones, one word.
  const heading = screen.width < NARROW ? 'Reorder' : title;
  const dim = useAnimatedStyle(() => ({ opacity: shown.value }));
  const rise = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value * 1.6), transform: [{ translateY: (1 - shown.value) * 48 }] }));
  // A long workout scrolls; a usual one fits, with nothing to scroll against the drag.
  const room = Math.max(ROW * 3, screen.height - insets.top - insets.bottom - AROUND);
  const rows = (
    <View style={{ height: list.length * ROW }}>
      {list.map((item, index) => (
        <ReorderRow
          key={item.exerciseId}
          id={item.exerciseId}
          name={nameOf(item.exerciseId)}
          tile={tileOf(item.exerciseId)}
          index={index}
          count={list.length}
          positions={positions}
          held={held}
          group={groupOf(list, index)}
          detail={detail(item)}
          onGrab={grab}
          onDrop={drop}
          onStep={step}
        />
      ))}
    </View>
  );

  return (
    <Modal visible transparent animationType="none" onRequestClose={cancel} statusBarTranslucent navigationBarTranslucent>
      {/* A modal is a window of its own on Android: the drag needs its own gesture root there. */}
      <GestureHandlerRootView style={styles.fill}>
        <View style={styles.root} ref={dialogName}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dim]}>
            <Backdrop style={StyleSheet.absoluteFill} onPress={cancel} />
          </Animated.View>
          <Animated.View style={[styles.column, { paddingBottom: insets.bottom + space[2] }, rise]} accessibilityViewIsModal>
            <View style={[styles.card, KEYS && ({ userSelect: 'none' } as object)]}>
              <View style={styles.head}>
                <Pressable onPress={cancel} accessibilityRole="button" hitSlop={6} style={({ pressed }) => [styles.headButton, pressed && styles.pressed]}>
                  <Txt variant="body" color={color.brandOnTint}>
                    Cancel
                  </Txt>
                </Pressable>
                <Txt variant="headline" accessibilityRole="header" numberOfLines={1} style={styles.title}>
                  {heading}
                </Txt>
                <Pressable onPress={done} accessibilityRole="button" hitSlop={6} style={({ pressed }) => [styles.headButton, styles.headEnd, pressed && styles.pressed]}>
                  <Txt variant="body" color={color.brandOnTint} style={face('semibold')}>
                    Done
                  </Txt>
                </Pressable>
              </View>
              <Txt variant="footnote" color={color.labelSecondary} style={styles.hint}>
                Drag the handles to change the order.
              </Txt>
              {list.length * ROW > room ? (
                <ScrollView scrollEnabled={!dragging} style={[styles.scroll, { maxHeight: room }]} showsVerticalScrollIndicator={false}>
                  {rows}
                </ScrollView>
              ) : (
                rows
              )}
              {region}
            </View>
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ReorderRow({
  id,
  name,
  tile,
  index,
  count,
  positions,
  held,
  group,
  detail,
  onGrab,
  onDrop,
  onStep,
}: {
  id: string;
  name: string;
  tile: string;
  index: number;
  count: number;
  positions: SharedValue<Record<string, number>>;
  held: SharedValue<string>;
  group: GroupInfo | null;
  detail: string;
  onGrab: () => void;
  onDrop: (id: string, to: number) => void;
  onStep: (id: string, way: 'up' | 'down') => void;
}) {
  const calm = useCalm();
  const y = useSharedValue(index * ROW);
  const start = useSharedValue(0);
  const lift = useSharedValue(0);
  // Making room, or moved from the keyboard: off to its new place.
  useAnimatedReaction(
    () => positions.value[id],
    (slot, before) => {
      if (slot === undefined || slot === before || held.value === id) return;
      y.value = calm ? slot * ROW : withTiming(slot * ROW, MAKE_ROOM);
    },
    [calm],
  );
  const pan = Gesture.Pan()
    .minDistance(0)
    .onStart(() => {
      held.value = id;
      start.value = y.value;
      lift.value = calm ? 1 : withTiming(1, { duration: 120 });
      runOnJS(onGrab)();
    })
    .onUpdate((event) => {
      if (held.value !== id) return;
      const top = Math.max(0, Math.min((count - 1) * ROW, start.value + event.translationY));
      y.value = top;
      const to = Math.round(top / ROW);
      const from = positions.value[id];
      if (from !== undefined && to !== from) {
        positions.value = shifted(positions.value, id, from, to);
        runOnJS(haptic.select)();
      }
    })
    .onFinalize(() => {
      if (held.value !== id) return;
      const slot = positions.value[id] ?? 0;
      y.value = calm ? slot * ROW : withTiming(slot * ROW, SETTLE);
      lift.value = calm ? 0 : withTiming(0, SETTLE);
      held.value = '';
      runOnJS(onDrop)(id, slot);
    });

  const place = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { scale: 1 + lift.value * 0.02 }],
    zIndex: held.value === id ? 2 : 1,
  }));
  const raised = useAnimatedStyle(() => ({ opacity: lift.value }));

  const label = `${name}, ${index + 1} of ${count}${group ? `, ${groupName(group)}` : ''}`;
  const named = KEYS
    ? ({ role: 'group', 'aria-label': label, dataSet: { reorderRow: '' } } as object)
    : {
        accessible: true,
        accessibilityLabel: label,
        accessibilityActions: [...(index > 0 ? [{ name: 'moveUp', label: 'Move up' }] : []), ...(index < count - 1 ? [{ name: 'moveDown', label: 'Move down' }] : [])],
        onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) => {
          if (event.nativeEvent.actionName === 'moveUp') onStep(id, 'up');
          else if (event.nativeEvent.actionName === 'moveDown') onStep(id, 'down');
        },
      };
  return (
    <Animated.View style={[styles.row, place]} {...named}>
      <Animated.View style={[styles.raised, raised, { pointerEvents: 'none' }]} />
      {group && <View style={[styles.rail, group.position === 1 && styles.railFirst, group.position === group.members.length && styles.railLast]} />}
      <ExerciseTile exerciseId={tile} size={36} />
      <View style={styles.flex}>
        <Txt variant="body" numberOfLines={1} style={face('semibold')}>
          {name}
        </Txt>
        <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
          {group ? (
            <Txt variant="footnote" color={color.brandOnTint}>
              {`${groupName(group)} · `}
            </Txt>
          ) : null}
          {detail}
        </Txt>
      </View>
      {KEYS && (
        <View style={styles.steps} {...({ dataSet: { reorderSteps: '' } } as object)}>
          {index > 0 && <StepButton id={id} name={name} way="up" onStep={onStep} />}
          {index < count - 1 && <StepButton id={id} name={name} way="down" onStep={onStep} />}
        </View>
      )}
      <GestureDetector gesture={pan}>
        <View style={[styles.handle, KEYS && ({ cursor: 'grab' } as object)]} {...(KEYS ? ({ 'aria-hidden': true, dataSet: { reorderHandle: '' } } as object) : { importantForAccessibility: 'no-hide-descendants' as const })}>
          <Icon name="menu" size={20} color={color.labelTertiary} />
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

function StepButton({ id, name, way, onStep }: { id: string; name: string; way: 'up' | 'down'; onStep: (id: string, way: 'up' | 'down') => void }) {
  return (
    <Pressable
      onPress={() => onStep(id, way)}
      accessibilityRole="button"
      accessibilityLabel={`Move ${name} ${way}`}
      {...({ dataSet: { focusKey: `reorder-${id}-${way}` } } as object)}
      style={({ pressed }) => [styles.step, pressed && { opacity: 0.6 }]}
    >
      <View style={{ transform: [{ rotate: way === 'up' ? '-90deg' : '90deg' }] }}>
        <Icon name="chevron" size={14} color={color.brandOnTint} />
      </View>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    fill: { flex: 1 },
    root: { flex: 1, justifyContent: 'flex-end' },
    dim: { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
    // As wide as the screen allows, less the sheets' side margin; a phone's width at most in a browser.
    column: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: SHEET_SIDE },
    card: { backgroundColor: color.card, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', paddingBottom: space[2] },
    head: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: space[2], paddingTop: space[1] },
    headButton: { minWidth: 76, minHeight: 44, justifyContent: 'center', paddingHorizontal: space[2], borderRadius: radius.md },
    headEnd: { alignItems: 'flex-end' },
    title: { flex: 1, textAlign: 'center' },
    hint: { textAlign: 'center', paddingHorizontal: space[4], paddingBottom: space[2] },
    scroll: { flexGrow: 0 },
    row: { position: 'absolute', top: 0, left: 0, right: 0, height: ROW, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingLeft: space[4], paddingRight: space[1] },
    // Under the held row: it lifts off the list.
    raised: { position: 'absolute', top: 3, bottom: 3, left: space[2], right: space[2], borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.float },
    // A superset's rows share a bar down their left, as its cards do in a workout.
    rail: { position: 'absolute', left: 6, top: 0, bottom: 0, width: 3, backgroundColor: color.brand },
    railFirst: { top: 14, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
    railLast: { bottom: 14, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
    flex: { flex: 1, minWidth: 0 },
    steps: { position: 'absolute', top: 0, bottom: 0, right: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: space[2], backgroundColor: color.card },
    step: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandTint },
    handle: { width: 44, height: ROW, alignItems: 'center', justifyContent: 'center' },
    pressed: { backgroundColor: color.fill },
  }),
);
