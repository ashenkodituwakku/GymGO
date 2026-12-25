/**
 * The friends' feed, in words: when a workout was, who liked it, the best
 * set of each exercise, the volume. The feed itself comes from the server
 * (apps/server/src/feed.ts); the page is app/feed.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { againPlan } from './again';
import { exerciseById, exerciseName, isAssisted, muscleLabel, type Muscle } from './workout';
import { topWeightKg } from './routineUpdate';
import { PLAN_WEIGHT_MAX } from '@gymgo/domain';
import { distanceLabel, durationLabel, formatWeight, fromKg, isTimedSet, repsWords, secondsLabel, timedSetLine, workingSets, type LoggedSet, type NewRecord, type WeightUnit, weightShown } from './training';
import { RECORD_WORD } from './records';
import type { FeedItem, FeedPerson, HeadToHeadBest } from './api';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * When, as a feed says it: "Just now", "12 min ago", "3 h ago", "Yesterday",
 * a weekday within the week, then the date ("12 Nov", with the year once
 * it's another year's). In this device's time zone.
 */
export function feedWhen(iso: string, now: Date = new Date()): string {
  const at = new Date(iso);
  const ms = now.getTime() - at.getTime();
  if (!Number.isFinite(ms)) return '';
  if (ms < 60_000) return 'Just now';
  if (ms < 60 * 60_000) return `${Math.floor(ms / 60_000)} min ago`;
  const startOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(at)) / 86_400_000);
  if (days === 0) return `${Math.floor(ms / 3_600_000)} h ago`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return DAYS[at.getDay()]!;
  return `${at.getDate()} ${MONTHS[at.getMonth()]}${at.getFullYear() === now.getFullYear() ? '' : ` ${at.getFullYear()}`}`;
}

/** "You and Max like this", "Max and 2 others like this", "3 people like this"; empty for none. */
export function likedLine(item: Pick<FeedItem, 'likes' | 'liked' | 'likedBy'>): string {
  if (item.likes <= 0) return '';
  const names = item.likedBy.map((person, index) => (index === 0 && item.liked ? 'You' : person.displayName));
  const first = names[0];
  if (!first) return `${item.likes} ${item.likes === 1 ? 'person likes' : 'people like'} this`;
  const verb = item.likes === 1 && !item.liked ? 'likes' : 'like';
  if (item.likes === 1) return `${first} ${verb} this`;
  if (item.likes === 2 && names[1]) return `${first} and ${names[1]} like this`;
  const others = item.likes - 1;
  return `${first} and ${others} other${others === 1 ? '' : 's'} like this`;
}

/** An exercise's name in the feed: the one its owner gave theirs, or GymGO's. */
export const feedExerciseName = (exercise: { exerciseId: string; name?: string }) => exercise.name ?? exerciseName(exercise.exerciseId);

/**
 * The best working set, for a one-line summary: the heaviest ("100 kg × 5"),
 * or the most reps at body weight ("15 reps"), or the least help on an
 * assisted machine ("−20 kg × 8"); by the clock or the tape, the longest
 * ("1:30") or furthest ("24 kg × 40 m").
 */
export function bestSetLine(sets: readonly LoggedSet[], unit: WeightUnit, exerciseId?: string): string {
  const timed = workingSets(sets).filter(isTimedSet);
  if (timed.length > 0) {
    const best = [...timed].sort((a, b) => (b.metres ?? 0) - (a.metres ?? 0) || (b.seconds ?? 0) - (a.seconds ?? 0))[0]!;
    return timedSetLine(best, unit, false, exerciseId);
  }
  const working = workingSets(sets).filter((set) => !isTimedSet(set));
  const weighted = working.filter((set) => set.weight !== null && set.weight > 0);
  if (weighted.length > 0) {
    const best = [...weighted].sort((a, b) => b.weight! - a.weight! || b.reps - a.reps)[0]!;
    return `${formatWeight(best.weight!, unit)} × ${best.reps}`;
  }
  // Done with help (an assisted pull-up) and never without: the least help ("−20 kg × 8").
  const alone = working.filter((set) => set.weight === null || set.weight >= 0);
  if (alone.length === 0 && working.length > 0) {
    const best = [...working].sort((a, b) => b.weight! - a.weight! || b.reps - a.reps)[0]!;
    return `${weightShown(best.weight!, unit)} × ${best.reps}`;
  }
  const most = [...alone].sort((a, b) => b.reps - a.reps)[0];
  return most ? repsWords([most.reps]) : '';
}

/** Everything lifted, in the lifter's unit: "4,320 kg". */
export function volumeLine(volumeKg: number, unit: WeightUnit): string {
  return `${Math.round(fromKg(volumeKg, unit)).toLocaleString('en')} ${unit}`;
}

/** How long it took: "48 min". */
export const timeLine = (item: Pick<FeedItem, 'startedAt' | 'finishedAt'>) => durationLabel(Date.parse(item.finishedAt) - Date.parse(item.startedAt));

/** The records an exercise broke, in words: "Heaviest yet · Most reps yet". */
export function recordsFor(records: readonly NewRecord[], exerciseId: string): string {
  return records
    .filter((record) => record.exerciseId === exerciseId)
    .map((record) => RECORD_WORD[record.kind])
    .join(' · ');
}

