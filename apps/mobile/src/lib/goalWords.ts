/** A lift goal in words (lib/goals.ts): the same ones on the Goals page, Progress, the exercise's own page and after a workout. */

import { formatDate } from './dates';
import { FAR_WEEKS, sayable, type GoalState, type LiftGoal } from './goals';
import { formatWeight, fromKg, repMax, type WeightUnit } from './training';
import { addsWeight } from './workout';

const WEEK = 7 * 86_400_000;

/** To half a kilo or a whole pound: finer than that is noise in an estimate. */
const near = (kg: number, unit: WeightUnit) => (unit === 'kg' ? Math.round(fromKg(kg, unit) * 2) / 2 : Math.round(fromKg(kg, unit)));
const plural = (count: number) => `${count} rep${count === 1 ? '' : 's'}`;

/** "100 kg × 5", "100 kg", "+20 kg × 3", "12 reps". */
export function goalTarget(goal: Pick<LiftGoal, 'exerciseId' | 'kg' | 'reps'>, unit: WeightUnit): string {
  if (goal.kg === null) return plural(goal.reps);
  const weight = `${addsWeight(goal.exerciseId) ? '+' : ''}${formatWeight(Number(fromKg(goal.kg, unit).toFixed(1)), unit)}`;
  return goal.reps === 1 ? weight : `${weight} × ${goal.reps}`;
}

/** Something followed (a 1-rep max, say) as what it's worth at the goal's own reps, in your unit. */
function atGoal(goal: LiftGoal, state: GoalState, value: number, unit: WeightUnit): number {
  if (state.metric === 'bestReps') return value;
  return near(state.metric === 'e1rm' ? repMax(value, goal.reps)! : value, unit);
}

export interface GoalWords {
  target: string;
  /** The big line: "12 kg to go". */
  big: string;
  line: string;
  /** Under the track's two ends. */
  from: string | null;
  now: string | null;
}

export function goalWords(goal: LiftGoal, state: GoalState, unit: WeightUnit): GoalWords {
  const target = goalTarget(goal, unit);
  const say = (value: number) => (state.metric === 'bestReps' ? plural(value) : formatWeight(value, unit));
  const start = state.start === null ? null : atGoal(goal, state, state.start, unit);
  const now = state.now === null ? null : atGoal(goal, state, state.now, unit);
  const ends = { target, from: start === null ? null : say(start), now: now === null ? null : say(now) };
  const forReps = state.metric === 'e1rm' ? (goal.reps === 1 ? ' for one rep' : ` for ${goal.reps}`) : '';
  if (state.stage === 'reached') return { ...ends, big: 'Done', line: `You did it on ${formatDate(new Date(state.on!), { day: 'numeric', month: 'long' })}.` };
  if (now === null) return { ...ends, big: target, line: 'Log this exercise and your progress shows here.' };
  if (state.stage === 'ready')
    return { ...ends, big: 'You look ready', line: state.metric === 'e1rm' ? `Your sets work out to about ${say(now)}${forReps}. Warm up well before you try it.` : 'You’ve got there before. Do it in a workout to finish the goal.' };
  const whole = goal.kg === null ? goal.reps : near(goal.kg, unit);
  // Never "0 kg to go" while there's some way left.
  const left = Math.max(state.metric === 'bestReps' ? 1 : unit === 'kg' ? 0.5 : 1, whole - now);
  const line = state.away
    ? `About ${say(now)}${forReps} when you last did it, on ${formatDate(new Date(state.away), { day: 'numeric', month: 'long' })}.`
    : state.metric === 'e1rm'
      ? `Your sets work out to about ${say(now)}${forReps}.`
      : `Your best lately is ${state.metric === 'heaviest' ? '+' : ''}${say(now)}.`;
  return { ...ends, big: `${say(left)} to go`, line };
}

/** "early March", "mid March", "late March": as near as a line through a few workouts can say. */
export function aboutWhen(at: number, now = Date.now()): string {
  const date = new Date(at);
  const part = date.getDate() <= 10 ? 'early' : date.getDate() <= 20 ? 'mid' : 'late';
  return `${part} ${formatDate(date, { month: 'long', ...(date.getFullYear() !== new Date(now).getFullYear() ? { year: 'numeric' } : {}) })}`;
}

export interface PaceWords {
  big: string;
  line: string;
}

/** When you'd get there (Pro), and how sure that is. Null when there's nothing to add: it's done, or nearly. */
export function paceWords(goal: LiftGoal, state: GoalState, unit: WeightUnit, now = Date.now()): PaceWords | null {
  if (state.stage === 'reached' || state.stage === 'ready') return null;
  if (state.stage === 'early')
    return state.left !== null
      ? { big: 'No date for now', line: `You last did it ${state.left} weeks ago. Pick it up again and the date comes back.` }
      : { big: 'No date yet', line: 'It takes four workouts with it, over three weeks or more.' };
  if (state.stage === 'flat') return { big: 'Holding steady', line: 'It hasn’t gone up over your last 12 weeks, so there’s no date to give. Your check-up has ideas.' };
  const pace = state.pace!;
  // A week's gain at the goal's own reps, as the rest of the card counts it.
  const week = state.metric === 'bestReps' ? pace.perWeek : fromKg(state.metric === 'e1rm' ? repMax(pace.perWeek, goal.reps)! : pace.perWeek, unit);
  const gain = state.metric === 'bestReps' ? `${Number((week * 4).toFixed(1))} reps` : formatWeight(Number((week * 4).toFixed(1)), unit);
  const rate = `You’re adding about ${gain} every 4 weeks.`;
  if (!sayable(pace, now)) return { big: 'Over 2 years off', line: `${rate} A nearer goal may suit you better.` };
  if (pace.at - now < WEEK) return { big: 'About a week', line: rate };
  const [early, late] = [aboutWhen(pace.early, now), pace.late === null || pace.late - now > FAR_WEEKS * WEEK ? null : aboutWhen(pace.late, now)];
  const range = late === null ? `It could be as soon as ${early}, or much later: your sets go up and down a lot.` : early === late ? '' : `Somewhere from ${early} to ${late}.`;
  const when = aboutWhen(pace.at, now);
  return { big: `${when[0]!.toUpperCase()}${when.slice(1)}`, line: `${rate}${range ? ` ${range}` : ''}` };
}
