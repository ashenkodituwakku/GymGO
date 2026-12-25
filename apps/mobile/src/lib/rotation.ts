/**
 * What you'll likely do next, from your own habit: if Legs has followed Pull
 * nearly every time lately, then after Pull, Home offers Legs, as you did it
 * last time (app/(tabs)/index.tsx). It's worked out from the names in your
 * log alone, and only offered when they say so clearly: a new split, or
 * workouts in no set order, and there's nothing to offer.
 *
 * A programme or a template has its own next day, which goes before this.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { emptyWorkoutName } from './again';
import { workoutTitle } from './templates';
import type { TrainingSession } from './training';

const DAY = 86_400_000;
/** How far back the habit is read. */
const SEEN = 70 * DAY;
/** Away longer than this, and what came next then says little about now. */
const AWAY = 21 * DAY;
/** Names GymGO gives a workout started empty: a time of day, not a kind of workout. */
const UNNAMED = new Set([6, 13, 18, 23].map((hour) => emptyWorkoutName(new Date(2026, 0, 1, hour)).toLowerCase()));

export interface UpNext {
  /** The last time you did it, to start from. */
  session: TrainingSession;
  name: string;
  /** How long it usually takes, in minutes (the middle of the last 5); null when they don't say. */
  minutes: number | null;
  /** You've trained today already: this is for next time. */
  trainedToday: boolean;
}

const nameOf = (session: TrainingSession) => workoutTitle(session.name).title.trim();
const keyOf = (session: TrainingSession) => nameOf(session).toLowerCase();

export function upNextFromLog(sessions: readonly TrainingSession[], now: Date = new Date()): UpNext | null {
  const at = now.getTime();
  const recent = sessions
    .filter((session) => {
      const started = Date.parse(session.startedAt);
      return started <= at && at - started < SEEN && session.exercises.length > 0 && !UNNAMED.has(keyOf(session));
    })
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const last = recent.at(-1);
  if (!last || recent.length < 4 || at - Date.parse(last.startedAt) > AWAY) return null;

  // What came after this workout before, later times counting for more: a split changed a month ago gives way to the new one.
  const after = new Map<string, { weight: number; times: number }>();
  let total = 0;
  recent.slice(0, -1).forEach((session, index) => {
    if (keyOf(session) !== keyOf(last)) return;
    const next = keyOf(recent[index + 1]!);
    const weight = 0.5 ** ((at - Date.parse(session.startedAt)) / (21 * DAY));
    const seen = after.get(next) ?? { weight: 0, times: 0 };
    after.set(next, { weight: seen.weight + weight, times: seen.times + 1 });
    total += weight;
  });
  const [best] = [...after].sort((a, b) => b[1].weight - a[1].weight);
  // Twice at least, and most of the time.
  if (!best || best[1].times < 2 || best[1].weight / total < 0.6) return null;

  const same = recent.filter((session) => keyOf(session) === best[0]);
  const session = same.at(-1)!;
  const lengths = same
    .slice(-5)
    .map((each) => Math.round((Date.parse(each.finishedAt) - Date.parse(each.startedAt)) / 60_000))
    .filter((minutes) => minutes >= 5 && minutes <= 240)
    .sort((a, b) => a - b);
  return {
    session,
    name: nameOf(session),
    minutes: lengths.length ? lengths[Math.floor(lengths.length / 2)]! : null,
    trainedToday: new Date(last.startedAt).toDateString() === now.toDateString(),
  };
}
