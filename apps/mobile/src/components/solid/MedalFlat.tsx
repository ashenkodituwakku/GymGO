/**
 * A medal drawn flat (lib/medals.ts): on the shelves, on the finish screen,
 * and large where a browser or phone can't draw it in 3D. One not earned yet
 * is a blank, its rim filling as you near it.
 */

import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Txt } from '@/components/ui';
import type { Medal } from '@/lib/medals';
import { LOGO_OUTLINE } from '@/lib/solid/logoOutline';
import { ENAMEL, METAL_COLOURS } from '@/lib/solid/medal';
import { color, face } from '@/lib/theme';

/** GymGO's logo, above the number: as on the 3D medal, where it's cut into the metal. */
const LOGO = `M${LOGO_OUTLINE.map(([x, y]) => `${(50 + x * 31).toFixed(1)} ${(36 - y * 31).toFixed(1)}`).join('L')}Z`;

export function MedalFlat({ medal, size = 64 }: { medal: Medal; size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { metal, deep, light, enamel = ENAMEL } = METAL_COLOURS[medal.metal];
  const text = medal.step.toLocaleString('en');
  const share = Math.max(0, Math.min(1, medal.have / medal.step));
  const round = 2 * Math.PI * 45;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        {medal.earned ? (
          <>
            <Defs>
              <LinearGradient id={`m${id}`} x1="0.15" y1="0" x2="0.85" y2="1">
                <Stop offset="0" stopColor={light} />
                <Stop offset="0.45" stopColor={metal} />
                <Stop offset="1" stopColor={deep} stopOpacity={0.85} />
              </LinearGradient>
              <LinearGradient id={`f${id}`} x1="0.85" y1="1" x2="0.15" y2="0">
                <Stop offset="0" stopColor={light} />
                <Stop offset="0.6" stopColor={metal} />
                <Stop offset="1" stopColor={metal} />
              </LinearGradient>
              <LinearGradient id={`e${id}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={enamel[0]} />
                <Stop offset="1" stopColor={enamel[1]} />
              </LinearGradient>
            </Defs>
            <Circle cx={50} cy={50} r={48} fill={deep} />
            <Circle cx={50} cy={50} r={47} fill={`url(#m${id})`} />
            <Circle cx={50} cy={50} r={38} fill={`url(#f${id})`} stroke={deep} strokeOpacity={0.35} strokeWidth={1.2} />
            {/* The far edge of the cut catching the light, then the enamel in it. */}
            <Path d={LOGO} fill={light} transform="translate(0.7 0.9)" />
            <Path d={LOGO} fill={`url(#e${id})`} />
          </>
        ) : (
          <>
            <Circle cx={50} cy={50} r={45} fill={color.fill} stroke={color.fillStrong} strokeWidth={5} />
            {share > 0 && <Circle cx={50} cy={50} r={45} fill="none" stroke={color.brand} strokeWidth={5} strokeLinecap="round" strokeDasharray={`${round * share} ${round}`} transform="rotate(-90 50 50)" />}
            <Path d={LOGO} fill={color.labelTertiary} />
          </>
        )}
      </Svg>
      <Txt variant="caption" color={medal.earned ? deep : color.labelSecondaryOnFill} style={[face('bold'), { fontSize: size * (text.length > 3 ? 0.2 : 0.24), lineHeight: size * 0.28, marginTop: size * 0.34 }]}>
        {text}
      </Txt>
    </View>
  );
}
