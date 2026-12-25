/**
 * Lift goals: "100 kg on the bench", "10 pull-ups". How close you are comes
 * from your log and nothing else, and so does the date GymGO Pro puts on it:
 * a straight line through your last 12 weeks, with how unsure that line is
 * said as a range. No line, no date.
 *
 * Kept on this device (lib/deviceStore.ts). No React Native here, so it is
 * unit-tested in Node.
 */

import { exerciseSeries, fromKg, isTimedSet, oneRepMax, repMax, toKg, workingSets, type TrainingSession, type WeightUnit } from './training';
import { addsWeight, isAssisted, setMeasure } from './workout';

export interface LiftGoal {
  id: string;
  exerciseId: string;
  /** The weight, in kg; null for reps at body weight. */
  kg: number | null;
  reps: number;
  /** When you set it. */
  made: string;
}

export const FREE_GOALS = 1;
export const MOST_GOALS = 20;
/** Past this an estimate from reps isn't worth much (oneRepMax gives none). */
export const MOST_REPS_WEIGHTED = 12;
export const MOST_REPS_BODY = 200;

const DAY = 86_400_000;
const WEEK = 7 * DAY;
/** "Now" is your best over this long: a deload week doesn't set you back. */
const LATELY = 8 * WEEK;
const LINE = 12 * WEEK;
/** A lift left alone this long has no pace to carry on. */
const LEFT = 3 * WEEK;
const LINE_DAYS = 4;
const LINE_SPAN = 3 * WEEK;

/** Whether an exercise can have a goal: counted in reps, and not by how much help it takes. */
export const canHaveGoal = (exerciseId: string): boolean => setMeasure(exerciseId) === 'reps' && !isAssisted(exerciseId);

/** What was stored, kept to goals that make sense. */
export function cleanGoals(stored: unknown): LiftGoal[] {
  if (!Array.isArray(stored)) return [];
  const seen = new Set<string>();
  return stored
    .filter((goal): goal is LiftGoal => {
      if (!goal || typeof goal !== 'object') return false;
      const { id, exerciseId, kg, reps, made } = goal as Record<string, unknown>;
      if (typeof id !== 'string' || seen.has(id) || typeof exerciseId !== 'string' || exerciseId.length > 80 || typeof made !== 'string' || Number.isNaN(Date.parse(made))) return false;
      if (!(kg === null || (typeof kg === 'number' && kg > 0 && kg <= 1000))) return false;
      if (typeof reps !== 'number' || !Number.isInteger(reps) || reps < 1 || reps > (kg === null ? MOST_REPS_BODY : MOST_REPS_WEIGHTED)) return false;
      seen.add(id);
      return true;
    })
    .slice(0, MOST_GOALS)
    .map(({ id, exerciseId, kg, reps, made }) => ({ id, exerciseId, kg, reps, made }));
}

/** What's followed towards it, and how much of that the goal takes. */
function following(goal: Pick<LiftGoal, 'exerciseId' | 'kg' | 'reps'>): { metric: 'e1rm' | 'heaviest' | 'bestReps'; need: number } {
  if (goal.kg === null) return { metric: 'bestReps', need: goal.reps };
  // On a pull-up the weight is what's added to your own, which a 1-rep max can't be worked out from.
  if (addsWeight(goal.exerciseId)) return { metric: 'heaviest', need: goal.kg };
  return { metric: 'e1rm', need: oneRepMax(goal.kg, goal.reps)! };
}

