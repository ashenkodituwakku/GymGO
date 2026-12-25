import { describe, expect, it } from 'vitest';
import { answer } from './commandAnswers';
import { find, inOrder, oneSlip, remember } from './commandIndex';
import { EXERCISES } from './workout';
import { SHORT } from './quickLog';
import { otherNames } from './exerciseNames';

const kg = { unit: 'kg' as const, bar: 20 };
const say = (text: string, context: Parameters<typeof answer>[1] = kg) => {
  const said = answer(text, context);
  return said ? `${said.title} | ${said.detail}`.replace(/\u00a0/g, ' ') : null;
};

describe('sums the palette answers', () => {
  it.each([
    ['225 lb', '102.1 kg | 225 lb'],
    ['225lb in kg', '102.1 kg | 225 lb'],
    ['100 kilos to pounds', '220.5 lb | 100 kg'],
    ['5 km in miles', '3.11 miles | 5 km'],
    ['11 stone', '69.9 kg | 11 st'],
    ['32 in to cm?', '81.3 cm | 32 in'],
    ['1rm 100x5', 'About 117 kg for one rep | Estimated from 100 kg × 5'],
    ['100 x 5', 'About 117 kg for one rep | Estimated from 100 kg × 5'],
    ['max 225 lb for 3', 'About 248 lb for one rep | Estimated from 225 lb × 3'],
    ['plates 140', '25 + 25 + 10 a side | 140 kg on a 20 kg bar'],
    ['plates 20', 'Just the bar | 20 kg on a 20 kg bar'],
    ['plates for 101', '25 + 15 a side | 100 kg on a 20 kg bar, 1 kg short'],
    ['80% of 120', '96 kg | 80% of 120 kg'],
  ])('%s', (text, expected) => expect(say(text)).toBe(expected));

  it('leaves everything else to the search', () => {
    for (const text of ['', 'bench', '100', '24', '5 km in kg', '100 x 20', '3000', '24 hour gyms', '100 x 1', '500% of 10', 'kg'])
      expect([text, say(text)]).toEqual([text, null]);
  });
});

describe('finding by name', () => {
  const names = (each: (typeof EXERCISES)[number]) => [each.name, ...otherNames(each.id), ...Object.keys(SHORT).filter((short) => SHORT[short] === each.id)];
  const ids = (query: string, forgive = false) => find(query, EXERCISES, names, 5, forgive, (each) => each.primary).map((hit) => hit.item.id);

  it('puts the closest name first, and finds one by another name', () => {
    expect(ids('plank')[0]).toBe('plank');
    expect(ids('rdl')[0]).toBe('rdl');
    expect(ids('deadlift')[0]).toBe('deadlift');
    expect(ids('bench')[0]).toBe('bench-press');
    expect(ids('squat')[0]).toBe('back-squat');
    expect(ids('biceps').length).toBeGreaterThan(0);
    expect(ids('zzz')).toEqual([]);
  });

  it('forgives one slip, only when asked to', () => {
    expect(oneSlip('benhc', 'bench')).toBe(true);
    expect(oneSlip('bnch', 'bench')).toBe(true);
    expect(oneSlip('bbench', 'bench')).toBe(true);
    expect(oneSlip('beach', 'bench')).toBe(true);
    expect(oneSlip('bat', 'bench')).toBe(false);
    expect(ids('sqaut')).toEqual([]);
    expect(ids('sqaut', true).length).toBeGreaterThan(0);
    expect(ids('sqaut', true)).toContain('back-squat');
    expect(ids('deadlfit', true)).toContain('deadlift');
    expect(ids('abx', true)).toEqual([]);
  });

  it('orders groups by their best result, leaving out empty ones', () => {
    const group = (id: string, ...scores: number[]) => ({ id, hits: scores.map((score) => ({ score })) });
    expect(inOrder([group('a', 40), group('b'), group('c', 10, 100), group('d', 40)]).map((each) => each.id)).toEqual(['c', 'a', 'd']);
  });

  it('remembers the last few, each once', () => {
    expect(remember(['a', 'b', 'c'], 'b', 3)).toEqual(['b', 'a', 'c']);
    expect(remember(['a', 'b', 'c'], 'd', 3)).toEqual(['d', 'a', 'b']);
  });
});
