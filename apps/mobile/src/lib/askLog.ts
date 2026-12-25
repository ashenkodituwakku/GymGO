/**
 * Questions about your own training, answered from your log as you type
 * them in the command palette (components/CommandPalette.tsx):
 *
 *   "best bench", "heaviest squat in october", "deadlift pr this year"
 *   "when did I last squat", "last leg day", "last time I trained back"
 *   "how many workouts this month", "chest sets last week", "squat reps in 2026"
 *   "volume this month", "how much did I bench last week"
 *   "time trained last month", "average workout"
 *
 * It's worked out on the device by rule, never guessed by a model: every
 * word has to be one it knows (a kind of question, an exercise, a muscle, a
 * workout's name, a time), or there's no answer and it's left to the search.
 * Records are the Progress page's own (personalRecords), warm-ups left out.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { formatDate } from './dates';
import { otherNames } from './exerciseNames';
import { SHORT } from './quickLog';
import { fold } from './suggest';
import { workoutTitle } from './templates';
import {
  durationLabel,
  fromKg,
  formatWeight,
  personalRecords,
  secondsLabel,
  setLine,
  setsSummary,
  toKg,
  workingSets,
  type LoggedSet,
  type TrainingSession,
  type WeightUnit,
} from './training';
import { weekStartOf } from './weekStart';
import { EXERCISES, MUSCLES, addsWeight, exerciseById, exerciseName, ownExercises, type Exercise, type Muscle } from './workout';

export interface LogAnswer {
  title: string;
  detail: string;
  go:
    | { route: '/progress/[exercise]'; params: { exercise: string } }
    | { route: '/session-edit'; params: { id: string } }
    | { route: '/calendar' | '/month' | '/progress' };
}

// --- When ----------------------------------------------------------------------------

interface Period {
  from: number;
  to: number;
  /** As it reads after a figure: "in October", "this week"; empty for all time. */
  said: string;
  /** The same length just before, to set the figure beside: "the week before". */
  before?: { from: number; to: number; said: string };
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const monthOf = (word: string): number => (word.length >= 3 ? MONTHS.findIndex((month) => month === word || (word.length <= 4 && month.startsWith(word))) : -1);
const NUMBERS: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const ALL: Period = { from: 0, to: Number.POSITIVE_INFINITY, said: '' };

