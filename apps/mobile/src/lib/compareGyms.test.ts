import type { GymSearchResult } from '@gymgo/domain';
import { describe, expect, it } from 'vitest';
import { fetchBuiltIn } from './builtInGyms';
import { differences, gymNames } from './compareGyms';
import { initialFilters } from './query';
import { resultsById } from './results';

const records = await fetchBuiltIn(['au']);
const now = new Date('2026-12-23T02:00:00Z');
const [base] = [...resultsById(initialFilters(now), records, now, undefined, ['dohertys-gym-city']).values()] as [GymSearchResult];

interface Facts { name: string; suburb?: string; km?: number | null; cost?: number | null; currency?: string; guests?: boolean; machines?: number; rating?: number | null }
/** A gym's result with only these facts known. */
const gym = ({ name, suburb = 'Here', km = null, cost = null, currency = 'AUD', guests = false, machines = 0, rating = null }: Facts): GymSearchResult => ({
  ...base,
  distanceKm: km,
  rating: { ...base.rating, average: rating },
  offers: { ...base.offers, confirmed: cost === null ? null : ({ offer: { currency }, cost: { totalNonRefundableMinor: cost } } as never) },
  access: { ...base.access, visitorSchedule: (guests ? {} : null) as never },
  record: {
    ...base.record,
    location: { ...base.record.location, name, address: { ...base.record.location.address, suburb, countryCode: 'AU' } },
    equipment: Array.from({ length: machines }, () => ({ presence: 'yes' })) as never,
  },
});
const said = (...gyms: Facts[]) => differences(gyms.map(gym)).map((item) => item.text.replaceAll('\u00a0', ' '));

describe('what sets compared gyms apart', () => {
  it('says how much cheaper, closer and better equipped one of two is', () => {
    expect(said({ name: 'Alpha', km: 1.6, cost: 2000, machines: 24, rating: 4.6 }, { name: 'Bravo', km: 3.3, cost: 2500, machines: 9, rating: 4.1 })).toEqual([
      'A visit to Alpha costs A$5 less.',
      'Alpha is 1.7 km closer.',
      'Alpha lists more machines, 24 to 9.',
      'Alpha is rated higher, 4.6 to 4.1.',
    ]);
  });
  it('picks one out of three or four', () => {
    expect(said({ name: 'Alpha', km: 5, cost: 3000 }, { name: 'Bravo', km: 0.4, cost: 2500 }, { name: 'Charlie', km: 3, cost: 1500 })).toEqual(['Charlie is the cheapest visit, at A$15.', 'Bravo is the closest, at 400 m.']);
  });
  it('never counts something unknown against a gym, and says nothing of a tie', () => {
    expect(said({ name: 'Alpha', km: 1, cost: 2000, guests: true, machines: 3 }, { name: 'Bravo' })).toEqual(['Only Alpha has a confirmed visit price.', 'Only Alpha publishes guest hours.', 'Only Alpha lists its machines (3).']);
    expect(said({ name: 'Alpha', km: 1, cost: 2000, guests: true, rating: 4.5 }, { name: 'Bravo', km: 1.1, cost: 2000, guests: true, rating: 4.4 })).toEqual([]);
    expect(said({ name: 'Alpha' }, { name: 'Bravo' })).toEqual([]);
    // Prices in two currencies aren't compared.
    expect(said({ name: 'Alpha', cost: 2000 }, { name: 'Bravo', cost: 1500, currency: 'GBP' })).toEqual([]);
  });
  it('tells a chain’s branches apart by suburb, or keeps quiet', () => {
    expect(gymNames([gym({ name: 'Jetts', suburb: 'Fitzroy' }), gym({ name: 'Jetts', suburb: 'Carlton' })])).toEqual(['Jetts Fitzroy', 'Jetts Carlton']);
    expect(said({ name: 'Jetts', suburb: 'Fitzroy', km: 1 }, { name: 'Jetts', suburb: 'Fitzroy', km: 4 })).toEqual([]);
  });
});
