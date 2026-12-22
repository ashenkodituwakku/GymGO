/** GymGO's mark drawn flat, its ribbon folded as the logo's is: where the solid one (lib/solid/mark.ts) can't be. */

import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { markOutline } from '@/lib/solid/mark';
import type { MarkColours } from './storyLook';

const X = (x: number) => 52 + x * 88;
const Y = (y: number) => 45 - y * 88;
const FACE = `M${markOutline().map(({ at: [x, y] }) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('L')}Z`;
/** The two circles the ribbon folds along, and where each fold is deepest. */
const FOLDS = [
  { x: 0.0054, y: -0.2055, r: 0.459, deep: [-0.2, 0.19], fade: 0.3 },
  { x: 0.17, y: -0.225, r: 0.1, deep: [0.24, -0.15], fade: 0.15 },
] as const;

export function MarkFlat({ size, colours: { top, foot, edge, crease } }: { size: number; colours: MarkColours }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={size} height={size * 0.94} viewBox="0 0 100 94">
      <Defs>
        <LinearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={foot} />
        </LinearGradient>
        <ClipPath id={`c${id}`}>
          <Path d={FACE} />
        </ClipPath>
        {FOLDS.map(({ deep, fade }, k) => (
          <RadialGradient key={k} id={`r${k}${id}`} gradientUnits="userSpaceOnUse" cx={X(deep[0])} cy={Y(deep[1])} r={fade * 88}>
            <Stop offset="0" stopColor={crease} stopOpacity={0.85} />
            <Stop offset="1" stopColor={crease} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      <Path d={FACE} fill={edge} stroke={edge} strokeWidth={2} strokeLinejoin="round" transform="translate(-4 3)" />
      <Path d={FACE} fill={`url(#f${id})`} />
      <G clipPath={`url(#c${id})`}>
        {FOLDS.map(({ x, y, r }, k) => (
          <Circle key={k} cx={X(x)} cy={Y(y)} r={r * 88} fill={`url(#r${k}${id})`} />
        ))}
      </G>
    </Svg>
  );
}