/** The time a question asks about, and the words left without it. */
function periodIn(words: readonly string[], now: Date): { period: Period; rest: string[] } | null {
  const [year, month, date] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const day = (offset: number) => new Date(year, month, date + offset).getTime();
  const months = (offset: number) => new Date(year, month + offset, 1).getTime();
  const years = (offset: number) => new Date(year + offset, 0, 1).getTime();
  const weekDate = weekStartOf(now);
  const week = (offset: number) => new Date(weekDate.getFullYear(), weekDate.getMonth(), weekDate.getDate() + offset * 7).getTime();
  const end = now.getTime() + 1;
  const cut = (at: number, length: number, period: Period) => ({ period, rest: [...words.slice(0, at), ...words.slice(at + length)] });

  for (let at = 0; at < words.length; at += 1) {
    const [word, next, third, fourth] = words.slice(at, at + 4) as [string, string?, string?, string?];
    // "in october" and "october" are the same words with one more: the joining word goes with it.
    const joined = word === 'in' || word === 'during' || word === 'over' || word === 'for' || word === 'on' ? 1 : 0;
    const [first, second, after] = joined ? [next, third, fourth] : [word, next, third];
    if (!first) continue;
    if (first === 'today') return cut(at, joined + 1, { from: day(0), to: end, said: 'today' });
    if (first === 'yesterday') return cut(at, joined + 1, { from: day(-1), to: day(0), said: 'yesterday' });
    if (first === 'ever' || (first === 'all' && second === 'time') || (first === 'in' && second === 'total') || first === 'overall')
      return cut(at, joined + (second === 'time' || second === 'total' ? 2 : 1), ALL);
    if (first === 'this' && second === 'week') return cut(at, joined + 2, { from: week(0), to: end, said: 'this week' });
    if (first === 'this' && second === 'month') return cut(at, joined + 2, { from: months(0), to: end, said: 'this month' });
    if (first === 'this' && second === 'year') return cut(at, joined + 2, { from: years(0), to: end, said: 'this year' });
    if (first === 'last' && second === 'week')
      return cut(at, joined + 2, { from: week(-1), to: week(0), said: 'last week', before: { from: week(-2), to: week(-1), said: 'the week before' } });
    if (first === 'last' && second === 'month')
      return cut(at, joined + 2, { from: months(-1), to: months(0), said: 'last month', before: { from: months(-2), to: months(-1), said: 'the month before' } });
    if (first === 'last' && second === 'year')
      return cut(at, joined + 2, { from: years(-1), to: years(0), said: 'last year', before: { from: years(-2), to: years(-1), said: 'the year before' } });
    // "the last 4 weeks", "past 30 days", "last three months"
    if ((first === 'last' || first === 'past') && second && after) {
      const count = /^\d{1,3}$/.test(second) ? Number(second) : (NUMBERS[second] ?? 0);
      const unit = /^(day|week|month|year)s?$/.exec(after)?.[1];
      if (count > 0 && unit) {
        const back = (n: number) =>
          unit === 'day'
            ? day(-n + 1)
            : unit === 'week'
              ? day(-n * 7 + 1)
              : unit === 'month'
                ? new Date(year, month - n, date).getTime()
                : new Date(year - n, month, date).getTime();
        const said = `the ${count} ${unit}${count === 1 ? '' : 's'} before`;
        return cut(at, joined + 3, {
          from: back(count),
          to: end,
          said: `in the last ${count === 1 ? '' : `${count} `}${unit}${count === 1 ? '' : 's'}`,
          before: { from: back(count * 2), to: back(count), said },
        });
      }
    }
    // "in october", "since march", "in october 2025", "in 2025"
    const since = word === 'since';
    const named = since ? next : first;
    const namedYear = since ? third : second;
    if (since || joined || at > 0) {
      const which = named ? monthOf(named) : -1;
      if (which >= 0) {
        const given = namedYear && /^20\d\d$/.test(namedYear) ? Number(namedYear) : null;
        const of = given ?? (which > month ? year - 1 : year);
        const from = new Date(of, which, 1).getTime();
        const label = `${MONTHS[which]![0]!.toUpperCase()}${MONTHS[which]!.slice(1)}${of === year ? '' : ` ${of}`}`;
        const length = (since || joined ? 2 : 1) + (given ? 1 : 0);
        if (since) return cut(at, length, { from, to: end, said: `since ${label}` });
        const prior = new Date(of, which - 1, 1);
        return cut(at, length, {
          from,
          to: Math.min(end, new Date(of, which + 1, 1).getTime()),
          said: `in ${label}`,
          ...(from < months(0) ? { before: { from: prior.getTime(), to: from, said: 'the month before' } } : {}),
        });
      }
      if (named && /^20\d\d$/.test(named)) {
        const of = Number(named);
        return cut(
          at,
          since || joined ? 2 : 1,
          since
            ? { from: new Date(of, 0, 1).getTime(), to: end, said: `since ${of}` }
            : { from: new Date(of, 0, 1).getTime(), to: Math.min(end, new Date(of + 1, 0, 1).getTime()), said: `in ${of}` },
        );
      }
    }
  }
  return { period: ALL, rest: [...words] };
}

// --- What about ----------------------------------------------------------------------

type Subject = { kind: 'exercise'; id: string } | { kind: 'muscle'; ids: Muscle[]; label: string } | { kind: 'workout'; name: string } | { kind: 'all' };

const MUSCLE_WORDS: Record<string, Muscle[]> = {
  back: ['upper-back', 'lower-back', 'trapezius'],
  lats: ['upper-back'],
  legs: ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductors'],
  leg: ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductors'],
  arms: ['biceps', 'triceps', 'forearm'],
  arm: ['biceps', 'triceps', 'forearm'],
  core: ['abs', 'obliques'],
  delts: ['deltoids'],
  shoulder: ['deltoids'],
  pecs: ['chest'],
  glute: ['gluteal'],
  quad: ['quadriceps'],
  hamstring: ['hamstring'],
  hams: ['hamstring'],
  calf: ['calves'],
  bicep: ['biceps'],
  tricep: ['triceps'],
  trap: ['trapezius'],
  forearm: ['forearm'],
  ab: ['abs'],
};
for (const { id, label } of MUSCLES) MUSCLE_WORDS[fold(label)] = [id];

const forms = (word: string) => [
  word,
  ...(word.length > 2 && word.endsWith('s') && !word.endsWith('ss') ? [word.slice(0, -1)] : []),
  ...(word.length > 4 && word.endsWith('es') ? [word.slice(0, -2)] : []),
  ...(word.length > 5 && word.endsWith('ed') ? [word.slice(0, -2), word.slice(0, -1)] : []),
  ...(word.length > 6 && word.endsWith('ing') ? [word.slice(0, -3)] : []),
];

