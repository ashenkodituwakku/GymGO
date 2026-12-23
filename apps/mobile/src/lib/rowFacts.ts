/**
 * What a gym's row in a list says besides its name and where it is: what it
 * costs, and up to two things GymGO knows about it. Whose hours they are is
 * always said (a members' door that's open all night lets no visitor in),
 * and what isn't known is said too, once, rather than left to look like "no".
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { hoursOn, type AccessSchedule, type GymSearchResult, type IsoDate } from '@gymgo/domain';
import type { PriceLine } from './present';

/** Only what sets it apart from an ordinary gym. */
const KIND: Record<string, string> = { crossfit_box: 'CrossFit', studio: 'Studio', strength_focused: 'Strength gym', functional: 'Functional', aquatic_centre: 'Aquatic centre' };

/** "Members 6 am – 8 pm", "Guests 24 hours", "Members: closed that day". Null when nobody has published them. */
function hoursFact(who: string, schedule: AccessSchedule | null, date: IsoDate): string | null {
  const hours = hoursOn(schedule, date);
  if (!hours.known) return null;
  if (hours.label === 'Closed') return `${who}: closed that day`;
  // A day in several parts is for the gym's page.
  if (hours.label.includes(',')) return null;
  return hours.label === 'Open 24 hours' ? `${who} 24 hours` : `${who} ${hours.label}`;
}

const MOST = 2;

/** Up to two known facts, the most useful first. */
export function rowFacts(result: GymSearchResult, date: IsoDate): string[] {
  const { record, rating } = result;
  const of = (audience: AccessSchedule['audience']) => record.schedules.find((schedule) => schedule.audience === audience) ?? null;
  const machines = record.equipment.filter((item) => item.presence === 'yes').length;
  return [
    rating.average === null ? null : `★ ${rating.average.toFixed(1)} (${rating.count})`,
    KIND[record.location.trainingTypes[0] ?? ''] ?? null,
    hoursFact('Guests', result.access.visitorSchedule ?? null, date),
    hoursFact('Members', of('member'), date),
    machines ? `${machines} machine${machines === 1 ? '' : 's'} listed` : null,
  ]
    .filter((fact): fact is string => fact !== null)
    .slice(0, MOST);
}

export interface RowWords {
  /** The price, when there's one to say, and whether it's confirmed. */
  price: { text: string; note: string; confirmed: boolean } | null;
  /** The rest of the line. */
  rest: string;
}

/** The row's last line. */
export function rowWords(result: GymSearchResult, date: IsoDate, price: PriceLine): RowWords {
  const facts = rowFacts(result, date);
  if (price.headline !== '—') return { price: { text: price.headline, note: price.caption, confirmed: price.confirmed }, rest: facts.join(' · ') };
  // Known, even when there wasn't room to say them here.
  const hours = result.record.schedules.some((schedule) => hoursOn(schedule, date).known);
  return { price: null, rest: [...facts, hours ? (facts.length ? 'price unknown' : 'Price unknown') : facts.length ? 'price and hours unknown' : 'Price and hours unknown'].join(' · ') };
}
