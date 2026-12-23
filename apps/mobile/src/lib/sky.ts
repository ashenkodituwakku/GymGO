/**
 * Daylight's sky (lib/looks.ts): its colours at any hour, from a night with
 * stars through dawn, a clear noon and a golden evening, eased from one to
 * the next so it's never seen to jump. By the clock on this device; where
 * you are and the weather there aren't asked for.
 *
 * Pure colour maths, no React: tested in Node.
 */

import { mixOklch } from './looks';

type Scheme = 'light' | 'dark';

export interface Sky {
  /** Overhead, halfway down and at the horizon. */
  stops: [string, string, string];
  /** The sun (the moon at night): where it is, as shares of the page, its colour and how strong. */
  sun: { x: number; y: number; tint: string; strength: number };
  /** How many stars are out, 0 to 1. */
  stars: number;
}

type Moment = { hour: number; stops: [string, string, string]; tint: string; strength: number; stars: number };

const DAY: Record<Scheme, Moment[]> = {
  light: [
    { hour: 0, stops: ['#C6CDEA', '#D9DEF3', '#E9E9F6'], tint: '#FFFFFF', strength: 0.55, stars: 0.35 },
    { hour: 4.5, stops: ['#C4CAEB', '#DAD9F1', '#EEE4F0'], tint: '#FFF1F4', strength: 0.5, stars: 0.2 },
    { hour: 6, stops: ['#C6C9F0', '#EBD5E8', '#FCDDCD'], tint: '#FFC9A3', strength: 0.75, stars: 0 },
    { hour: 8.5, stops: ['#B8DAFB', '#D8EBFD', '#F5F2E9'], tint: '#FFECD6', strength: 0.72, stars: 0 },
    { hour: 12.5, stops: ['#A8D3FB', '#CCE5FD', '#E9F4FE'], tint: '#FFFCF4', strength: 0.75, stars: 0 },
    { hour: 16.5, stops: ['#B2D3F7', '#E6E2E2', '#FBE0B6'], tint: '#FFD594', strength: 0.75, stars: 0 },
    { hour: 18.5, stops: ['#BCC3EF', '#EFCBD8', '#FDCBAA'], tint: '#FFB88E', strength: 0.8, stars: 0 },
    { hour: 20.5, stops: ['#BDC1EA', '#D8CFEC', '#EED6E4'], tint: '#F6D9EE', strength: 0.5, stars: 0.15 },
    { hour: 24, stops: ['#C6CDEA', '#D9DEF3', '#E9E9F6'], tint: '#FFFFFF', strength: 0.55, stars: 0.35 },
  ],
  dark: [
    { hour: 0, stops: ['#04060F', '#080E22', '#111C3A'], tint: '#9FB4E8', strength: 0.2, stars: 1 },
    { hour: 4.5, stops: ['#070A1C', '#141636', '#2A2148'], tint: '#8F7BC0', strength: 0.2, stars: 0.8 },
    { hour: 6, stops: ['#101334', '#33224C', '#66333F'], tint: '#D8784E', strength: 0.32, stars: 0.2 },
    { hour: 8.5, stops: ['#0D2744', '#193C5D', '#35505F'], tint: '#E6BFA4', strength: 0.24, stars: 0 },
    { hour: 12.5, stops: ['#0A2E51', '#134266', '#205878'], tint: '#BFE0FF', strength: 0.2, stars: 0 },
    { hour: 16.5, stops: ['#122B4C', '#3A3852', '#6A4636'], tint: '#E79A4A', strength: 0.3, stars: 0 },
    { hour: 18.5, stops: ['#131036', '#432250', '#752F43'], tint: '#E8684F', strength: 0.32, stars: 0.1 },
    { hour: 20.5, stops: ['#090B22', '#171739', '#2C224A'], tint: '#8F7BC0', strength: 0.22, stars: 0.6 },
    { hour: 24, stops: ['#04060F', '#080E22', '#111C3A'], tint: '#9FB4E8', strength: 0.2, stars: 1 },
  ],
};

const RISES = 5.5;
const SETS = 19.5;

export function skyAt(hour: number, scheme: Scheme): Sky {
  const now = ((hour % 24) + 24) % 24;
  const day = DAY[scheme];
  const next = day.findIndex((moment) => moment.hour > now);
  const b = day[next]!;
  const a = day[next - 1]!;
  const along = (now - a.hour) / (b.hour - a.hour);
  const eased = along * along * (3 - 2 * along);
  const between = (x: number, y: number) => x + (y - x) * eased;
  // The sun crosses the page from left to right between dawn and dusk, highest at the middle of it; the moon does the same by night.
  const up = now >= RISES && now < SETS;
  const across = up ? (now - RISES) / (SETS - RISES) : ((now - SETS + 24) % 24) / (24 - SETS + RISES);
  return {
    stops: [0, 1, 2].map((k) => mixOklch(a.stops[k]!, b.stops[k]!, eased)) as [string, string, string],
    sun: {
      x: Math.round((0.08 + 0.84 * across) * 1000) / 1000,
      y: Math.round((0.46 - 0.38 * Math.sin(Math.PI * across)) * 1000) / 1000,
      tint: mixOklch(a.tint, b.tint, eased),
      strength: Math.round(between(a.strength, b.strength) * 1000) / 1000,
    },
    stars: Math.round(between(a.stars, b.stars) * 100) / 100,
  };
}

/** The sky moves on every this many minutes. */
export const SKY_STEP_MIN = 10;

let held: number | null = null;
/** A time of day to draw instead of now (tests, and trying the look out); null for now. */
export const holdSkyAt = (hour: number | null) => void (held = hour);

/** The time of day the sky is drawn at, to the last step, in hours. */
export function skyHour(now: Date = new Date()): number {
  if (held !== null) return held;
  return now.getHours() + Math.floor(now.getMinutes() / SKY_STEP_MIN) * (SKY_STEP_MIN / 60);
}
