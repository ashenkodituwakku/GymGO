import { expect, it } from 'vitest';
import { looksLikeFirstVisit } from './firstVisit';

const store = (kept: Record<string, string>) => ({ getItem: (key: string) => kept[key] ?? null });

it('knows a first visit from the start: nothing of GymGO’s kept yet', () => {
  expect(looksLikeFirstVisit(store({}))).toBe(true);
  expect(looksLikeFirstVisit(store({ 'gymgo.theme.v1': '{}' }))).toBe(true);
  for (const key of ['gymgo.visited.v1', 'gymgo.prefs.v1', 'gymgo.session.v1']) expect(looksLikeFirstVisit(store({ [key]: 'true' })), key).toBe(false);
});

it('takes a browser that keeps nothing for an ordinary visit, rather than welcome it every time', () => {
  expect(looksLikeFirstVisit(null)).toBe(false);
  expect(
    looksLikeFirstVisit({
      getItem: () => {
        throw new Error('blocked');
      },
    }),
  ).toBe(false);
});