/** The first workout that did it, on or after `since`. */
function doneIn(goal: Pick<LiftGoal, 'exerciseId' | 'kg' | 'reps'>, sessions: readonly TrainingSession[], since = -Infinity): string | null {
  let first: string | null = null;
  for (const session of sessions) {
    if (Date.parse(session.finishedAt) < since || (first !== null && session.finishedAt >= first)) continue;
    const did = session.exercises.some(
      (item) =>
        item.exerciseId === goal.exerciseId &&
        workingSets(item.sets).some((set) => {
          if (isTimedSet(set) || set.reps < goal.reps) return false;
          if (goal.kg === null) return set.weight === null || set.weight >= 0;
          // 220 lb is 99.8 kg, and is a 100 kg goal typed in pounds: a quarter of a kilo is rounding.
          return set.weight !== null && toKg(set.weight, session.unit) >= goal.kg - 0.25;
        }),
    );
    if (did) first = session.finishedAt;
  }
  return first;
}

/** Whether you've already done this, and when: a goal to set has to be ahead of you. */
export const alreadyDone = (goal: Pick<LiftGoal, 'exerciseId' | 'kg' | 'reps'>, sessions: readonly TrainingSession[]) => doneIn(goal, sessions);

export interface Pace {
  /** A week, in kg (or reps). */
  perWeek: number;
  /** When the line gets there; the early and late ends of it. `late` is null when the line could as well be flat. */
  at: number;
  early: number;
  late: number | null;
}

/** The line through your last 12 weeks, and how sure it is of its slope. */
export function lineThrough(points: ReadonlyArray<{ date: string; kg: number }>, now: number): { perWeek: number; unsure: number; today: number } | null {
  const recent = points.map((point) => ({ x: (Date.parse(point.date) - now) / WEEK, y: point.kg })).filter((point) => point.x <= 0 && point.x >= -LINE / WEEK);
  if (recent.length < LINE_DAYS || (recent[recent.length - 1]!.x - recent[0]!.x) * WEEK < LINE_SPAN) return null;
  const n = recent.length;
  const [mx, my] = [recent.reduce((sum, p) => sum + p.x, 0) / n, recent.reduce((sum, p) => sum + p.y, 0) / n];
  const spread = recent.reduce((sum, p) => sum + (p.x - mx) ** 2, 0);
  const perWeek = recent.reduce((sum, p) => sum + (p.x - mx) * (p.y - my), 0) / spread;
  const today = my - perWeek * mx;
  const off = recent.reduce((sum, p) => sum + (p.y - (today + perWeek * p.x)) ** 2, 0);
  return { perWeek, unsure: Math.sqrt(off / Math.max(1, n - 2) / spread), today };
}

export type GoalStage =
  /** Done, in a workout. */
  | 'reached'
  /** Your sets say you could do it now. */
  | 'ready'
  | 'moving'
  /** Not going up, by the line. */
  | 'flat'
  /** Too little logged for a line. */
  | 'early';

export interface GoalState {
  stage: GoalStage;
  metric: 'e1rm' | 'heaviest' | 'bestReps';
  /** In kg or reps, as the metric is: what it takes, where you are, where you were when you set it. */
  need: number;
  now: number | null;
  start: number | null;
  /** From where you started to the goal, 0 to 1. */
  share: number;
  /** When you reached it. */
  on: string | null;
  pace: Pace | null;
  /** A day you last did the exercise, when that's over 8 weeks ago. */
  away: string | null;
  /** Whole weeks since you did it, once that's 3 or more: too long to carry a line on from. */
  left: number | null;
}

/** Two years of the same line is a guess, not a date. */
export const FAR_WEEKS = 104;

