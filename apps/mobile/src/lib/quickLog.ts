/**
 * Quick log (components/QuickLog.tsx): a set said or typed the way people
 * say them in a gym, turned into the workout's own sets.
 *
 *   "80 for 8"                     the exercise that's next, 80 × 8
 *   "bench 80 x 8, 8, 6"           three sets of bench press at 80
 *   "squat 3x5 at 100", "80 x 8 for 3 sets", "60 x 8, 70 x 6, 80 x 4"
 *   "pull ups 10 8 8", "pull ups plus 10 kg for 6"
 *   "plank 3 x 45 seconds", "1:30 with 10 kg", "farmers 32 kg 40 m"
 *   "treadmill 5 km in 25:30"
 *   "eighty two and a half kilos for eight reps" (dictation)
 *   "warm up 40 x 10", "bench 80 x 8, drop 60 x 12", "8 to failure", "rpe 8"
 *   "bench 80 x 8 then rows 30 x 10", "same again"
 *
 * It logs, ticked, so a wrong reading is worse than none. Each part of a
 * line becomes a row of signs, one for each number (what its unit says it
 * is) and each word between them, and the whole row has to fit one of a few
 * patterns: a number it can't place, or two readings as good as each other,
 * and it asks. A weight left out comes only from the set's own box, the set
 * above or the saved workout; reps are never filled in.
 *
 * No React here, so it's unit-tested in Node.
 */

import type { ActiveItem } from './activeSession';
import { addedPlan } from './exerciseLibrary';
import { otherNames } from './exerciseNames';
import { nextUp } from './supersets';
import { RPE_VALUES, clockLabel, workingIndex, type DraftSet, type SetKind, type WeightUnit } from './training';
import { EXERCISES, addsWeight, exerciseById, exerciseName, holdsWeight, isAssisted, ownExercises, setMeasure, tracksDistance, type Exercise } from './workout';

const LB_PER_KG = 2.20462;

// --- Words into tokens ---------------------------------------------------------------

const SMALL: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** "One arm row", "single leg press": the number is part of the name. */
const NAME_AFTER_ONE = new Set(['arm', 'arms', 'leg', 'legs', 'hand', 'handed', 'side', 'sided']);

const isNumberWord = (word: string | undefined) => word !== undefined && (word in SMALL || word in TENS || word === 'hundred');

/**
 * Number words into figures, as a phone's dictation can leave them:
 * "eighty two and a half" → "82.5", "a hundred and five" → "105",
 * "one twenty" → "120" (as plates are counted), "eighty point five" →
 * "80.5", "eight eight six" → "8 8 6". Other words stay as they were.
 */
export function numberWords(words: readonly string[]): string[] {
  const out: string[] = [];
  let at = 0;
  while (at < words.length) {
    const word = words[at]!;
    const startsRun = isNumberWord(word) || (word === 'a' && words[at + 1] === 'hundred');
    if (!startsRun || (word === 'one' && NAME_AFTER_ONE.has(words[at + 1] ?? ''))) {
      out.push(word);
      at += 1;
      continue;
    }
    const values: number[] = [];
    let current: number | null = null;
    while (at < words.length) {
      const next = words[at]!;
      const tens = current === null ? 0 : current % 100;
      if (next === 'a' && words[at + 1] === 'hundred') current = current ?? 0;
      else if (next in TENS) {
        // "one twenty": the hundreds left unsaid.
        if (current !== null && current >= 1 && current <= 9 && values.length === 0) current = current * 100 + TENS[next]!;
        else if (current !== null && tens === 0 && current > 0) current += TENS[next]!;
        else {
          if (current !== null) values.push(current);
          current = TENS[next]!;
        }
      } else if (next in SMALL) {
        const value = SMALL[next]!;
        if (current !== null && value < 10 && tens >= 20 && tens % 10 === 0) current += value;
        else if (current !== null && current > 0 && tens === 0 && current % 100 === 0) current += value;
        else {
          if (current !== null) values.push(current);
          current = value;
        }
      } else if (next === 'hundred') current = (current || 1) * 100;
      else if (next === 'and' && words[at + 1] === 'a' && words[at + 2] === 'half' && current !== null) {
        current += 0.5;
        at += 3;
        break;
      } else if (next === 'and' && current !== null && current % 100 === 0 && current > 0 && isNumberWord(words[at + 1])) {
        // "a hundred and five"
      } else if (next === 'point' && current !== null && (words[at + 1] ?? '') in SMALL && SMALL[words[at + 1]!]! < 10) {
        current += SMALL[words[at + 1]!]! / 10;
        at += 2;
        break;
      } else break;
      at += 1;
    }
    if (current !== null) values.push(current);
    out.push(...values.map(String));
  }
  return out;
}

