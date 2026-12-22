/** GymGO's mark drawn flat, silver over violet: where its solid one (lib/solid/mark.ts) can't be. */

import { useId } from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { LOGO_OUTLINE } from '@/lib/solid/logoOutline';
import { MARK, MARK_PRO } from './storyLook';

const at = (dx: number, dy: number) => `M${LOGO_OUTLINE.map(([x, y]) => `${(50 + x * 84 + dx).toFixed(1)} ${(46 - y * 84 + dy).toFixed(1)}`).join('L')}Z`;
const [FACE, SIDE] = [at(0, 0), at(-4, 4)];

export function MarkFlat({ size, pro = false }: { size: number; /** Pro's: violet over silver. */ pro?: boolean }) {
  const { top, foot, edge } = pro ? MARK_PRO : MARK;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={size} height={size * 0.94} viewBox="0 0 100 94">
      <Defs>
        <LinearGradient id={`f${id}`} x1="0" y1="0" x2="0.3" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={foot} />
        </LinearGradient>
      </Defs>
      <Path d={SIDE} fill={edge} stroke={edge} strokeWidth={3} strokeLinejoin="round" />
      <Path d={FACE} fill={`url(#f${id})`} />
    </Svg>
  );
}
