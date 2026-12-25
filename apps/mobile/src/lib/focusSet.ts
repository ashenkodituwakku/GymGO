/**
 * Focus mode (app/focus.tsx): the workout one set at a time. Which set is
 * next, what it stands for before you change anything (typed already, else
 * the saved workout's, else Pro's aim, else last time's: the order the
 * list's own boxes go by, app/train.tsx), and the workout with it done.
 *
 * No React here, so it's unit-tested in Node.
 */

import type { ActiveItem, ActiveSession } from './activeSession';
import { previousSet } from './previous';
import { programmeTarget } from './programmes';
import { groupName, groupOf, nextUp, restAfter } from './supersets';
import { HELP_STEP, INCREMENT, clockLabel, fromKg, lastTime, parseDistance, parseReps, parseTime, parseWeight, repRange, tidyDistance, tidyReps, tidyTime, tidyWeight, toKg, weightFor, workingIndex, type SetMeasure, type TrainingSession, type WeightUnit } from './training';
import { addsWeight, exerciseName, holdsWeight, isAssisted, setMeasure } from './workout';

/** What you're about to log: weight and reps, or seconds, or metres. Null weight is body weight. */
export interface FocusValues {
  weight: number | null;
  reps: number;
  seconds: number;
  metres: number;
}

export interface FocusSet {
  item: number;
  set: number;
  exerciseId: string;
  name: string;
  measure: SetMeasure;
  /** "Set 2 of 4", "Warm-up 1", "Drop set". */
  place: string;
  group: string | null;
  /** Whether a weight can be given, what it's called, and how much a press changes it. */
  weighs: 'Weight' | 'Added weight' | 'Help' | null;
  step: number;
  /** What it stands for until you change it. */
  values: FocusValues;
  /** The plan's reps or time, as written ("8–10"). */
  plan: string;
  /** The same set last time: "80 × 8". */
  last: string | null;
}

export interface FocusOptions {
  history: TrainingSession[];
  workoutId: string | null;
  isPro: boolean;
  easier: boolean;
}

const planLow = (reps: string) => {
  const match = /^(\d+)/.exec(reps.trim());
  return match ? Number(match[1]) : null;
};
const number = (text: string): number | null => {
  const value = parseWeight(text);
  return typeof value === 'number' ? value : null;
};

