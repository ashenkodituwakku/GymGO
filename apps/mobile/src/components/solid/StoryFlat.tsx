/** The welcome's story drawn flat, a picture for each chapter: in the phone apps, and in a browser that can't draw 3D. */

import { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { BarDiagram } from '@/components/BarDiagram';
import { activeCities } from '@/lib/places';
import { skyline } from '@/lib/solid/skyline';
import { CHAPTERS, exampleYear } from '@/lib/solid/story';
import { GlobeFlat } from './GlobeFlat';
import { MarkFlat } from './MarkFlat';
import { MARK, STORY_CITY, STORY_GLOBE } from './storyLook';
import { SkylineFlat } from './SkylineFlat';

export function StoryFlat({ index, wide }: { index: number; wide: boolean }) {
  const { width, height } = useWindowDimensions();
  const size = Math.min(width * (wide ? 0.42 : 0.78), height * 0.44);
  const chapter = CHAPTERS[index]!;
  const cities = useMemo(() => activeCities().map(({ id, name, centre }) => ({ id, name, centre, gyms: 1, visited: false })), []);
  const year = new Date().getFullYear() - 1;
  const city = useMemo(() => skyline(exampleYear(year), year, 'lifted', new Date(), 3), [year]);
  return (
    <View style={[StyleSheet.absoluteFill, styles.page, wide ? styles.beside : { paddingBottom: height * 0.36 }]} pointerEvents="none">
      <Animated.View key={chapter} entering={FadeIn.duration(360).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(200).reduceMotion(ReduceMotion.System)} style={[styles.thing, { width: size }]}>
        {chapter === 'find' ? (
          <GlobeFlat cities={cities} picked={null} home={{ lat: 10, lng: 20 }} height={size} colours={STORY_GLOBE} />
        ) : chapter === 'train' ? (
          <View style={styles.bar}>
            <BarDiagram plates={[25, 20, 10]} unit="kg" />
          </View>
        ) : chapter === 'year' ? (
          <SkylineFlat city={city} colours={STORY_CITY} height={size} />
        ) : (
          <MarkFlat size={size * 0.72} colours={MARK} />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: 'center', justifyContent: 'center' },
  beside: { alignItems: 'flex-end', paddingRight: '6%' },
  thing: { alignItems: 'center', justifyContent: 'center' },
  bar: { alignSelf: 'stretch' },
});
