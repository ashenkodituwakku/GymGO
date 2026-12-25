/**
 * What plates look like, for the two drawings of a loaded bar on Plates (the
 * 3D one, lib/solid/barbell.ts, and the flat one, BarDiagram.tsx): each
 * weight's height and thickness, and the colour plates of it usually are
 * (red 25 kg, blue 20, yellow 15, green 10, white 5; small change plates are
 * steel). A drawing of the load worked out, not a picture of any gym's plates.
 */

import type { WeightUnit } from './training';

/** Each plate's height and thickness, as a share of the largest, by weight. */
const SIZES: Record<WeightUnit, Record<string, { height: number; thickness: number }>> = {
  kg: {
    25: { height: 1, thickness: 16 },
    20: { height: 1, thickness: 14 },
    15: { height: 0.86, thickness: 12 },
    10: { height: 0.72, thickness: 10 },
    5: { height: 0.54, thickness: 8 },
    2.5: { height: 0.42, thickness: 6 },
    2: { height: 0.4, thickness: 5 },
    1.25: { height: 0.34, thickness: 5 },
    1: { height: 0.32, thickness: 4 },
    0.5: { height: 0.28, thickness: 3 },
  },
  lb: {
    55: { height: 1, thickness: 18 },
    45: { height: 1, thickness: 16 },
    35: { height: 0.9, thickness: 14 },
    25: { height: 0.78, thickness: 11 },
    15: { height: 0.68, thickness: 10 },
    10: { height: 0.6, thickness: 9 },
    5: { height: 0.48, thickness: 7 },
    2.5: { height: 0.38, thickness: 6 },
    1.25: { height: 0.32, thickness: 5 },
  },
};

const RED = '#D63B3B';
const BLUE = '#2D6CD2';
export const YELLOW = '#EDBE2F';
const GREEN = '#36A15A';
export const WHITE = '#F2F2F2';
export const STEEL = '#A7ADB5';

/** The colour plates of each weight usually come in (bumper plates' colours in pounds). */
const COLOURS: Record<WeightUnit, Record<string, string>> = {
  kg: { 25: RED, 20: BLUE, 15: YELLOW, 10: GREEN, 5: WHITE, 2.5: RED, 2: BLUE, 1.5: YELLOW, 1: GREEN, 0.5: WHITE },
  lb: { 55: RED, 45: BLUE, 35: YELLOW, 25: GREEN, 10: WHITE },
};

/** A plate's colour, for the drawings and the list beside them. */
export const plateColour = (plate: number, unit: WeightUnit): string => COLOURS[unit][String(plate)] ?? STEEL;

export const plateSize = (plate: number, unit: WeightUnit): { height: number; thickness: number } => SIZES[unit][String(plate)] ?? { height: 0.4, thickness: 6 };
