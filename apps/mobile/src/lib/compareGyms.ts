/**
 * What actually sets the gyms in Compare apart, in a few plain sentences,
 * so the answer isn't left for you to spot among the rows. Only from facts
 * both sides have, or that one gym publishes and the others don't: something
 * unknown is never counted against a gym.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { GymSearchResult } from '@gymgo/domain';
import { distanceLabel, moneyLabel } from './places';

export interface Difference {
  icon: 'money' | 'pin' | 'clock' | 'gym' | 'star';
  text: string;
}

/** The most sentences: more is the table again. */
const MOST = 4;

const listed = (result: GymSearchResult) => result.record.equipment.filter((item) => item.presence === 'yes').length;
const country = (result: GymSearchResult) => result.record.location.address.countryCode;

/** What to call each gym: its name, with its suburb where two share one. */
export function gymNames(gyms: readonly GymSearchResult[]): string[] {
  const names = gyms.map((result) => result.record.location.name);
  return gyms.map(({ record: { location } }, index) => (names.filter((name) => name === names[index]).length > 1 && location.address.suburb ? `${location.name} ${location.address.suburb}` : location.name));
}

export function differences(gyms: readonly GymSearchResult[]): Difference[] {
  if (gyms.length < 2) return [];
  const names = gymNames(gyms);
  // Two gyms still under one name (the same suburb, too) can't be told apart in a sentence.
  if (new Set(names).size < names.length) return [];
  const pair = gyms.length === 2;
  const out: Difference[] = [];
  /** The one gym with the lowest number, and how far behind the next is. Null when any is unknown, or it's a tie. */
  const lowest = (values: Array<number | null>) => {
    if (values.some((value) => value === null)) return null;
    const order = (values as number[]).map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
    return order[0]!.value < order[1]!.value ? { ...order[0]!, by: order[1]!.value - order[0]!.value } : null;
  };
  /** The only gym for which it's so. */
  const only = (flags: boolean[]) => (flags.filter(Boolean).length === 1 ? flags.indexOf(true) : -1);

  const costs = gyms.map((result) => result.offers.confirmed?.cost.totalNonRefundableMinor ?? null);
  const cheapest = new Set(gyms.map((result) => result.offers.confirmed?.offer.currency)).size === 1 ? lowest(costs) : null;
  const priced = only(costs.map((cost) => cost !== null));
  if (cheapest) {
    const where = country(gyms[cheapest.index]!);
    out.push({ icon: 'money', text: pair ? `A visit to ${names[cheapest.index]} costs ${moneyLabel(cheapest.by, where)} less.` : `${names[cheapest.index]} is the cheapest visit, at ${moneyLabel(cheapest.value, where)}.` });
  } else if (priced >= 0) out.push({ icon: 'money', text: `Only ${names[priced]} has a confirmed visit price.` });

  const nearest = lowest(gyms.map((result) => result.distanceKm));
  // Under 200 metres is a tie.
  if (nearest && nearest.by >= 0.2) {
    const where = country(gyms[nearest.index]!);
    out.push({ icon: 'pin', text: pair ? `${names[nearest.index]} is ${distanceLabel(nearest.by, where)} closer.` : `${names[nearest.index]} is the closest, at ${distanceLabel(nearest.value, where)}.` });
  }

  const guests = only(gyms.map((result) => result.access.visitorSchedule !== null && result.access.visitorSchedule !== undefined));
  if (guests >= 0) out.push({ icon: 'clock', text: `Only ${names[guests]} publishes guest hours.` });

  const machines = gyms.map(listed);
  const most = lowest(machines.map((count) => (count ? -count : null)));
  const lister = only(machines.map((count) => count > 0));
  if (most) out.push({ icon: 'gym', text: `${names[most.index]} lists more machines, ${pair ? `${-most.value} to ${-most.value - most.by}` : `${-most.value} in all`}.` });
  else if (lister >= 0) out.push({ icon: 'gym', text: `Only ${names[lister]} lists its machines (${machines[lister]}).` });

  const rated = lowest(gyms.map((result) => (result.rating.average === null ? null : -result.rating.average)));
  if (rated && rated.by >= 0.15) out.push({ icon: 'star', text: `${names[rated.index]} is rated higher, ${(-rated.value).toFixed(1)}${pair ? ` to ${(-rated.value - rated.by).toFixed(1)}` : ''}.` });
  return out.slice(0, MOST);
}
