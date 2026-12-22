import { describe, expect, it } from 'vitest';
import type { TrainingSession } from '../training';
import { LARGEST, SLEEVE_LENGTH, SLEEVE_START, barCorners, barMesh, loadPlates, plateMesh, plateNumber } from './barbell';
import { cross, distanceFor, dot, lookAt, multiply, normalise, orbit, perspective, project, rayBox, rayThrough, sub, type Vec3 } from './matrix';
import { MeshBuilder, STRIDE, block, linear } from './mesh';
import { GROUND, cityCorners, dayUnder, flatSkyline, monthSigns, skyline, skylineMesh, towerMesh, trainedDays } from './skyline';

/** Every triangle of a mesh: its corners, and which way it's said to face. */
function triangles(mesh: Float32Array): Array<{ corners: Vec3[]; facing: Vec3 }> {
  const at = (corner: number, from: number): Vec3 => [mesh[corner * STRIDE + from]!, mesh[corner * STRIDE + from + 1]!, mesh[corner * STRIDE + from + 2]!];
  return Array.from({ length: mesh.length / STRIDE / 3 }, (_, t) => ({ corners: [0, 1, 2].map((k) => at(t * 3 + k, 0)), facing: at(t * 3, 3) }));
}

describe('matrix', () => {
  const target: Vec3 = [1, 2, 3];
  const eye = orbit(target, 10, 0.7, 0.4);
  const seen = multiply(perspective(0.6, 1.5, 0.1, 100), lookAt(eye, target));

  it('puts what it looks at in the middle, and nothing behind it on screen', () => {
    const middle = project(seen, target)!;
    expect(middle[0]).toBeCloseTo(0, 5);
    expect(middle[1]).toBeCloseTo(0, 5);
    expect(project(seen, orbit(target, 20, 0.7, 0.4))).toBeNull();
    expect(Math.hypot(...sub(eye, target))).toBeCloseTo(10, 5);
  });

  it('finds the line through a spot on screen again', () => {
    const point: Vec3 = [2, 2.5, 2];
    const spot = project(seen, point)!;
    const line = rayThrough(eye, target, 0.6, 1.5, spot[0], spot[1]);
    expect(dot(line, normalise(sub(point, eye)))).toBeCloseTo(1, 6);
  });

  it('meets a box in front of it, not one beside it', () => {
    expect(rayBox([0, 0, 5], [0, 0, -1], [-1, -1, -1], [1, 1, 1])).toBeCloseTo(4);
    expect(rayBox([3, 0, 5], [0, 0, -1], [-1, -1, -1], [1, 1, 1])).toBeNull();
  });

  it('stands just far enough back to see everything', () => {
    const points: Vec3[] = [[-5, 0, 0], [5, 0, 0], [0, 3, 2]];
    const from = (aspect: number) => distanceFor(points, [0, 0, 0], 0.3, 0.5, 0.6, aspect);
    // A narrow picture needs to be further back.
    expect(from(0.6)).toBeGreaterThan(from(1.6));
    const distance = from(1);
    const view = multiply(perspective(0.6, 1, 0.1, 500), lookAt(orbit([0, 0, 0], distance, 0.3, 0.5), [0, 0, 0]));
    const edge = Math.max(...points.flatMap((point) => project(view, point)!.slice(0, 2).map(Math.abs)));
    expect(edge).toBeGreaterThan(0.92);
    expect(edge).toBeLessThanOrEqual(0.9401);
  });
});

describe('meshes', () => {
  it('reads a colour as light', () => {
    expect(linear('#FFFFFF')).toEqual([1, 1, 1]);
    expect(linear('#808080')[0]).toBeCloseTo(0.216, 2);
  });

  it('winds every triangle the way it faces', () => {
    const mesh = new MeshBuilder();
    block(mesh, { x: 2, z: -1, width: 1, depth: 2, bottom: 0, top: 3, colour: [1, 0, 0], bevel: 0.1 });
    for (const shape of [mesh.build(), plateMesh(loadPlates([20], 'kg')[0]!, 'kg'), barMesh()])
      for (const { corners, facing } of triangles(shape)) {
        const across = cross(sub(corners[1]!, corners[0]!), sub(corners[2]!, corners[0]!));
        // One of a cone's two triangles at the axis has no area.
        if (Math.hypot(...across) < 1e-9) continue;
        expect(dot(normalise(across), facing)).toBeGreaterThan(0.95);
      }
  });
});

describe('the loaded bar', () => {
  it('sets each plate against the last, from the shoulder out', () => {
    const plates = loadPlates([25, 20, 10, 2.5], 'kg');
    expect(plates[0]!.radius).toBeCloseTo(LARGEST);
    expect(plates[0]!.x - plates[0]!.thickness / 2).toBeCloseTo(SLEEVE_START);
    for (let at = 1; at < plates.length; at += 1) expect(plates[at]!.x - plates[at]!.thickness / 2).toBeGreaterThan(plates[at - 1]!.x + plates[at - 1]!.thickness / 2);
  });

  it('thins the plates of a very heavy bar rather than run off the end', () => {
    const plates = loadPlates(Array.from({ length: 24 }, () => 25), 'kg');
    const last = plates.at(-1)!;
    expect(last.x + last.thickness / 2).toBeLessThan(SLEEVE_START + SLEEVE_LENGTH);
  });

  it('paints a number only where it shows', () => {
    const [big, same, small] = loadPlates([20, 20, 2.5], 'kg');
    expect(plateNumber(big!, same)).toBeNull();
    expect(plateNumber(same!, small)).not.toBeNull();
    expect(plateNumber(small!)).toBeNull();
    expect(barCorners().length).toBeGreaterThan(4);
  });
});