const UNIT_WORDS: Record<string, WeightUnit> = {
  kg: 'kg',
  kgs: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
};
const METRES: Record<string, number> = {
  m: 1,
  metre: 1,
  metres: 1,
  meter: 1,
  meters: 1,
  km: 1000,
  kms: 1000,
  kilometre: 1000,
  kilometres: 1000,
  kilometer: 1000,
  kilometers: 1000,
};
const SECONDS: Record<string, number> = { s: 1, sec: 1, secs: 1, second: 1, seconds: 1, min: 60, mins: 60, minute: 60, minutes: 60 };
const REPS = new Set(['rep', 'reps', 'repetitions']);
const SETS = new Set(['set', 'sets']);
/** Said around a set, but say nothing about it. */
const FILLER = new Set([
  'i',
  'did',
  'done',
  'do',
  'just',
  'log',
  'logged',
  'add',
  'a',
  'an',
  'the',
  'of',
  'on',
  'my',
  'please',
  'got',
  'went',
  'then',
  'is',
  'was',
  'it',
  'that',
  'set',
  'sets',
  'next',
  'more',
  'another',
  'reps',
  'rep',
  'and',
  'now',
  'to',
]);
/** Left out when a name doesn't fit with them: "last bench", "rows each side", "bench felt easy". Some are names' own words too ("back squat"). */
const CHATTER = new Set([
  'each',
  'per',
  'side',
  'arm',
  'hand',
  'leg',
  'easy',
  'hard',
  'felt',
  'heavy',
  'light',
  'good',
  'last',
  'first',
  'final',
  'top',
  'back',
  'off',
  'working',
  'work',
  'weighted',
  'today',
  'hit',
  'managed',
  'finished',
  'body',
  'weight',
]);

/**
 * One sign for each number or joining word:
 *   w weight · r reps · t time · d distance · s sets · n a bare number
 *   x "x", "by" · f "for" · @ "at", "with" · i "in" · , a comma or "and" · b body weight · ? unreadable
 */
interface Sign {
  c: string;
  v: number;
  unit?: WeightUnit;
}

interface Read {
  signs: Sign[];
  /** What's left once the numbers and joining words are out: the exercise's name. */
  name: string;
  kind: SetKind | undefined;
  rpe: number | null;
}

