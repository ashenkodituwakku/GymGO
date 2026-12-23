/**
 * The athlete's body as a small file. Sculpting it (lib/solid/athlete.ts)
 * takes seconds on a phone, so it's done once, by scripts/athlete-body.mts,
 * and kept as one half: its other side is the mirror of it. Each point is
 * rounded to a twentieth of a millimetre and written as the step from the
 * one before, which squeezes small.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { BODY_STRIDE, BONES, type Body } from './athlete';

/** Steps to a metre, and where 0 is. */
const FINE = 20000;
const LEFT = BONES.indexOf('upperL');
const PAIR = BONES.indexOf('upperR') - LEFT;
/** The same bone on the other side. */
const other = (bone: number) => (bone < LEFT ? bone : bone < LEFT + PAIR ? bone + PAIR : bone - PAIR);

class Out {
  bytes: number[] = [];
  /** A whole number of any size, small ones in one byte. */
  whole(n: number): void {
    let left = n;
    while (left > 127) {
      this.bytes.push((left & 127) | 128);
      left >>>= 7;
    }
    this.bytes.push(left);
  }
  signed(n: number): void {
    this.whole(n < 0 ? -n * 2 - 1 : n * 2);
  }
}

/** A direction as two numbers from -127 to 127: folded out of an eight-sided box. */
function fold(x: number, y: number, z: number): [number, number] {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z);
  let [u, v] = [x / sum, y / sum];
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
  return [Math.round(u * 127), Math.round(v * 127)];
}

/** Only its left half is kept, so its two halves have to match. */
export function pack(body: Body): Uint8Array {
  const count = body.points.length / BODY_STRIDE;
  const x = (p: number) => body.points[p * BODY_STRIDE]!;
  // Where two forms meet across the middle the sides can differ by a hair, so each point is matched to the nearest mirrored one.
  const place = (p: number, k: number) => body.points[p * BODY_STRIDE + k]!;
  const ROOM = 0.004;
  const room = (a: number, b: number, c: number) => `${Math.round(a / ROOM)} ${Math.round(b / ROOM)} ${Math.round(c / ROOM)}`;
  const lefts = new Map<string, number[]>();
  for (let p = 0; p < count; p += 1)
    if (x(p) > 0) {
      const key = room(x(p), place(p, 1), place(p, 2));
      lefts.set(key, [...(lefts.get(key) ?? []), p]);
    }
  const twin = new Int32Array(count).fill(-1);
  for (let p = 0; p < count; p += 1) {
    if (x(p) > 0) continue;
    let [best, near] = [-1, ROOM];
    for (const a of [-ROOM, 0, ROOM])
      for (const b of [-ROOM, 0, ROOM])
        for (const c of [-ROOM, 0, ROOM])
          for (const q of lefts.get(room(-x(p) + a, place(p, 1) + b, place(p, 2) + c)) ?? []) {
            const d = Math.hypot(place(q, 0) + x(p), place(q, 1) - place(p, 1), place(q, 2) - place(p, 2));
            if (d < near) [best, near] = [q, d];
          }
    if (best < 0) throw new Error(`Its two sides don't match at ${x(p)} ${place(p, 1)} ${place(p, 2)}`);
    twin[p] = best;
  }

  const plain: Array<[number, number, number]> = [];
  const crossing: Array<[number, number, number]> = [];
  for (let at = 0; at < body.index.length; at += 3) {
    const three = [body.index[at]!, body.index[at + 1]!, body.index[at + 2]!] as [number, number, number];
    const right = three.filter((p) => twin[p]! >= 0).length;
    if (right === 0) plain.push(three);
    else if (right < 3) crossing.push(three);
  }

  // Walk the skin from triangle to touching triangle, numbering points as they're met: neighbours get near numbers.
  const touching = new Map<number, number[]>();
  plain.forEach((three, t) => three.forEach((p) => touching.set(p, [...(touching.get(p) ?? []), t])));
  const used = new Uint8Array(plain.length);
  const number = new Map<number, number>();
  const order: number[] = [];
  const walked: Array<[number, number, number]> = [];
  for (let start = 0; start < plain.length; start += 1) {
    if (used[start]) continue;
    const queue = [start];
    used[start] = 1;
    for (let q = 0; q < queue.length; q += 1) {
      const three = plain[queue[q]!]!;
      walked.push(three);
      for (const p of three) {
        if (!number.has(p)) {
          number.set(p, order.length);
          order.push(p);
        }
        for (const t of touching.get(p)!)
          if (!used[t]) {
            used[t] = 1;
            queue.push(t);
          }
      }
    }
  }

  const out = new Out();
  out.whole(order.length);
  out.whole(walked.length);
  out.whole(crossing.length);
  // Each kind of number together: they squeeze better side by side.
  for (let k = 0; k < 3; k += 1) {
    let last = 0;
    for (const p of order) {
      const now = Math.round(body.points[p * BODY_STRIDE + k]! * FINE);
      out.signed(now - last);
      last = now;
    }
  }
  const facing = order.map((p) => fold(...([3, 4, 5].map((k) => body.points[p * BODY_STRIDE + k]!) as [number, number, number])));
  for (const k of [0, 1] as const) for (const pair of facing) out.bytes.push(pair[k] + 127);
  for (const p of order) out.bytes.push(body.points[p * BODY_STRIDE + 6]!);
  for (const p of order) out.bytes.push(Math.round(body.points[p * BODY_STRIDE + 7]! * 255));
  for (let k = 0; k < 3; k += 1) for (const p of order) out.bytes.push(body.points[p * BODY_STRIDE + 8 + k]!);
  for (let k = 1; k < 3; k += 1) for (const p of order) out.bytes.push(Math.round(body.points[p * BODY_STRIDE + 11 + k]! * 255));
  for (const p of order) out.bytes.push(body.points[p * BODY_STRIDE + 14]!);
  for (const p of order) out.bytes.push(Math.round(body.points[p * BODY_STRIDE + 15]! * 255));
  let top = 0;
  for (const three of walked)
    for (const p of three) {
      const at = number.get(p)!;
      out.whole(top - at);
      if (at === top) top += 1;
    }
  for (const three of crossing) for (const p of three) out.whole(twin[p]! >= 0 ? number.get(twin[p]!)! * 2 + 1 : number.get(p)! * 2);
  return new Uint8Array(out.bytes);
}

