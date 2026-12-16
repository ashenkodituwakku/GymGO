/**
 * Kilometres or miles, for cardio: a treadmill's or bike's distance is
 * typed and shown in your unit (Workout settings → Distance), and its pace
 * is per km or per mile. A rower's stays in metres, as its screen counts
 * them, with its split per 500 m; so does a carry's or sled's, short and
 * on its own. Every distance is kept in metres; only what's typed and
 * shown changes.
 *
 * The unit is set once from your settings (lib/app-state.tsx), so the
 * labels that say a distance needn't each be told it. No React here, so
 * it's unit-tested in Node.
 */

import { paceMetres } from './workout';

export type DistanceUnit = 'km' | 'mi';
/** What a set's distance box is typed in: your unit beside a time (cardio), metres on its own (a carry). */
export type DistanceInput = 'm' | DistanceUnit;

export const METRES_PER_MILE = 1609.344;

let shown: DistanceUnit = 'km';

/** Your distance unit, from your settings; kilometres until they're read. */
export const distanceUnit = (): DistanceUnit => shown;

/** Set from your settings as they load and change (lib/app-state.tsx). */
export function setDistanceUnit(unit: DistanceUnit): void {
  shown = unit;
}

/**
 * Whether an exercise's distance is in your unit: a treadmill's or bike's
 * beside its time; not a rower's (its screen counts metres) or a carry's
 * (on its own). One not known is taken as cardio when it has a time.
 */
export const followsUnit = (exerciseId: string | undefined, withTime: boolean): boolean => withTime && (exerciseId === undefined || paceMetres(exerciseId) !== 500);

/** What a set's distance is typed in: your unit for a treadmill or bike, metres for a rower or a carry. */
export const distanceInput = (exerciseId: string | undefined, withTime: boolean, unit: DistanceUnit = shown): DistanceInput => (followsUnit(exerciseId, withTime) ? unit : 'm');

/** A distance box's heading: "METRES", "KM" or "MI". */
export const distanceHeading = (input: DistanceInput) => (input === 'm' ? 'METRES' : input.toUpperCase());

/** A distance box's unit in words, for screen readers and hints: "metres", "kilometres", "miles". */
export const distanceWords = (input: DistanceInput) => (input === 'm' ? 'metres' : input === 'km' ? 'kilometres' : 'miles');

/**
 * Cardio's distance as it's shown: in miles, "3.11 mi"; in kilometres,
 * "5.2 km", or "400 m" under one.
 */
export function cardioDistanceLabel(metres: number, unit: DistanceUnit = shown): string {
  if (unit === 'mi') return `${Number((metres / METRES_PER_MILE).toFixed(2))} mi`;
  return metres < 1000 ? `${Math.round(metres)} m` : `${Number((metres / 1000).toFixed(2))} km`;
}

/**
 * From here up, a bare number in a km or mile box is read as metres: no
 * one does 50 km on a gym's treadmill, but a rower's "2000" or a sprint's
 * "200" is metres, as these boxes used to be.
 */
const BARE_METRES_FROM: Record<DistanceUnit, number> = { km: 50, mi: 31 };

const PER: Record<string, number> = { m: 1, km: 1000, mi: METRES_PER_MILE };

/**
 * Metres as they're typed in a box of this unit, short but reading back to
 * the same metres (Previous fills boxes with it): "40", "5.25" (km),
 * "3.1" (mi), "0.1553" (250 m in miles); "60 km" with its unit when a bare
 * number would read as metres.
 */
export function typedDistance(metres: number, input: DistanceInput): string {
  const whole = Math.round(metres);
  if (input === 'm') return String(whole);
  const per = PER[input]!;
  let text = String(Number((whole / per).toFixed(4)));
  for (const places of [2, 3]) {
    const shorter = Number((whole / per).toFixed(places));
    if (Math.round(shorter * per) === whole) {
      text = String(shorter);
      break;
    }
  }
  return Number(text) >= BARE_METRES_FROM[input] ? `${text} ${input}` : text;
}

/**
 * A typed distance, in whole metres. A unit typed with it counts ("400 m",
 * "1.2 km", "3 mi"); a bare number is in the box's unit, except a big one
 * in a km or mile box, which is metres. 1 m to 100 km; anything else is
 * undefined.
 */
export function readDistance(text: string, input: DistanceInput = 'm'): number | undefined {
  const clean = text.trim().toLowerCase().replace(',', '.');
  const match = /^(\d{1,6}(?:\.\d{1,4})?)\s*(m|metres?|meters?|km|kms|kilometres?|kilometers?|mi|miles?)?$/.exec(clean);
  if (!match) return undefined;
  const value = Number(match[1]);
  const said = match[2];
  const per = said ? PER[said.startsWith('k') ? 'km' : said.startsWith('mi') ? 'mi' : 'm']! : input !== 'm' && value >= BARE_METRES_FROM[input] ? 1 : PER[input]!;
  const metres = Math.round(value * per);
  return metres >= 1 && metres <= 100_000 ? metres : undefined;
}
