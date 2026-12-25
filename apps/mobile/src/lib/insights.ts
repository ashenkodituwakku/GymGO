/**
 * What your training log adds up to over time: the weeks you trained, the
 * milestones you've passed, and how your sets split across your muscles.
 *
 * Everything here is counted from your own sessions and nothing else: no
 * estimate from other people, no score that isn't a plain count. No React
 * Native here, so it is unit-tested in Node.
 */

import { durationLabel, fromKg, recordsTimeline, setCount, setsSummary, streakOf, volumeKg, workingSets, type NewRecord, type TrainingSession } from './training';
import type { CollectedGym, Collection } from '@gymgo/domain';
import { cardFor, rarityRank } from './rarity';
import { MUSCLES, addsWeight, exerciseName, type Muscle, exerciseById } from './workout';
import { weekStartOf } from './weekStart';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Local midnight of the day `date` falls on. */
function dayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** The first day of the week `date` falls in (Monday unless you chose another, lib/weekStart.ts), at local midnight. */
const mondayOf = (date: Date): Date => weekStartOf(date);

// --- Your weeks ------------------------------------------------------------------

export interface CalendarDay {
  /** Local midnight, as a timestamp. */
  date: number;
  /** Sessions that finished that day. */
  sessions: number;
  /** After today: drawn empty, never as a day you missed. */
  future: boolean;
}

export interface CalendarWeek {
  /** Monday, local midnight. */
  start: number;
  /** Monday first. */
  days: CalendarDay[];
  sessions: number;
}

/**
 * The last `weeks` weeks, oldest first, ending with this one: each day with
 * how many sessions finished on it. A session belongs to the day it
 * finished, as it does for the streak and the history.
 */
export function trainingCalendar(sessions: TrainingSession[], weeks = 12, now: Date = new Date()): CalendarWeek[] {
  const perDay = new Map<number, number>();
  for (const session of sessions) {
    const key = dayStart(new Date(session.finishedAt));
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }
  const today = dayStart(now);
  const thisMonday = mondayOf(now);
  const out: CalendarWeek[] = [];
  for (let back = weeks - 1; back >= 0; back -= 1) {
    const monday = new Date(thisMonday);
    monday.setDate(monday.getDate() - back * 7);
    const days: CalendarDay[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const day = new Date(monday);
      day.setDate(day.getDate() + offset);
      const date = day.getTime();
      days.push({ date, sessions: perDay.get(date) ?? 0, future: date > today });
    }
    out.push({ start: monday.getTime(), days, sessions: days.reduce((sum, day) => sum + day.sessions, 0) });
  }
  return out;
}

/** The workouts finished on a calendar day (`date` as trainingCalendar gives it), earliest first. */
export function sessionsOnDay(sessions: TrainingSession[], date: number): TrainingSession[] {
  return sessions.filter((session) => dayStart(new Date(session.finishedAt)) === date).sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
}

/** The goals you can pick: sessions a week. */
export const WEEKLY_GOALS = [1, 2, 3, 4, 5, 6, 7] as const;