/** The whole body again, both sides of it. */
export function unpack(bytes: Uint8Array): Body {
  let at = 0;
  const whole = () => {
    let [n, shift, byte] = [0, 0, 0];
    do {
      byte = bytes[at++]!;
      n |= (byte & 127) << shift;
      shift += 7;
    } while (byte & 128);
    return n;
  };
  const [half, triangles, crossing] = [whole(), whole(), whole()];
  const points = new Float32Array(half * 2 * BODY_STRIDE);
  const set = (p: number, k: number, value: number) => (points[p * BODY_STRIDE + k] = value);
  for (let k = 0; k < 3; k += 1) {
    let now = 0;
    for (let p = 0; p < half; p += 1) {
      const n = whole();
      now += n & 1 ? -(n + 1) / 2 : n / 2;
      set(p, k, now / FINE);
    }
  }
  for (let p = 0; p < half; p += 1) {
    const [u, v] = [(bytes[at + p]! - 127) / 127, (bytes[at + half + p]! - 127) / 127];
    const z = 1 - Math.abs(u) - Math.abs(v);
    const [x, y] = z < 0 ? [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)] : [u, v];
    const length = Math.hypot(x, y, z);
    set(p, 3, x / length);
    set(p, 4, y / length);
    set(p, 5, z / length);
    set(p, 6, bytes[at + half * 2 + p]!);
    set(p, 7, bytes[at + half * 3 + p]! / 255);
    for (let k = 0; k < 3; k += 1) set(p, 8 + k, bytes[at + half * (4 + k) + p]!);
    const [b, c] = [bytes[at + half * 7 + p]! / 255, bytes[at + half * 8 + p]! / 255];
    set(p, 11, 1 - b - c);
    set(p, 12, b);
    set(p, 13, c);
    set(p, 14, bytes[at + half * 9 + p]!);
    set(p, 15, bytes[at + half * 10 + p]! / 255);
    // And its mirror.
    const from = p * BODY_STRIDE;
    const to = (half + p) * BODY_STRIDE;
    points.copyWithin(to, from, from + BODY_STRIDE);
    points[to] = -points[from]!;
    points[to + 3] = -points[from + 3]!;
    for (let k = 8; k < 11; k += 1) points[to + k] = other(points[from + k]!);
  }
  at += half * 11;
  const index = new Uint32Array((triangles * 2 + crossing) * 3);
  let top = 0;
  for (let t = 0; t < triangles; t += 1) {
    for (let k = 0; k < 3; k += 1) {
      const p = top - whole();
      if (p === top) top += 1;
      index[t * 3 + k] = p;
      // The other way round, so it still faces out.
      index[(triangles + t) * 3 + (2 - k)] = half + p;
    }
  }
  for (let n = 0; n < crossing * 3; n += 1) {
    const p = whole();
    index[triangles * 6 + n] = p & 1 ? half + (p >> 1) : p >> 1;
  }
  return { points, index };
}
