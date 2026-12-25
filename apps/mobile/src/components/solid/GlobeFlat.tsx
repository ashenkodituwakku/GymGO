/** The globe drawn flat, from over one place (lib/solid/globe.ts): in the phone apps, and in a browser that can't draw 3D. */

import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { flatGlobe } from '@/lib/solid/globe';
import type { GlobeProps } from './Globe3D';

export function GlobeFlat({ cities, picked, home, height, colours }: Pick<GlobeProps, 'cities' | 'picked' | 'home' | 'height' | 'colours'>) {
  const over = cities.find((city) => city.id === picked)?.centre ?? home;
  const drawn = useMemo(() => flatGlobe(cities, over), [cities, over]);
  return (
    <View style={{ height, alignItems: 'center', justifyContent: 'center' }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={height * 0.92} height={height * 0.92} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={48} fill={colours.sea} />
        <Path d={drawn.land} stroke={colours.land} strokeWidth={1.05} strokeLinecap="round" fill="none" />
        {drawn.cities.map((city) => (
          <Circle key={city.id} cx={city.x} cy={city.y} r={city.id === picked ? 1.9 : 1.15} fill={city.id === picked ? colours.picked : city.visited ? colours.visited : colours.city} />
        ))}
      </Svg>
    </View>
  );
}
