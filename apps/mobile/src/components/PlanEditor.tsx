/**
 * A plan of your own, exercise by exercise: a workout (app/workout-edit.tsx)
 * or a day of a split (app/split-edit.tsx). Each exercise has its sets (a
 * stepper), reps ("8", "8–10", "30 s") and rest; its ⋯ menu reorders the
 * list, makes a superset, puts another exercise in its place or takes it
 * out, as in a workout. The picker at the foot adds more, GymGO's and your
 * own (lib/planEdit.ts keeps it tidy).
 */

import { PLAN_ITEM_NOTE, PLAN_WEIGHT_MAX, cleanReps } from '@gymgo/domain';
import { useApp } from '@/lib/app-state';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { focusKeyWhenDrawn } from '@/lib/focusNext';
import { haptic } from '@/lib/haptics';
import { PLAN_RESTS, planItemFor, removeItem, replacePlanItem, repsSpan, topOf, withSets, type PlanItem } from '@/lib/planEdit';
import { addAsGroup, groupName, groupOf, leaveGroup, supersetCandidates, supersetWith, tidyGroups } from '@/lib/supersets';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { fromKg, parseWeight, restLabel, toKg, unitFor } from '@/lib/training';
import { addsWeight, exerciseById, exerciseName, holdsWeight, isAssisted, setMeasure } from '@/lib/workout';
import { AddExercise, ExercisePicker } from './AddExercise';
import { ChoiceSheet, askActionsNatively, type SheetAction } from './ChoiceSheet';
import { ExerciseTile } from './ExerciseGlyph';
import { Icon, type IconName } from './Icon';
import { Pressable } from './motion';
import { PairSheet } from './PairSheet';
import { ReorderSheet } from './ReorderSheet';
import { Chip, Input, Txt, LiveLine, useAnnouncer } from './ui';

const restWords = (seconds: number) => (seconds === 0 ? 'No rest' : `${restLabel(seconds)} rest`);

type PlanAction = 'reorder' | 'superset' | 'unlink' | 'replace' | 'remove';

/** What an exercise's ⋯ menu offers in the builder: only what can be done to it now. */
function planActions(items: readonly PlanItem[], index: number): Array<SheetAction<PlanAction>> {
  const group = groupOf(items, index);
  return [
    ...(items.length > 1 ? [{ key: 'reorder' as const, label: 'Reorder exercises' }] : []),
    ...(supersetCandidates(items, index).length > 0 ? [{ key: 'superset' as const, label: group ? `Add another to ${groupName(group)}` : 'Superset with…' }] : []),
    ...(group ? [{ key: 'unlink' as const, label: `Take out of ${groupName(group)}` }] : []),
    { key: 'replace' as const, label: 'Replace exercise' },
    { key: 'remove' as const, label: 'Remove exercise', destructive: true },
  ];
}

/** Under each name in Reorder exercises. */
const planDetail = (item: PlanItem) => (exerciseById(item.exerciseId)?.cardio ? 'Finisher' : `${item.sets} × ${item.reps}`);

