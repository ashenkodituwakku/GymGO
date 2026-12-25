import { describe, expect, it } from 'vitest';
import { about, drawsPath, handsIn, pathNote, repPaths, type HandFrame } from './barPath';
import { FILMED } from './filmable';
import { POINT, type Rep } from './repCounter';

/** Five reps, 2 s each, 500 pixels to the metre: up half a metre and back, bowing out by `bow(rep)` metres. */
const film = (bow: (rep: number) => number, hands: 'both' | 'left' = 'both') => {
  const frames: HandFrame[] = [];
  const reps: Rep[] = [];
  let ms = 1000;
  for (let rep = 0; rep < 5; rep += 1) {
    const half = 1000;
    reps.push({ from: ms, turn: ms + half, to: ms + half * 2, range: 90 });
    for (let t = 0; t < half * 2; t += 33) {
      const part = t < half ? t / half : 2 - t / half;
      const x = 320 + Math.sin(part * Math.PI) * bow(rep) * 500;
      const y = 400 - part * 250;
      frames.push({ ms: ms + t, scale: 500, hands: [{ x, y, seen: 0.9 }, { x: x + 100, y, seen: hands === 'both' ? 0.9 : 0.1 }] });
    }
    ms += half * 2 + 200;
  }
  return { frames, reps };
};

describe('the path of the weight', () => {
  it('measures how high it went and how far it strayed', () => {
    const { frames, reps } = film(() => 0.06);
    for (const path of repPaths(frames, reps)) {
      expect(path!.height).toBeGreaterThan(47);
      expect(path!.height).toBeLessThan(51);
      expect(path!.drift).toBeGreaterThan(5);
      expect(path!.drift).toBeLessThan(6.5);
      expect(path!.points[0]).toMatchObject({ x: 0, y: 0 });
    }
  });

  it('follows one hand when the other is out of sight, and never jumps between them', () => {
    const { frames, reps } = film(() => 0.03, 'left');
    expect(repPaths(frames, reps).every((path) => path !== null && path.drift < 4)).toBe(true);
  });

  it('says nothing of a rep it lost sight of', () => {
    const { frames, reps } = film(() => 0.03);
    const hidden = frames.filter((frame) => frame.ms < reps[2]!.from + 200 || frame.ms > reps[2]!.to - 200);
    expect(repPaths(hidden, reps).map((path) => path !== null)).toEqual([true, true, false, true, true]);
    expect(repPaths([], reps)).toEqual([null, null, null, null, null]);
  });

  it('names a rep that strayed well past the others, and no less than that', () => {
    const note = (bow: (rep: number) => number) => { const { frames, reps } = film(bow); return pathNote(repPaths(frames, reps)); };
    expect(note((rep) => (rep === 3 ? 0.16 : 0.03))).toBe('Rep 4 strayed furthest, about 15 cm across. The others were under 5 cm.');
    expect(note((rep) => (rep === 3 ? 0.05 : 0.03))).toBe('Your path stayed much the same from rep to rep.');
    expect(pathNote([null, null])).toBeNull();
  });

  it('says a distance as closely as it knows it', () => {
    expect([1, 4, 12.6, 47].map((cm) => about(cm))).toEqual(['under 5 cm', 'about 5 cm', 'about 15 cm', 'about 45 cm']);
    expect([1, 12.6, 47].map((cm) => about(cm, true))).toEqual(['under 2 in', 'about 4 in', 'about 18 in']);
  });

  it('follows the shoulders on a squat, where the bar is', () => {
    const body = Array.from({ length: 33 }, (_, k) => ({ x: k, y: k, at: [k / 100, k / 100, 0], seen: 1 })) as never;
    expect(handsIn(body, 0, 'back-squat').hands.map((hand) => hand.x)).toEqual([...POINT.shoulder]);
    expect(handsIn(body, 0, 'deadlift').hands.map((hand) => hand.x)).toEqual([...POINT.wrist]);
  });

  it('is only for lifts the camera counts, whose path is a line', () => {
    expect(drawsPath('bench-press')).toBe(true);
    for (const id of ['push-up', 'db-curl', 'lateral-raise', 'pull-up', 'hip-thrust', 'bench-dip', 'inverted-row']) expect(drawsPath(id), id).toBe(false);
    for (const id of ['back-squat', 'deadlift', 'ohp']) expect(FILMED[id]).toBeDefined();
  });
});
