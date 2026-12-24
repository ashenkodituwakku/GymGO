/**
 * The check-up (GymGO Pro): what your last 8 weeks of training say, each
 * finding with the numbers it came from. Lifts that are moving and lifts
 * that have stopped, muscles that have dropped out, how often you train, and
 * how your sets hold up.
 *
 * Everything is counted from your own log. It compares you with you, never
 * with anyone else, and gives no score. Nothing here is medical.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { muscleBalanceWithBefore } from './insights';
import { exerciseSeries, formatWeight, fromKg, isTimedSet, workingSets, type TrainingSession, type WeightUnit } from './training';
import { exerciseName, isAssisted, setMeasure, type Muscle } from './workout';

const DAY = 86_400_000;
const HALF = 28;

export type LiftWay = 'up' | 'steady' | 'down';

export interface LiftTrend {
  exerciseId: string;
  way: LiftWay;
  /** Your best in each half of the 8 weeks: estimated 1-rep max in kg, or reps at body weight. */
  before: number;
  now: number;
  /** The change, as a share. */
  change: number;
  reps: boolean;
  /** Days you did it in the 8 weeks. */
  days: number;
  /** Whole weeks since your best ever. */
  sinceBest: number;
}

export type FindingKind = 'moving' | 'stalled' | 'slipping' | 'muscle' | 'balance' | 'rhythm' | 'fade';

export interface Finding {
  id: string;
  kind: FindingKind;
  /** good: keep going; look: worth a look. */
  tone: 'good' | 'look';
  title: string;
  /** What it's based on. */
  detail: string;
  /** Something to try, when there is one. */
  tip?: string;
  exerciseId?: string;
  muscle?: Muscle;
}

export interface Checkup {
  /** Workouts in the 8 weeks, and in each half. */
  workouts: number;
  recent: number;
  earlier: number;
  trends: LiftTrend[];
  findings: Finding[];
}

/** The least that says anything: fewer than this and it asks you to come back. */
export const ENOUGH = { workouts: 6, weeks: 3 };

const one = (value: number) => Number(value.toFixed(1));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** How each lift you've done enough of has gone, over the last 4 weeks against the 4 before. */
export function liftTrends(sessions: readonly TrainingSession[], at: Date = new Date()): LiftTrend[] {
  const now = at.getTime();
  const ids = new Set(sessions.filter((session) => now - Date.parse(session.finishedAt) < HALF * 2 * DAY).flatMap((session) => session.exercises.map((item) => item.exerciseId)));
  const out: LiftTrend[] = [];
  for (const exerciseId of ids) {
    if (setMeasure(exerciseId) !== 'reps' || isAssisted(exerciseId)) continue;
    const weighted = exerciseSeries([...sessions], exerciseId, 'e1rm');
    const reps = weighted.length === 0;
    const points = (reps ? exerciseSeries([...sessions], exerciseId, 'bestReps') : weighted).map((point) => ({ ago: (now - Date.parse(point.date)) / DAY, value: point.kg })).filter((point) => point.ago >= -1);
    const recent = points.filter((point) => point.ago < HALF);
    const earlier = points.filter((point) => point.ago >= HALF && point.ago < HALF * 2);
    if (recent.length < 2 || earlier.length < 2) continue;
    const best = (list: typeof points) => Math.max(...list.map((point) => point.value));
    const [before, latest] = [best(earlier), best(recent)];
    const change = latest / before - 1;
    const ever = best(points);
    // The first day it was that good.
    const bestAgo = Math.max(...points.filter((point) => point.value >= ever - 1e-6).map((point) => point.ago));
    out.push({
      exerciseId,
      reps,
      before,
      now: latest,
      change,
      way: change >= 0.01 ? 'up' : change <= -0.04 ? 'down' : 'steady',
      days: recent.length + earlier.length,
      sinceBest: Math.floor(Math.max(0, bestAgo) / 7),
    });
  }
  return out.sort((a, b) => b.days - a.days || exerciseName(a.exerciseId).localeCompare(exerciseName(b.exerciseId)));
}

