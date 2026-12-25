/**
 * What GymGO does, told by scrolling (app/welcome.tsx). The page stays where
 * it is: one picture behind it all (components/solid/StoryStage.tsx) plays as
 * you scroll, and each chapter's words come and go over it. GymGO's mark,
 * which you go through; the world and its cities with gyms; a bar loading up;
 * a year of training as a city; and the mark again, to hold and begin.
 *
 * Skip, always there, goes straight on. The keyboard scrolls it too, a screen
 * reader hears each chapter in order, and with Reduce Motion the words and
 * pictures change without moving. Everything it says GymGO has is counted
 * from the app's own lists; the year is an example, and says so.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import Animated, { runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HoldButton } from './HoldButton';
import { Pressable, useCalm } from './motion';
import { StoryGround } from './StoryGround';
import { StoryStage, type StoryHandle } from './solid/StoryStage';
import { Txt } from './ui';
import { builtInCountries } from '@/lib/country';
import { LIMITED } from '@/lib/limited';
import { activeCities } from '@/lib/places';
import { CHAPTERS, chapterAt, ease } from '@/lib/solid/story';
import { TEMPLATES } from '@/lib/templates';
import { face } from '@/lib/theme';
import { EXERCISES } from '@/lib/workout';

const [WHITE, SOFT, FAINT, LILAC] = ['#FFFFFF', 'rgba(255, 255, 255, 0.72)', 'rgba(255, 255, 255, 0.5)', '#A9A4FF'];
/** Screens of scrolling for each chapter. */
const EACH = 1.2;

interface Words {
  eyebrow?: string;
  title: string;
  line: string;
  facts?: Array<[string, string]>;
  note?: string;
}

function wordsFor(visiting: boolean): Words[] {
  // The limited website keeps no workouts (it has no server), and a guest's stay on their device: said where it matters.
  const kept = LIMITED ? 'Keeping workouts comes with the full version of GymGO.' : visiting ? 'Keeping workouts takes a free account.' : undefined;
  return [
    { title: 'GymGO', line: 'Find a gym. Train. Watch it add up.' },
    {
      eyebrow: 'Find',
      title: 'Gyms wherever you land',
      line: 'Hours, visit prices and guest access, where gyms publish them.',
      facts: [
        [String(activeCities().length), 'cities'],
        [String(builtInCountries().length), 'countries'],
        ['3D', 'map'],
      ],
    },
    {
      eyebrow: 'Train',
      title: 'The bar, worked out for you',
      line: 'Plates for any weight, a rest timer that knows what’s next, and warm-ups built in.',
      facts: [
        [String(EXERCISES.length), 'exercises'],
        [String(TEMPLATES.length), 'templates'],
        ['kg, lb', 'your units'],
      ],
      note: kept,
    },
    {
      eyebrow: 'Progress',
      title: 'Every day you train, standing',
      line: 'Your year as a city. A taller tower for a bigger day, gold for a record.',
      note: 'An example year. Yours starts with your first workout.',
    },
    { title: 'Make it yours', line: visiting ? 'Tell us where you train and go.' : 'A few quick questions, then your first workout.' },
  ];
}

