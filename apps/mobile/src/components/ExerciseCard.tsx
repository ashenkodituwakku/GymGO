/**
 * One exercise in a workout: its icon, what to do and how much, and whether
 * the gym is known to have the kit for it. Used by the builder and by saved
 * workouts. In the builder it has a Swap button for another move for the
 * same muscle.
 */

import type { GroupInfo } from '@/lib/supersets';
import { GroupControls, groupTag } from './GroupControls';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { KIT_LABEL, muscleLabel, type Exercise, type Kit } from '@/lib/workout';
import { restLabel } from '@/lib/training';
import { repsMeasure } from '@/lib/workoutStats';
import { HowToTile } from './HowToTile';
import { PIcon } from './PIcon';
import { Txt } from './ui';

export function ExerciseCard({
  index,
  exercise,
  sets,
  reps,
  restSeconds,
  uses,
  confirmed,
  forGym,
  swapTo,
  onSwap,
  group = null,
  nextName = null,
  onLink,
  onUnlink,
  note,
  weight,
  perSet,
}: {
  index: number;
  exercise: Exercise;
  sets: number;
  reps: string;
  restSeconds: number;
  uses: Kit[];
  confirmed: boolean;
  /** Built for a particular gym, so kit is marked confirmed or not. */
  forGym: boolean;
  /** What Swap would put here instead; no button without one. */
  swapTo?: string | null;
  onSwap?: () => void;
  /** Its superset or circuit (lib/supersets.ts), and the next exercise when it could join it. */
  group?: GroupInfo | null;
  nextName?: string | null;
  onLink?: () => void;
  onUnlink?: () => void;
  /** Your note on it in this plan. */
  note?: string;
  /** The weight the plan sets for it, as written ("60 kg"). */
  weight?: string;
  /** Set by set (a pyramid), each set's target and weight as written: listed under the sets and rest. */
  perSet?: ReadonlyArray<{ reps: string; weight?: string }>;
}) {
  const muscles = exercise.primary.map(muscleLabel).join(' · ');
  return (
    <View style={styles.exercise}>
      <View style={styles.top}>
        {/* A few reps as the plan opens, then still: a long plan's every icon
            looping on and on, off screen too, kept a phone busy for nothing.
            In a workout, the exercise you're on keeps moving (train.tsx). */}
        <HowToTile exerciseId={exercise.id} size={58} moving delay={(index % 4) * 450} reps={PLAN_REPS} onPage={() => router.push({ pathname: '/progress/[exercise]', params: { exercise: exercise.id } })} />
        <View style={styles.flex}>
          <Txt variant="label" color={color.brand} numberOfLines={1}>
            {`${group ? `${groupTag(group)} · ` : ''}${exercise.cardio ? 'Finisher' : muscles}`}
          </Txt>
          <View style={styles.titleRow}>
            <Txt variant="headline" style={styles.flex} numberOfLines={2}>
              {exercise.name}
            </Txt>
            {onSwap && swapTo && <SwapButton name={exercise.name} swapTo={swapTo} onSwap={onSwap} />}
          </View>
        </View>
      </View>
      {exercise.cardio ? (
        <Txt variant="subhead" color={color.label} style={[styles.finisher, face('medium')]}>
          {exercise.cue}
        </Txt>
      ) : (
        <>
          <Specs sets={sets} reps={reps} restSeconds={restSeconds} weight={perSet ? undefined : weight} bySet={!!perSet} />
          {perSet && <PerSet rows={perSet} />}
          <Txt variant="footnote" color={color.labelSecondary}>
            {exercise.cue}
          </Txt>
        </>
      )}
      {note ? (
        <View style={styles.note}>
          <Icon name="note" size={14} color={color.brandOnTint} />
          <Txt variant="footnote" color={color.label} style={styles.flex}>
            {note}
          </Txt>
        </View>
      ) : null}
      <KitUsed uses={uses} confirmed={confirmed} forGym={forGym} />
      {onLink && onUnlink && <GroupControls name={exercise.name} group={group} nextName={nextName} onLink={onLink} onUnlink={onUnlink} />}
    </View>
  );
}

/** How many reps a plan's icons show before they rest. */
const PLAN_REPS = 3;