/** Weeks in a row, ending with the latest, in which you met `goal`; this week counts once it's met. */
export function goalStreak(sessions: TrainingSession[], goal: number, now: Date = new Date()): number {
  const perWeek = new Map<number, number>();
  for (const session of sessions) {
    const key = mondayOf(new Date(session.finishedAt)).getTime();
    perWeek.set(key, (perWeek.get(key) ?? 0) + 1);
  }
  const cursor = mondayOf(now);
  if ((perWeek.get(cursor.getTime()) ?? 0) < goal) cursor.setDate(cursor.getDate() - 7);
  let streak = 0;
  while ((perWeek.get(cursor.getTime()) ?? 0) >= goal) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

/** Where a workout just finished leaves this week against your goal, for the workout's summary. */
export interface WeekAfter {
  /** Workouts this week, the one just finished included. */
  done: number;
  goal: number;
  /** This workout is the one that met the goal. */
  justMet: boolean;
  /** Weeks in a row the goal's been met, this one included once it is. */
  streak: number;
}

export function weekAfter(sessions: TrainingSession[], finished: TrainingSession, goal: number, now: Date = new Date()): WeekAfter {
  // The log may already hold the workout just finished, or not yet.
  const all = sessions.some((session) => session.id === finished.id) ? sessions : [...sessions, finished];
  const monday = mondayOf(now).getTime();
  const done = all.filter((session) => mondayOf(new Date(session.finishedAt)).getTime() === monday).length;
  const finishedThisWeek = mondayOf(new Date(finished.finishedAt)).getTime() === monday;
  return { done, goal, justMet: finishedThisWeek && done === goal, streak: goalStreak(all, goal, now) };
}

// --- Finding a workout in your history ------------------------------------------------

/** Lower case without accents, so "café" finds "Cafe". */
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Whether a logged workout matches a search: every word typed is in its
 * name, its gym's, your note on it or one of its exercises' names.
 */
export function matchesWorkout(session: TrainingSession, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = fold([session.name, session.gymName ?? '', session.note ?? '', ...session.exercises.map((logged) => exerciseName(logged.exerciseId))].join(' \n '));
  return words.every((word) => text.includes(word));
}

// --- Totals for a span (a month on Calendar and in History) --------------------------

export interface Totals {
  workouts: number;
  /** Start to finish, all told. */
  ms: number;
  sets: number;
  kg: number;
}

/** What some workouts add up to: how many, how long, how many sets and how much lifted. */
export function totalsOf(sessions: readonly TrainingSession[]): Totals {
  let ms = 0;
  let sets = 0;
  let kg = 0;
  for (const session of sessions) {
    ms += Math.max(0, Date.parse(session.finishedAt) - Date.parse(session.startedAt));
    sets += setCount(session);
    kg += volumeKg(session);
  }
  return { workouts: sessions.length, ms, sets, kg };
}

/** "9 h 40 min · 210 sets · 23,400 kg": the time, the sets, and the weight once there's some. */
export function totalsLine(totals: Totals, unit: 'kg' | 'lb'): string {
  const lifted = Math.round(fromKg(totals.kg, unit));
  return [durationLabel(totals.ms), `${totals.sets.toLocaleString('en')} ${totals.sets === 1 ? 'set' : 'sets'}`, ...(lifted > 0 ? [`${lifted.toLocaleString('en')} ${unit}`] : [])].join(' · ');
}

/** "1st", "2nd", "3rd", "11th", "22nd", "101st". */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n.toLocaleString('en')}${suffix}`;
}

/** Which workout of yours this one is, counting every one finished up to it (1 for your first). */
export function workoutNumber(sessions: TrainingSession[], finished: TrainingSession): number {
  const at = Date.parse(finished.finishedAt);
  return sessions.filter((session) => session.id !== finished.id && Date.parse(session.finishedAt) <= at).length + 1;
}

/** The most weeks in a row you've ever trained at least once. */
export function bestWeekStreak(sessions: TrainingSession[]): number {
  const weeks = [...new Set(sessions.map((session) => mondayOf(new Date(session.finishedAt)).getTime()))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let previous: number | null = null;
  for (const week of weeks) {
    // Weeks a clock change apart are 7 days give or take an hour.
    run = previous !== null && Math.abs(week - previous - 7 * DAY_MS) < 2 * 60 * 60 * 1000 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = week;
  }
  return best;
}

/**
 * Records each of the wanted workouts broke, against everything logged
 * before it (as its finish screen counted them). Only the workouts asked
 * for are worked out, so a long log's history list stays quick.
 */
export function recordsByWorkout(sessions: TrainingSession[], wanted: ReadonlySet<string>, timeline: Map<string, NewRecord[]> = recordsTimeline(sessions)): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of wanted) {
    const count = timeline.get(id)?.length ?? 0;
    if (count > 0) counts.set(id, count);
  }
  return counts;
}

// --- Milestones --------------------------------------------------------------------

/** Records you've broken over the whole log, counted the way the finish screen counts them. */
export function recordsEver(sessions: TrainingSession[], timeline: Map<string, NewRecord[]> = recordsTimeline(sessions)): number {
  let count = 0;
  for (const records of timeline.values()) count += records.length;
  return count;
}

export type MilestoneKind = 'workouts' | 'streak' | 'records' | 'sets';

export interface MilestoneLadder {
  kind: MilestoneKind;
  title: string;
  /** How many you have: workouts logged, best weeks in a row, records broken, sets logged. */
  have: number;
  /** Every step on the ladder, lowest first. */
  steps: number[];
  /** The steps you've passed. */
  reached: number[];
  /** The next one up, or null once you're past the top. */
  next: number | null;
  /** How the count reads: "12 workouts", "Longest run: 3 weeks". */
  label: string;
}

const LADDERS: Array<{ kind: MilestoneKind; title: string; steps: number[]; unit: [string, string] }> = [
  { kind: 'workouts', title: 'Workouts', steps: [1, 10, 25, 50, 100, 250], unit: ['workout', 'workouts'] },
  { kind: 'streak', title: 'Weeks in a row', steps: [2, 4, 8, 12, 26, 52], unit: ['week', 'weeks'] },
  { kind: 'records', title: 'Records broken', steps: [1, 10, 25, 50, 100], unit: ['record broken', 'records broken'] },
  { kind: 'sets', title: 'Sets logged', steps: [100, 500, 1000, 2500, 5000], unit: ['set logged', 'sets logged'] },
];

/** Your milestones: for each kind, the steps you've passed and how far to the next. */
export function milestones(sessions: TrainingSession[]): MilestoneLadder[] {
  const have: Record<MilestoneKind, number> = {
    workouts: sessions.length,
    streak: bestWeekStreak(sessions),
    records: recordsEver(sessions),
    sets: sessions.reduce((sum, session) => sum + setCount(session), 0),
  };
  return LADDERS.map(({ kind, title, steps, unit }) => {
    const count = have[kind];
    return {
      kind,
      title,
      have: count,
      steps,
      reached: steps.filter((step) => count >= step),
      next: steps.find((step) => count < step) ?? null,
      label: `${kind === 'streak' ? 'Longest run: ' : ''}${count.toLocaleString('en')} ${count === 1 ? unit[0] : unit[1]}`,
    };
  });
}

// --- Muscle balance ------------------------------------------------------------------

export interface MuscleSets {
  muscle: Muscle;
  label: string;
  /** Sets that worked it: one for each set where it's a main muscle, a half where it helps. */
  sets: number;
}

export interface MuscleBalance {
  muscles: MuscleSets[];
  /** Sets of exercises GymGO doesn't know the muscles of (named by you), left out rather than guessed. */
  unknownSets: number;
  /** Sessions in the window. */
  sessions: number;
  days: number;
}

/** The spans muscle balance looks over, each compared with the same span before it. */
export type BalancePeriod = '4w' | '3m' | '1y';

export const BALANCE_PERIODS: ReadonlyArray<{ id: BalancePeriod; label: string; days: number; spoken: string }> = [
  { id: '4w', label: '4 weeks', days: 28, spoken: 'the last 4 weeks' },
  { id: '3m', label: '3 months', days: 91, spoken: 'the last 3 months' },
  { id: '1y', label: 'Year', days: 365, spoken: 'the last year' },
];

/**
 * The sets a session gave each muscle, from the muscles each exercise works
 * in GymGO's own list: one for each set where it's a main muscle, a half
 * where it helps (the usual way of counting it). Sets of exercises GymGO
 * doesn't know the muscles of are added to `unknown`.
 */
function addSessionSets(session: TrainingSession, counts: Map<Muscle, number>, only?: Muscle): number {
  let unknown = 0;
  for (const logged of session.exercises) {
    const sets = workingSets(logged.sets).length;
    if (sets === 0) continue;
    const exercise = exerciseById(logged.exerciseId);
    if (!exercise) {
      unknown += sets;
      continue;
    }
    for (const muscle of exercise.primary) if (!only || muscle === only) counts.set(muscle, (counts.get(muscle) ?? 0) + sets);
    for (const muscle of exercise.secondary) if (!only || muscle === only) counts.set(muscle, (counts.get(muscle) ?? 0) + sets / 2);
  }
  return unknown;
}

/**
 * How your sets over the last `days` days (up to the end of `now`'s day)
 * split across your muscles. A muscle that an exercise works second counts
 * half a set.
 */
export function muscleBalance(sessions: TrainingSession[], days = 28, now: Date = new Date()): MuscleBalance {
  // Calendar days, so a clock change inside the span doesn't move its ends.
  const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)).getTime();
  const until = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const counts = new Map<Muscle, number>();
  let unknownSets = 0;
  let inWindow = 0;
  for (const session of sessions) {
    const at = Date.parse(session.finishedAt);
    if (at < since || at >= until) continue;
    inWindow += 1;
    unknownSets += addSessionSets(session, counts);
  }
  const muscles = MUSCLES.map(({ id, label }) => ({ muscle: id, label, sets: counts.get(id) ?? 0 })).sort(
    (a, b) => b.sets - a.sets || MUSCLES.findIndex((item) => item.id === a.muscle) - MUSCLES.findIndex((item) => item.id === b.muscle),
  );
  return { muscles, unknownSets, sessions: inWindow, days };
}

/** The six groups the muscles add up to, for the radar: one look at where the work goes. */
export const MUSCLE_GROUPS: ReadonlyArray<{ id: string; label: string; muscles: readonly Muscle[] }> = [
  { id: 'chest', label: 'Chest', muscles: ['chest'] },
  { id: 'shoulders', label: 'Shoulders', muscles: ['deltoids'] },
  { id: 'arms', label: 'Arms', muscles: ['biceps', 'triceps', 'forearm'] },
  { id: 'core', label: 'Core', muscles: ['abs', 'obliques'] },
  { id: 'legs', label: 'Legs', muscles: ['gluteal', 'quadriceps', 'hamstring', 'adductors', 'calves'] },
  { id: 'back', label: 'Back', muscles: ['upper-back', 'trapezius', 'lower-back'] },
];

/** A balance's sets by group, in MUSCLE_GROUPS' order. */
export function groupSets(balance: MuscleBalance): Array<{ id: string; label: string; sets: number }> {
  const of = new Map(balance.muscles.map((item) => [item.muscle, item.sets]));
  return MUSCLE_GROUPS.map((group) => ({ id: group.id, label: group.label, sets: group.muscles.reduce((sum, muscle) => sum + (of.get(muscle) ?? 0), 0) }));
}

/** Muscle balance over the last `days` days, and over the same number of days just before them. */
export function muscleBalanceWithBefore(sessions: TrainingSession[], days = 28, now: Date = new Date()): { now: MuscleBalance; before: MuscleBalance } {
  const end = new Date(dayStart(now));
  end.setDate(end.getDate() - days);
  return { now: muscleBalance(sessions, days, now), before: muscleBalance(sessions, days, end) };
}

export interface MuscleWeek {
  /** The week's first day, at midnight (from your first day of the week). */
  start: number;
  sets: number;
}

/** One muscle's sets week by week, the oldest of the last `weeks` weeks first and this week last. */
export function weeklyMuscleSets(sessions: TrainingSession[], muscle: Muscle, weeks = 12, now: Date = new Date()): MuscleWeek[] {
  const starts: number[] = [];
  const thisWeek = weekStartOf(now);
  for (let back = weeks - 1; back >= 0; back -= 1) {
    const start = new Date(thisWeek);
    start.setDate(start.getDate() - back * 7);
    starts.push(start.getTime());
  }
  const counts = new Map<number, Map<Muscle, number>>(starts.map((start) => [start, new Map()]));
  for (const session of sessions) {
    const week = counts.get(weekStartOf(new Date(session.finishedAt)).getTime());
    if (week) addSessionSets(session, week, muscle);
  }
  return starts.map((start) => ({ start, sets: counts.get(start)!.get(muscle) ?? 0 }));
}

// --- Sharing a workout ------------------------------------------------------------------

const RECORD_KIND: Record<NewRecord['kind'], string> = { heaviest: 'heaviest yet', e1rm: 'strongest set yet', volume: 'biggest set yet', reps: 'most reps yet', assist: 'least help yet', longest: 'longest yet', furthest: 'furthest yet' };

/**
 * A finished workout as a few lines of plain text to send a friend: what,
 * how long, how much, any records, then each exercise's sets. Only what you
 * logged; no gym, place or time of day, since a message can travel further
 * than you meant it to.
 */
export function workoutShareText(session: TrainingSession, records: NewRecord[]): string {
  const unit = session.unit;
  const sets = setCount(session);
  const volume = fromKg(volumeKg(session), unit);
  const lines = [
    [session.name, durationLabel(Date.parse(session.finishedAt) - Date.parse(session.startedAt)), `${sets} set${sets === 1 ? '' : 's'}`, volume > 0 ? `${Math.round(volume).toLocaleString('en')} ${unit} lifted` : null]
      .filter(Boolean)
      .join(' · '),
  ];
  if (records.length > 0) {
    lines.push(`New record${records.length === 1 ? '' : 's'}: ${records.map((record) => `${exerciseName(record.exerciseId)} (${RECORD_KIND[record.kind]})`).join(', ')}`);
  }
  lines.push('');
  for (const logged of session.exercises) lines.push(`${exerciseName(logged.exerciseId)}: ${setsSummary(logged.sets, unit, addsWeight(logged.exerciseId), logged.exerciseId)}`);
  lines.push('', 'Logged with GymGO');
  return lines.join('\n');
}

// --- Your log as a spreadsheet ----------------------------------------------------------

const csvCell = (value: string | number | null) => {
  const text = value === null ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/**
 * Your whole log as CSV, a row a set, oldest first, for a spreadsheet: the
 * date and time it finished, the workout, the exercise, the set's number,
 * weight and unit (blank for body weight, never zero) and reps, and your
 * note on the workout (on each of its rows, so a sort or filter keeps it).
 * A set by the clock or the tape (a plank, a carry) has its seconds or
 * metres in the last two columns, after the note, so older sheets' columns
 * stay where they were.
 */
export function logToCsv(sessions: TrainingSession[]): string {
  const rows: Array<Array<string | number | null>> = [['date', 'time', 'workout', 'exercise', 'set', 'weight', 'unit', 'reps', 'type', 'rpe', 'note', 'seconds', 'metres']];
  const ordered = [...sessions].sort((a, b) => (a.finishedAt < b.finishedAt ? -1 : a.finishedAt > b.finishedAt ? 1 : 0));
  for (const session of ordered) {
    const finished = new Date(session.finishedAt);
    const date = `${finished.getFullYear()}-${String(finished.getMonth() + 1).padStart(2, '0')}-${String(finished.getDate()).padStart(2, '0')}`;
    const time = `${String(finished.getHours()).padStart(2, '0')}:${String(finished.getMinutes()).padStart(2, '0')}`;
    for (const logged of session.exercises) {
      logged.sets.forEach((set, index) => {
        const type = set.kind === 'warmup' ? 'warm-up' : set.kind === 'drop' ? 'drop set' : set.kind === 'failure' ? 'failure' : 'normal';
        rows.push([date, time, session.name, exerciseName(logged.exerciseId), index + 1, set.weight, set.weight === null ? null : session.unit, set.reps, type, set.rpe ?? null, session.note ?? null, set.seconds ?? null, set.metres ?? null]);
      });
    }
  }
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}

// --- Your week, to share ------------------------------------------------------------

export interface WeekRecap {
  /** Monday of the week, local midnight. */
  start: number;
  /** This week, or last week while this one has nothing in it yet (a Monday morning). */
  which: 'this' | 'last';
  workouts: number;
  sets: number;
  volumeKg: number;
  /** Time spent training, start to finish of each workout. */
  minutes: number;
  /** Personal records broken that week (against everything before each workout). */
  records: number;
  /** Weeks in a row with a workout, now. */
  streakWeeks: number;
  /** Gyms checked in at that week, and how many of them were new to the collection. */
  gymsVisited: number;
  newGyms: number;
  /** The best card among the gyms checked in at that week: rarest, then foil, then the latest. */
  bestCard: CollectedGym | null;
}

const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function recapFor(monday: Date, which: 'this' | 'last', sessions: TrainingSession[], collection: Collection, now: Date): WeekRecap {
  const start = monday.getTime();
  const end = new Date(monday);
  end.setDate(end.getDate() + 7);
  const inWeek = sessions.filter((session) => {
    const at = new Date(session.finishedAt).getTime();
    return at >= start && at < end.getTime();
  });
  const days = new Set<string>();
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(monday);
    day.setDate(day.getDate() + offset);
    days.add(localDay(day));
  }
  const visited = Object.values(collection).filter((entry) => entry.days.some((day) => days.has(day)));
  const score = (entry: CollectedGym) => {
    const look = cardFor(entry);
    return rarityRank(look.rarity) * 2 + (look.foil ? 1 : 0);
  };
  const bestCard = [...visited].sort((a, b) => score(b) - score(a) || (a.lastAt < b.lastAt ? 1 : -1))[0] ?? null;
  return {
    start,
    which,
    workouts: inWeek.length,
    sets: inWeek.reduce((sum, session) => sum + setCount(session), 0),
    volumeKg: inWeek.reduce((sum, session) => sum + volumeKg(session), 0),
    minutes: Math.round(inWeek.reduce((sum, session) => sum + Math.max(0, Date.parse(session.finishedAt) - Date.parse(session.startedAt)), 0) / 60_000),
    records: (() => {
      const timeline = recordsTimeline(sessions);
      return inWeek.reduce((sum, session) => sum + (timeline.get(session.id)?.length ?? 0), 0);
    })(),
    streakWeeks: streakOf(sessions, now).weeks,
    gymsVisited: visited.length,
    newGyms: visited.filter((entry) => entry.days[0] !== undefined && days.has(entry.days[0])).length,
    bestCard,
  };
}

/**
 * Your week in numbers, for a picture to share: this week's, or last week's
 * while this one is still empty. Null when neither has a workout or a
 * check-in. Counted from your own log and collection only.
 */
export function weekRecap(sessions: TrainingSession[], collection: Collection, now: Date = new Date()): WeekRecap | null {
  const thisMonday = mondayOf(now);
  const current = recapFor(thisMonday, 'this', sessions, collection, now);
  if (current.workouts > 0 || current.gymsVisited > 0) return current;
  const lastMonday = new Date(thisMonday);
  lastMonday.setDate(lastMonday.getDate() - 7);
  const last = recapFor(lastMonday, 'last', sessions, collection, now);
  return last.workouts > 0 || last.gymsVisited > 0 ? last : null;
}

/** "6–12 Oct", or "29 Sep – 5 Oct" across months. */
export function weekRange(start: number): string {
  const monday = new Date(start);
  const sunday = new Date(start);
  sunday.setDate(sunday.getDate() + 6);
  const month = (date: Date) => date.toLocaleDateString('en-AU', { month: 'short' });
  return monday.getMonth() === sunday.getMonth()
    ? `${monday.getDate()}–${sunday.getDate()} ${month(sunday)}`
    : `${monday.getDate()} ${month(monday)} – ${sunday.getDate()} ${month(sunday)}`;
}