/** The set to do next: in `at` when that exercise has one left, else wherever the workout's up to. Null when it's all done. */
export function focusSet(session: Pick<ActiveSession, 'items' | 'unit'>, { history, workoutId, isPro, easier }: FocusOptions, at: number | null = null): FocusSet | null {
  const { items, unit } = session;
  const index = at !== null && items[at]?.sets.some((set) => !set.done) ? at : nextUp(items);
  const item = items[index];
  if (!item) return null;
  const set = item.sets.findIndex((each) => !each.done);
  const draft = item.sets[set]!;
  const measure = setMeasure(item.exerciseId, item.reps);
  const added = addsWeight(item.exerciseId);
  const assisted = isAssisted(item.exerciseId);
  const last = lastTime(history, item.exerciseId, workoutId);
  const before = previousSet(last, item.sets, set, unit, added, item.exerciseId);
  const place = workingIndex(item.sets, set);
  const warmUps = item.sets.filter((each) => each.kind === 'warmup').length;
  const bySet = item.setReps !== undefined || item.setWeights !== undefined;
  const target = isPro && measure === 'reps' && !bySet ? programmeTarget(last, item.reps, unit, easier) : null;

  const amount = (weight: number | null | undefined) => (weight ? Math.abs(weight) : null);
  const lastWeight = amount(last?.sets.find((each) => each.weight)?.weight);
  const own = place === null || assisted ? null : (item.setWeights?.[place] ?? null);
  const planned = own ?? (item.weight && !assisted ? item.weight : null);
  const guess =
    planned !== null
      ? Number(fromKg(planned, unit).toFixed(1))
      : assisted && target
        ? amount(target.weight)
        : (amount(target?.weight) ?? (lastWeight !== null && last ? Number(fromKg(toKg(lastWeight, last.unit), unit).toFixed(1)) : null));
  // A move done at body weight has none unless you say so, as in the list: only what you've typed for this set, or the one above it.
  const typed = number(tidyWeight(draft.weight, unit));
  const weight = typed ?? number(own ? String(guess) : weightFor(item.sets, set, added ? (planned !== null ? guess : null) : guess));

  const ownReps = place === null ? undefined : item.setReps?.[place];
  const reps = parseReps(tidyReps(draft.reps)) ?? (ownReps ? repRange(ownReps)?.low : undefined) ?? target?.reps ?? repRange(item.reps)?.low ?? (before?.reps ? Number(before.reps) : 10);
  const low = planLow(item.reps);
  return {
    item: index,
    set,
    exerciseId: item.exerciseId,
    name: exerciseName(item.exerciseId),
    measure,
    place: place === null ? `Warm-up ${item.sets.slice(0, set).filter((each) => each.kind === 'warmup').length + 1}${warmUps > 1 ? ` of ${warmUps}` : ''}` : `${draft.kind === 'drop' ? 'Drop set' : 'Set'} ${place + 1} of ${item.sets.length - warmUps}`,
    group: (() => {
      const group = groupOf(items, index);
      return group ? groupName(group) : null;
    })(),
    weighs: measure === 'time' ? (holdsWeight(item.exerciseId) ? 'Weight' : null) : assisted ? 'Help' : added ? 'Added weight' : 'Weight',
    step: assisted ? HELP_STEP[unit] : INCREMENT[unit],
    values: {
      weight: measure === 'time' ? (typed ?? number(weightFor(item.sets, set, null))) : weight,
      reps,
      seconds: (draft.time ? parseTime(tidyTime(draft.time)) : undefined) ?? (before?.time ? parseTime(before.time) : undefined) ?? low ?? 30,
      metres: (draft.distance ? parseDistance(tidyDistance(draft.distance)) : undefined) ?? (before?.distance ? parseDistance(before.distance) : undefined) ?? low ?? 20,
    },
    plan: ownReps ?? item.reps,
    last: before?.label ?? null,
  };
}

/** The workout with that set done as given, and the rest it starts (none with `rest` off). */
export function setDone<T extends Pick<ActiveSession, 'items' | 'restEndsAt' | 'restTotal'>>(session: T, focus: FocusSet, values: FocusValues, { rest, now }: { rest: boolean; now: number }): T {
  const weight = focus.weighs && values.weight ? String(values.weight) : '';
  const items = session.items.map((item, at): ActiveItem =>
    at !== focus.item
      ? item
      : {
          ...item,
          sets: item.sets.map((set, k) =>
            k !== focus.set
              ? set
              : { ...set, done: true, weight, reps: focus.measure === 'reps' ? String(values.reps) : '', ...(focus.measure === 'time' ? { time: clockLabel(values.seconds) } : focus.measure === 'distance' ? { distance: String(values.metres) } : {}) },
          ),
        },
  );
  const seconds = rest ? restAfter(items, focus.item, focus.set) : 0;
  return { ...session, items, ...(seconds > 0 ? { restEndsAt: now + seconds * 1000, restTotal: seconds } : {}) };
}

/** That set back to not done, as it was logged, and the rest it started gone. */
export const undone = <T extends Pick<ActiveSession, 'items' | 'restEndsAt'>>(session: T, item: number, set: number): T => ({
  ...session,
  restEndsAt: null,
  items: session.items.map((each, at) => (at === item ? { ...each, sets: each.sets.map((one, k) => (k === set ? { ...one, done: false } : one)) } : each)),
});

/** The exercise before or after this one that still has a set to do, or null. */
export function neighbour(items: ReadonlyArray<Pick<ActiveItem, 'sets'>>, from: number, by: -1 | 1): number | null {
  for (let at = from + by; at >= 0 && at < items.length; at += by) if (items[at]!.sets.some((set) => !set.done)) return at;
  return null;
}