function readPart(part: string): Read {
  const spaced = part
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2')
    // "82,5 x 8", "82,5kg": a decimal comma, where it can't be a list ("8,8,6").
    .replace(/(?<![\d,.])(\d{2,3}),(25|5|75)(?=\s*(?:x|×|for\b|kg|kilo|lb|pound))/g, '$1.$2')
    // "80 x 8 @ 8": after a set, an @ with a number up to 10 is RPE; anywhere else it's the weight ("5 @ 100").
    .replace(/((?:x|×|\bfor)\s*\d+\s*(?:reps?\s*)?)@\s*(10|[1-9](?:\.5)?)(?![\d.]|\s*(?:kgs?|lbs?|kilos?|pounds?)\b)/g, '$1 rpe $2')
    .replace(/@/g, ' at ')
    .replace(/×/g, ' x ')
    .replace(/(\d)\s*\/\s*(?=\d)/g, '$1 x ')
    // A range or a minus isn't a set done.
    .replace(/(\d)\s*[-–—]\s*(?=\d)/g, '$1 ? ')
    .replace(/(^|\s)[-–−](?=\d)/g, '$1 ? ')
    .replace(/\+\s*(?=\d)/g, ' plus ')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/\b(kgs?|lbs?|kilos?|pounds?)x\b/g, '$1 x')
    .replace(/,/g, ' , ')
    .replace(/[^a-z0-9.:, ?]+/g, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .trim();
  const words = numberWords(spaced.split(/\s+/).filter(Boolean));
  const signs: Sign[] = [];
  const name: string[] = [];
  let kind: SetKind | undefined;
  let rpe: number | null = null;
  const isNumber = (word: string | undefined) => word !== undefined && /^\d+(\.\d+)?$/.test(word);
  for (let at = 0; at < words.length; at += 1) {
    const word = words[at]!;
    const next = words[at + 1];
    if (word === 'rpe') {
      rpe = isNumber(next) ? Number(next) : 0;
      at += 1;
      if (signs.at(-1)?.c === '@') signs.pop();
    } else if (word === 'plus' && isNumber(next)) {
      const unit = UNIT_WORDS[words[at + 2] ?? ''];
      signs.push({ c: 'w', v: Number(next), ...(unit ? { unit } : {}) });
      at += unit ? 2 : 1;
    } else if (isNumber(word)) {
      const v = Number(word);
      const said = next ?? '';
      if (said in UNIT_WORDS) signs.push({ c: 'w', v, unit: UNIT_WORDS[said]! });
      else if (REPS.has(said)) signs.push({ c: 'r', v });
      else if (SETS.has(said)) signs.push({ c: 's', v });
      else if (said in METRES) signs.push({ c: 'd', v: Math.round(v * METRES[said]!) });
      else if (said in SECONDS) {
        let seconds = v * SECONDS[said]!;
        // "1 minute 30", "1 min 30 s"
        if (SECONDS[said] === 60 && isNumber(words[at + 2]) && Number(words[at + 2]) < 60) {
          const unit = words[at + 3] ?? '';
          if (SECONDS[unit] === 1 || !(unit in UNIT_WORDS || unit in METRES || unit in SECONDS || REPS.has(unit) || SETS.has(unit) || unit === 'x')) {
            seconds += Number(words[at + 2]);
            at += SECONDS[unit] === 1 ? 2 : 1;
          }
        }
        signs.push({ c: 't', v: Math.round(seconds) });
      } else {
        signs.push({ c: 'n', v });
        continue;
      }
      at += 1;
    } else if (/^\d{1,3}:\d{2}$/.test(word)) {
      const [minutes, seconds] = word.split(':').map(Number) as [number, number];
      signs.push(seconds < 60 ? { c: 't', v: minutes * 60 + seconds } : { c: '?', v: 0 });
    } else if (/\d/.test(word) || word === '?') signs.push({ c: '?', v: 0 });
    else if (word === ',' || (word === 'and' && signs.length > 0 && /^\d/.test(next ?? ''))) signs.push({ c: ',', v: 0 });
    else if (word === 'x' || word === 'by' || word === 'times') signs.push({ c: 'x', v: 0 });
    else if (word === 'for') signs.push({ c: 'f', v: 0 });
    else if (word === 'at' || word === 'with') signs.push({ c: '@', v: 0 });
    else if (word === 'in') signs.push({ c: 'i', v: 0 });
    else if (word === 'bw' || word === 'bodyweight' || (word === 'body' && next === 'weight') || (word === 'no' && next === 'weight')) {
      signs.push({ c: 'b', v: 0 });
      if (next === 'weight') at += 1;
    } else if (word === 'warmup' || (word === 'warm' && next === 'up')) {
      kind = 'warmup';
      if (word === 'warm') at += 1;
    } else if (word === 'dropset' || word === 'drop') {
      kind = 'drop';
      if (next === 'set') at += 1;
    } else if (word === 'failure') kind = 'failure';
    else if (word === 'plate' || word === 'plates') signs.push({ c: '?', v: 0 });
    else name.push(word);
  }
  // Joining words at either end, or doubled, join nothing.
  while (signs.length > 0 && ',xfi'.includes(signs[0]!.c)) signs.shift();
  while (signs.length > 0 && ',xf@i'.includes(signs.at(-1)!.c)) signs.pop();
  return { signs: signs.filter((sign, at) => !(sign.c === ',' && (signs[at + 1]?.c ?? '') === ',')), name: name.join(' '), kind, rpe };
}

// --- Signs into sets -----------------------------------------------------------------

/** What an exercise takes, which decides what a bare number can be. */
interface Takes {
  measure: 'reps' | 'time' | 'distance';
  /** A weight it can't be done without, one it can have (added to body weight, a weighted plank), or none. */
  weight: 'needed' | 'possible' | 'none';
  /** A treadmill or rower: a distance beside the time. */
  distanceToo: boolean;
  /** Done with a barbell, which weighs more than a few kilos itself. */
  barbell: boolean;
}

function takesOf(exerciseId: string, planReps: string): Takes {
  const measure = setMeasure(exerciseId, planReps);
  const needs = exerciseById(exerciseId)?.needs ?? [];
  const canBeBare = needs.length === 0 || needs.some((option) => option.length === 0);
  const optional = isAssisted(exerciseId) || addsWeight(exerciseId) || canBeBare;
  return {
    measure,
    weight: measure === 'reps' ? (optional ? 'possible' : 'needed') : measure === 'distance' || holdsWeight(exerciseId) ? 'possible' : 'none',
    distanceToo: measure === 'time' && tracksDistance(exerciseId),
    barbell: needs.length > 0 && needs.every((option) => option.includes('barbells') || option.includes('smith_machine')),
  };
}

/** One set as it was said: `value` is its reps, seconds or metres; null for one left out. */
interface Said {
  weight: number | null;
  value: number | null;
  /** A cardio machine's distance, beside its time. */
  metres?: number;
}

/** What a line leaves too open to log without asking. */
class Unclear extends Error {}

const toUnit = (value: number, from: WeightUnit | undefined, to: WeightUnit) =>
  !from || from === to ? value : Math.round((from === 'lb' ? value / LB_PER_KG : value * LB_PER_KG) * 10) / 10;

