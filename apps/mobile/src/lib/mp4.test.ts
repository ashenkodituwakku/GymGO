import { describe, expect, it } from 'vitest';
import { mp4, type Mp4Sample } from './mp4';

const track = { width: 1080, height: 1920, fps: 30, description: Uint8Array.of(1, 100, 0, 40) };
const samples = (times: number[]): Mp4Sample[] => times.map((k, at) => ({ data: Uint8Array.from({ length: 5 + at }, () => at + 1), key: at === 0, time: Math.round((k * 1e6) / 30) }));
const at32 = (file: Uint8Array, at: number) => new DataView(file.buffer, file.byteOffset).getUint32(at);
const name = (file: Uint8Array, at: number) => String.fromCharCode(...file.subarray(at + 4, at + 8));
const find = (file: Uint8Array, box: string): number => {
  for (let at = 0; at < file.length - 4; at += 1) if (String.fromCharCode(...file.subarray(at, at + 4)) === box) return at - 4;
  return -1;
};

describe('mp4', () => {
  it('is three boxes, the index before the pictures', () => {
    const file = mp4(track, samples([0, 1, 2]));
    const names: string[] = [];
    let at = 0;
    while (at < file.length) {
      names.push(name(file, at));
      at += at32(file, at);
    }
    expect(at).toBe(file.length);
    expect(names).toEqual(['ftyp', 'moov', 'mdat']);
  });
  it('points at the first picture, and says how long each one is', () => {
    const file = mp4(track, samples([0, 1, 2]));
    const start = at32(file, find(file, 'stco') + 16);
    expect(start).toBe(find(file, 'mdat') + 8);
    expect([...file.subarray(start)]).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3]);
    const sizes = find(file, 'stsz') + 20;
    expect([0, 1, 2].map((k) => at32(file, sizes + k * 4))).toEqual([5, 6, 7]);
  });
  it('says so only when pictures are shown out of order', () => {
    expect(find(mp4(track, samples([0, 1, 2])), 'ctts')).toBe(-1);
    const file = mp4(track, samples([0, 2, 1, 4, 3]));
    const table = find(file, 'ctts');
    expect(table).toBeGreaterThan(0);
    // When each is shown: decoded order, plus its wait, less what the edit list takes off the front.
    const waits: number[] = [];
    for (let k = 0; k < at32(file, table + 12); k += 1) for (let n = 0; n < at32(file, table + 16 + k * 8); n += 1) waits.push(at32(file, table + 20 + k * 8));
    const cut = at32(file, find(file, 'elst') + 20);
    expect(waits.map((wait, k) => (k * 3000 + wait - cut) / 3000)).toEqual([0, 2, 1, 4, 3]);
  });
  it('lists the pictures that stand alone', () => {
    const file = mp4(track, samples([0, 1, 2]).map((sample, k) => ({ ...sample, key: k !== 1 })));
    const table = find(file, 'stss');
    expect([at32(file, table + 12), at32(file, table + 16), at32(file, table + 20)]).toEqual([2, 1, 3]);
  });
});