/** Each set's weight and target, one to a row, for a plan set by set. */
function PerSet({ rows }: { rows: ReadonlyArray<{ reps: string; weight?: string }> }) {
  return (
    <View style={styles.perSet}>
      {rows.map((row, at) => {
        const measure = repsMeasure(row.reps);
        return (
          <View key={at} style={styles.perSetRow} accessible accessibilityLabel={`Set ${at + 1}: ${row.weight ? `${row.weight}, ` : ''}${measure.spoken}`}>
            <Txt variant="footnote" color={color.labelSecondary}>
              {`Set ${at + 1}`}
            </Txt>
            <Txt variant="subhead" style={[styles.specValue, face('semibold')]}>
              {row.weight ? `${row.weight} × ${row.reps}` : `${row.reps}${measure.label === 'reps' ? ' reps' : ''}`}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

/** Sets, reps and rest side by side, the numbers large; with `bySet`, sets and rest, each set listed under them. */
export function Specs({ sets, reps, restSeconds, weight, bySet = false }: { sets: number; reps: string; restSeconds: number; weight?: string; bySet?: boolean }) {
  // A hold's or a carry's second number is a time or a distance, not reps.
  const measure = repsMeasure(reps);
  const cells = [
    { value: String(sets), label: sets === 1 ? 'set' : 'sets' },
    ...(bySet ? [] : [{ value: reps, label: measure.label }]),
    ...(weight ? [{ value: weight, label: 'weight' }] : []),
    { value: restSeconds ? restLabel(restSeconds) : 'None', label: 'rest' },
  ];
  return (
    <View style={styles.specs} accessible accessibilityLabel={`${sets} ${cells[0]!.label} of ${measure.spoken}${weight ? ` at ${weight}` : ''}${restSeconds ? `, ${restSeconds} seconds rest` : ''}`}>
      {cells.map((cell, at) => (
        <View key={cell.label} style={[styles.spec, at > 0 && styles.specLine]}>
          <Txt variant="headline" style={styles.specValue} numberOfLines={1}>
            {cell.value}
          </Txt>
          <Txt variant="caption" color={color.labelSecondary}>
            {cell.label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** Swap: another move for the same muscle (the machine's taken, or not there). */
export function SwapButton({ name, swapTo, onSwap }: { name: string; swapTo: string; onSwap: () => void }) {
  return (
    <Pressable
      onPress={onSwap}
      accessibilityRole="button"
      accessibilityLabel={`Swap ${name} for ${swapTo}`}
      hitSlop={8}
      style={({ pressed }) => [styles.swap, pressed && { opacity: 0.6 }]}
    >
      <Icon name="shuffle" size={14} color={color.brandOnTint} />
      <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
        Swap
      </Txt>
    </Pressable>
  );
}

function KitUsed({ uses, confirmed, forGym }: { uses: Kit[]; confirmed: boolean; forGym: boolean }) {
  const names = uses.map((kit) => KIT_LABEL[kit] ?? kit).join(' + ');
  if (uses.length === 0) {
    return (
      <View style={styles.kit}>
        <Icon name="good" size={13} color={color.goodInk} />
        <Txt variant="caption" color={color.goodInk}>
          Body weight
        </Txt>
      </View>
    );
  }
  if (!forGym) {
    return (
      <View style={styles.kit}>
        <PIcon name="barbell" size={15} color={color.labelSecondary} accent={color.brand} />
        <Txt variant="caption" color={color.labelSecondary}>
          {names}
        </Txt>
      </View>
    );
  }
  // A tick for kit the gym is known to have; the words say it for a screen reader.
  return (
    <View style={styles.kit} accessible accessibilityLabel={confirmed ? `${names}, confirmed at this gym` : `${names}, not confirmed here`}>
      <Icon name={confirmed ? 'good' : 'maybe'} size={13} color={confirmed ? color.goodInk : color.maybeInk} />
      <Txt variant="caption" color={confirmed ? color.goodInk : color.maybeInk} style={styles.kitWords}>
        {confirmed ? names : `${names} (not confirmed here)`}
      </Txt>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], padding: space[2], paddingHorizontal: space[3], borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.brandTint },
  exercise: {
    gap: space[3],
    padding: space[4],
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    backgroundColor: color.plate,
    ...shadow.plate,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], marginTop: 2 },
  // 32 points tall, over Apple's 28-point smallest, beside Rest on the workout screen.
  swap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: space[2] + 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: color.brandTint,
  },
  specs: { flexDirection: 'row', borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.fill, paddingVertical: space[2] },
  spec: { flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: space[1] },
  specLine: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: color.separator },
  specValue: { fontVariant: ['tabular-nums'] },
  perSet: { borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.fill, paddingVertical: space[1], paddingHorizontal: space[3] },
  perSetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space[1] },
  finisher: { paddingVertical: space[2], paddingHorizontal: space[3], borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.fill, overflow: 'hidden' },
  kit: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  kitWords: { flexShrink: 1 },
}));
