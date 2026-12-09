/**
 * The muscle shapes for each figure, flattened into one list of paths, and
 * the outline drawn round them.
 *
 * The drawings are react-native-body-highlighter's (MIT, (c) ELABBASSI
 * Hicham; see CREDITS.md). GymGO draws them itself so it can colour and label
 * each muscle, and so the browser gets plain, keyboard-reachable SVG.
 *
 * About 40 KB to download, so a browser fetches them the first time a body is
 * drawn, or ahead once the app is idle (bodyPaths.ts), not with the first page.
 */

import { bodyBack } from 'react-native-body-highlighter/dist/assets/bodyBack';
import { bodyFemaleBack } from 'react-native-body-highlighter/dist/assets/bodyFemaleBack';
import { bodyFemaleFront } from 'react-native-body-highlighter/dist/assets/bodyFemaleFront';
import { bodyFront } from 'react-native-body-highlighter/dist/assets/bodyFront';
import { OUTLINE } from './outline';
import type { Gender, Shape, Side } from './shapes';

const SOURCES = {
  male: { front: bodyFront, back: bodyBack },
  female: { front: bodyFemaleFront, back: bodyFemaleBack },
};

const cache = new Map<string, Shape[]>();

export function shapesFor(gender: Gender, side: Side): Shape[] {
  const id = `${gender}-${side}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const shapes: Shape[] = [];
  for (const part of SOURCES[gender][side]) {
    if (!part.slug || !part.path) continue;
    const paths = [...(part.path.common ?? []), ...(part.path.left ?? []), ...(part.path.right ?? [])];
    paths.forEach((d, index) => shapes.push({ key: `${part.slug}-${index}`, slug: part.slug!, d }));
  }
  cache.set(id, shapes);
  return shapes;
}

export const outlineFor = (gender: Gender, side: Side) => OUTLINE[gender][side];
