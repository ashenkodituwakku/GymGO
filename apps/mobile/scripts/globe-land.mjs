/**
 * Where the world's land is, as one bit for each of the globe's dots
 * (src/lib/solid/globe.ts): evenly spread points round a sphere, each on
 * land or at sea. From Natural Earth's 1:110m land (public domain,
 * naturalearthdata.com), as the world-atlas package carries it.
 *
 *   npm pack world-atlas@2.0.2 && tar xzf world-atlas-2.0.2.tgz
 *   node scripts/globe-land.mjs package/land-110m.json
 *
 * writes src/lib/solid/globeLand.ts. Don't edit that by hand.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOTS = 13000;
const file = process.argv[2];
if (!file) {
  console.error('Usage: globe-land.mjs <land-110m.json>');
  process.exit(1);
}
const world = JSON.parse(readFileSync(file, 'utf8'));
const { scale, translate } = world.transform;
const arcs = world.arcs.map((arc) => {
  let [x, y] = [0, 0];
  return arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]);
});
const ring = (list) => list.flatMap((at, k) => { const points = at < 0 ? [...arcs[~at]].reverse() : arcs[at]; return k ? points.slice(1) : points; });
const shapes = world.objects.land.geometries.flatMap((one) => (one.type === 'Polygon' ? [one.arcs] : one.arcs)).map((polygon) => polygon.map(ring))
  // Fiji's outline runs from one side of the 180th meridian to the other the long way, right round the world.
  .filter(([outer]) => {
    const [x, y] = [0, 1].map((k) => outer.map((point) => point[k]));
    return !(Math.max(...x) - Math.min(...x) > 350 && Math.max(...y) - Math.min(...y) < 10);
  });

// Even-odd, on longitude and latitude: the shapes are already cut at the 180th meridian (but one, above).
const inside = (points, lng, lat) => {
  let odd = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [points[i], points[j]];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
};
// Too small for this map, but GymGO has gyms there: Hawaii, a dot or two.
const ISLANDS = [[-155.6, 19.7], [-157.6, 21.1]];
const land = (lng, lat) => ISLANDS.some(([x, y]) => Math.hypot((lng - x) * 0.94, lat - y) < 1.1) || shapes.some((polygon) => polygon.reduce((odd, points) => odd !== inside(points, lng, lat), false));

const bits = new Uint8Array(Math.ceil(DOTS / 8));
let count = 0;
for (let at = 0; at < DOTS; at += 1) {
  const lat = (Math.asin(1 - (2 * (at + 0.5)) / DOTS) * 180) / Math.PI;
  const lng = ((((at * 137.50776405003785) % 360) + 540) % 360) - 180;
  if (!land(lng, lat)) continue;
  bits[at >> 3] |= 1 << (at & 7);
  count += 1;
}
writeFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib', 'solid', 'globeLand.ts'),
  `/**
 * Which of the globe's dots are on land, a bit each (lib/solid/globe.ts).
 * Written by scripts/globe-land.mjs from Natural Earth's land (public
 * domain); don't edit it by hand.
 */

export const GLOBE_DOTS = ${DOTS};

// prettier-ignore
export const GLOBE_LAND = '${Buffer.from(bits).toString('base64')}';
`,
);
console.log(`${count} of ${DOTS} dots on land (${((100 * count) / DOTS).toFixed(1)}%; the world is 29%)`);
