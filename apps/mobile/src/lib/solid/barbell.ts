/**
 * A loaded barbell as 3D shapes, to the size of a real one in metres: a
 * 28 mm bar with 50 mm sleeves, and plates up to 450 mm across with a raised
 * rim and a steel hub. Components/solid/Barbell3D.web.tsx draws it, on
 * Plates. The bar runs along X, its middle at 0.
 *
 * No React Native here, so it is unit-tested in Node.
 */

import { plateColour, plateSize, STEEL } from '../plateShapes';
import type { WeightUnit } from '../training';
import type { Vec3 } from './matrix';
import { linear, MeshBuilder, turn, type TurnStep } from './mesh';

/** Where each sleeve starts (the shoulder the first plate sits against), and how long it is. */
export const SLEEVE_START = 0.655;
export const SLEEVE_LENGTH = 0.415;
const BORE = 0.0255;
/** The largest plate's radius. */
export const LARGEST = 0.225;

const CHROME = linear('#D4D8DE');
const HUB = linear(STEEL);

/** A share of a colour, for a plate's recess: paint in shadow. */
const shade = (colour: readonly [number, number, number], by: number) => [colour[0] * by, colour[1] * by, colour[2] * by] as const;

export interface LoadedPlate {
  weight: number;
  radius: number;
  thickness: number;
  /** Its middle, out from the bar's middle. */
  x: number;
}

/** Each plate on one side, heaviest by the shoulder. A very heavy bar thins its plates to fit the sleeve, as the flat drawing does. */
export function loadPlates(plates: readonly number[], unit: WeightUnit): LoadedPlate[] {
  const gap = 0.0015;
  const sized = plates.map((weight) => {
    const size = plateSize(weight, unit);
    return { weight, radius: size.height * LARGEST, thickness: size.thickness * 0.0019 };
  });
  const needed = sized.reduce((sum, plate) => sum + plate.thickness + gap, 0);
  const squeeze = Math.min(1, (SLEEVE_LENGTH - 0.012) / Math.max(needed, 1e-6));
  let x = SLEEVE_START;
  return sized.map((plate) => {
    const thickness = plate.thickness * squeeze;
    const at = x + thickness / 2;
    x += thickness + gap * squeeze;
    return { ...plate, thickness, x: at };
  });
}

/** The bar itself: the grip, a shoulder and a sleeve at each end. */
export function barMesh(): Float32Array {
  const mesh = new MeshBuilder();
  const end = SLEEVE_START + SLEEVE_LENGTH;
  const steel = (x: number, r: number): TurnStep => ({ x, r, colour: CHROME, metal: 1 });
  const half = [
    steel(end, 0),
    steel(end, 0.0215),
    steel(end - 0.0035, 0.025),
    steel(SLEEVE_START, 0.025),
    steel(SLEEVE_START, 0.0375),
    steel(SLEEVE_START - 0.004, 0.0395),
    steel(SLEEVE_START - 0.026, 0.0395),
    steel(SLEEVE_START - 0.03, 0.0365),
    steel(SLEEVE_START - 0.03, 0.014),
  ];
  turn(mesh, [...half, ...half.map((step) => ({ ...step, x: -step.x })).reverse()], 40);
  return mesh.build();
}

/** One plate, its middle at 0: a steel hub, a recessed face, and a raised rim. The same both ways round. */
export function plateMesh(plate: Pick<LoadedPlate, 'weight' | 'radius' | 'thickness'>, unit: WeightUnit): Float32Array {
  const mesh = new MeshBuilder();
  const hex = plateColour(plate.weight, unit);
  const paint = linear(hex);
  const metal = hex === STEEL ? 0.75 : 0;
  const { radius: R } = plate;
  const T = plate.thickness / 2;
  const edge = Math.min(0.004, T * 0.45);
  const painted = (x: number, r: number, by = 1): TurnStep => ({ x, r, colour: shade(paint, by), metal });
  const hub = (x: number, r: number): TurnStep => ({ x, r, colour: HUB, metal: 0.9 });
  const face: TurnStep[] =
    R > 0.11
      ? [
          hub(T * 0.92, BORE),
          hub(T * 0.92, 0.046),
          hub(T * 0.62, 0.05),
          painted(T * 0.62, R * 0.8, 0.86),
          painted(T, R * 0.86, 0.95),
          painted(T, R - edge),
          painted(T - edge, R),
        ]
      : [hub(T, BORE), hub(T, 0.034), painted(T * 0.86, 0.037), painted(T * 0.86, R * 0.8, 0.92), painted(T, R * 0.86), painted(T, R - edge), painted(T - edge, R)];
  // The far face is this one the other way round; each step's colour belongs to the stretch before it.
  const back = face
    .map((step, at) => ({ x: -step.x, r: step.r, colour: face[Math.min(at + 1, face.length - 1)]!.colour, metal: face[Math.min(at + 1, face.length - 1)]!.metal }))
    .reverse();
  back[0] = { ...back[0]!, colour: paint, metal };
  turn(mesh, [...face, ...back], 72);
  return mesh.build();
}

/**
 * Where a plate's number is painted on its outer face, between the hub and
 * the rim: how far up, how tall, and out from the plate's middle. Null when
 * the face is too small, or `next`, the plate outside it, would cover it.
 */
export function plateNumber(plate: LoadedPlate, next?: LoadedPlate): { up: number; height: number; x: number } | null {
  if (plate.radius <= 0.11) return null;
  const inner = Math.max(0.05, next?.radius ?? 0);
  const outer = plate.radius * 0.8;
  const height = Math.min(0.075, (outer - inner) * 0.66);
  if (height < 0.028) return null;
  return { up: (inner + outer) / 2, height, x: (plate.thickness / 2) * 0.62 + 0.0008 };
}

/** What a view of the whole bar has to take in: its near end, and the largest plates at each. */
export const barCorners = (): Vec3[] => [
  [SLEEVE_START + SLEEVE_LENGTH, 0, 0],
  ...[-SLEEVE_START, SLEEVE_START].flatMap((x) => [-LARGEST, LARGEST].flatMap((out): Vec3[] => [[x, out, 0], [x, 0, out]])),
];