/** An exercise named in full by these words, one you've done before one you haven't. */
function exerciseFor(said: readonly string[], done: ReadonlySet<string>): string | null {
  const phrase = said.join(' ');
  const short =
    SHORT[phrase] ??
    SHORT[said.join('')] ??
    (said.length === 1
      ? forms(said[0]!)
          .map((form) => SHORT[form])
          .find(Boolean)
      : undefined);
  if (short && done.has(short)) return short;
  let best: { id: string; score: number } | null = null;
  for (const exercise of [...EXERCISES, ...ownExercises()] as Exercise[]) {
    for (const name of [exercise.name, ...otherNames(exercise.id)]) {
      const words = fold(name).split(' ');
      if (!said.every((word) => words.some((each) => forms(word).some((form) => forms(each).includes(form))))) continue;
      const score = (done.has(exercise.id) ? 100 : 0) + (exercise.id === short ? 50 : 0) - words.length;
      if (!best || score > best.score) best = { id: exercise.id, score };
    }
  }
  return best?.id ?? short ?? null;
}

function subjectOf(words: readonly string[], sessions: readonly TrainingSession[]): Subject | null {
  if (words.length === 0) return { kind: 'all' };
  const phrase = words.join(' ');
  // "leg day", "push workouts": a workout by its name, else (leg day) its muscles.
  const last = words.at(-1)!;
  if (words.length > 1 && /^(day|days|workout|workouts|session|sessions)$/.test(last)) {
    const bare = words.slice(0, -1).join(' ');
    const named = sessions.find((session) => {
      const title = fold(workoutTitle(session.name).title);
      return title === phrase || title === bare || title === `${bare} day` || title === `${bare}s day` || title === `${bare}s`;
    });
    if (named) return { kind: 'workout', name: workoutTitle(named.name).title };
    return subjectOf(words.slice(0, -1), sessions);
  }
  const muscle =
    MUSCLE_WORDS[phrase] ??
    (words.length === 1
      ? forms(phrase)
          .map((form) => MUSCLE_WORDS[form])
          .find(Boolean)
      : undefined);
  if (muscle) return { kind: 'muscle', ids: muscle, label: phrase };
  const done = new Set(sessions.flatMap((session) => session.exercises.map((logged) => logged.exerciseId)));
  const id = exerciseFor(words, done);
  if (id) return { kind: 'exercise', id };
  const session = sessions.find((each) => fold(workoutTitle(each.name).title) === phrase);
  return session ? { kind: 'workout', name: workoutTitle(session.name).title } : null;
}

// --- The question ----------------------------------------------------------------------

type Ask = 'best' | 'last' | 'workouts' | 'sets' | 'reps' | 'volume' | 'time' | 'average' | 'did';

const FILLER = new Set([
  'i',
  'my',
  'me',
  'did',
  'do',
  'have',
  'has',
  'ive',
  'the',
  'a',
  'an',
  'is',
  'was',
  'were',
  'are',
  'of',
  'at',
  'on',
  'for',
  'with',
  'been',
  'what',
  'whats',
  'show',
  'done',
  'doing',
  'to',
  'total',
  'much',
  'many',
  'how',
  'you',
  'been',
  'in',
]);

/** What's asked for, and the words left without it; null for words that aren't a question about a log. */
function askOf(line: string): { ask: Ask; rest: string } | null {
  const rules: Array<[RegExp, Ask]> = [
    [
      /\b(?:average|usual|typical) (?:workout|session)(?: length| time)?\b|\bhow long (?:is|are|do|does) (?:my |a )?(?:usual |average )?(?:workouts?|sessions?)(?: take| last)?\b/,
      'average',
    ],
    [
      /\bwhen (?:did|was) (?:i |my |the )?last(?: time)?(?: i)?\b|\bwhen (?:did|was) i\b|\bhow long (?:ago|since)(?: did| was)?(?: i| my)?(?: last)?\b|\blast time(?: i)?\b/,
      'last',
    ],
    [/\b(?:best|heaviest|max|maximum|strongest|record|records|pb|pr|personal best|personal record|most weight|longest|biggest)\b/, 'best'],
    [/\b(?:how many )?sets\b/, 'sets'],
    [/\b(?:how many )?reps\b/, 'reps'],
    [/\b(?:volume|tonnage|weight lifted|kilos lifted|kg lifted|how much (?:weight )?(?:did i |have i )?(?:lifted|lift|moved|move)|lifted)\b/, 'volume'],
    [
      /\b(?:how long (?:did i|have i) (?:train|trained|work out|spent|spend)(?: training| at the gym)?|time (?:trained|training|spent training)|hours(?: trained| training)?|minutes(?: trained| training)?)\b/,
      'time',
    ],
    [/\bhow (?:many times|often)\b|\bhow many days\b/, 'workouts'],
    [/\bhow much\b/, 'volume'],
    [/^(?:how many )?(?:workouts|sessions)\b|\bhow many\b|\bcount\b/, 'workouts'],
    [/^(?:the )?last\b(?! (?:week|month|year|\d|two|three|four|six)\b)/, 'last'],
  ];
  for (const [rule, ask] of rules) if (rule.test(line)) return { ask, rest: line.replace(rule, ' ') };
  return null;
}

