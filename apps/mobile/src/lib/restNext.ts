/**
 * What the rest bar says comes next (app/train.tsx): the exercise and set
 * you'll do once the rest is up ("Bench press, set 3"), and its weight and
 * reps where they're known, typed already or set in the saved workout
 * ("60 kg × 8"), so the bar can be loaded while you rest. Nothing is
 * guessed from last time here: the set's own boxes show that.
 *
 * No React here, so it's unit-tested in Node.
 */

import type { ActiveItem } from './activeSession';
import { nextUp } from './supersets';
import { formatWeight, fromKg, tidyReps, tidyWeight, workingIndex, type WeightUnit } from './training';
import { addsWeight, exerciseName, isAssisted, setMeasure } from './workout';

export function upNextLine(items: readonly ActiveItem[], unit: WeightUnit): string | null {
  const item = items[nextUp(items)];
  if (!item) return null;
  const at = item.sets.findIndex((set) => !set.done);
  const set = item.sets[at];
  if (!set) return null;
  const place = workingIndex(item.sets, at);
  const head = `${exerciseName(item.exerciseId)}, ${place === null ? 'warm-up' : `set ${place + 1}`}`;
  // A hold's time or a carry's distance is the set's own box to read; reps and a weight are what's said here.
  if (setMeasure(item.exerciseId, item.reps) !== 'reps') return head;
  // An assisted machine's box holds its help, not a weight to load: left out.
  const typed = isAssisted(item.exerciseId) ? '' : tidyWeight(set.weight, unit).trim();
  const planned = place === null || isAssisted(item.exerciseId) ? null : ((item.setWeights ? item.setWeights[place] : item.weight) ?? null);
  const weight = /^\d+(\.\d+)?$/.test(typed) && Number(typed) > 0 ? Number(typed) : !typed && planned ? Number(fromKg(planned, unit).toFixed(1)) : null;
  const reps = tidyReps(set.reps).trim() || (place === null ? '' : (item.setReps?.[place] ?? item.reps));
  const weightWords = weight === null ? null : `${addsWeight(item.exerciseId) ? '+' : ''}${formatWeight(weight, unit)}`;
  // Kept on one line when the bar wraps: "70 kg × 10" together.
  if (weightWords && reps) return `${head} · ${weightWords}\u00a0×\u00a0${reps}`;
  if (weightWords) return `${head} · ${weightWords}`;
  return reps ? `${head} · ${reps} reps` : head;
}