function readSigns(all: Sign[], takes: Takes, unit: WeightUnit): Said[] {
  let signs = all.filter((sign) => sign.c !== 'b');
  const V = takes.measure === 'reps' ? 'r' : takes.measure === 'time' ? 't' : 'd';
  const example =
    takes.measure === 'reps'
      ? takes.weight === 'needed'
        ? '“80 for 8” or “3 sets of 8 at 80”'
        : '“3 sets of 8” or “10, 8, 8”'
      : takes.measure === 'time'
        ? takes.distanceToo
          ? '“20 minutes” or “5 km in 25:30”'
          : '“45 seconds” or “3 sets of 45 seconds”'
        : '“32 kg for 40 m”';
  const unsure = () => new Unclear(`Not sure how to read that. Try ${example}.`);
  const row = () => signs.map((sign) => sign.c).join('');
  const weightOf = (sign: Sign) => toUnit(sign.v, sign.unit, unit);
  const words = takes.measure === 'time' ? ' seconds' : takes.measure === 'distance' ? ' m' : '';
  if (row().includes('?')) throw unsure();

  if (takes.distanceToo) {
    if (!/^(?:t[,if@]?d|d[,if@]?t|t)$/.test(row())) throw unsure();
    const metres = signs.find((sign) => sign.c === 'd')?.v;
    return [{ weight: null, value: signs.find((sign) => sign.c === 't')!.v, ...(metres ? { metres } : {}) }];
  }

  // "3 sets of …", "… for 3 sets": how many, taken out with the word that joined it.
  let sets: number | null = null;
  const setsAt = signs.findIndex((sign) => sign.c === 's');
  if (setsAt >= 0) {
    sets = signs[setsAt]!.v;
    const joined = signs[setsAt - 1] && ',xf'.includes(signs[setsAt - 1]!.c) ? 1 : 0;
    const joins = signs[setsAt + 1] && ',xf'.includes(signs[setsAt + 1]!.c) ? 1 : 0;
    signs = [...signs.slice(0, setsAt - joined), ...signs.slice(setsAt + 1 + joins)];
    if (row().includes('s')) throw unsure();
  }
  const text = row();
  const numbers = signs.filter((sign) => !',xf@i'.includes(sign.c));
  const many = (count: number, weight: number | null, value: number): Said[] => {
    if (!Number.isInteger(count) || count < 1 || count > 10) throw unsure();
    return Array.from({ length: count }, () => ({ weight, value }));
  };
  /** A run of reps (or times, or distances) at one weight, as many sets as said. */
  const run = (weight: number | null, values: Sign[]): Said[] => {
    if (sets === null || sets === values.length) return values.map((sign) => ({ weight, value: sign.v }));
    if (values.length === 1) return many(sets, weight, values[0]!.v);
    throw unsure();
  };
  const v = `[${V}n]`;
  const fits = (pattern: string) => new RegExp(`^${pattern}$`).test(text);

  // 80 kg for 8 · 80 kg 8, 8, 6 · at 80 kg, 8 reps
  if (fits(`@?w[xf,]?${v}(?:,?${v})*`)) return run(weightOf(numbers[0]!), numbers.slice(1));
  // 8, 8, 6 at 80 · 5 5 5 100 kg · 8 reps of 80
  if (fits(`${v}(?:,?${v})*,?(?:@[wn]|w)`) || fits(`${V}n`)) return run(weightOf(numbers.at(-1)!), numbers.slice(0, -1));
  if (sets === null) {
    // 3x5 at 100 · 3 x 45 seconds with 10 kg · 80 kg 3x8 · at 80, 3x8
    if (fits(`nx${v},?(?:@[wn]|w)`)) return many(numbers[0]!.v, weightOf(numbers[2]!), numbers[1]!.v);
    if (fits(`@?w,?nx${v}`) || fits(`@n,?nx${v}`)) return many(numbers[1]!.v, weightOf(numbers[0]!), numbers[2]!.v);
    // 3 x 45 seconds · 2 x 40 m
    if (V !== 'r' && fits(`nx${V}`) && numbers[0]!.v <= 10) return many(numbers[0]!.v, null, numbers[1]!.v);
    if (fits(`nxnx${v}`) || fits('nxnxw')) {
      const [a, b, c] = numbers as [Sign, Sign, Sign];
      // 3x8x80: sets, reps, weight. 80x8x3 and 100x5x5: the weight first; which of the others is the sets only matters if they differ.
      if (a.v <= 10 && (c.c === 'w' || (c.v >= 15 && c.v > b.v))) return many(a.v, weightOf(c), b.v);
      if (a.v > 10 && b.v === c.v) return many(b.v, a.v, c.v);
      if (a.v > 10 && b.v <= 10 && c.v <= 10) throw new Unclear(`Is that ${b.v} sets of ${c.v}, or ${c.v} sets of ${b.v}? Say “${b.v} sets of ${c.v} at ${a.v}”.`);
      throw unsure();
    }
  }
  // 60 x 8, 70 x 6, 80 x 4 · 80 x 8, 8, 6
  if (new RegExp(`^(?:,?@?[wn][xf]${v}(?:,${v}(?![xf]))*)+$`).test(text) && !fits(`n[xf]${v}`)) {
    if (sets !== null) throw unsure();
    const out: Said[] = [];
    let weight: number | null = null;
    signs.forEach((sign, at) => {
      if (',xf@'.includes(sign.c)) return;
      if (signs[at + 1]?.c === 'x' || signs[at + 1]?.c === 'f') {
        // A small bare number at the front of one of several could be its sets.
        if (sign.c === 'n' && sign.v <= 10) throw unsure();
        weight = weightOf(sign);
      } else out.push({ weight, value: sign.v });
    });
    return out;
  }
  // 80 for 8 · 80 x 8 · 3x10
  if (fits(`n[xf]${v}`)) {
    const [a, b] = numbers as [Sign, Sign];
    const asWeight = () => run(a.v, [b]);
    const ask = () =>
      new Unclear(`Is that ${a.v} ${unit} for ${b.v}${words}, or ${a.v} sets of ${b.v}${words}? Say “${a.v} ${unit} x ${b.v}” or “${a.v} sets of ${b.v}”.`);
    if (takes.weight === 'none') throw unsure();
    if (sets !== null) return asWeight();
    // 8 x 80: the wrong way round, or eighty reps?
    if (takes.measure === 'reps' && b.v > 50) throw unsure();
    const bare = takes.weight === 'possible' && takes.measure === 'reps';
    if (text[1] === 'f') {
      if (bare && a.v <= 10 && !Number.isInteger(a.v)) return asWeight();
      return asWeight();
    }
    if (!Number.isInteger(a.v)) return asWeight();
    if (takes.barbell) {
      if (a.v <= 10) return many(a.v, null, b.v);
      if (a.v >= 15) return asWeight();
      throw ask();
    }
    if (takes.weight === 'needed') {
      if (a.v > 6) return asWeight();
      throw ask();
    }
    if (a.v <= 6) return many(a.v, null, b.v);
    if (a.v > 10) return asWeight();
    throw ask();
  }
  // Only reps (or times, or distances): 8 · 10, 8, 8 · 45 seconds. Or a bare weight before them: 80 8.
  if (fits(`${v}(?:,?${v})*`)) {
    const [first, ...others] = numbers as [Sign, ...Sign[]];
    if (takes.measure === 'reps' && takes.weight === 'needed' && first.c === 'n') {
      const listed = text.includes(',') || numbers.length > 2;
      if (first.v > 30 || !Number.isInteger(first.v)) {
        if (others.length === 0) return [{ weight: first.v, value: null }];
        if (text[1] !== ',' && others.every((sign) => sign.v <= 30)) return run(first.v, others);
        throw unsure();
      }
      if (numbers.length === 2 && !listed) throw unsure();
      if (others.some((sign) => sign.v > 50)) throw unsure();
    }
    // "plank 2": two seconds, or two minutes?
    if (takes.measure === 'time' && numbers.some((sign) => sign.c === 'n' && (sign.v < 5 || sign.v > 600))) throw unsure();
    return run(null, numbers);
  }
  // Only a weight: 80 kg.
  if (fits('@?w') || fits('@n')) return [{ weight: weightOf(numbers[0]!), value: null }];
  throw unsure();
}

