/**
 * The tour's first two parts (app/welcome.tsx).
 *
 * The opening: the badge, GymGO's name and its three words, with three
 * tokens (a door, a lifter, a card) floating round it. Scrolling flies you
 * through it: the badge grows past you, the tokens scatter outward and the
 * name lifts away. Tap a token and it bounces, then takes you to its
 * chapter (Find, Train, Collect); tap the badge and it spins. Both are for a
 * finger or a mouse only: the chapters across the top do the same for the
 * keyboard and a screen reader.
 *
 * The statement: what GymGO does, in one large paragraph whose words light
 * up one after another as you scroll, the key ones in GymGO's violet.
 */

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { WEB_GROUP } from './kit';
import Animated, { FadeInDown, ReduceMotion, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Pressable } from 'react-native';
import { haptic } from '@/lib/haptics';
import { AppBadge } from '../BrandMark';
import { Icon, type IconName } from '../Icon';
import { ARRIVE_CURVE, EASE_IN_OUT, EASE_OUT } from '../motion';
import { Txt } from '../ui';
import { Pinned, eased, smooth } from './kit';
import { color, face, space, themed } from '@/lib/theme';
import { auroraInk } from '@/components/Aurora';

const TOKENS: Array<{ icon: IconName; angle: number }> = [
  { icon: 'door', angle: -150 },
  { icon: 'workout', angle: -30 },
  { icon: 'cards', angle: 90 },
];

export function Opening({
  screen,
  scrollY,
  calm,
  width,
  onPlace,
  onToken,
}: {
  screen: number;
  scrollY: SharedValue<number>;
  calm: boolean;
  width: number;
  onPlace: (top: number, height: number) => void;
  /** A token tapped: its chapter, Find (0), Train (1) or Collect (2). */
  onToken: (chapter: number) => void;
}) {
  return (
    <Pinned screen={screen} scrollY={scrollY} calm={calm} length={1.35} onPlace={onPlace}>
      {({ progress }) => <OpeningStage progress={progress} calm={calm} width={width} screen={screen} onToken={onToken} />}
    </Pinned>
  );
}

/** For a finger or a mouse only (the chapters do it for everyone else): out of the keyboard's way and a screen reader's. */
const POINTER_ONLY = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, focusable: false, tabIndex: -1, 'aria-hidden': true } as object;

