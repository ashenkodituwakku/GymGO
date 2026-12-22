import { describe, expect, it } from 'vitest';
import { LOGO_HEIGHT, LOGO_OUTLINE } from './logoOutline';
import { MARK_TURN, markCorners, markMesh, markOutline } from './mark';
import { STRIDE } from './mesh';
import { ARRIVE, CHAPTERS, chapterAt, exampleYear, heldPose, OPENING, platesOn, poseOf } from './story';

const last = CHAPTERS.length - 1;

describe('the welcome’s story', () => {
  it('goes through every chapter in order as you scroll, each from its start to its end', () => {
    const seen: string[] = [];
    let before = { index: 0, t: -1 };
    for (let at = 0; at <= last + 1e-9; at += 0.01) {
      const now = chapterAt(at);
      expect(now.t).toBeGreaterThanOrEqual(0);
      expect(now.t).toBeLessThanOrEqual(1);
      if (now.index === before.index) expect(now.t).toBeGreaterThanOrEqual(before.t);
      else expect(now.index).toBe(before.index + 1);
      if (seen.at(-1) !== now.chapter) seen.push(now.chapter);
      before = now;
    }
    expect(seen).toEqual([...CHAPTERS]);
    expect(chapterAt(last)).toEqual({ chapter: 'begin', index: last, t: 1 });
    // A scroll pulled past either end stays at it.
    expect(chapterAt(-3)).toEqual(chapterAt(0));
    expect(chapterAt(99)).toEqual(chapterAt(last));
  });

  it('only ever moves forward: each thing gets nearer until it has gone past', () => {
    for (const chapter of CHAPTERS) {
      let near = Infinity;
      for (let t = 0; t <= 1.0001; t += 0.02) {
        const pose = poseOf(chapter, Math.min(1, t));
        expect(pose.near).toBeLessThanOrEqual(near + 1e-9);
        expect(pose.near).toBeGreaterThan(0);
        expect(pose.shown).toBeGreaterThanOrEqual(0);
        expect(pose.shown).toBeLessThanOrEqual(1);
        near = pose.near;
      }
    }
  });

  it('flies through the G’s opening, square on, to the world where its own chapter begins', () => {
    const through = poseOf('open', 1);
    expect(through).toMatchObject({ target: OPENING, shown: 1, play: 1 });
    expect(Math.abs(through.yaw) + Math.abs(through.pitch)).toBe(0);
    expect(poseOf('find', 0)).toMatchObject({ yaw: 0, pitch: 0, shown: 1 });
    expect(poseOf('find', 0).near).toBeLessThanOrEqual(ARRIVE);
    // Nothing of the outline is in that opening: a tall one, as a phone's screen is.
    const [x, y] = OPENING;
    expect(LOGO_OUTLINE.some(([a, b]) => Math.abs(a - x) < 0.07 && Math.abs(b - y) < 0.14)).toBe(false);
  });

  it('starts and ends on the mark, facing you, and stays there', () => {
    expect(poseOf('open', 0)).toMatchObject({ near: 1, shown: 1 });
    expect(poseOf('begin', 1).near).toBeCloseTo(1);
    expect(poseOf('begin', 1).shown).toBe(1);
  });

  it('never shows the mark from behind, where a G isn’t one and its arrow points back', () => {
    for (const chapter of ['open', 'begin'] as const) for (let t = 0; t <= 1; t += 0.05) expect(Math.abs(poseOf(chapter, t).yaw)).toBeLessThanOrEqual(MARK_TURN);
  });

  it('goes in through the opening as it’s held to begin, and back out when it’s let go', () => {
    const waiting = poseOf('begin', 1);
    expect(heldPose(waiting, 0)).toMatchObject({ near: waiting.near, yaw: waiting.yaw });
    const inside = heldPose({ ...waiting, yaw: 0.3 }, 1);
    expect(inside.near).toBeLessThan(0.1);
    expect(inside.target[0]).toBeCloseTo(OPENING[0]);
    expect(Math.abs(inside.yaw)).toBe(0);
  });

  it('puts the plates on one after another, all of them by the end', () => {
    expect(platesOn(0, 4)).toEqual([0, 0, 0, 0]);
    expect(platesOn(1, 4)).toEqual([1, 1, 1, 1]);
    const half = platesOn(0.5, 4);
    for (let k = 1; k < 4; k += 1) expect(half[k]!).toBeLessThanOrEqual(half[k - 1]!);
  });

  it('makes the same example year every time, with days off and days on', () => {
    const year = exampleYear(2025);
    expect(year).toEqual(exampleYear(2025));
    expect(year.length).toBeGreaterThan(120);
    expect(year.length).toBeLessThan(240);
    expect(year.every((session) => session.name === 'Example' && session.exercises[0]!.sets.length > 0)).toBe(true);
  });
});

describe('the solid mark', () => {
  it('is the logo’s own outline: every point along that is on it', () => {
    const edge = markOutline();
    const away = ([x, y]: readonly [number, number]) =>
      Math.min(
        ...edge.map(({ at: a }, k) => {
          const b = edge[(k + 1) % edge.length]!.at;
          const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
          const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
          return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
        }),
      );
    for (const point of LOGO_OUTLINE) expect(away(point), point.join()).toBeLessThan(0.012);
  });

  it('turns smoothly along its edge: no two neighbouring points face far apart, but at the bar’s corners', () => {
    const edge = markOutline();
    const sharp = edge.filter(({ out: [x, y] }, k) => {
      const [x2, y2] = edge[(k + 1) % edge.length]!.out;
      return x * x2 + y * y2 < 0.85;
    });
    expect(sharp).toEqual([]);
  });

  it('is in triangles, inside its corners', () => {
    const mesh = markMesh({ top: '#FFFFFF', foot: '#BDB9F0', edge: '#6C63FF' });
    expect(mesh.length % (STRIDE * 3)).toBe(0);
    const reach = [0, 1, 2].map((axis) => Math.max(...markCorners().map((point) => Math.abs(point[axis]!))));
    for (let at = 0; at < mesh.length; at += STRIDE) {
      for (let axis = 0; axis < 3; axis += 1) expect(Math.abs(mesh[at + axis]!)).toBeLessThanOrEqual(reach[axis]! + 1e-5);
      expect(Math.hypot(mesh[at + 3]!, mesh[at + 4]!, mesh[at + 5]!)).toBeCloseTo(1, 3);
    }
    expect(Math.max(...Array.from({ length: mesh.length / STRIDE }, (_, k) => mesh[k * STRIDE + 1]!))).toBeCloseTo(LOGO_HEIGHT / 2, 2);
  });
});