// --- Which exercise ------------------------------------------------------------------

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
/** A word and the forms it takes without a plural ending: "presses", "press"; "lunges", "lunge", "lung"; "ups", "up". */
const forms = (word: string): string[] => {
  const out = [word];
  if (word.length > 2 && word.endsWith('s') && !word.endsWith('ss')) out.push(word.slice(0, -1));
  if (word.length > 3 && word.endsWith('es')) out.push(word.slice(0, -2));
  return out;
};
/** The same word, plural or not. */
const sameWord = (a: string, b: string) => forms(a).some((form) => forms(b).includes(form));
/** How gyms shorten the big lifts (the command palette's too). */
export const SHORT: Record<string, string> = {
  bench: 'bench-press',
  squat: 'back-squat',
  squats: 'back-squat',
  deadlift: 'deadlift',
  deadlifts: 'deadlift',
  dl: 'deadlift',
  ohp: 'ohp',
  rdl: 'rdl',
  rdls: 'rdl',
  pullup: 'pull-up',
  pullups: 'pull-up',
  chinup: 'chin-up',
  chinups: 'chin-up',
  pushup: 'push-up',
  pushups: 'push-up',
  farmers: 'farmer-carry',
  plank: 'plank',
};
const KIT_SHORT: Record<string, string> = { db: 'dumbbell', dbs: 'dumbbell', bb: 'barbell', kb: 'kettlebell' };

