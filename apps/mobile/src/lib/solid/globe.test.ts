import { describe, expect, it } from 'vitest';
import { CITY_LIST } from '../places';
import { angleBetween, beaconHeight, citiesMesh, cityAt, earthMesh, flatGlobe, gymsByCity, landDots, onGlobe, sunAt, sunHeight, wayMesh, type GlobeCity } from './globe';
import { dot, orbit } from './matrix';
import { STRIDE } from './mesh';

const LONDON = { lat: 51.5, lng: -0.12 };
const MELBOURNE = { lat: -37.81, lng: 144.96 };

describe('the globe', () => {
  it('puts a place where a camera at its longitude looks', () => {
    const eye = orbit([0, 0, 0], 1, (MELBOURNE.lng * Math.PI) / 180, (MELBOURNE.lat * Math.PI) / 180);
    expect(dot(onGlobe(MELBOURNE), eye)).toBeCloseTo(1, 6);
    // 16,900 km, as an angle.
    expect(angleBetween(LONDON, MELBOURNE) * 6371).toBeGreaterThan(16_700);
    expect(angleBetween(LONDON, MELBOURNE) * 6371).toBeLessThan(17_100);
  });

  it('has the sun where it is: over the equator at an equinox, over the tropics at the solstices, near Greenwich at noon', () => {
    const equinox = sunAt(new Date('2026-03-20T14:46:00Z')).over;
    expect(Math.abs(equinox.lat)).toBeLessThan(0.1);
    expect(sunAt(new Date('2026-06-21T12:00:00Z')).over.lat).toBeCloseTo(23.44, 1);
    const december = sunAt(new Date('2026-12-21T12:00:00Z')).over;
    expect(december.lat).toBeCloseTo(-23.44, 1);
    expect(Math.abs(december.lng)).toBeLessThan(2);
    const sun = sunAt(new Date('2026-12-21T02:00:00Z')).towards;
    expect(sunHeight(MELBOURNE, sun)).toBeGreaterThan(0.8);
    expect(sunHeight(LONDON, sun)).toBeLessThan(0);
  });

  it('knows land from sea', () => {
    const near = (lat: number, lng: number) => landDots().some((place) => angleBetween(place, { lat, lng }) < 0.03);
    expect(landDots().length).toBeGreaterThan(3500);
    for (const [lat, lng] of [[-25, 134], [40, -100], [48, 10], [10, 20], [60, 90]] as const) expect(near(lat, lng), `${lat},${lng}`).toBe(true);
    for (const [lat, lng] of [[0, -140], [-30, -20], [-30, 80], [35, -40], [-17, -120]] as const) expect(near(lat, lng), `${lat},${lng}`).toBe(false);
  });

  const cities: GlobeCity[] = [
    { id: 'london', name: 'London', centre: LONDON, gyms: 40, visited: false },
    { id: 'melbourne', name: 'Melbourne', centre: MELBOURNE, gyms: 160, visited: true },
  ];

  it('stands a taller beacon where there are more gyms, and draws whole triangles', () => {
    expect(beaconHeight(160, 160)).toBeGreaterThan(beaconHeight(40, 160));
    for (const mesh of [citiesMesh(cities, { city: '#ff8800', visited: '#00ff00' }, 'london', '#ff0000'), wayMesh(LONDON, MELBOURNE, '#ff0000'), earthMesh({ sea: '#ffffff', land: '#0000ff' })]) {
      expect(mesh.length).toBeGreaterThan(0);
      expect(mesh.length % (STRIDE * 3)).toBe(0);
    }
    expect(wayMesh(LONDON, LONDON, '#ff0000')).toHaveLength(0);
  });

  it('picks the city under a finger, never one round the back', () => {
    const eye = orbit([0, 0, 0], 5, 0, 0.6);
    const spot = () => ({ x: 100, y: 100 });
    expect(cityAt(cities, eye, spot, { x: 110, y: 100 })?.id).toBe('london');
    expect(cityAt(cities, eye, spot, { x: 200, y: 100 })).toBeNull();
  });

  it('counts each gym in its nearest city, and none far from any', () => {
    const { counts, cityOf } = gymsByCity(cities, [
      { id: 'a', position: { lat: -37.8, lng: 145 } },
      { id: 'b', position: { lat: -37.9, lng: 145.1 } },
      { id: 'c', position: { lat: 51.6, lng: 0 } },
      { id: 'd', position: { lat: 0, lng: 0 } },
    ]);
    expect(counts.get('melbourne')).toBe(2);
    expect(cityOf.get('c')).toBe('london');
    expect(cityOf.has('d')).toBe(false);
  });

  it('draws flat with only this side’s cities', () => {
    const drawn = flatGlobe(cities, MELBOURNE);
    expect(drawn.cities.map((city) => city.id)).toEqual(['melbourne']);
    expect(drawn.cities[0]!.x).toBeCloseTo(50, 5);
    expect(drawn.land.startsWith('M')).toBe(true);
  });

  it('has every built-in city on land, or a dot’s width from it', () => {
    for (const city of CITY_LIST) expect(Math.min(...landDots().map((place) => angleBetween(place, city.centre))), city.name).toBeLessThan(0.05);
  });
});