export function goalState(goal: LiftGoal, sessions: readonly TrainingSession[], at: Date = new Date()): GoalState {
  const now = at.getTime();
  const { metric, need } = following(goal);
  const points = exerciseSeries([...sessions], goal.exerciseId, metric).filter((point) => Date.parse(point.date) <= now + DAY);
  const made = Date.parse(goal.made);
  const before = points.filter((point) => Date.parse(point.date) <= made);
  const lately = points.filter((point) => now - Date.parse(point.date) <= LATELY);
  const best = (list: typeof points) => (list.length ? Math.max(...list.map((point) => point.kg)) : null);
  const last = points[points.length - 1] ?? null;
  const current = best(lately) ?? last?.kg ?? null;
  const start = best(before.filter((point) => made - Date.parse(point.date) <= LATELY)) ?? before[before.length - 1]?.kg ?? points[0]?.kg ?? null;
  // The day it was set counts: you may set it after the workout, or before.
  const day = new Date(made);
  const on = doneIn(goal, sessions, new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime());
  const share = on ? 1 : current === null || start === null ? 0 : need <= start ? 0.99 : Math.max(0, Math.min(0.99, (current - start) / (need - start)));
  const base = { metric, need, now: current, start, share, on, away: last && !lately.length ? last.date : null, left: last && now - Date.parse(last.date) >= LEFT ? Math.floor((now - Date.parse(last.date)) / WEEK) : null };
  if (on) return { ...base, stage: 'reached', pace: null };
  if (current !== null && lately.length > 0 && current >= need) return { ...base, stage: 'ready', pace: null };
  const line = lineThrough(points, now);
  if (!line || base.left !== null) return { ...base, stage: 'early', pace: null };
  const left = need - Math.min(line.today, need);
  // Under a quarter of a percent a month is standing still, whatever the sum says.
  if (line.perWeek <= need * 0.0006) return { ...base, stage: 'flat', pace: null };
  const weeks = left / line.perWeek;
  const slow = line.perWeek - line.unsure;
  return {
    ...base,
    stage: 'moving',
    pace: {
      perWeek: line.perWeek,
      at: now + weeks * WEEK,
      early: now + (left / (line.perWeek + line.unsure)) * WEEK,
      late: slow > line.perWeek * 0.1 ? now + (left / slow) * WEEK : null,
    },
  };
}

/** Whether the line's date is near enough to say. */
export const sayable = (pace: Pace, now: number = Date.now()) => pace.at - now <= FAR_WEEKS * WEEK;

/** Sets that would mean you're ready: the same strength at more reps, rounded up to what the bar can hold. */
export function readySets(goal: LiftGoal, unit: WeightUnit): Array<{ weight: number; reps: number }> {
  if (goal.kg === null || addsWeight(goal.exerciseId)) return [];
  const max = oneRepMax(goal.kg, goal.reps)!;
  const step = unit === 'kg' ? 2.5 : 5;
  return [3, 5, 8]
    .filter((reps) => reps !== goal.reps)
    .map((reps) => ({ reps, weight: Math.ceil((fromKg(repMax(max, reps)!, unit) - 0.01) / step) * step }));
}

/** A goal to suggest: the next round number up from your best, or a couple more reps. */
export function suggestedGoal(exerciseId: string, sessions: readonly TrainingSession[], unit: WeightUnit): { weight: number | null; reps: number } | null {
  const weighted = exerciseSeries([...sessions], exerciseId, addsWeight(exerciseId) ? 'heaviest' : 'e1rm');
  if (weighted.length) {
    const best = fromKg(Math.max(...weighted.slice(-12).map((point) => point.kg)), unit);
    const step = unit === 'kg' ? (best >= 60 ? 10 : 5) : best >= 135 ? 20 : 10;
    // Far enough off to be a goal: at least 4% more.
    return { weight: Math.ceil((best * 1.04) / step) * step, reps: 1 };
  }
  const reps = exerciseSeries([...sessions], exerciseId, 'bestReps');
  if (!reps.length) return null;
  const most = Math.max(...reps.map((point) => point.kg));
  return { weight: null, reps: Math.min(MOST_REPS_BODY, most < 10 ? most + 2 : Math.ceil((most + 1) / 5) * 5) };
}

/** Goals this workout reached. */
export const goalsReached = (goals: readonly LiftGoal[], session: TrainingSession, earlier: readonly TrainingSession[]): LiftGoal[] =>
  goals.filter((goal) => doneIn(goal, [session]) !== null && doneIn(goal, earlier.filter((item) => item.id !== session.id), new Date(goal.made).setHours(0, 0, 0, 0)) === null);
