/**
 * GymGO's mark as a solid thing (the welcome, components/solid/): the G whose
 * bar turns into an arrow, cut from the logo's own outline with its edges
 * bevelled to catch the light. 1 across, its middle at 0, facing along Z.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { LOGO_HEIGHT, LOGO_OUTLINE } from './logoOutline';
import type { Vec3 } from './matrix';
import { flat, linear, MeshBuilder, type Point } from './mesh';

/** Half its thickness, and how much its edges are cut back. */
const HALF = 0.1;
const BEVEL = 0.022;

export function markMesh(colours: { top: string; foot: string; edge: string }): Float32Array {
  const mesh = new MeshBuilder();
  const [top, foot, edge] = [linear(colours.top), linear(colours.foot), linear(colours.edge)];
  const n = LOGO_OUTLINE.length;
  // Which way each side of the outline faces, and each corner: the two sides' own where it's sharp, between them where it curves.
  const sides = LOGO_OUTLINE.map(([x, y], k): Point => {
    const [x2, y2] = LOGO_OUTLINE[(k + 1) % n]!;
    const length = Math.hypot(x2 - x, y2 - y) || 1;
    return [(y2 - y) / length, -(x2 - x) / length];
  });
  const corner = (k: number): { before: Point; after: Point; inset: Point } => {
    const [a, b] = [sides[(k + n - 1) % n]!, sides[k % n]!];
    const [mx, my] = [a[0] + b[0], a[1] + b[1]];
    const length = Math.hypot(mx, my) || 1;
    const mean: Point = [mx / length, my / length];
    const smooth = a[0] * b[0] + a[1] * b[1] > 0.7;
    const [x, y] = LOGO_OUTLINE[k % n]!;
    const reach = BEVEL / Math.max(0.5, mean[0] * a[0] + mean[1] * a[1]);
    return { before: smooth ? mean : a, after: smooth ? mean : b, inset: [x - mean[0] * reach, y - mean[1] * reach] };
  };
  const corners = LOGO_OUTLINE.map((_, k) => corner(k));
  const shade = (y: number): Vec3 => {
    const t = Math.min(1, Math.max(0, 0.5 - y / LOGO_HEIGHT));
    return [0, 1, 2].map((i) => top[i]! + (foot[i]! - top[i]!) * t) as unknown as Vec3;
  };
  const inner = corners.map(({ inset }) => inset);
  for (const way of [1, -1] as const) {
    const face = flat(inner);
    for (let k = 0; k < face.length; k += 3) for (const point of way > 0 ? [face[k]!, face[k + 1]!, face[k + 2]!] : [face[k + 2]!, face[k + 1]!, face[k]!]) mesh.corner([point[0], point[1], way * HALF], [0, 0, way], shade(point[1]), 0.92, 0);
  }
  for (let k = 0; k < n; k += 1) {
    const [a, b] = [corners[k]!, corners[(k + 1) % n]!];
    const [[x, y], [x2, y2]] = [LOGO_OUTLINE[k]!, LOGO_OUTLINE[(k + 1) % n]!];
    const wall = HALF - BEVEL;
    const out = (point: Point, z = 0): Vec3 => {
      const length = Math.hypot(1, z);
      return [point[0] / length, point[1] / length, z / length];
    };
    mesh.quad([x, y, wall], [x, y, -wall], [x2, y2, -wall], [x2, y2, wall], [out(a.after), out(a.after), out(b.before), out(b.before)], edge, 0.9);
    for (const way of [1, -1] as const) {
      const rim: [Vec3, Vec3, Vec3, Vec3] = [[a.inset[0], a.inset[1], way * HALF], [x, y, way * wall], [x2, y2, way * wall], [b.inset[0], b.inset[1], way * HALF]];
      const facing: [Vec3, Vec3, Vec3, Vec3] = [out(a.after, way), out(a.after, way), out(b.before, way), out(b.before, way)];
      if (way > 0) mesh.quad(...rim, facing, shade((y + y2) / 2), 1);
      else mesh.quad(rim[3], rim[2], rim[1], rim[0], [facing[3], facing[2], facing[1], facing[0]], shade((y + y2) / 2), 1);
    }
  }
  return mesh.build();
}

/** What a view of it has to take in, turned any way. */
export const markCorners = (): Vec3[] => [[-0.52, 0, 0], [0.52, 0, 0], [0, 0.46, 0], [0, -0.46, 0], [0, 0, 0.5]];
