/**
 * Sums the command palette answers as you type (components/CommandPalette.tsx),
 * so a quick one needs no page: "225 lb" or "5 km in miles", "1rm 100x5",
 * "plates 140", "80% of 120". Each opens the calculator it came from, filled
 * in, where there is one. Null for anything that isn't one of these.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { oneRepMax } from '@gymgo/domain';
import { formatWeight, plateLoad, type WeightUnit } from './training';

export interface Answer {
  title: string;
  detail: string;
  /** What Copy or a screen reader gives: the answer alone. */
  go: { route: '/strength' | '/plates'; params: Record<string, string> } | null;
}

export interface AnswerContext {
  unit: WeightUnit;
  bar: number;
  /** Your gym's own plates (Pro), else the standard ones. */
  plates?: number[];
}

type Kind = 'weight' | 'distance' | 'length';
/** Each unit in its kind's base: kilograms, kilometres, centimetres. */
const UNITS: Record<string, { kind: Kind; per: number; label: string; other: string }> = {
  kg: { kind: 'weight', per: 1, label: 'kg', other: 'lb' },
  lb: { kind: 'weight', per: 1 / 2.20462, label: 'lb', other: 'kg' },
  st: { kind: 'weight', per: 14 / 2.20462, label: 'st', other: 'kg' },
  km: { kind: 'distance', per: 1, label: 'km', other: 'mi' },
  mi: { kind: 'distance', per: 1.609344, label: 'miles', other: 'km' },
  cm: { kind: 'length', per: 1, label: 'cm', other: 'in' },
  in: { kind: 'length', per: 2.54, label: 'in', other: 'cm' },
};
const SAID: Record<string, keyof typeof UNITS> = {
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
  st: 'st',
  stone: 'st',
  km: 'km',
  kms: 'km',
  kilometre: 'km',
  kilometres: 'km',
  kilometer: 'km',
  kilometers: 'km',
  mi: 'mi',
  mile: 'mi',
  miles: 'mi',
  cm: 'cm',
  cms: 'cm',
  centimetre: 'cm',
  centimetres: 'cm',
  centimeter: 'cm',
  centimeters: 'cm',
  in: 'in',
  inch: 'in',
  inches: 'in',
};
const WORD = Object.keys(SAID)
  .sort((a, b) => b.length - a.length)
  .join('|');
const N = '(\\d{1,4}(?:\\.\\d{1,2})?)';
const WEIGHT = '(kgs?|kilos?|lbs?|pounds?)?';

const CONVERT = new RegExp(`^${N}\\s*(${WORD})(?:\\s*(?:in|to|as|=)\\s*(${WORD}))?$`);
const MAX = new RegExp(`^(1\\s?rm|e1rm|one rep max|max)?\\s*${N}\\s*${WEIGHT}\\s*(?:x|×|for)\\s*(\\d{1,2})(?:\\s*reps?)?$`);
const PLATES = new RegExp(`^(?:plates?|load)\\s*(?:for\\s*)?${N}\\s*${WEIGHT}$`);
const PERCENT = new RegExp(`^(\\d{1,3})\\s*(?:%|percent)\\s*(?:of\\s*)?${N}\\s*${WEIGHT}$`);

const round = (value: number, places = 1) => Number(value.toFixed(places));
const unitOf = (said: string | undefined, fallback: WeightUnit): WeightUnit => (said ? (SAID[said] as WeightUnit) : fallback);

export function answer(text: string, { unit, bar, plates }: AnswerContext): Answer | null {
  const line = text
    .trim()
    .toLowerCase()
    .replace(/\?$/, '')
    .replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();

  const convert = CONVERT.exec(line);
  if (convert) {
    const from = UNITS[SAID[convert[2]!]!]!;
    const to = UNITS[convert[3] ? SAID[convert[3]]! : from.other]!;
    if (to.kind !== from.kind || to === from) return null;
    const value = Number(convert[1]);
    const out = round((value * from.per) / to.per, to.kind === 'distance' ? 2 : 1);
    return { title: `${out.toLocaleString('en')} ${to.label}`, detail: `${value.toLocaleString('en')} ${from.label}`, go: null };
  }

  const max = MAX.exec(line);
  if (max) {
    const reps = Number(max[4]);
    const weight = Number(max[2]);
    const at = unitOf(max[3], unit);
    const most = oneRepMax(weight, reps);
    if (most === null || reps < 2) return null;
    return {
      title: `About ${formatWeight(Math.round(most), at)} for one rep`,
      detail: `Estimated from ${formatWeight(weight, at)} × ${reps}`,
      go: { route: '/strength', params: { weight: String(weight), reps: String(reps), unit: at } },
    };
  }

  const load = PLATES.exec(line);
  if (load) {
    const weight = Number(load[1]);
    const at = unitOf(load[2], unit);
    const go = { route: '/plates' as const, params: { weight: String(weight), unit: at } };
    // The bar and plates kept are for your unit; another unit's come from the page.
    if (at !== unit || weight < bar) return { title: `Plates for ${formatWeight(weight, at)}`, detail: 'Plate calculator', go };
    const { perSide, short, total } = plateLoad(weight, at, bar, plates);
    const list = perSide.length ? perSide.join(' + ') : 'Just the bar';
    return {
      title: perSide.length ? `${list} a side` : list,
      detail: `${formatWeight(total, at)} on a ${formatWeight(bar, at)} bar${short > 0 ? `, ${formatWeight(short, at)} short` : ''}`,
      go,
    };
  }

  const share = PERCENT.exec(line);
  if (share) {
    const percent = Number(share[1]);
    const whole = Number(share[2]);
    if (percent < 1 || percent > 200) return null;
    const at = unitOf(share[3], unit);
    return { title: formatWeight(round((whole * percent) / 100), at), detail: `${percent}% of ${formatWeight(whole, at)}`, go: null };
  }
  return null;
}