/** Each word of an exercise's name and other names, for matching what was said. */
function nameWords(exercise: Exercise): string[][] {
  return [wordsOf(exercise.name), ...otherNames(exercise.id).map(wordsOf)];
}

/** How well what was said names an exercise: 0 when a word said isn't in any of its names. */
function score(said: string[], exercise: Exercise): number {
  let best = 0;
  for (const name of nameWords(exercise)) {
    const joined = name.join('');
    let hits = 0;
    let ok = true;
    for (const word of said) {
      if (name.some((part) => sameWord(part, word))) hits += 2;
      else if (name.some((part) => part.startsWith(word) && word.length >= 3) || (word.length >= 4 && joined.includes(forms(word).at(-1)!))) hits += 1;
      else {
        ok = false;
        break;
      }
    }
    if (!ok || hits === 0) continue;
    // Fewer words left over is closer ("bench press" is the barbell one before the incline one).
    best = Math.max(best, hits * 10 - (name.length - said.length));
  }
  return best;
}

export type Pick = { index: number } | { add: Exercise } | { problem: string };

/**
 * The exercise a line names: one in the workout first, else one of GymGO's
 * (or yours) to add. With no name, the exercise that's next. A name that
 * fits two equally well asks which.
 */
export function pickExercise(name: string, items: readonly ActiveItem[], exercises: readonly Exercise[] = [...EXERCISES, ...ownExercises()]): Pick {
  const said = wordsOf(name)
    .map((word) => KIT_SHORT[word] ?? word)
    .filter((word) => !FILLER.has(word));
  // As said, then without the chatter around it: "back squat" is a name, "back off set bench" isn't.
  const plain = said.filter((word) => !CHATTER.has(word));
  const named =
    said.length > 0 ? (nameFits(said, items, exercises) ?? (plain.length > 0 && plain.length < said.length ? nameFits(plain, items, exercises) : null)) : null;
  if (named) return named;
  if (plain.length > 0) return { problem: `No exercise called “${name.trim()}”. Try another name, or add it from the list.` };
  const index = nextUp(items);
  return index >= 0 ? { index } : items.length > 0 ? { index: items.length - 1 } : { problem: 'Say which exercise, like “bench 80 for 8”.' };
}

