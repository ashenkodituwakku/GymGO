/**
 * What drawing a body takes besides the drawings themselves: its types, view
 * boxes, shading and the colour of the parts that aren't muscles. The
 * drawings (paths.ts) are fetched apart from these in a browser.
 */

import { mix } from '@/lib/looks';
import { color } from '@/lib/theme';

export type Gender = 'male' | 'female';
export type Side = 'front' | 'back';

export interface Shape {
  key: string;
  slug: string;
  d: string;
}

export interface FigureProps {
  gender: Gender;
  side: Side;
  width: number;
  height: number;
  /** Fill for each muscle; a muscle without one is drawn but can't be tapped. */
  fillFor: (slug: string) => string;
  pickable: (slug: string) => boolean;
  selected: (slug: string) => boolean;
  labelFor: (slug: string) => string;
  onPress: (slug: string) => void;
  /** Under the mouse, in a browser: by default the muscle's colour tinted towards the accent, as picking it would. */
  hoverFor?: (slug: string) => string;
}

export const VIEWBOX: Record<Gender, Record<Side, string>> = {
  male: { front: '0 0 724 1448', back: '724 0 724 1448' },
  female: { front: '-50 -40 734 1538', back: '756 0 774 1448' },
};

/**
 * A muscle's colour as three stops, lit from the top: a little lighter at
 * its top, the colour itself through the middle, a little deeper at its
 * foot. Each muscle gets its own (the gradient is in the muscle's own box),
 * so the figure looks rounded rather than flat. A colour that isn't #RRGGBB
 * is used as it is.
 */
export function shadeStops(fill: string): [string, string, string] {
  if (!/^#[0-9a-f]{6}$/i.test(fill)) return [fill, fill, fill];
  return [mix(fill, '#FFFFFF', 0.22), fill, mix(fill, '#000000', 0.16)];
}

/** An id for a colour's gradient in one figure: safe inside url(#…). */
export const shadeId = (figure: string, fill: string) => `${figure}${fill.replace(/[^a-z0-9]/gi, '')}`;

/** Where the figure stands, in its view box: the middle and the foot of the drawing, for its shadow. */
export function footing(gender: Gender, side: Side): { cx: number; cy: number; rx: number } {
  const [x, y, w, h] = VIEWBOX[gender][side].split(' ').map(Number) as [number, number, number, number];
  return { cx: x + w / 2, cy: y + h - h * 0.045, rx: w * 0.24 };
}

/** The parts that aren't muscles (head, hands, feet, knees): the body's quiet grey, hair a shade off it. */
export const inertFill = (slug: string) => (slug === 'hair' ? color.bodyHair : color.bodyInert);
