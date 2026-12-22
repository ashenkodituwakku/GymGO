/**
 * Your milestones as medals (app/medals.tsx): one for each step of each
 * ladder in lib/insights.ts, with the workout that earned it. Worked out from
 * the log, so nothing is kept anywhere: a workout you delete takes its medal
 * with it.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { milestones, type MilestoneKind } from './insights';
import { byFinish } from '@gymgo/domain';
import { recordsTimeline, setCount, type TrainingSession } from './training';
import { weekStartOf } from './weekStart';

export type Metal = 'bronze' | 'silver' | 'gold' | 'platinum' | 'rose' | 'midnight';
/** Lowest step first; the ladders have up to six. */
export const METALS: readonly Metal[] = ['bronze', 'silver', 'gold', 'platinum', 'rose', 'midnight'];

const WEEK = 7 * 24 * 60 * 60_000;

export interface Medal {
  /** "workouts-100", as in a link to it. */
  id: string;
  kind: MilestoneKind | 'promise';
  step: number;
  metal: Metal;
  /** "100 workouts". */
  name: string;
  /** What's struck on it under the number: "WORKOUTS". */
  word: string;
  /** The workout that earned it (none for a promise), or null while it's still ahead. */
  earned: { sessionId: string | null; at: string } | null;
  /** How many so far, towards `step`. */
  have: number;
}

export interface MedalShelf {
  kind: MilestoneKind;
  title: string;
  medals: Medal[];
}

const WORDS: Record<MilestoneKind, [string, string]> = {
  workouts: ['workout', 'workouts'],
  streak: ['week in a row', 'weeks in a row'],
  records: ['record', 'records'],
  sets: ['set', 'sets'],
};

export function medalShelves(sessions: TrainingSession[]): MedalShelf[] {
  const log = [...sessions].sort(byFinish);
  const timeline = recordsTimeline(log);
  // Each count as it stood after every workout, in the order they were finished.
  const counts: Record<MilestoneKind, number[]> = { workouts: [], streak: [], records: [], sets: [] };
  let [sets, records, run, best] = [0, 0, 0, 0];
  let week: number | null = null;
  log.forEach((session, at) => {
    sets += setCount(session);
    records += timeline.get(session.id)?.length ?? 0;
    const start = weekStartOf(new Date(session.finishedAt)).getTime();
    if (start !== week) run = week !== null && Math.round((start - week) / WEEK) === 1 ? run + 1 : 1;
    week = start;
    best = Math.max(best, run);
    counts.workouts.push(at + 1);
    counts.sets.push(sets);
    counts.records.push(records);
    counts.streak.push(best);
  });
  return milestones(sessions).map(({ kind, title, steps, have }) => ({
    kind,
    title,
    medals: steps.map((step, order): Medal => {
      const at = counts[kind].findIndex((count) => count >= step);
      const session = log[at];
      const word = WORDS[kind][step === 1 ? 0 : 1];
      return {
        id: `${kind}-${step}`,
        kind,
        step,
        metal: METALS[Math.min(order, METALS.length - 1)]!,
        name: `${step.toLocaleString('en')} ${word}`,
        word: word.toUpperCase(),
        earned: session ? { sessionId: session.id, at: session.finishedAt } : null,
        have,
      };
    }),
  }));
}

/** The promise made in the welcome (lib/promise.ts), as the medal it was struck into. */
export function promiseMedal({ days, at }: { days: number; at: string }): Medal {
  const word = days === 1 ? 'day a week' : 'days a week';
  return { id: 'promise', kind: 'promise', step: days, metal: 'gold', name: `${days} ${word}`, word: word.toUpperCase(), earned: { sessionId: null, at }, have: days };
}

/** The medals this workout earned, hardest first. */
export const medalsFrom = (sessions: TrainingSession[], sessionId: string): Medal[] =>
  medalShelves(sessions)
    .flatMap((shelf) => shelf.medals)
    .filter((medal) => medal.earned?.sessionId === sessionId)
    .sort((a, b) => METALS.indexOf(b.metal) - METALS.indexOf(a.metal));

/** The one to show first: the latest earned (the harder of two from one workout), else the nearest ahead. */
export function firstMedal(shelves: MedalShelf[]): Medal {
  const all = shelves.flatMap((shelf) => shelf.medals);
  const earned = all.filter((medal) => medal.earned).sort((a, b) => (a.earned!.at < b.earned!.at ? 1 : a.earned!.at > b.earned!.at ? -1 : METALS.indexOf(b.metal) - METALS.indexOf(a.metal)));
  return earned[0] ?? [...all].sort((a, b) => b.have / b.step - a.have / a.step)[0]!;
}