const plural = (count: number, one: string) => `${count.toLocaleString('en')} ${one}${count === 1 ? '' : 's'}`;
const lowerFirst = (text: string) => (text ? text[0]!.toLowerCase() + text.slice(1) : text);

export function askLog(text: string, sessions: readonly TrainingSession[], unit: WeightUnit, now: Date = new Date()): LogAnswer | null {
  const line = fold(text);
  if (line.length < 5 || !line.includes(' ')) return null;
  const asked = askOf(line);
  if (!asked) return null;
  const { ask } = asked;
  const time = periodIn(asked.rest.split(' ').filter(Boolean), now);
  if (!time) return null;
  const { period } = time;
  const left = time.rest.filter(
    (word) =>
      !FILLER.has(word) &&
      !(ask !== 'last' && /^(workouts?|sessions?|train(?:ed|ing)?|lift(?:s|ed)?|gym|times?|worked|work|out)$/.test(word)) &&
      !(ask === 'last' && /^(train(?:ed|ing)?|hit|worked|work|out|time)$/.test(word)),
  );
  const subject = subjectOf(left, sessions);
  if (!subject) return null;

  const day = (iso: string) => {
    const date = new Date(iso);
    const days = Math.round(
      (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / 86_400_000,
    );
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return formatDate(date, {
      weekday: days < 7 ? 'long' : 'short',
      day: 'numeric',
      month: 'short',
      ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
    });
  };
  const ago = (iso: string) => {
    const days = Math.round((new Date(now.toDateString()).getTime() - new Date(new Date(iso).toDateString()).getTime()) / 86_400_000);
    return days < 2 ? '' : days < 14 ? `${days} days ago` : days < 60 ? `${Math.round(days / 7)} weeks ago` : `${Math.round(days / 30.4)} months ago`;
  };
  const during = (from: number, to: number) => sessions.filter((session) => Date.parse(session.finishedAt) >= from && Date.parse(session.finishedAt) < to);
  const muscles = subject.kind === 'muscle' ? new Set(subject.ids) : null;
  const counts = (exerciseId: string) =>
    subject.kind === 'exercise' ? exerciseId === subject.id : muscles ? Boolean(exerciseById(exerciseId)?.primary.some((muscle) => muscles.has(muscle))) : true;
  const about = (list: readonly TrainingSession[]) =>
    subject.kind === 'workout'
      ? list.filter((session) => workoutTitle(session.name).title === subject.name)
      : list.filter((session) => session.exercises.some((logged) => counts(logged.exerciseId) && workingSets(logged.sets).length > 0));
  const found = about(during(period.from, period.to));
  const name = subject.kind === 'exercise' ? exerciseName(subject.id) : subject.kind === 'muscle' ? subject.label : subject.kind === 'workout' ? subject.name : '';
  const when = period.said ? ` ${period.said}` : '';
  const go: LogAnswer['go'] =
    subject.kind === 'exercise'
      ? { route: '/progress/[exercise]', params: { exercise: subject.id } }
      : ask === 'volume' || ask === 'time'
        ? { route: '/month' }
        : { route: '/calendar' };
  const none = (what: string): LogAnswer => ({ title: `${what}${when}`, detail: 'From your log', go });

  if (ask === 'last') {
    const last = [...found].sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt))[0];
    if (!last) return subject.kind === 'all' ? null : none(`No ${subject.kind === 'exercise' ? lowerFirst(name) : name} logged`);
    const logged = subject.kind === 'exercise' ? last.exercises.find((each) => each.exerciseId === subject.id) : undefined;
    const what = logged
      ? setsSummary(workingSets(logged.sets), last.unit, addsWeight(logged.exerciseId), logged.exerciseId)
      : subject.kind === 'muscle'
        ? last.exercises
            .filter((each) => counts(each.exerciseId))
            .map((each) => exerciseName(each.exerciseId))
            .join(', ')
        : plural(last.exercises.length, 'exercise');
    return {
      title: [day(last.finishedAt), ago(last.finishedAt)].filter(Boolean).join(', '),
      detail: `${subject.kind === 'exercise' ? name : workoutTitle(last.name).title} · ${what}`,
      go: subject.kind === 'exercise' ? go : { route: '/session-edit', params: { id: last.id } },
    };
  }

  if (ask === 'best') {
    if (subject.kind !== 'exercise') return null;
    const record = personalRecords(found as TrainingSession[]).get(subject.id);
    if (!record) return none(`No ${lowerFirst(name)} logged`);
    const from = (title: string, date: string, extra = ''): LogAnswer => ({ title, detail: [`${name}${when}`, day(date), extra].filter(Boolean).join(' · '), go });
    if (record.heaviestSet) {
      const { weight, reps, unit: at, date } = record.heaviestSet;
      const shown = at === unit ? weight : Number(fromKg(toKg(weight, at), unit).toFixed(1));
      const most = record.e1rmKg !== null && reps > 1 ? `about ${formatWeight(Math.round(fromKg(record.e1rmKg, unit)), unit)} for one rep` : '';
      return from(setLine({ weight: shown, reps } as LoggedSet, unit, addsWeight(subject.id), subject.id), date, most);
    }
    if (record.longestSeconds !== null && record.longestDate) return from(secondsLabel(record.longestSeconds), record.longestDate);
    if (record.furthestMetres !== null && record.furthestDate) return from(`${record.furthestMetres.toLocaleString('en')} m`, record.furthestDate);
    if (record.leastAssistSet)
      return from(
        setLine({ weight: record.leastAssistSet.weight, reps: record.leastAssistSet.reps } as LoggedSet, record.leastAssistSet.unit, false, subject.id),
        record.leastAssistSet.date,
      );
    return record.mostReps !== null ? { title: plural(record.mostReps, 'rep'), detail: `${name}${when} · the most in one set`, go } : null;
  }

  if (ask === 'average') {
    if (subject.kind === 'exercise' || subject.kind === 'muscle' || found.length === 0) return null;
    // Left running overnight says nothing about how long you train.
    const lengths = found.map((session) => Date.parse(session.finishedAt) - Date.parse(session.startedAt)).filter((ms) => ms > 0 && ms < 4 * 3_600_000);
    if (lengths.length === 0) return null;
    return {
      title: durationLabel(lengths.reduce((sum, ms) => sum + ms, 0) / lengths.length),
      detail: `${name || 'Average workout'}${when} · over ${plural(lengths.length, 'workout')}`,
      go: { route: '/calendar' },
    };
  }

  const figure = (list: readonly TrainingSession[]): number => {
    if (ask === 'workouts') return list.length;
    if (ask === 'time')
      return list.reduce((sum, session) => sum + Math.max(0, Math.min(4 * 3_600_000, Date.parse(session.finishedAt) - Date.parse(session.startedAt))), 0);
    let total = 0;
    for (const session of list) {
      for (const logged of session.exercises) {
        if (subject.kind !== 'workout' && !counts(logged.exerciseId)) continue;
        for (const set of workingSets(logged.sets))
          total +=
            ask === 'sets'
              ? 1
              : ask === 'reps'
                ? set.seconds || set.metres
                  ? 0
                  : set.reps
                : set.weight !== null && set.weight > 0
                  ? toKg(set.weight, session.unit) * set.reps
                  : 0;
      }
    }
    return total;
  };
  if (ask === 'time' && (subject.kind === 'exercise' || subject.kind === 'muscle')) return null;
  const write = (value: number) =>
    ask === 'time'
      ? value
        ? durationLabel(value)
        : 'No time'
      : ask === 'volume'
        ? `${Math.round(fromKg(value, unit)).toLocaleString('en')}\u00a0${unit}`
        : plural(value, ask === 'workouts' ? (subject.kind === 'all' ? 'workout' : 'time') : ask === 'sets' ? 'set' : 'rep');
  const value = figure(found);
  const before = period.before ? figure(about(during(period.before.from, period.before.to))) : null;
  const compared = before !== null && period.before && (value > 0 || before > 0) ? `${write(before)} ${period.before.said}` : '';
  const what =
    subject.kind === 'all'
      ? { workouts: 'Workouts', sets: 'Sets', reps: 'Reps', volume: 'Lifted', time: 'Time trained' }[ask as 'sets']
      : name[0]!.toUpperCase() + name.slice(1);
  return {
    title: write(value),
    detail: [`${what}${when || ' in all'}`, subject.kind === 'muscle' && ask !== 'workouts' ? 'as the main muscle' : '', compared].filter(Boolean).join(' · '),
    go,
  };
}