/** The exercise these words fit best, in the workout or to add; null when they fit none. */
function nameFits(said: string[], items: readonly ActiveItem[], exercises: readonly Exercise[]): Pick | null {
  const short = said.length === 1 ? SHORT[said[0]!] : undefined;
  // In the workout, the closest name wins; ties go to the one that's next.
  const inWorkout = items.map((item, index) => {
    const exercise = exerciseById(item.exerciseId);
    return { index, score: item.exerciseId === short ? 1000 : exercise ? score(said, exercise) : 0 };
  });
  const best = Math.max(0, ...inWorkout.map((entry) => entry.score));
  if (best > 0) {
    const top = inWorkout.filter((entry) => entry.score === best);
    const next = nextUp(items);
    return { index: (top.find((entry) => entry.index >= next) ?? top[0]!).index };
  }
  const known = exercises.find((item) => item.id === short);
  if (known) return { add: known };
  const scored = exercises.map((exercise) => ({ exercise, score: score(said, exercise) })).filter((entry) => entry.score > 0);
  if (scored.length === 0) return null;
  const most = Math.max(...scored.map((entry) => entry.score));
  const top = scored.filter((entry) => entry.score === most);
  if (top.length === 1) return { add: top[0]!.exercise };
  const names = top.slice(0, 3).map((entry) => entry.exercise.name);
  return {
    problem: `Which one, ${top.length > 3 ? `${names.join(', ')} or another` : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`}? Say a bit more of its name.`,
  };
}

// --- Putting it in the workout -------------------------------------------------------

export interface QuickLogged {
  items: ActiveItem[];
  /** Each exercise logged, its place in the workout and the last set filled, for the rest that follows. */
  logged: Array<{ index: number; at: number }>;
  /** What was logged, to show and to say: "Barbell bench press · 80 kg × 8". */
  said: string;
}

const tidy = (value: number) => String(Math.round(value * 100) / 100);

/** A weight left out: the set's own box, the working set above's, the saved workout's for it. */
function weightThere(item: ActiveItem, sets: readonly DraftSet[], at: number, unit: WeightUnit): string {
  const own = sets[at]?.weight.trim();
  if (own) return own;
  for (let above = at - 1; above >= 0; above -= 1) {
    const set = sets[above]!;
    if (set.weight.trim() && set.kind !== 'warmup' && set.kind !== 'drop') return set.weight.trim();
  }
  const place = workingIndex(sets, at);
  const kg = place === null ? null : (item.setWeights?.[place] ?? item.weight ?? null);
  return kg ? tidy(unit === 'kg' ? kg : Math.round(kg * LB_PER_KG * 10) / 10) : '';
}

/** Where a set goes: the next working set not done, a warm-up before it, a drop set after the last done. Makes one if need be. */
function placeFor(sets: DraftSet[], kind: SetKind | undefined): number {
  const fresh = (): DraftSet => ({ weight: '', reps: '', done: false });
  if (kind === 'warmup') {
    const waiting = sets.findIndex((set) => !set.done && set.kind === 'warmup');
    if (waiting >= 0) return waiting;
    const work = sets.findIndex((set) => !set.done);
    const at = work >= 0 ? work : sets.length;
    sets.splice(at, 0, { ...fresh(), kind });
    return at;
  }
  if (kind === 'drop') {
    const at = sets.reduce((last, set, i) => (set.done ? i : last), -1) + 1;
    if (!sets[at] || sets[at]!.kind !== 'drop') sets.splice(at, 0, { ...fresh(), kind });
    return at;
  }
  const at = sets.findIndex((set) => !set.done && set.kind !== 'warmup' && set.kind !== 'drop');
  if (at >= 0) return at;
  sets.push(fresh());
  return sets.length - 1;
}

/** "80 kg × 8", "+10 kg × 6", "20 kg help × 8", "0:45", "32 kg · 40 m" for a set as it's filled in. */
function setWords(set: DraftSet, unit: WeightUnit, takes: Takes, exerciseId: string): string {
  const assisted = isAssisted(exerciseId);
  const plus = !assisted && (addsWeight(exerciseId) || takes.measure === 'time');
  const weight = set.weight ? `${plus ? '+' : ''}${set.weight}\u00a0${unit}${assisted ? ' help' : ''}` : '';
  if (takes.measure === 'reps') return weight ? `${weight} × ${set.reps}` : `${set.reps} ${set.reps === '1' ? 'rep' : 'reps'}`;
  return [weight, takes.measure === 'time' ? set.time : '', takes.measure === 'distance' || takes.distanceToo ? set.distance : ''].filter(Boolean).join(' · ');
}

/** "80 kg × 8, 8, 6" for sets at one weight, "10, 8, 8 reps" with none, "3 × 0:45" for the same thing over; each set otherwise. */
function summarise(sets: string[]): string {
  if (sets.length === 1) return sets[0]!;
  const split = sets.map((set) => /^(.*) × (\S+)$/.exec(set));
  if (split.every(Boolean) && new Set(split.map((match) => match![1])).size === 1) return `${split[0]![1]} × ${split.map((match) => match![2]).join(', ')}`;
  if (sets.every((set) => / reps?$/.test(set))) return `${sets.map((set) => set.replace(/ reps?$/, '')).join(', ')} reps`;
  return new Set(sets).size === 1 ? `${sets.length} × ${sets[0]}` : sets.join(', ');
}

const AGAIN = /^(?:(?:the )?same(?: again)?|again|repeat|one more|another)$/;
/** A comma before a new exercise or a drop set starts a new part; before these it's the same set going on. */
const NEW_PART = /,\s*(?=(?!(?:rpe|at|with|and|for|x|by|plus|in|each|per|felt|easy|hard|bw|bodyweight|to)\b)[a-z])/i;

/**
 * What a line says, put in the workout: each set filled into the next one
 * not yet done (more added when there aren't enough) and ticked, an
 * exercise added when it isn't there. One part it can't read, and nothing
 * is logged: it says what's missing instead.
 */
export function quickLog(line: string, items: readonly ActiveItem[], unit: WeightUnit, options: { restDefault?: number | null } = {}): QuickLogged | { problem: string } {
  const parts = line
    .split(/;|\n|\bthen\b/i)
    .flatMap((part) => part.split(NEW_PART))
    .map((part) => part.trim())
    .filter((part) => /[a-z0-9]/i.test(part));
  const sample = unit === 'kg' ? '60' : '135';
  if (parts.length === 0) return { problem: `Type or say a set, like “bench ${sample} for 8”.` };
  let next = [...items];
  let before = -1;
  let count = 0;
  const logged: QuickLogged['logged'] = [];
  const lines: string[] = [];
  for (const part of parts) {
    const read = readPart(part);
    const again = AGAIN.exec(read.name) !== null && read.signs.length === 0;
    if (!again && !read.signs.some((sign) => !',xf@ib'.includes(sign.c))) return { problem: `Say the numbers too, like “${read.name || 'bench'} ${sample} for 8”.` };
    if (read.rpe !== null && !RPE_VALUES.includes(read.rpe)) return { problem: 'RPE is 6 to 10, in halves.' };
    // A part with no name of its own is about the exercise before it.
    const unnamed = wordsOf(read.name).every((word) => FILLER.has(word) || CHATTER.has(word));
    const last = again ? next.findLastIndex((each) => each.sets.some((set) => set.done)) : -1;
    const pick: Pick = again ? { index: last } : unnamed && before >= 0 ? { index: before } : pickExercise(read.name, next);
    if ('problem' in pick) return pick;
    let index: number;
    if ('add' in pick) {
      const plan = addedPlan(pick.add);
      const restSeconds = options.restDefault != null && !pick.add.cardio ? options.restDefault : plan.restSeconds;
      next = [...next, { exerciseId: pick.add.id, planned: plan.sets, reps: plan.reps, restSeconds, sets: [] }];
      index = next.length - 1;
    } else index = pick.index;
    const item = next[index];
    if (!item) return { problem: `There’s no set to repeat yet. Log one first, like “bench ${sample} for 8”.` };
    before = index;
    const name = exerciseName(item.exerciseId);
    const takes = takesOf(item.exerciseId, item.reps);
    const sets = [...item.sets];
    const done: string[] = [];
    let lastAt = -1;
    const keep = (at: number, set: DraftSet) => {
      sets[at] = set;
      lastAt = Math.max(lastAt, at);
      done.push(setWords(set, unit, takes, item.exerciseId));
    };
    if (again) {
      const copied = item.sets.findLast((set) => set.done)!;
      keep(placeFor(sets, copied.kind === 'failure' ? undefined : copied.kind), { ...copied, rpe: undefined });
    } else {
      let said: Said[];
      try {
        said = readSigns(read.signs, takes, unit);
      } catch (error) {
        if (error instanceof Unclear) return { problem: error.message };
        throw error;
      }
      count += said.length;
      if (count > 20) return { problem: 'That’s more than 20 sets. Log them a few at a time.' };
      const bare = read.signs.some((sign) => sign.c === 'b');
      for (const { weight: saidWeight, value, metres } of said) {
        const at = placeFor(sets, read.kind);
        const there = sets[at]!;
        let weight = saidWeight !== null ? tidy(saidWeight) : bare ? '' : there.weight.trim();
        if (saidWeight !== null && takes.weight === 'none') return { problem: `${name} has no weight to log. Say its time, like “20 minutes”.` };
        if (saidWeight !== null && !(saidWeight > 0 && saidWeight <= 1500)) return { problem: 'That weight doesn’t look right. Check the numbers.' };
        if (takes.weight === 'needed' && !weight) weight = weightThere(item, sets, at, unit);
        if (takes.weight === 'needed' && !weight) return { problem: `How much weight on ${name}? Say it too, like “${sample} for ${value ?? 8}”.` };
        const extra = { ...(read.kind ? { kind: read.kind } : {}), ...(read.rpe !== null ? { rpe: read.rpe } : {}) };
        if (takes.measure === 'reps') {
          if (value === null) return { problem: `How many reps on ${name}? Say them too, like “${weight || sample} for 8”.` };
          if (!Number.isInteger(value) || value < 1 || value > 200) return { problem: 'Reps are a whole number, up to 200. Check the numbers.' };
          keep(at, { ...there, ...extra, weight, reps: String(value), done: true });
        } else if (takes.measure === 'time') {
          if (value === null) return { problem: `How long on ${name}? Say it too, like “45 seconds”.` };
          if (value < 1 || value > 6 * 3600) return { problem: 'That time doesn’t look right. Check the numbers.' };
          keep(at, { ...there, ...extra, weight, reps: '1', time: clockLabel(value), ...(metres ? { distance: distanceText(metres) } : {}), done: true });
        } else {
          if (value === null) return { problem: `How far on ${name}? Say it too, like “40 m”.` };
          if (value < 1 || value > 100_000) return { problem: 'That distance doesn’t look right. Check the numbers.' };
          keep(at, { ...there, ...extra, weight, reps: '1', distance: distanceText(value), done: true });
        }
      }
    }
    next = next.map((each, at) => (at === index ? { ...each, sets } : each));
    logged.push({ index, at: lastAt });
    lines.push(`${name}${'add' in pick ? ' (added)' : ''} · ${summarise(done)}`);
  }
  return { items: next, logged, said: lines.join('; ') };
}

const distanceText = (metres: number) => (metres >= 1000 ? `${metres / 1000} km` : `${metres} m`);
