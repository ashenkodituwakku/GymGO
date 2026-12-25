/**
 * The GymGO logo's outline as points, for cutting it into things in 3D (the
 * medals, src/lib/solid/medal.ts): the G whose crossbar turns into an arrow,
 * one line all the way round.
 *
 *   node scripts/logo-outline.mjs
 *
 * reads assets/images/monochrome-icon.png (the G alone, made from the logo by
 * brand-mark.mjs, so run that first if the logo changes) and writes
 * src/lib/solid/logoOutline.ts. Don't edit that by hand.
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const { data, info } = await sharp(join(here, '..', 'assets', 'images', 'monochrome-icon.png')).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : data[y * W + x]);
const HALF = 127.5;

// Marching squares: each cell the edge passes through gives a short line, joined end to end.
const lines = new Map();
const key = ([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`;
const cross = (a, b, pa, pb) => {
  const t = (HALF - a) / (b - a);
  return [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t];
};
for (let y = -1; y < H; y += 1)
  for (let x = -1; x < W; x += 1) {
    const corner = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
    const value = corner.map(([cx, cy]) => at(cx, cy));
    const enter = [];
    const leave = [];
    for (let k = 0; k < 4; k += 1) {
      const [a, b] = [value[k], value[(k + 1) % 4]];
      if (a > HALF === b > HALF) continue;
      (a > HALF ? leave : enter).push(cross(a, b, corner[k], corner[(k + 1) % 4]));
    }
    enter.forEach((from, k) => lines.set(key(from), leave[k]));
  }
let longest = [];
while (lines.size) {
  const [start] = lines.keys();
  const loop = [];
  for (let k = start; lines.has(k); ) {
    const next = lines.get(k);
    lines.delete(k);
    loop.push(next);
    k = key(next);
  }
  if (loop.length > longest.length) longest = loop;
}

// Smoothed a little (the picture's own pixels), then only the points its shape needs.
const n = longest.length;
const smooth = longest.map((_, i) => {
  let [sx, sy] = [0, 0];
  for (let k = -3; k <= 3; k += 1) (sx += longest[(i + k + n) % n][0]), (sy += longest[(i + k + n) % n][1]);
  return [sx / 7, sy / 7];
});
const thin = (points, slack) => {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let [far, where] = [0, 0];
  points.forEach((p, i) => {
    const away = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / length;
    if (away > far) [far, where] = [away, i];
  });
  return far <= slack ? [a, b] : [...thin(points.slice(0, where + 1), slack).slice(0, -1), ...thin(points.slice(where), slack)];
};
const half = Math.floor(n / 2);
const kept = [...thin(smooth.slice(0, half + 1), 0.55).slice(0, -1), ...thin([...smooth.slice(half), smooth[0]], 0.55).slice(0, -1)];

// 1 across, its middle at 0, up being up.
const xs = kept.map((p) => p[0]);
const ys = kept.map((p) => p[1]);
const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
const size = right - left;
let outline = kept.map(([x, y]) => [(x - (left + right) / 2) / size, ((top + bottom) / 2 - y) / size]);
const area = outline.reduce((sum, [x, y], i) => sum + x * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * y, 0) / 2;
if (area < 0) outline = outline.reverse();

writeFileSync(
  join(here, '..', 'src', 'lib', 'solid', 'logoOutline.ts'),
  `/**
 * The GymGO logo's outline: the G whose crossbar turns into an arrow, 1 across
 * with its middle at 0, anticlockwise with up being up. Written by
 * scripts/logo-outline.mjs from the logo itself; don't edit it by hand.
 */

/** How tall it is, being 1 across. */
export const LOGO_HEIGHT = ${((bottom - top) / size).toFixed(4)};

// prettier-ignore
export const LOGO_OUTLINE: ReadonlyArray<readonly [number, number]> = [
${Array.from({ length: Math.ceil(outline.length / 8) }, (_, i) => `  ${outline.slice(i * 8, i * 8 + 8).map(([x, y]) => `[${x.toFixed(4)}, ${y.toFixed(4)}]`).join(', ')},`).join('\n')}
];
`,
);
console.log(`${outline.length} points of ${n}, area ${Math.abs(area).toFixed(3)}, height ${((bottom - top) / size).toFixed(3)}`);
