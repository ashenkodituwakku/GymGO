import { describe, expect, it } from 'vitest';
import { bevelHeight, lensMap, lightOf, rimMask, roundedRectDistance } from './glassOptics';

/** A map's pixel at a point of the shape, in points from its top left. */
function at(map: ReturnType<typeof lensMap>, shape: { width: number; height: number }, x: number, y: number) {
  const column = Math.min(map.width - 1, Math.floor((x / shape.width) * map.width));
  const row = Math.min(map.height - 1, Math.floor((y / shape.height) * map.height));
  const offset = (row * map.width + column) * 4;
  return { red: map.data[offset]!, green: map.data[offset + 1]!, light: map.data[offset + 2]!, alpha: map.data[offset + 3]! };
}

describe('the lens of ybouane/liquidglass', () => {
  it('measures a rounded rectangle as its shader does', () => {
    expect(roundedRectDistance(0, 0, 50, 20, 10)).toBe(-20);
    expect(roundedRectDistance(50, 0, 50, 20, 10)).toBe(0);
    expect(roundedRectDistance(60, 0, 50, 20, 10)).toBe(10);
    // A rounded corner is round: the corner of the box is outside it.
    expect(roundedRectDistance(50, 20, 50, 20, 10)).toBeCloseTo(Math.SQRT2 * 10 - 10, 6);
  });

  it('rises in a half circle at the rim, then lies flat', () => {
    expect(bevelHeight(0, 40)).toBe(0);
    expect(bevelHeight(10, 40)).toBeCloseTo(Math.sqrt(10 * 70), 6);
    expect(bevelHeight(40, 40)).toBe(40);
    expect(bevelHeight(90, 40)).toBe(40);
  });

  it('bends inwards at every edge, as a lens does', () => {
    const shape = { width: 400, height: 64, radius: 32 };
    const map = lensMap(shape);
    expect(at(map, shape, 2, 32).red).toBeGreaterThan(200); // the left end shows what's to its right
    expect(at(map, shape, 398, 32).red).toBeLessThan(56); // and the right end what's to its left
    expect(at(map, shape, 200, 2).green).toBeGreaterThan(200); // the top shows what's below it
    expect(at(map, shape, 200, 62).green).toBeLessThan(56); // and the bottom what's above it
  });

  it('leaves the middle all but true', () => {
    const shape = { width: 400, height: 64, radius: 32 };
    const middle = at(lensMap(shape), shape, 200, 32);
    expect(Math.abs(middle.red - 128)).toBeLessThanOrEqual(1);
    expect(Math.abs(middle.green - 128)).toBeLessThanOrEqual(3);
  });

  it('is the same on both sides', () => {
    const shape = { width: 120, height: 36, radius: 18 };
    const map = lensMap(shape);
    for (const x of [3, 10, 30]) {
      const left = at(map, shape, x, 18);
      const right = at(map, shape, 120 - 1 - x, 18); // the pixel whose middle mirrors this one's
      expect(Math.abs(left.red - 128 - (128 - right.red))).toBeLessThanOrEqual(1);
    }
  });

  it('never reaches past a third of a small button', () => {
    const map = lensMap({ width: 44, height: 44, radius: 22 });
    expect(map.reach).toBeLessThanOrEqual(0.32 * 44 + 1e-9);
    expect(map.scale).toBeCloseTo(map.reach * 2, 6);
  });

  it('holds to a set limit', () => {
    expect(lensMap({ width: 320, height: 900, radius: 28 }, { bevel: 18, centre: false, limit: 24 }).reach).toBeLessThanOrEqual(24);
  });

  it('leaves a pane true past its rim, and its rounded-off corners alone', () => {
    const shape = { width: 320, height: 640, radius: 28 };
    const map = lensMap(shape, { bevel: 18, centre: false, limit: 24 });
    expect(at(map, shape, 160, 320)).toEqual({ red: 128, green: 128, light: 0, alpha: 255 });
    expect(at(map, shape, 40, 320)).toEqual({ red: 128, green: 128, light: 0, alpha: 255 });
    expect(at(map, shape, 0, 0)).toEqual({ red: 128, green: 128, light: 0, alpha: 255 });
    expect(at(map, shape, 2, 320).red).toBeGreaterThan(140);
  });

  it('catches the light at the rim, more at the top', () => {
    const shape = { width: 200, height: 60, radius: 30 };
    const map = lensMap(shape);
    expect(at(map, shape, 100, 30).light).toBeLessThan(at(map, shape, 100, 1).light);
    expect(at(map, shape, 100, 1).light).toBeGreaterThan(at(map, shape, 100, 59).light);
  });

  it('works a large shape out coarser', () => {
    const map = lensMap({ width: 1000, height: 1000, radius: 40 }, { maxPixels: 10_000 });
    expect(map.width * map.height).toBeLessThanOrEqual(10_000);
    expect(map.data.length).toBe(map.width * map.height * 4);
  });

  it('clears the frost along the rim and keeps it in the middle', () => {
    const shape = { width: 200, height: 60, radius: 30 };
    const mask = rimMask(shape, 10, 0.7);
    const alphaAt = (x: number, y: number) => mask.data[(Math.floor((y / 60) * mask.height) * mask.width + Math.floor((x / 200) * mask.width)) * 4 + 3]!;
    expect(alphaAt(100, 30)).toBe(255);
    expect(alphaAt(100, 0)).toBeLessThan(100);
    expect(alphaAt(100, 0)).toBeGreaterThanOrEqual(Math.round(255 * 0.3) - 1);
  });

  it('gives the light as white, as see-through as the rim is dark', () => {
    const map = lensMap({ width: 200, height: 60, radius: 30 });
    const light = lightOf(map);
    expect(light.data.length).toBe(map.data.length);
    for (const at of [0, 37, 4000, map.data.length / 4 - 1]) {
      expect([...light.data.slice(at * 4, at * 4 + 3)]).toEqual([255, 255, 255]);
      expect(light.data[at * 4 + 3]).toBe(map.data[at * 4 + 2]);
    }
  });
});
