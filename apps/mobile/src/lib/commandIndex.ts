/**
 * Finding things for the command palette (components/CommandPalette.tsx):
 * how well a name fits what's typed, forgiving a slip of the keys ("benhc"
 * finds the bench press) only when nothing fits as typed, and the order the
 * groups of results come in.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { fold, matchScore } from './suggest';

/** Whether two words are one slip apart: a letter wrong, missing, extra or swapped with its neighbour. */
export function oneSlip(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let at = 0;
  while (at < a.length && a[at] === b[at]) at += 1;
  const restA = a.slice(at);
  const restB = b.slice(at);
  return (
    restA.slice(1) === restB.slice(1) || // a letter wrong
    restA.slice(1) === restB || // one extra
    restA === restB.slice(1) || // one missing
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2)) // two swapped
  );
}

/** Every word typed is a slip or less from the start of one of the name's words. Short words must be right: too many are one letter apart. */
function nearlyFits(typed: readonly string[], names: readonly string[]): boolean {
  return names.some((raw) => {
    const words = fold(raw).split(' ');
    return typed.every((part) =>
      words.some(
        (word) => word.startsWith(part) || (part.length >= 4 && [part.length - 1, part.length, part.length + 1].some((length) => oneSlip(part, word.slice(0, length)))),
      ),
    );
  });
}

export interface Hit<T> {
  item: T;
  /** 100 for the whole name, down to 5 for a near miss. */
  score: number;
}

/**
 * The items whose names fit what's typed, best first, each in the order
 * given when they fit as well. `namesOf` gives its name first, then other
 * words it's found by, which count for a little less; `loose`, what it's
 * only about (an exercise's muscles and kit), for less again.
 */
export function find<T>(
  query: string,
  items: readonly T[],
  namesOf: (item: T) => readonly string[],
  limit: number,
  forgive = false,
  loose?: (item: T) => readonly string[],
): Array<Hit<T>> {
  const needle = fold(query);
  if (!needle) return [];
  const typed = needle.split(' ');
  const hits: Array<Hit<T> & { at: number; length: number }> = [];
  items.forEach((item, at) => {
    const [name = '', ...others] = namesOf(item);
    const about = loose?.(item) ?? [];
    let score = Math.max(matchScore(needle, [name]), matchScore(needle, others) * 0.8, matchScore(needle, about) * 0.3);
    // Words split between its name and what it's found by ("dumbbell chest").
    if (score === 0 && typed.length > 1 && matchScore(needle, [[name, ...others, ...about].join(' ')]) >= 40) score = 25;
    // A slip in the whole of another name ("sqaut", squat) is surer than one in part of a longer name.
    if (score === 0 && forgive && needle.length >= 4 && others.some((other) => oneSlip(needle, fold(other)))) score = 9;
    if (score === 0 && forgive && nearlyFits(typed, [name])) score = 8;
    if (score === 0 && forgive && nearlyFits(typed, others)) score = 5;
    if (score > 0) hits.push({ item, score, at, length: name.length });
  });
  return hits
    .sort((a, b) => b.score - a.score || a.length - b.length || a.at - b.at)
    .slice(0, limit)
    .map(({ item, score }) => ({ item, score }));
}

/** Groups with something in them, the one with the best fit first; as well-fitting ones keep the order given. */
export function inOrder<G extends { hits: ReadonlyArray<{ score: number }> }>(groups: readonly G[]): G[] {
  const best = (group: G) => Math.max(...group.hits.map((hit) => hit.score));
  return groups.filter((group) => group.hits.length > 0).sort((a, b) => best(b) - best(a));
}

/** The last few chosen, newest first, each once. */
export function remember(list: readonly string[], id: string, most = 6): string[] {
  return [id, ...list.filter((each) => each !== id)].slice(0, most);
}