export function PlanEditor({ items, onChange, where }: { items: PlanItem[]; onChange: (items: PlanItem[]) => void; where: string }) {
  // The exercise whose rest is being picked.
  const [resting, setResting] = useState<number | null>(null);
  // The exercise whose note is being added (one with a note always shows its box).
  const [noting, setNoting] = useState<string | null>(null);
  // A weight as it's typed, by exercise, until you leave the box: kept in kilograms, shown in your unit.
  const [weightText, setWeightText] = useState<Record<string, string>>({});
  const { prefs } = useApp();
  const unit = unitFor(prefs.country);
  // An exercise's menu, and what it opened: Superset with…, Replace's picker, Reorder exercises.
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [pairing, setPairing] = useState<number | null>(null);
  const [replacing, setReplacing] = useState<number | null>(null);
  const [reordering, setReordering] = useState<string | null>(null);
  // What Replace exercise put in, for focus to find its menu once the picker closes.
  const replacedWith = useRef<string | null>(null);
  const change = (next: PlanItem[]) => {
    setResting(null);
    onChange(next);
  };
  // Each change said to a screen reader: focus goes back to a menu button, so the change isn't seen.
  const { say, region } = useAnnouncer();
  const at = (index: number, patch: Partial<PlanItem>) => onChange(items.map((item, other) => (other === index ? { ...item, ...patch } : item)));
  // Set by set: each set's reps and weight. The first change fills both from the one target and weight; the reps
  // then follow as their span, and the weight as the heaviest, for anything that reads one.
  const setTarget = (index: number, set: number, target: string) =>
    onChange(
      items.map((item, other) => {
        if (other !== index) return item;
        const setReps = (item.setReps ?? Array.from({ length: item.sets }, () => item.reps)).map((each, place) => (place === set ? target : each));
        return { ...item, setReps, reps: repsSpan(setReps) ?? item.reps };
      }),
    );
  const setWeightAt = (index: number, set: number, kg: number | null) =>
    onChange(
      items.map((item, other) => {
        if (other !== index) return item;
        const setWeights = (item.setWeights ?? Array.from({ length: item.sets }, () => item.weight ?? null)).map((each, place) => (place === set ? kg : each));
        const { weight: _weight, ...rest } = item;
        const top = topOf(setWeights);
        return { ...rest, setWeights, ...(top !== undefined ? { weight: top } : {}) };
      }),
    );

  const act = (index: number, action: PlanAction) => {
    const item = items[index];
    if (!item) return;
    const name = exerciseName(item.exerciseId);
    if (action === 'reorder') return setReordering(item.exerciseId);
    if (action === 'superset') return setPairing(index);
    if (action === 'replace') return setReplacing(index);
    haptic.select();
    if (action === 'unlink') {
      const group = groupOf(items, index);
      change(leaveGroup(items, index));
      focusKeyWhenDrawn(`plan-menu-${item.exerciseId}`);
      return say(`${name} taken out of ${group ? groupName(group) : 'its group'}`);
    }
    // Focus goes on to the next exercise's menu (the one before, when it was the last).
    const next = items[index + 1] ?? items[index - 1];
    change(removeItem(items, index));
    if (next) focusKeyWhenDrawn(`plan-menu-${next.exerciseId}`);
    say(`${name} removed from ${where}`);
  };
  const openMenu = (index: number) => {
    const item = items[index];
    if (!item) return;
    haptic.select();
    // iPhone: Apple's own action sheet. Elsewhere GymGO's (below).
    if (!askActionsNatively(exerciseName(item.exerciseId), planActions(items, index), (action) => act(index, action))) setMenuFor(index);
  };
  // The one picked comes to sit beside the one whose menu it was.
  const pairWith = (index: number, other: number) => {
    const item = items[index];
    const partner = items[other];
    if (!item || !partner) return;
    haptic.select();
    const joined = supersetWith(items, index, other);
    change(joined);
    const group = groupOf(joined, other < index ? index - 1 : index);
    focusKeyWhenDrawn(`plan-menu-${partner.exerciseId}`);
    say(`${exerciseName(partner.exerciseId)} moved beside ${exerciseName(item.exerciseId)}${group ? `, ${groupName(group)}` : ''}`);
  };

  return (
    <View style={styles.list}>
      {region}
      {items.length === 0 && (
        <Txt variant="subhead" color={color.labelSecondary} style={styles.empty}>
          {`No exercises in ${where} yet. Add the first below.`}
        </Txt>
      )}
      {items.map((item, index) => {
        const name = exerciseName(item.exerciseId);
        const exercise = exerciseById(item.exerciseId);
        const group = groupOf(items, index);
        const repsOk = cleanReps(item.reps) !== null && (item.setReps ?? []).every((target) => cleanReps(target) !== null);
        const finisher = exercise?.cardio === true;
        // A weight: for sets counted in reps (not a move done with help), and holds that take one (a weighted plank).
        const weighable = !finisher && ((setMeasure(item.exerciseId) === 'reps' && !isAssisted(item.exerciseId)) || holdsWeight(item.exerciseId));
        const shownWeight = weightText[item.exerciseId] ?? (item.weight ? String(Number(fromKg(item.weight, unit).toFixed(1))) : '');
        // Set by set: a target (and a weight) for each set, once either differs.
        const perSet = !finisher && (item.setReps !== undefined || item.setWeights !== undefined);
        const timedReps = setMeasure(item.exerciseId, item.reps) !== 'reps';
        if (replacing === index) {
          return (
            <ExercisePicker
              key={item.exerciseId}
              inWorkout={items.map((each) => each.exerciseId)}
              replacing={item.exerciseId}
              onPick={(picked) => {
                replacedWith.current = picked.id;
                change(tidyGroups(items.map((each, other) => (other === index ? replacePlanItem(each, picked) : each))));
                say(`${name} replaced with ${picked.name}`);
              }}
              onClose={() => {
                // Kept or replaced, focus goes back to this exercise's menu, where Replace was chosen.
                setReplacing(null);
                focusKeyWhenDrawn(`plan-menu-${replacedWith.current ?? item.exerciseId}`);
                replacedWith.current = null;
              }}
            />
          );
        }
        return (
          <View key={item.exerciseId} style={styles.card}>
            {/* A superset's exercises share a bar down their left, as in a workout. */}
            {group && <View style={styles.rail} />}
            <View style={styles.head}>
              <ExerciseTile exerciseId={item.exerciseId} size={44} />
              <View style={styles.flex}>
                <Txt variant="label" color={color.brand} numberOfLines={1}>
                  {`Exercise ${index + 1}${group ? ` · ${groupName(group)}` : ''}`}
                </Txt>
                <Txt variant="headline" numberOfLines={2}>
                  {name}
                </Txt>
              </View>
              <Pressable
                onPress={() => openMenu(index)}
                accessibilityRole="button"
                accessibilityLabel={`More for ${name}`}
                {...({ dataSet: { focusKey: `plan-menu-${item.exerciseId}` } } as object)}
                hitSlop={6}
                style={({ pressed }) => [styles.more, pressed && { backgroundColor: color.fill }]}
              >
                <Icon name="more" size={20} color={color.labelSecondary} />
              </Pressable>
            </View>

            {finisher ? (
              <Txt variant="footnote" color={color.labelSecondary}>
                {`Once, as its cue says: ${exercise?.cue ?? ''}`}
              </Txt>
            ) : (
              <View style={styles.dose}>
                <View style={styles.stepper} accessibilityLabel={`${name}: ${item.sets} sets`} role="group">
                  <SmallButton
                    icon="minus"
                    label={`One set fewer of ${name}`}
                    disabled={item.sets <= 1}
                    onPress={() => onChange(items.map((each, other) => (other === index ? withSets(each, each.sets - 1) : each)))}
                  />
                  <Txt variant="headline" style={styles.sets}>
                    {item.sets}
                  </Txt>
                  <SmallButton
                    icon="plus"
                    label={`One set more of ${name}`}
                    disabled={item.sets >= 10}
                    onPress={() => onChange(items.map((each, other) => (other === index ? withSets(each, each.sets + 1) : each)))}
                  />
                  {!perSet && (
                    <Txt variant="subhead" color={color.labelTertiary}>
                      ×
                    </Txt>
                  )}
                </View>
                {!perSet && (
                  <Input
                    value={item.reps}
                    onChangeText={(reps) => at(index, { reps })}
                    onBlur={() => {
                      const tidy = cleanReps(item.reps);
                      if (tidy && tidy !== item.reps) at(index, { reps: tidy });
                    }}
                    placeholder="8–10"
                    autoCorrect={false}
                    autoCapitalize="none"
                    maxLength={12}
                    style={[styles.reps, !repsOk && styles.repsBad]}
                    accessibilityLabel={`${name}: reps, as a number (8), a range (8–10) or a time (30 s)${repsOk ? '' : '. Not one of those yet'}`}
                  />
                )}
                <Pressable
                  onPress={() => {
                    haptic.select();
                    setResting(resting === index ? null : index);
                  }}
                  accessibilityRole="button"
                  aria-expanded={resting === index}
                  accessibilityLabel={`${name}: ${restWords(item.restSeconds)} after each set. Change it`}
                  style={({ pressed }) => [styles.rest, resting === index && styles.restOpen, pressed && { opacity: 0.6 }]}
                >
                  <Icon name="timer" size={14} color={color.brandOnTint} />
                  <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
                    {item.restSeconds === 0 ? 'No rest' : restLabel(item.restSeconds)}
                  </Txt>
                </Pressable>
              </View>
            )}
            {weighable && !perSet && (
              <View style={styles.weightRow}>
                <Txt variant="footnote" color={color.labelSecondary} style={styles.weightLabel}>
                  Weight
                </Txt>
                <Input
                  value={shownWeight}
                  onChangeText={(typed) => {
                    setWeightText((now) => ({ ...now, [item.exerciseId]: typed }));
                    const value = parseWeight(typed.replace(',', '.'));
                    if (typed.trim() === '') at(index, { weight: undefined });
                    else if (typeof value === 'number' && value > 0 && toKg(value, unit) <= PLAN_WEIGHT_MAX)
                      at(index, { weight: Math.round(toKg(value, unit) * 100) / 100 });
                  }}
                  onBlur={() =>
                    setWeightText((now) => {
                      const { [item.exerciseId]: _left, ...rest } = now;
                      return rest;
                    })
                  }
                  placeholder="Any"
                  placeholderTextColor={color.labelTertiary}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  maxLength={7}
                  style={styles.weight}
                  accessibilityLabel={`${name}: weight to lift, in ${unit}${addsWeight(item.exerciseId) ? ', added to your body weight' : ''}. Leave it blank for none`}
                />
                <Txt variant="footnote" color={color.labelSecondary}>
                  {addsWeight(item.exerciseId) ? `${unit} added` : unit}
                </Txt>
              </View>
            )}
            {/* Set by set (a pyramid: 12, 10, 8 at 60, 70, 80): a row for each set, as in a workout. */}
            {perSet && (
              <View style={styles.perSet} role="group" accessibilityLabel={`${name}: each set`}>
                <View style={styles.perSetRow}>
                  <Txt variant="caption" color={color.labelSecondary} style={styles.perSetNumber}>
                    SET
                  </Txt>
                  {weighable && (
                    <Txt variant="caption" color={color.labelSecondary} style={styles.perSetHead}>
                      {(addsWeight(item.exerciseId) ? `+${unit}` : unit).toUpperCase()}
                    </Txt>
                  )}
                  {weighable && <View style={styles.perSetTimes} />}
                  <Txt variant="caption" color={color.labelSecondary} style={styles.perSetHead}>
                    {timedReps ? 'TIME' : 'REPS'}
                  </Txt>
                </View>
                {Array.from({ length: item.sets }, (_, set) => {
                  const target = item.setReps?.[set] ?? item.reps;
                  const targetOk = cleanReps(target) !== null;
                  const key = `${item.exerciseId}:${set}`;
                  const kg = item.setWeights ? item.setWeights[set] : item.weight;
                  const shown = weightText[key] ?? (kg ? String(Number(fromKg(kg, unit).toFixed(1))) : '');
                  return (
                    <View key={set} style={styles.perSetRow}>
                      <Txt variant="subhead" color={color.labelSecondary} style={[styles.perSetNumber, face('semibold')]}>
                        {String(set + 1)}
                      </Txt>
                      {weighable && (
                        <Input
                          value={shown}
                          onChangeText={(typed) => {
                            setWeightText((now) => ({ ...now, [key]: typed }));
                            const value = parseWeight(typed.replace(',', '.'));
                            if (typed.trim() === '') setWeightAt(index, set, null);
                            else if (typeof value === 'number' && value > 0 && toKg(value, unit) <= PLAN_WEIGHT_MAX)
                              setWeightAt(index, set, Math.round(toKg(value, unit) * 100) / 100);
                          }}
                          onBlur={() =>
                            setWeightText((now) => {
                              const { [key]: _left, ...rest } = now;
                              return rest;
                            })
                          }
                          placeholder="Any"
                          placeholderTextColor={color.labelTertiary}
                          keyboardType="decimal-pad"
                          inputMode="decimal"
                          maxLength={7}
                          style={styles.perSetInput}
                          accessibilityLabel={`${name}, set ${set + 1}: weight in ${unit}${addsWeight(item.exerciseId) ? ' added' : ''}. Leave it blank for none`}
                        />
                      )}
                      {weighable && (
                        <Txt variant="subhead" color={color.labelTertiary} style={styles.perSetTimes}>
                          ×
                        </Txt>
                      )}
                      <Input
                        value={target}
                        onChangeText={(typed) => setTarget(index, set, typed)}
                        onBlur={() => {
                          const tidy = cleanReps(target);
                          if (tidy && tidy !== target) setTarget(index, set, tidy);
                        }}
                        autoCorrect={false}
                        autoCapitalize="none"
                        maxLength={12}
                        style={[styles.perSetInput, !targetOk && styles.repsBad]}
                        accessibilityLabel={`${name}, set ${set + 1}: reps${targetOk ? '' : '. Not a number, range or time yet'}`}
                      />
                    </View>
                  );
                })}
                <Pressable
                  onPress={() => {
                    haptic.select();
                    at(index, { setReps: undefined, setWeights: undefined });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Use one target for every set of ${name}`}
                  hitSlop={6}
                  style={({ pressed }) => [styles.addNote, pressed && { opacity: 0.6 }]}
                >
                  <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
                    Use one target
                  </Txt>
                </Pressable>
              </View>
            )}
            {/* A note on it in this plan ("seat on 4"), shown when you train it. */}
            {item.note !== undefined || noting === item.exerciseId ? (
              <Input
                value={item.note ?? ''}
                onChangeText={(note) => at(index, { note })}
                onBlur={() => {
                  const tidy = (item.note ?? '').replace(/\s+/g, ' ').trim();
                  if (noting === item.exerciseId) setNoting(null);
                  if (tidy !== (item.note ?? '')) at(index, tidy ? { note: tidy } : { note: undefined });
                }}
                autoFocus={noting === item.exerciseId && item.note === undefined}
                placeholder="Seat height, grip, tempo…"
                maxLength={PLAN_ITEM_NOTE}
                style={styles.note}
                accessibilityLabel={`Note on ${name} in this workout`}
              />
            ) : (
              <View style={styles.actions}>
                <Pressable
                  onPress={() => {
                    haptic.select();
                    setNoting(item.exerciseId);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Add a note on ${name}`}
                  hitSlop={6}
                  style={({ pressed }) => [styles.addNote, pressed && { opacity: 0.6 }]}
                >
                  <Icon name="note" size={14} color={color.brandOnTint} />
                  <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
                    Add note
                  </Txt>
                </Pressable>
                {!perSet && !finisher && item.sets > 1 && (
                  <TargetEachSet name={name} onPress={() => at(index, { setReps: Array.from({ length: item.sets }, () => item.reps) })} />
                )}
              </View>
            )}
            {/* With a note shown, Target each set still has its place under it. */}
            {(item.note !== undefined || noting === item.exerciseId) && !perSet && !finisher && item.sets > 1 && (
              <TargetEachSet name={name} onPress={() => at(index, { setReps: Array.from({ length: item.sets }, () => item.reps) })} />
            )}
            <LiveLine>
              {!repsOk && !finisher && (
                <Txt variant="caption" color={color.dangerInk}>
                  Reps as a number (8), a range (8–10) or a time (30 s).
                </Txt>
              )}
            </LiveLine>
            {resting === index && (
              <View style={styles.restChips} role="radiogroup" accessibilityLabel={`Rest after each set of ${name}`}>
                {PLAN_RESTS.map((seconds) => (
                  <Chip
                    key={seconds}
                    radio
                    label={seconds === 0 ? 'None' : restLabel(seconds)}
                    selected={item.restSeconds === seconds}
                    accessibilityLabel={restWords(seconds)}
                    onPress={() => {
                      at(index, { restSeconds: seconds });
                      setResting(null);
                    }}
                  />
                ))}
              </View>
            )}
          </View>
        );
      })}
      <AddExercise
        inWorkout={items.map((item) => item.exerciseId)}
        canGroup
        onAdd={(exercises, asGroup) => change(asGroup ? addAsGroup(items, exercises.map(planItemFor)) : [...items, ...exercises.map(planItemFor)])}
      />
      {menuFor !== null && items[menuFor] && (
        <ChoiceSheet
          title={exerciseName(items[menuFor]!.exerciseId)}
          actions={planActions(items, menuFor)}
          onAction={(action) => act(menuFor, action)}
          onClose={() => setMenuFor(null)}
        />
      )}
      {pairing !== null && items[pairing] && <PairSheet items={items} index={pairing} onPick={(other) => pairWith(pairing, other)} onClose={() => setPairing(null)} />}
      {reordering !== null && (
        <ReorderSheet
          items={items}
          detail={planDetail}
          onDone={(ordered) => {
            change(ordered);
            say('Exercises reordered');
          }}
          onClose={() => {
            focusKeyWhenDrawn(`plan-menu-${reordering}`);
            setReordering(null);
          }}
        />
      )}
    </View>
  );
}

function SmallButton({ icon, label, onPress, disabled = false }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        haptic.select();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [styles.small, disabled && styles.smallOff, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={14} color={disabled ? color.labelTertiary : color.brand} />
    </Pressable>
  );
}

/** Turns on a target for each set. */
function TargetEachSet({ name, onPress }: { name: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`Set a target for each set of ${name}`}
      hitSlop={6}
      style={({ pressed }) => [styles.addNote, pressed && { opacity: 0.6 }]}
    >
      <Icon name="list" size={14} color={color.brandOnTint} />
      <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
        Target each set
      </Txt>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    list: { gap: space[3] },
    note: { minHeight: 40, paddingHorizontal: space[3], borderRadius: radius.md, backgroundColor: color.fill, color: color.label, fontSize: 15 },
    addNote: { flexDirection: 'row', alignItems: 'center', gap: space[1], alignSelf: 'flex-start' },
    actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[4] },
    perSet: { gap: space[2] },
    perSetRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    perSetNumber: { width: 32, textAlign: 'center' },
    perSetHead: { flex: 1, maxWidth: 96, textAlign: 'center' },
    perSetTimes: { width: 12, textAlign: 'center' },
    perSetInput: {
      flex: 1,
      maxWidth: 96,
      minWidth: 0,
      height: 40,
      borderRadius: radius.sm,
      backgroundColor: color.fill,
      textAlign: 'center',
      fontSize: 16,
      color: color.label,
      ...face('semibold'),
    },
    empty: { textAlign: 'center', paddingVertical: space[2] },
    card: { gap: space[3], padding: space[4], borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    // Inset from the card's rounded corners, as a workout's cards have it.
    rail: { position: 'absolute', left: 6, top: radius.xl, bottom: radius.xl, width: 3, borderRadius: 2, backgroundColor: color.brand },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    flex: { flex: 1, minWidth: 0 },
    more: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    small: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
    smallOff: { opacity: 0.5 },
    dose: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] },
    weightRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    weightLabel: { minWidth: 52 },
    weight: { width: 84, height: 40, borderRadius: radius.sm, backgroundColor: color.fill, textAlign: 'center', fontSize: 16, color: color.label, ...face('semibold') },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    sets: { minWidth: 22, textAlign: 'center' },
    reps: { width: 84, height: 40, borderRadius: radius.sm, backgroundColor: color.fill, textAlign: 'center', fontSize: 16, color: color.label, ...face('semibold') },
    repsBad: { borderWidth: 2, borderColor: color.dangerInk },
    rest: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space[3], height: 40, borderRadius: radius.pill, backgroundColor: color.brandTint },
    restOpen: { borderWidth: 2, borderColor: color.brand },
    restChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  }),
);
