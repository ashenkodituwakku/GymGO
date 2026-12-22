/**
 * The little maths GymGO's 3D drawings need (components/solid): points and
 * 4 × 4 matrices, column by column as WebGL takes them. Y is up.
 *
 * No React Native here, so it is unit-tested in Node.
 */

export type Vec3 = readonly [number, number, number];
export type Mat4 = Float32Array;

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function normalise(a: Vec3): Vec3 {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
}

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col += 1)
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + row]! * b[col * 4 + k]!;
      out[col * 4 + row] = sum;
    }
  return out;
}

/** What a camera sees: `fov` top to bottom, in radians. */
export function perspective(fov: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fov / 2);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

/** A box seen straight on, with no perspective: the light's view, for shadows. */
export function orthographic(size: number, near: number, far: number): Mat4 {
  const out = new Float32Array(16);
  out[0] = 1 / size;
  out[5] = 1 / size;
  out[10] = -2 / (far - near);
  out[14] = -(far + near) / (far - near);
  out[15] = 1;
  return out;
}

export function lookAt(eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const z = normalise(sub(eye, target));
  const x = normalise(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

/** Where a camera stands: `yaw` round the target, `pitch` above it, both in radians. */
export function orbit(target: Vec3, distance: number, yaw: number, pitch: number): Vec3 {
  return [target[0] + distance * Math.cos(pitch) * Math.sin(yaw), target[1] + distance * Math.sin(pitch), target[2] + distance * Math.cos(pitch) * Math.cos(yaw)];
}

/** Where a point lands on screen: -1 to 1 across and up, and how far in. Null behind the camera. */
export function project(matrix: Mat4, point: Vec3): Vec3 | null {
  const at = (row: number) => matrix[row]! * point[0] + matrix[4 + row]! * point[1] + matrix[8 + row]! * point[2] + matrix[12 + row]!;
  const w = at(3);
  if (w <= 0) return null;
  return [at(0) / w, at(1) / w, at(2) / w];
}

/** The line from the camera through a spot on screen (-1 to 1 across and up): its direction. */
export function rayThrough(eye: Vec3, target: Vec3, fov: number, aspect: number, across: number, up: number): Vec3 {
  const forward = normalise(sub(target, eye));
  const right = normalise(cross(forward, [0, 1, 0]));
  const above = cross(right, forward);
  const h = Math.tan(fov / 2);
  return normalise([0, 1, 2].map((k) => forward[k]! + right[k]! * across * h * aspect + above[k]! * up * h) as unknown as Vec3);
}

/** How far along a line it first meets a box, or null if it misses. */
export function rayBox(from: Vec3, direction: Vec3, min: Vec3, max: Vec3): number | null {
  let near = 0;
  let far = Infinity;
  for (let k = 0; k < 3; k += 1) {
    const step = 1 / (direction[k] || 1e-9);
    const a = (min[k]! - from[k]!) * step;
    const b = (max[k]! - from[k]!) * step;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : null;
}

/** How far back a camera has to stand, at this angle, for every point to be in the picture (`edge`: how near its edges, 1 at them). */
export function distanceFor(points: readonly Vec3[], target: Vec3, yaw: number, pitch: number, fov: number, aspect: number, edge = 0.94): number {
  const reach = Math.max(...points.map((point) => Math.hypot(...sub(point, target))));
  let near = reach * 0.5;
  let far = reach * 40;
  for (let step = 0; step < 24; step += 1) {
    const distance = (near + far) / 2;
    const seen = multiply(perspective(fov, aspect, distance * 0.01, distance * 10), lookAt(orbit(target, distance, yaw, pitch), target));
    const inside = points.every((point) => {
      const at = project(seen, point);
      return at !== null && Math.abs(at[0]) <= edge && Math.abs(at[1]) <= edge;
    });
    if (inside) far = distance;
    else near = distance;
  }
  return far;
}