function OpeningStage({ progress, calm, width, screen, onToken }: { progress: SharedValue<number>; calm: boolean; width: number; screen: number; onToken: (chapter: number) => void }) {
  const big = width >= 700;
  const titleSize = big ? 84 : width >= 380 ? 50 : 42;
  const orbit = big ? 170 : Math.min(130, width * 0.32);
  // Flying through: the badge grows past you as the name lifts away.
  // With Reduce Motion the opening is shown as it opens (finished, for it, would be flown past and gone).
  const badge = useAnimatedStyle(() => {
    if (calm) return {};
    // Still there as the statement comes up under it: it fades only once it's well past you.
    const t = smooth(progress.value, 0, 1);
    return { opacity: interpolate(progress.value, [0.55, 1], [1, 0], 'clamp'), transform: [{ scale: 1 + t * 3.2 }] };
  });
  const title = useAnimatedStyle(() => {
    if (calm) return {};
    const t = eased(progress.value, 0, 0.75);
    return { opacity: 1 - t, transform: [{ translateY: -t * 70 }, { scale: 1 + t * 0.15 }] };
  });
  const hint = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.12], [1, 0], 'clamp') }));
  // "Scroll" nods until you do.
  const nod = useSharedValue(0);
  useEffect(() => {
    if (!calm) nod.value = withDelay(1600, withRepeat(withSequence(withTiming(7, { duration: 650, easing: EASE_OUT }), withTiming(0, { duration: 650 })), -1));
  }, [calm, nod]);
  const nodding = useAnimatedStyle(() => ({ transform: [{ translateY: nod.value }] }));
  // A tap on the badge spins it once round.
  const spin = useSharedValue(0);
  const spinning = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const arrive = FadeInDown.duration(700).easing(ARRIVE_CURVE).reduceMotion(ReduceMotion.System);
  const words = ['Find a gym.', 'Train.', 'Collect it.'];

  return (
    <View style={styles.stage}>
      <View style={[styles.core, { height: orbit * 2 + 40 }]}>
        {TOKENS.map((token, index) => (
          <Token key={token.icon} icon={token.icon} angle={token.angle} orbit={orbit} index={index} progress={progress} calm={calm} onPress={() => onToken(index)} />
        ))}
        {/* Its arrival and its scroll-driven grow and fade on two views, as each token's: on one, the arrival
            could overwrite the other's opacity and scale (Reanimated warned as much). */}
        <Animated.View entering={arrive}>
          <Animated.View style={[styles.badge, badge]}>
            <Pressable
              onPress={() => {
                haptic.success();
                if (!calm) spin.value = withTiming(spin.value + 360, { duration: 720, easing: EASE_IN_OUT });
              }}
              {...POINTER_ONLY}
            >
              <Animated.View style={spinning}>
                <AppBadge size={big ? 120 : 96} />
              </Animated.View>
            </Pressable>
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.View style={[styles.words, title]}>
        <Animated.View entering={FadeInDown.duration(700).delay(150).easing(ARRIVE_CURVE).reduceMotion(ReduceMotion.System)}>
          <Txt variant="largeTitle" style={[styles.title, { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.08) }]} accessibilityRole="header" level={2}>
            Welcome to GymGO
          </Txt>
        </Animated.View>
        <View style={styles.tagline} accessible accessibilityLabel={words.join(' ')} {...WEB_GROUP}>
          {words.map((word, index) => (
            <Animated.View key={word} entering={FadeInDown.duration(560).delay(450 + index * 200).easing(ARRIVE_CURVE).reduceMotion(ReduceMotion.System)}>
              <Txt variant="title2" color={index === 2 ? color.brand : auroraInk()} style={face('semibold')}>
                {word}
              </Txt>
            </Animated.View>
          ))}
        </View>
      </Animated.View>
      {/* Only where there's room under the words for it. */}
      {!calm && screen >= 620 && (
        <Animated.View style={[styles.hint, hint]} aria-hidden>
          <Txt variant="footnote" color={auroraInk()} style={face('medium')}>
            Scroll to explore
          </Txt>
          <Animated.View style={[styles.down, nodding]}>
            <Icon name="chevron" size={14} color={auroraInk()} />
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

/** One of the three tokens round the badge: floating gently, then scattering outward as you scroll. A tap bounces it and goes to its chapter. */
function Token({ icon, angle, orbit, index, progress, calm, onPress }: { icon: IconName; angle: number; orbit: number; index: number; progress: SharedValue<number>; calm: boolean; onPress: () => void }) {
  const bob = useSharedValue(0);
  const boop = useSharedValue(0);
  useEffect(() => {
    if (!calm) bob.value = withDelay(index * 400, withRepeat(withTiming(1, { duration: 2600, easing: EASE_IN_OUT }), -1, true));
  }, [bob, calm, index]);
  const radians = (angle * Math.PI) / 180;
  const x = Math.cos(radians) * orbit;
  const y = Math.sin(radians) * orbit * 0.72;
  const style = useAnimatedStyle(() => {
    if (calm) return { transform: [{ translateX: x }, { translateY: y }] };
    const out = smooth(progress.value, 0, 0.7);
    return {
      opacity: 1 - eased(progress.value, 0.25, 0.65),
      transform: [{ translateX: x * (1 + out * 1.8) }, { translateY: y * (1 + out * 1.8) - bob.value * 8 }, { scale: (1 + out * 0.6) * (1 + boop.value * 0.22) }, { rotate: `${boop.value * 14}deg` }],
    };
  });
  return (
    <Animated.View entering={FadeInDown.duration(600).delay(250 + index * 120).easing(ARRIVE_CURVE).reduceMotion(ReduceMotion.System)} style={styles.tokenSlot}>
      <Pressable
        onPress={() => {
          haptic.select();
          if (calm) return onPress();
          boop.value = withSequence(withTiming(1, { duration: 120 }), withSpring(0, { damping: 7, stiffness: 240 }));
          // Away once the bounce has peaked.
          setTimeout(onPress, 240);
        }}
        {...POINTER_ONLY}
      >
        <Animated.View style={[styles.token, style]}>
          <Icon name={icon} size={24} color={color.brand} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

// --- The statement ----------------------------------------------------------------

/** What GymGO does, in a paragraph. Words between asterisks light up in violet. */
const STATEMENT = 'Find gyms that will *let you in,* and what a visit *costs.* Know *what to do* when you get there. *Collect a card* for every gym you visit.';

export function Statement({ screen, scrollY, calm, width, onPlace }: { screen: number; scrollY: SharedValue<number>; calm: boolean; width: number; onPlace: (top: number, height: number) => void }) {
  // Between asterisks, the words that light up violet: split on them, then into words.
  const clean = STATEMENT.split('*').flatMap((segment, part) =>
    segment
      .split(' ')
      .filter(Boolean)
      .map((word) => ({ word, key: part % 2 === 1 })),
  );
  const size = width >= 900 ? 50 : width >= 380 ? 31 : 27;
  return (
    <Pinned screen={screen} scrollY={scrollY} calm={calm} length={1.7} overlap={0.45} onPlace={onPlace}>
      {({ progress }) => (
        <View style={styles.statementStage}>
          <View style={styles.statement} accessible accessibilityLabel={clean.map((item) => item.word).join(' ')} {...WEB_GROUP}>
            {clean.map((item, index) => (
              <Word key={index} word={item.word} highlight={item.key} index={index} count={clean.length} progress={progress} size={size} />
            ))}
          </View>
        </View>
      )}
    </Pinned>
  );
}

function Word({ word, highlight, index, count, progress, size }: { word: string; highlight: boolean; index: number; count: number; progress: SharedValue<number>; size: number }) {
  const at = 0.05 + (index / count) * 0.8;
  // Each word lights and rises a touch into place as its turn comes.
  const style = useAnimatedStyle(() => {
    const t = eased(progress.value, at, at + 0.07);
    return { opacity: 0.16 + t * 0.84, transform: [{ translateY: (1 - t) * 6 }] };
  });
  return (
    <Animated.Text aria-hidden style={[styles.word, { fontSize: size, lineHeight: Math.round(size * 1.22), color: highlight ? color.brand : color.label }, face('bold'), style]}>
      {`${word} `}
    </Animated.Text>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[4], paddingHorizontal: space[6] },
    core: { width: '100%', alignItems: 'center', justifyContent: 'center' },
    badge: { borderRadius: 26, shadowColor: '#2A1E73', shadowOpacity: 0.35, shadowRadius: 30, shadowOffset: { width: 0, height: 14 }, elevation: 12 },
    tokenSlot: { position: 'absolute' },
    token: {
      width: 58,
      height: 58,
      borderRadius: 20,
      borderCurve: 'continuous',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color.plate,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: color.separator,
      shadowColor: '#000000',
      shadowOpacity: 0.1,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 4,
    },
    words: { alignItems: 'center', gap: space[3] },
    title: { textAlign: 'center', letterSpacing: -1, ...face('bold') },
    tagline: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space[2] },
    hint: { position: 'absolute', bottom: space[6], alignSelf: 'center', alignItems: 'center', gap: 2 },
    down: { transform: [{ rotate: '90deg' }] },
    statementStage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[6] },
    statement: { flexDirection: 'row', flexWrap: 'wrap', maxWidth: 860 },
    word: { letterSpacing: -0.4 },
  }),
);
