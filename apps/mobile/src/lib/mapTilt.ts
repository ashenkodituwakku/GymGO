/**
 * The map in 3D (Explore's 3D button), in a browser and on Android: the
 * camera leans over and buildings stand up, at the heights OpenStreetMap has
 * for them. One set of numbers for both maps (GymMap.web.tsx, and Android's
 * page, components/mapPage.ts).
 *
 * No React Native here, so it is unit-tested in Node.
 */

import type { BoundingBox, LatLng } from '@gymgo/domain';

/** Leaning over, turned a little so buildings show two sides, and near enough for them to be drawn (MapLibre's levels). */
export const TILT = { pitch: 58, bearing: -18, zoom: 14.9 } as const;

export const BUILDINGS_LAYER = 'gymgo-buildings';

/** Low buildings' colour and tall ones', to suit each of OpenFreeMap's styles. */
const COLOURS: Record<string, readonly [string, string]> = {
  liberty: ['#F4EFE8', '#DDD5CA'],
  positron: ['#F1F2F0', '#D3D9DB'],
  bright: ['#F6EFE6', '#E0D6C9'],
  dark: ['#33363F', '#6A7084'],
  fiord: ['#56658B', '#8492B8'],
};

/** Light for them from over your left shoulder, soft enough that the sides away from it don't go to mud. */
export const BUILDINGS_LIGHT = { anchor: 'viewport', color: '#ffffff', intensity: 0.26, position: [1.4, 210, 38] } as const;

/** The buildings, as a MapLibre layer for the style at this address. Added only while the map leans, so a flat map draws no more than before. */
export function buildingsLayer(styleUrl: string) {
  const [low, tall] = COLOURS[styleUrl.split('/').pop() ?? ''] ?? COLOURS.liberty!;
  const height = ['coalesce', ['get', 'render_height'], 6];
  return {
    id: BUILDINGS_LAYER,
    type: 'fill-extrusion',
    source: 'openmaptiles',
    'source-layer': 'building',
    minzoom: 13.5,
    // A building whose parts are drawn on their own isn't drawn whole over them.
    filter: ['!', ['has', 'hide_3d']],
    paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], height, 0, low, 60, tall],
      // Rising out of the ground as you come nearer.
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.6, height],
      'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.6, ['coalesce', ['get', 'render_min_height'], 0]],
      'fill-extrusion-opacity': 0.94,
      'fill-extrusion-vertical-gradient': true,
    },
  } as const;
}

/**
 * The layer the buildings go under: the first of the words that come after
 * the last of the shapes. Not simply the first words: the dark styles name
 * their water before they draw their streets and flat buildings, which then
 * covered the standing ones.
 */
export function wordsAfterShapes(layers: ReadonlyArray<{ id: string; type: string }>): string | undefined {
  let at = layers.length;
  while (at > 0 && layers[at - 1]!.type === 'symbol') at -= 1;
  return layers[at]?.id;
}

/**
 * The box of map a flat view this size would show round its middle, `zoom` in
 * 256-point levels. While the map leans, its own corners are streets away
 * towards the horizon: a search of "this area" would have asked for half the
 * city.
 */
export function boxAround(centre: LatLng, zoom: number, width: number, height: number): BoundingBox {
  const world = 256 * 2 ** zoom;
  const sin = Math.min(0.9999, Math.max(-0.9999, Math.sin((centre.lat * Math.PI) / 180)));
  const y = 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
  const latAt = (at: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * Math.min(1, Math.max(0, at))))) * 180) / Math.PI;
  const across = (width / 2 / world) * 360;
  return { north: latAt(y - height / 2 / world), south: latAt(y + height / 2 / world), west: centre.lng - across, east: centre.lng + across };
}