export function WelcomeStory({ visiting, onDone }: { visiting: boolean; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const calm = useCalm();
  const wide = width >= 900;
  const last = CHAPTERS.length - 1;
  const words = wordsFor(visiting);
  const stage = useRef<StoryHandle>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const at = useSharedValue(0);
  const scrub = (value: number) => {
    stage.current?.scrub(value);
    setIndex(chapterAt(value).index);
  };
  const onScroll = useAnimatedScrollHandler((event) => {
    const room = Math.max(1, event.contentSize.height - event.layoutMeasurement.height);
    at.value = Math.min(1, Math.max(0, event.contentOffset.y / room)) * last;
    runOnJS(scrub)(at.value);
  });
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: at.value / last }] }));
  const edge = { paddingBottom: insets.bottom + (wide ? 0 : 28) };

  return (
    <View style={styles.page}>
      <StoryGround x={wide ? 68 : 50} />
      <StoryStage ref={stage} index={index} wide={wide} />
      {/* First for the keyboard and a screen reader, and over everything. */}
      {index < last && (
        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel="Skip the introduction" hitSlop={8} style={({ pressed }) => [styles.skip, { top: insets.top + 8 }, pressed && { opacity: 0.6 }]}>
          <Txt variant="subhead" color={WHITE} style={face('semibold')}>
            Skip
          </Txt>
        </Pressable>
      )}
      {/* What scrolls: nothing but its length. The words and the picture stay, and follow it. */}
      <Animated.ScrollView
        ref={scroller}
        style={StyleSheet.absoluteFill}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        {...(Platform.OS === 'web' ? ({ tabIndex: 0, role: 'region', 'aria-label': 'About GymGO. Scroll to read on' } as object) : null)}
      >
        <View style={{ height: height * (1 + EACH * last) }} />
      </Animated.ScrollView>

      {words.map((each, chapter) => (
        <Chapter key={each.title} chapter={chapter} last={last} at={at} calm={calm} wide={wide} words={each} height={height} style={edge}>
          {chapter === last && (
            // Reached with the Tab key from further up: the story goes to its end.
            <View style={styles.hold} pointerEvents={index === last ? 'auto' : 'none'} onFocus={() => scroller.current?.scrollToEnd({ animated: !calm })}>
              <HoldButton night label="Hold to begin" onProgress={(share) => stage.current?.charge(share)} onDone={onDone} />
            </View>
          )}
          {chapter === 0 && <Hint calm={calm} />}
        </Chapter>
      ))}

      <View style={[styles.track, { top: insets.top }]} aria-hidden>
        <Animated.View style={[styles.trackFill, line]} />
      </View>
    </View>
  );
}

/** One chapter's words: up into place as it comes, on and away as it goes. */
function Chapter({ chapter, last, at, calm, wide, words, height, style, children }: { chapter: number; last: number; at: SharedValue<number>; calm: boolean; wide: boolean; words: Words; height: number; style: object; children?: ReactNode }) {
  // Where this chapter runs, as chapterAt has it.
  const span = (last - 0.5) / last;
  const [from, to] = chapter === last ? [last - 0.5, last + 1] : [chapter * span, (chapter + 1) * span];
  const place = useAnimatedStyle(() => {
    const t = (at.value - from) / (to - from);
    const come = chapter === 0 ? 1 : ease(t, chapter === last ? 0.1 : 0.05, chapter === last ? 0.4 : 0.24);
    const go = chapter === last ? 0 : ease(t, chapter === 0 ? 0.2 : 0.78, chapter === 0 ? 0.44 : 0.94);
    const shown = come * (1 - go);
    return {
      opacity: calm ? (shown > 0.5 ? 1 : 0) : shown,
      transform: [{ translateY: calm ? 0 : (1 - come) * 44 - go * 56 }],
    };
  });
  const hero = chapter === 0;
  return (
    <Animated.View style={[styles.words, wide && styles.wordsWide, style, place]} pointerEvents="box-none">
      {/* Dark under the words, so they read over whatever the picture is doing. */}
      <View style={wide ? styles.shadeWide : styles.shade} pointerEvents="none" />
      <View style={[styles.block, wide && styles.blockWide]} pointerEvents="box-none">
        {/* Never in the way of a finger: a swipe that starts on the words scrolls the story. */}
        <View style={[styles.text, wide && styles.textWide]} pointerEvents="none">
        {words.eyebrow && (
          <Txt variant="footnote" color={LILAC} style={[styles.eyebrow, face('semibold')]}>
            {words.eyebrow}
          </Txt>
        )}
        <Txt variant="largeTitle" color={WHITE} accessibilityRole="header" level={2} style={[styles.title, wide && styles.left, hero && styles.hero, wide && styles.titleWide, height < 620 && !hero && styles.titleShort]}>
          {words.title}
        </Txt>
        <Txt variant="body" color={SOFT} style={[styles.line, wide && styles.left, wide && styles.lineWide]}>
          {words.line}
        </Txt>
        {words.facts && (
          <View style={[styles.facts, wide && styles.factsWide]}>
            {words.facts.map(([value, label], k) => (
              <View key={label} style={[styles.fact, k > 0 && styles.factLine]} accessible accessibilityLabel={`${value} ${label}`}>
                <Txt variant="title2" color={WHITE} style={[face('bold'), styles.value]}>
                  {value}
                </Txt>
                <Txt variant="footnote" color={SOFT}>
                  {label}
                </Txt>
              </View>
            ))}
          </View>
        )}
        {words.note && (
          <Txt variant="footnote" color="rgba(255, 255, 255, 0.62)" style={[styles.line, wide && styles.left]}>
            {words.note}
          </Txt>
        )}
        </View>
        {children}
      </View>
    </Animated.View>
  );
}

