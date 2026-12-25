/**
 * Writes an MP4 file from pictures the browser has already squeezed (H.264,
 * from its own encoder): one silent video track, with its index at the front
 * so it plays as it arrives. Only what GymGO's workout film needs.
 *
 * No React Native here, so it is unit-tested in Node.
 */

export interface Mp4Sample {
  data: Uint8Array;
  /** Can be shown without the ones before it. */
  key: boolean;
  /** When it's shown, in microseconds. Samples come in the order they're decoded. */
  time: number;
}

export interface Mp4Track {
  width: number;
  height: number;
  fps: number;
  /** The encoder's own description of the video (an avcC record). */
  description: Uint8Array;
  /** How its colours are written, by the standard's numbers (ISO 23091-2): primaries, transfer, matrix. */
  colour?: { primaries: number; transfer: number; matrix: number; full: boolean };
}

/** Ticks a second: divides evenly into 24, 25, 30 and 60 pictures. */
const TICKS = 90000;

const joined = (parts: ReadonlyArray<Uint8Array>): Uint8Array => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};
const letters = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));
const u8 = (...values: number[]) => Uint8Array.from(values);
const u16 = (...values: number[]) => Uint8Array.from(values.flatMap((n) => [(n >> 8) & 255, n & 255]));
const u32 = (...values: number[]) => Uint8Array.from(values.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]));
const box = (name: string, ...parts: Uint8Array[]): Uint8Array => {
  const body = joined(parts);
  return joined([u32(body.length + 8), letters(name), body]);
};
/** A box with a version and flags. */
const full = (name: string, version: number, flags: number, ...parts: Uint8Array[]) => box(name, u32((version << 24) | flags), ...parts);

/** Not turned, not stretched. */
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/** The same number over and over, written once with how many: [count, value] pairs. */
function runs(values: readonly number[]): Uint8Array {
  const out: Array<[number, number]> = [];
  for (const value of values) {
    const last = out[out.length - 1];
    if (last && last[1] === value) last[0] += 1;
    else out.push([1, value]);
  }
  return joined([u32(out.length), ...out.map((pair) => u32(...pair))]);
}

export function mp4(track: Mp4Track, samples: readonly Mp4Sample[]): Uint8Array {
  const { width, height, fps } = track;
  const each = Math.round(TICKS / fps);
  const length = each * samples.length;
  // An encoder may hand pictures over out of order; each then says how long after it's decoded it's shown.
  const shown = samples.map((sample) => Math.round((sample.time * TICKS) / 1e6));
  const first = Math.min(...shown);
  const late = Math.max(0, ...shown.map((time, at) => at * each - (time - first)));
  const offsets = shown.map((time, at) => time - first + late - at * each);
  const inOrder = offsets.every((offset) => offset === 0);

  const entry = box(
    'avc1',
    u8(0, 0, 0, 0, 0, 0),
    u16(1),
    new Uint8Array(16),
    u16(width, height),
    u32(0x480000, 0x480000, 0),
    u16(1),
    new Uint8Array(32),
    u16(24, 0xffff),
    box('avcC', track.description),
    ...(track.colour ? [box('colr', letters('nclx'), u16(track.colour.primaries, track.colour.transfer, track.colour.matrix), u8(track.colour.full ? 128 : 0))] : []),
  );
  const keys = samples.flatMap((sample, at) => (sample.key ? [at + 1] : []));
  const index = (start: number) =>
    box(
      'moov',
      full('mvhd', 0, 0, u32(0, 0, 1000, Math.round((length / TICKS) * 1000), 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, new Uint8Array(24), u32(2)),
      box(
        'trak',
        full('tkhd', 0, 3, u32(0, 0, 1, 0, Math.round((length / TICKS) * 1000), 0, 0), u16(0, 0, 0, 0), MATRIX, u32(width * 65536, height * 65536)),
        ...(inOrder ? [] : [box('edts', full('elst', 0, 0, u32(1, Math.round((length / TICKS) * 1000), late, 0x10000)))]),
        box(
          'mdia',
          full('mdhd', 0, 0, u32(0, 0, TICKS, length), u16(0x55c4, 0)),
          full('hdlr', 0, 0, u32(0), letters('vide'), u32(0, 0, 0), letters('GymGO\0')),
          box(
            'minf',
            full('vmhd', 0, 1, u16(0, 0, 0, 0)),
            box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
            box(
              'stbl',
              full('stsd', 0, 0, u32(1), entry),
              full('stts', 0, 0, runs(samples.map(() => each))),
              ...(inOrder ? [] : [full('ctts', 0, 0, runs(offsets))]),
              ...(keys.length === samples.length ? [] : [full('stss', 0, 0, u32(keys.length, ...keys))]),
              // All of them in one piece, straight after the index.
              full('stsc', 0, 0, u32(1, 1, samples.length, 1)),
              full('stsz', 0, 0, u32(0, samples.length, ...samples.map((sample) => sample.data.length))),
              full('stco', 0, 0, u32(1, start)),
            ),
          ),
        ),
      ),
    );
  const kind = box('ftyp', letters('isom'), u32(0x200), letters('isomiso2avc1mp41'));
  // The index says where the pictures start, which is after itself: its length doesn't depend on the answer.
  const start = kind.length + index(0).length + 8;
  const size = samples.reduce((sum, sample) => sum + sample.data.length, 8);
  return joined([kind, index(start), u32(size), letters('mdat'), ...samples.map((sample) => sample.data)]);
}
