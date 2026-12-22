/**
 * How a rep goes in time, for the solid athlete (components/solid/Athlete3D):
 * where it is at each moment, and how hard its muscles are working, which is
 * most as they shorten and less as they lower the weight.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { REP_TIMES, type Tempo } from '../exerciseGlyphs';

const swing = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
/** Smooth to start and stop, and quickest through the middle. */
const pull = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export interface Moment {
  /** 0 the still drawing's end of the rep, 1 the other. */
  t: number;
  /** 0 to 1. */
  effort: number;
}

/** How long one rep takes, in milliseconds. */
export const repLength = (tempo: Tempo): number => REP_TIMES[tempo].reduce((sum, part) => sum + part, 0);

/** `ms` into the set. */
export function momentAt(tempo: Tempo, ms: number): Moment {
  const [there, beat, back] = REP_TIMES[tempo];
  const now = ((ms % repLength(tempo)) + repLength(tempo)) % repLength(tempo);
  if (tempo === 'spin') return { t: now / there, effort: 0.85 };
  const steady = tempo === 'cycle' || tempo === 'hold';
  const ease = steady ? swing : pull;
  const lift = tempo === 'lift';
  if (now < there) return { t: ease(now / there), effort: steady ? 0.85 : lift ? 1 : 0.5 };
  if (now < there + beat) return { t: 1, effort: lift ? 0.8 : 0.6 };
  if (now < there + beat + back) return { t: 1 - ease((now - there - beat) / back), effort: steady ? 0.85 : lift ? 0.5 : 1 };
  return { t: 0, effort: lift ? 0.6 : 0.8 };
}