/** Scroll: a light running down a line, until you do. */
function Hint({ calm }: { calm: boolean }) {
  const run = useSharedValue(0.5);
  useEffect(() => {
    if (calm) return;
    run.value = 0;
    run.value = withRepeat(withTiming(1, { duration: 1700 }), -1, false);
  }, [calm, run]);
  const light = useAnimatedStyle(() => ({ transform: [{ translateY: run.value * 46 - 12 }] }));
  return (
    <View style={styles.hint} aria-hidden>
      <Txt variant="footnote" color={FAINT} style={face('medium')}>
        Scroll
      </Txt>
      <View style={styles.wire}>
        <Animated.View style={[styles.light, light]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: -60, height: '64%', ...({ backgroundImage: 'linear-gradient(transparent, rgba(8, 8, 13, 0.82) 46%, #08080D)' } as object), experimental_backgroundImage: 'linear-gradient(transparent, rgba(8, 8, 13, 0.82) 46%, #08080D)' } as object,
  shadeWide: { position: 'absolute', left: 0, top: -60, bottom: -60, width: '52%', ...({ backgroundImage: 'linear-gradient(to right, rgba(8, 8, 13, 0.94) 38%, transparent)' } as object), experimental_backgroundImage: 'linear-gradient(to right, rgba(8, 8, 13, 0.94) 38%, transparent)' } as object,
  words: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end', paddingHorizontal: 24 },
  wordsWide: { justifyContent: 'center', alignItems: 'flex-start', paddingLeft: '8%' },
  block: { gap: 12, width: '100%', maxWidth: 460, alignSelf: 'center' },
  blockWide: { maxWidth: 460, alignSelf: 'flex-start', gap: 18 },
  text: { gap: 12 },
  textWide: { gap: 18 },
  left: { textAlign: 'left' },
  eyebrow: { textAlign: 'left', letterSpacing: 0.2, fontSize: 15 },
  title: { textAlign: 'left', fontSize: 36, lineHeight: 39, letterSpacing: -1 },
  titleShort: { fontSize: 30, lineHeight: 33 },
  titleWide: { fontSize: 58, lineHeight: 61, letterSpacing: -2 },
  hero: { fontSize: 68, lineHeight: 72, letterSpacing: -3 },
  line: { textAlign: 'left', fontSize: 17, lineHeight: 24 },
  lineWide: { fontSize: 20, lineHeight: 29 },
  facts: { flexDirection: 'row', marginTop: 6 },
  factsWide: { alignSelf: 'flex-start' },
  fact: { paddingRight: 22 },
  factLine: { paddingLeft: 22, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(255, 255, 255, 0.28)' },
  value: { fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  hold: { marginTop: 10 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 40 },
  wire: { width: 1.5, height: 34, borderRadius: 1, backgroundColor: 'rgba(255, 255, 255, 0.16)', overflow: 'hidden' },
  light: { width: 1.5, height: 14, borderRadius: 1, backgroundColor: '#FFFFFF' },
  track: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  trackFill: { height: 2, backgroundColor: LILAC, transformOrigin: 'left' } as object,
  skip: { position: 'absolute', zIndex: 2, right: 12, minWidth: 64, height: 44, alignItems: 'center', justifyContent: 'center' },
});