/** What a screen reader hears for a card: who, what, when and how it went. */
export function feedCardLabel(item: FeedItem, now: Date = new Date()): string {
  const who = item.you ? 'You' : item.person.displayName;
  const parts = [
    `${who}: ${item.name}, ${feedWhen(item.finishedAt, now).toLowerCase()}`,
    timeLine(item),
    item.volumeKg > 0 ? `${volumeLine(item.volumeKg, item.unit).replace(' ', ' ')} lifted` : null,
    `${item.sets} set${item.sets === 1 ? '' : 's'}`,
    item.records.length > 0 ? `${item.records.length} record${item.records.length === 1 ? '' : 's'}` : null,
    item.likes > 0 ? `${item.likes} like${item.likes === 1 ? '' : 's'}` : null,
    item.comments > 0 ? `${item.comments} comment${item.comments === 1 ? '' : 's'}` : null,
  ];
  return parts.filter(Boolean).join('. ');
}

/** The person's first name, for "Like Sam's workout". */
export const firstName = (person: FeedPerson) => person.displayName.trim().split(/\s+/)[0] ?? person.displayName;

/**
 * One side of Head to head, in your unit: the heaviest lift ("100 kg"), or
 * the most reps at body weight ("15 reps"), and the estimated 1-rep max
 * under it when there is one.
 */
export function bestLine(best: HeadToHeadBest, unit: WeightUnit): { main: string; under: string | null } {
  const weight = (kg: number) => formatWeight(Math.round(fromKg(kg, unit) * 2) / 2, unit);
  if (best.heaviestKg !== null) return { main: weight(best.heaviestKg), under: best.e1rmKg !== null ? `1-rep max ${weight(best.e1rmKg)}` : null };
  if (best.mostReps !== null) return { main: repsWords([best.mostReps]), under: null };
  // An assisted exercise: the least help, below zero as it's logged.
  if (best.leastAssistKg !== undefined) return { main: `\u2212${weight(best.leastAssistKg)}`, under: 'least help' };
  if (best.longestSeconds) return { main: secondsLabel(best.longestSeconds), under: 'longest' };
  if (best.furthestMetres) return { main: distanceLabel(best.furthestMetres), under: 'furthest' };
  return { main: '—', under: null };
}

/**
 * Who's ahead on an exercise: the heavier lift, else the stronger set, else
 * more reps, else less help (an assisted exercise), else longer or further;
 * null for level, or nothing to compare.
 */
export function ahead(you: HeadToHeadBest, them: HeadToHeadBest): 'you' | 'them' | null {
  // Each pair with which way is better: more, or (help) less.
  const pairs: Array<[number | null, number | null, 1 | -1]> = [
    [you.heaviestKg, them.heaviestKg, 1],
    [you.e1rmKg, them.e1rmKg, 1],
    [you.mostReps, them.mostReps, 1],
    [you.leastAssistKg ?? null, them.leastAssistKg ?? null, -1],
    [you.longestSeconds ?? null, them.longestSeconds ?? null, 1],
    [you.furthestMetres ?? null, them.furthestMetres ?? null, 1],
  ];
  for (const [a, b, better] of pairs) {
    if (a === null || b === null) continue;
    if (Math.abs(a - b) < 1e-9) continue;
    return (a - b) * better > 0 ? 'you' : 'them';
  }
  return null;
}

/**
 * Which muscles a workout worked, as shares of its sets: each working set
 * counts once for the exercise's main muscles and half for the others (as
 * the month report counts them). The biggest first, those under 5% left out.
 */
export function muscleSplit(exercises: ReadonlyArray<{ exerciseId: string; sets: readonly LoggedSet[] }>): Array<{ muscle: Muscle; label: string; share: number }> {
  const counts = new Map<Muscle, number>();
  for (const logged of exercises) {
    const sets = workingSets(logged.sets).length;
    const exercise = exerciseById(logged.exerciseId);
    if (!sets || !exercise) continue;
    for (const muscle of exercise.primary) counts.set(muscle, (counts.get(muscle) ?? 0) + sets);
    for (const muscle of exercise.secondary) counts.set(muscle, (counts.get(muscle) ?? 0) + sets / 2);
  }
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  if (total === 0) return [];
  return [...counts.entries()]
    .map(([muscle, count]) => ({ muscle, label: muscleLabel(muscle), share: count / total }))
    .filter((item) => item.share >= 0.05)
    .sort((a, b) => b.share - a.share);
}

/**
 * A friend's workout as one of yours to keep (My workouts): the same
 * exercises, sets and reps (theirs that they made themselves left out), in
 * the shape a saved workout takes: up to 12 exercises, 10 sets each.
 */
export function friendWorkoutPlan(item: Pick<FeedItem, 'name' | 'exercises' | 'unit' | 'startedAt' | 'finishedAt' | 'id'>, { keepOwn = false }: { keepOwn?: boolean } = {}) {
  // A friend's own exercises are theirs alone; yours (saving your own workout) stay.
  const plan = againPlan({ ...item, workoutId: null, gymId: null, exercises: keepOwn ? item.exercises : item.exercises.filter((exercise) => !exercise.exerciseId.startsWith('mine-')) });
  if (!plan || plan.items.length === 0) return null;
  // Your own workout keeps the weights you lifted (each exercise's heaviest set), to start from next time; a friend's doesn't.
  const items = plan.items.slice(0, 12).map((entry) => {
    const logged = keepOwn ? item.exercises.find((each) => each.exerciseId === entry.exerciseId) : undefined;
    const weight = logged && !isAssisted(entry.exerciseId) ? topWeightKg(logged, item.unit) : null;
    return { ...entry, sets: Math.min(10, Math.max(1, entry.sets)), reps: entry.reps.slice(0, 20), uses: [] as string[], confirmed: false, ...(weight !== null && weight <= PLAN_WEIGHT_MAX ? { weight } : {}) };
  });
  const muscles = muscleSplit(item.exercises)
    .slice(0, 4)
    .map((part) => part.muscle);
  return { name: item.name.slice(0, 80), plan: { muscles, goal: null, gymName: null, items, uncovered: [] as string[] } };
}
