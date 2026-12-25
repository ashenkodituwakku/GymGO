/**
 * The training skyline drawn flat, from one corner (lib/solid/skyline.ts):
 * in the phone apps, in a browser that can't draw 3D, and as Progress's
 * small preview.
 */

import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { flatSkyline, type Skyline, type SkylineColours, type SkylineMonth } from '@/lib/solid/skyline';

export function SkylineFlat({ city, colours, months, picked = null, pickedColour, height }: { city: Skyline; colours: SkylineColours; months?: readonly SkylineMonth[]; picked?: string | null; pickedColour?: string; height: number }) {
  const { faces, width: w, height: h } = useMemo(() => flatSkyline(city, colours, { months, picked, pickedColour }), [city, colours, months, picked, pickedColour]);
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Svg width="100%" height={height} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet">
        {faces.map((face, index) => (
          <Polygon key={index} points={face.points} fill={face.fill} />
        ))}
      </Svg>
    </View>
  );
}
