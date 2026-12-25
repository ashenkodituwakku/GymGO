/** The near-black the welcome's story and its Pro page stand on, whatever the theme: a little violet light behind the middle. */

import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

/** The colour at its edges, for the browser's own bar above it. */
export const STORY_DARK = '#08080D';

export function StoryGround({ x = 50, y = 34 }: { /** Where the light is, in percent. */ x?: number; y?: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.ground]} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="story" cx={`${x}%`} cy={`${y}%`} r="62%">
            <Stop offset="0" stopColor="#28235E" />
            <Stop offset="0.38" stopColor="#15132F" />
            <Stop offset="1" stopColor={STORY_DARK} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#story)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ ground: { backgroundColor: STORY_DARK } });