let n = 0;
const session = (started: Date, weight: number, sets = 2): TrainingSession =>
  ({
    id: `s${(n += 1)}`,
    name: 'Workout',
    unit: 'kg',
    startedAt: started.toISOString(),
    finishedAt: new Date(started.getTime() + 60 * 60_000).toISOString(),
    workoutId: null,
    gymId: null,
    exercises: [{ exerciseId: 'bench-press', sets: Array.from({ length: sets }, () => ({ weight, reps: 5 })) }],
  }) as TrainingSession;

describe('the skyline', () => {
  const now = new Date(2026, 10, 24, 12);
  const log = [
    session(new Date(2025, 11, 30, 9), 60),
    session(new Date(2026, 0, 5, 9), 50), // under last year's best
    session(new Date(2026, 2, 2, 9), 100), // a record
    session(new Date(2026, 2, 2, 18), 100), // the same day
    session(new Date(2026, 9, 14, 7), 50, 1),
  ];
  const city = skyline(log, 2026, 'lifted', now);
  const day = (key: string) => city.months.flatMap((month) => month.days).find((each) => each.key === key)!;

  it('lays the year out as twelve calendars, only this year’s days on it', () => {
    expect(city.months.map((month) => month.days.length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect(city.daysTrained).toBe(3);
    expect(trainedDays(city).map((each) => each.key)).toEqual(['2026-01-05', '2026-03-02', '2026-10-14']);
    // Each day has ground of its own.
    expect(new Set(city.months.flatMap((month) => month.days.map((each) => `${each.x},${each.z}`))).size).toBe(365);
    expect(city.months.filter((month) => month.future).map((month) => month.label)).toEqual(['Dec']);
  });

  it('makes a tower as tall as the work: twice as much, twice as tall', () => {
    expect(day('2026-03-02').value).toBe(2000);
    expect(day('2026-01-05').value).toBe(500);
    expect(day('2026-03-02').height / day('2026-01-05').height).toBeCloseTo(4);
    expect(city.tallest?.key).toBe('2026-03-02');
    expect(day('2026-01-06').height).toBe(0);
    // The least there is still stands.
    expect(day('2026-10-14').height).toBeGreaterThan(0.5);
  });

  it('counts sets and minutes too', () => {
    expect(skyline(log, 2026, 'sets', now).tallest?.value).toBe(4);
    expect(skyline(log, 2026, 'minutes', now).tallest?.value).toBe(120);
  });

  it('gilds a day a record fell, against every year before', () => {
    expect(day('2026-03-02').records).toBe(1);
    expect(day('2026-01-05').records).toBe(0);
  });

  it('stands with nothing on it for a year without training', () => {
    const empty = skyline(log, 2024, 'lifted', now);
    expect(empty.tallest).toBeNull();
    expect(empty.months[1]!.days).toHaveLength(29);
    expect(trainedDays(empty)).toEqual([]);
    expect(cityCorners(empty).length).toBeGreaterThan(4);
  });

  const colours = { ground: '#ffffff', tile: '#eeeeee', low: '#aaaaff', high: '#4444cc', gold: '#eebb33' };

  it('becomes triangles: ground now, towers rising from January', () => {
    const mesh = skylineMesh(city, colours);
    expect(mesh.length % (STRIDE * 3)).toBe(0);
    const rises = Array.from({ length: mesh.length / STRIDE }, (_, corner) => mesh[corner * STRIDE + 10]!);
    expect(Math.min(...rises)).toBe(0);
    expect(Math.max(...rises)).toBeLessThanOrEqual(1);
    expect(towerMesh(day('2026-03-02'), '#ff0000').length).toBeGreaterThan(0);
    expect(monthSigns(city)).toHaveLength(12);
  });

  it('finds the day under a finger, the nearest tower first', () => {
    const tall = day('2026-03-02');
    const from = orbit([tall.x, GROUND + tall.height / 2, tall.z], 60, 0.4, 0.7);
    expect(dayUnder(city, from, normalise(sub([tall.x, GROUND + tall.height / 2, tall.z], from)))?.key).toBe('2026-03-02');
    expect(dayUnder(city, from, [0, 1, 0])).toBeNull();
  });

  it('draws flat for a phone: a tile a day, three faces a tower', () => {
    const { faces, width, height } = flatSkyline(city, colours);
    // 12 blocks and 3 towers of three faces; each other day (up to this month) a tile.
    expect(faces).toHaveLength(12 * 3 + 3 * 3 + (365 - 31 - 3));
    expect(width).toBeGreaterThan(height * 0.8);
    const picked = flatSkyline(city, colours, { picked: '2026-03-02', pickedColour: '#ff0000' });
    expect(picked.faces.some((shape) => shape.fill === '#ff0000')).toBe(true);
    // One month on its own, for a preview.
    expect(flatSkyline(city, colours, { months: [city.months[2]!] }).faces).toHaveLength(3 + 3 + 30);
  });
});
