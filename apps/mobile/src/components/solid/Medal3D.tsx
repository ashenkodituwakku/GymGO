/**
 * The medal picked on Your medals (app/medals.tsx). In a browser it's 3D and
 * spins as you drag it (Medal3D.web.tsx); the phone apps show it flat, as
 * they have no WebGL without another native module.
 */

import type { Ref } from 'react';
import { View } from 'react-native';
import type { Medal } from '@/lib/medals';
import { MedalFlat } from './MedalFlat';
import type { SkylineHandle } from './Skyline3D';

export interface MedalProps {
  medal: Medal;
  height: number;
  /** What's struck on its back: the day it was earned. */
  back: string;
  ref?: Ref<SkylineHandle>;
}

export const SPINS = false;

export function Medal3D({ medal, height }: MedalProps) {
  return (
    <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
      <MedalFlat medal={medal} size={height * 0.72} />
    </View>
  );
}
