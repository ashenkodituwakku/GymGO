import type { AccessSchedule, GymSearchResult } from '@gymgo/domain';
import { describe, expect, it } from 'vitest';
import { fetchBuiltIn } from './builtInGyms';
import type { PriceLine } from './present';
import { initialFilters } from './query';
import { resultsById } from './results';
import { rowFacts, rowWords } from './rowFacts';

const records = await fetchBuiltIn(['au']);
const now = new Date('2026-12-23T02:00:00Z');
const base = resultsById(initialFilters(now), records, now, undefined, ['dohertys-gym-city']).get('dohertys-gym-city')!;
const DAY = '2026-12-23';
const NONE: PriceLine = { headline: '—', caption: 'Price unknown', confirmed: false };

const always = (audience: 'member' | 'staffed'): AccessSchedule => ({ ...base.record.schedules[0]!, audience, alwaysOpen: true, windows: [], exceptions: [] }) as AccessSchedule;
const open = (audience: 'member', openMinute: number, closeMinute: number, days = [0, 1, 2, 3, 4, 5, 6]): AccessSchedule =>
  ({ ...base.record.schedules[0]!, audience, alwaysOpen: false, exceptions: [], windows: days.map((day) => ({ day, openMinute, closeMinute })) }) as AccessSchedule;
const gym = ({ schedules = [], guests = null, type = 'full_gym', rating = null, machines = 0 }: { schedules?: AccessSchedule[]; guests?: AccessSchedule | null; type?: string; rating?: [number, number] | null; machines?: number }): GymSearchResult => ({
  ...base,
  rating: { ...base.rating, average: rating?.[0] ?? null, count: rating?.[1] ?? 0 },
  access: { ...base.access, visitorSchedule: guests },
  record: { ...base.record, schedules, location: { ...base.record.location, trainingTypes: [type] as never }, equipment: Array.from({ length: machines }, () => ({ presence: 'yes' })) as never },
});
const plain = (text: string) => text.replaceAll('\u00a0', ' ');

describe('what a gym’s row says', () => {
  it('says whose hours they are, never just “open”', () => {
    expect(rowFacts(gym({ schedules: [always('member')] }), DAY)).toEqual(['Members 24 hours']);
    expect(rowFacts(gym({ schedules: [open('member', 360, 1200)], guests: always('member') }), DAY).map(plain)).toEqual(['Guests 24 hours', 'Members 6 am – 8 pm']);
    // Wednesday 23 December, and it opens at weekends only.
    expect(rowFacts(gym({ schedules: [open('member', 360, 1200, [0, 6])] }), DAY)).toEqual(['Members: closed that day']);
  });

  it('puts what sets a gym apart first, and stops at two', () => {
    expect(rowFacts(gym({ schedules: [always('member')], type: 'crossfit_box', rating: [4.64, 12], machines: 6 }), DAY)).toEqual(['★ 4.6 (12)', 'CrossFit']);
    expect(rowFacts(gym({ machines: 1 }), DAY)).toEqual(['1 machine listed']);
  });

  it('says what isn’t known, and doesn’t call hours unknown when they’re only too long for the row', () => {
    expect(rowWords(gym({}), DAY, NONE)).toEqual({ price: null, rest: ['Price and hours unknown'] });
    expect(rowWords(gym({ type: 'studio' }), DAY, NONE).rest).toEqual(['Studio', 'Price and hours unknown']);
    expect(rowWords(gym({ schedules: [always('member')] }), DAY, NONE).rest).toEqual(['Members 24 hours', 'Price unknown']);
    const split = open('member', 360, 720);
    split.windows = [...split.windows, ...split.windows.map((window) => ({ ...window, openMinute: 840, closeMinute: 1200 }))];
    expect(rowWords(gym({ schedules: [split] }), DAY, NONE).rest).toEqual(['Price unknown']);
    expect(rowWords(gym({ schedules: [always('staffed')] }), DAY, NONE).rest).toEqual(['Price unknown']);
  });

  it('leads with a price when there is one', () => {
    expect(rowWords(gym({ schedules: [always('member')] }), DAY, { headline: 'A$20', caption: 'to confirm', confirmed: false })).toEqual({ price: { text: 'A$20', note: 'to confirm', confirmed: false }, rest: ['Members 24 hours'] });
  });
});
