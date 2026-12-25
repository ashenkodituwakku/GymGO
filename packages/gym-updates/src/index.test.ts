import { applyUpdates } from '@gymgo/osm';
import { describe, expect, it } from 'vitest';
import { CARRIED_GYMS, WATCHED_PLACES, leaveOut } from './index';

describe('what GymGO keeps reading', () => {
  it('is every city it carries gyms for, each once', () => {
    expect(new Set(WATCHED_PLACES.map((place) => place.id)).size).toBe(WATCHED_PLACES.length);
    for (const id of ['melbourne', 'sydney', 'new-york', 'london']) expect(WATCHED_PLACES.some((place) => place.id === id), id).toBe(true);
    expect(CARRIED_GYMS.length).toBeGreaterThan(2900);
  });
  it('leaves out Revo, which lists its own gyms, in Australia only', () => {
    const melbourne = WATCHED_PLACES.find((place) => place.id === 'melbourne')!;
    const london = WATCHED_PLACES.find((place) => place.id === 'london')!;
    expect([leaveOut('Revo Fitness Northbridge', melbourne), leaveOut('Crunch Fitness', melbourne), leaveOut('Revolution Gym', melbourne), leaveOut('Revo', london)]).toEqual([true, true, false, false]);
  });
  it('changes nothing with no updates', () => {
    expect(applyUpdates(CARRIED_GYMS, null)).toEqual([...CARRIED_GYMS]);
  });
});