/** How many reps your sets lose from the first to the last, at the same weight, over the last 4 weeks. */
function fading(sessions: readonly TrainingSession[], now: number): { lost: number; first: number; times: number } | null {
  let [lost, first, times] = [0, 0, 0];
  for (const session of sessions) {
    if (now - Date.parse(session.finishedAt) > HALF * DAY) continue;
    for (const item of session.exercises) {
      const sets = workingSets(item.sets).filter((set) => !isTimedSet(set) && set.kind !== 'drop');
      if (sets.length < 3 || sets.some((set) => set.weight !== sets[0]!.weight) || sets[0]!.reps < 5) continue;
      first += sets[0]!.reps;
      lost += sets[0]!.reps - sets[sets.length - 1]!.reps;
      times += 1;
    }
  }
  return times >= 6 ? { lost: lost / times, first: first / times, times } : null;
}

export function checkup(sessions: readonly TrainingSession[], { unit, goal = null, at = new Date() }: { unit: WeightUnit; goal?: number | null; at?: Date }): Checkup | null {
  const now = at.getTime();
  const ago = (session: TrainingSession) => (now - Date.parse(session.finishedAt)) / DAY;
  const window = sessions.filter((session) => ago(session) >= -1 && ago(session) < HALF * 2);
  const recent = window.filter((session) => ago(session) < HALF).length;
  const earlier = window.length - recent;
  const span = window.length ? Math.max(...window.map(ago)) / 7 : 0;
  if (window.length < ENOUGH.workouts || span < ENOUGH.weeks) return null;

  const trends = liftTrends(sessions, at);
  const figure = (value: number, reps: boolean) => (reps ? plural(Math.round(value), 'rep') : formatWeight(one(fromKg(value, unit)), unit));
  const good: Finding[] = [];
  const look: Finding[] = [];

  for (const lift of trends.filter((item) => item.way === 'up').sort((a, b) => b.change - a.change).slice(0, 2)) {
    const name = exerciseName(lift.exerciseId);
    good.push({
      id: `moving-${lift.exerciseId}`,
      kind: 'moving',
      tone: 'good',
      exerciseId: lift.exerciseId,
      title: `${name} is moving`,
      detail: `${lift.reps ? 'Your best set went' : 'Your estimated 1-rep max went'} from ${figure(lift.before, lift.reps)} to ${figure(lift.now, lift.reps)} in 4 weeks.`,
    });
  }
  for (const lift of trends.filter((item) => item.way === 'steady' && item.sinceBest >= 4).slice(0, 2)) {
    look.push({
      id: `stalled-${lift.exerciseId}`,
      kind: 'stalled',
      tone: 'look',
      exerciseId: lift.exerciseId,
      title: `${exerciseName(lift.exerciseId)} has levelled off`,
      detail: `No new best in ${lift.sinceBest} weeks, over ${plural(lift.days, 'day')} of doing it. Your best lately is ${figure(lift.now, lift.reps)}.`,
      tip: lift.reps ? 'Try one more set, or a harder version for fewer reps.' : 'Try a rep more at the same weight before adding any, or a week at about 10% less.',
    });
  }
  for (const lift of trends.filter((item) => item.way === 'down').sort((a, b) => a.change - b.change).slice(0, 1)) {
    look.push({
      id: `slipping-${lift.exerciseId}`,
      kind: 'slipping',
      tone: 'look',
      exerciseId: lift.exerciseId,
      title: `${exerciseName(lift.exerciseId)} is down ${Math.round(-lift.change * 100)}%`,
      detail: `${figure(lift.before, lift.reps)} in the 4 weeks before, ${figure(lift.now, lift.reps)} in the last 4.`,
      tip: 'An easier spell on purpose looks the same from here. If it wasn’t one, do it earlier in the workout, while you’re fresh.',
    });
  }

  const { now: balance, before } = muscleBalanceWithBefore([...sessions], HALF, at);
  const setsOf = (list: typeof balance, muscle: Muscle) => list.muscles.find((item) => item.muscle === muscle)?.sets ?? 0;
  const big: Muscle[] = ['chest', 'upper-back', 'deltoids', 'quadriceps', 'hamstring', 'gluteal'];
  const gone = big.map((muscle) => ({ muscle, now: setsOf(balance, muscle), before: setsOf(before, muscle), label: balance.muscles.find((item) => item.muscle === muscle)!.label }));
  const dropped = gone.filter((item) => item.before >= 8 && item.now <= item.before * 0.4).sort((a, b) => a.now / a.before - b.now / b.before)[0];
  const never = gone.filter((item) => item.now === 0 && item.before === 0)[0];
  if (dropped) {
    look.push({
      id: `muscle-${dropped.muscle}`,
      kind: 'muscle',
      tone: 'look',
      muscle: dropped.muscle,
      title: `${dropped.label} dropped off`,
      detail: `${plural(one(dropped.now), 'set')} in the last 4 weeks. It was ${one(dropped.before)} in the 4 before.`,
      tip: 'Build a workout for it, or add one exercise to a day you already do.',
    });
  } else if (never) {
    look.push({
      id: `muscle-${never.muscle}`,
      kind: 'muscle',
      tone: 'look',
      muscle: never.muscle,
      title: `Nothing for your ${never.label.toLowerCase()}`,
      detail: 'No sets that work it in the last 8 weeks, from the exercises GymGO knows.',
      tip: 'One exercise, twice a week, is a start.',
    });
  }
  const [chest, back] = [setsOf(balance, 'chest'), setsOf(balance, 'upper-back')];
  if (chest + back >= 12 && Math.min(chest, back) > 0 && Math.max(chest, back) >= Math.min(chest, back) * 2) {
    const [more, less] = chest > back ? ['chest', 'back'] : ['back', 'chest'];
    look.push({
      id: 'balance',
      kind: 'balance',
      tone: 'look',
      muscle: chest > back ? 'upper-back' : 'chest',
      title: `Twice the ${more} sets`,
      detail: `${one(Math.max(chest, back))} ${more} sets to ${one(Math.min(chest, back))} for your ${less} in 4 weeks.`,
      tip: 'Plenty of programmes keep the two about even.',
    });
  }

  const [week, was] = [recent / 4, earlier / 4];
  if (span >= 6) {
    if (goal && week >= goal) good.push({ id: 'rhythm', kind: 'rhythm', tone: 'good', title: 'You’re keeping your goal', detail: `${one(week)} workouts a week over the last 4 weeks, for a goal of ${goal}.` });
    else if (recent > earlier && recent - earlier >= 2) good.push({ id: 'rhythm', kind: 'rhythm', tone: 'good', title: 'You’re training more', detail: `${plural(recent, 'workout')} in the last 4 weeks, up from ${earlier}.` });
    else if (earlier - recent >= 3) look.push({ id: 'rhythm', kind: 'rhythm', tone: 'look', title: 'You’re training less', detail: `${plural(recent, 'workout')} in the last 4 weeks, down from ${earlier}.`, tip: 'A short workout keeps the habit going.' });
    else if (Math.abs(recent - earlier) <= 1 && was >= 2) good.push({ id: 'rhythm', kind: 'rhythm', tone: 'good', title: 'You’re steady', detail: `About ${one((recent + earlier) / 8)} workouts a week, for 8 weeks.` });
  }

  const fade = fading(sessions, now);
  if (fade && fade.lost / fade.first >= 0.3)
    look.push({
      id: 'fade',
      kind: 'fade',
      tone: 'look',
      title: 'Your last sets fall away',
      detail: `You lose ${one(fade.lost)} reps from first set to last, at the same weight, across ${fade.times} exercises.`,
      tip: 'Try resting a minute longer.',
    });
  else if (fade && fade.lost / fade.first <= 0.08)
    good.push({ id: 'fade', kind: 'fade', tone: 'good', title: 'Your sets hold up', detail: `Your last set is within a rep of your first, on average, across ${fade.times} exercises.` });

  // What to look at first, then what's going well.
  return { workouts: window.length, recent, earlier, trends, findings: [...look, ...good] };
}
