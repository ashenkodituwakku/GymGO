import { describe, expect, it } from 'vitest';
import { MAP_STYLES, mapStyleUrl } from './mapStyles';
import { boxAround, buildingsLayer, wordsAfterShapes } from './mapTilt';

describe('the leaning map', () => {
  it('takes the area round its middle, not to the horizon', () => {
    const box = boxAround({ lat: -33.87, lng: 151.2 }, 15, 400, 600);
    expect((box.east + box.west) / 2).toBeCloseTo(151.2, 6);
    expect((box.north + box.south) / 2).toBeCloseTo(-33.87, 4);
    // 400 points across a world of 256 × 2^15.
    expect(box.east - box.west).toBeCloseTo((400 / (256 * 2 ** 15)) * 360, 8);
    // As tall on the ground as it is on screen, against its width.
    const tall = (box.north - box.south) * 111_320;
    const wide = (box.east - box.west) * 111_320 * Math.cos((-33.87 * Math.PI) / 180);
    expect(tall / wide).toBeCloseTo(1.5, 2);
  });

  it('halves with each level in', () => {
    const at = (zoom: number) => boxAround({ lat: 51.5, lng: 0 }, zoom, 300, 300);
    expect((at(14).east - at(14).west) / (at(15).east - at(15).west)).toBeCloseTo(2, 6);
  });

  it('stands the buildings over every shape and under the words', () => {
    const layer = (id: string, type: string) => ({ id, type });
    expect(wordsAfterShapes([layer('land', 'fill'), layer('water-name', 'symbol'), layer('building', 'fill'), layer('road-name', 'symbol'), layer('place', 'symbol')])).toBe('road-name');
    expect(wordsAfterShapes([layer('land', 'fill')])).toBeUndefined();
  });

  it('has buildings for every style, light and dark', () => {
    const colours = MAP_STYLES.flatMap(({ id }) => (['light', 'dark'] as const).map((scheme) => JSON.stringify(buildingsLayer(mapStyleUrl(id, scheme)).paint['fill-extrusion-color'])));
    expect(new Set(colours).size).toBe(5);
    expect(buildingsLayer('https://example.com/other').source).toBe('openmaptiles');
  });
});
