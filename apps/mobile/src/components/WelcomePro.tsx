/**
 * Pro, at the end of the welcome (components/WelcomeSetup.tsx), on the
 * story's dark, under Pro's own mark: what it adds beside Free. For an
 * account with a free trial, when it ends and what it costs then stand over
 * the button, always in view. The Pro screen (app/pro.tsx) is where anything
 * is agreed and paid for; this only says what it is. Not now is always there.
 */

import { LIMITS, trialEndsAt } from '@gymgo/domain';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { ARRIVE_CURVE, Pressable } from './motion';
import { Txt } from './ui';
import { fullDay } from '@/lib/calendar';
import { haptic } from '@/lib/haptics';
import { face } from '@/lib/theme';

const [WHITE, SOFT, LILAC, LINE, INK] = ['#FFFFFF', 'rgba(255, 255, 255, 0.74)', '#B4AFFF', 'rgba(255, 255, 255, 0.12)', '#0B0A18'];

/** What Pro adds, beside Free: from the Pro screen's own list (@gymgo/domain PRO_FEATURES). */
const ADDS: Array<[what: string, free: string, pro: string]> = [
  ['Gyms', 'Your country', 'Every country'],
  ['Saved gyms', `Up to ${LIMITS.free.savedGyms}`, 'Unlimited'],
  ['Charts', 'Records', 'Every exercise'],
  ['Next weights', 'Last session’s', 'Suggested'],
];

const arrive = (index: number) => FadeInDown.delay(140 + index * 80).duration(480).easing(ARRIVE_CURVE).reduceMotion(ReduceMotion.System);

export function WelcomePro({ price, trialDays }: { /** "A$3.99", a month; null when it isn't known. */ price: string | null; trialDays: number | null }) {
  return (
    <View style={styles.wrap}>
      <Animated.View entering={arrive(0)} style={styles.head}>
        <Txt variant="largeTitle" color={WHITE} accessibilityRole="header" level={2} style={styles.title}>
          {trialDays ? `${trialDays} days of Pro, free` : 'GymGO Pro'}
        </Txt>
        {!trialDays && (
          <Txt variant="body" color={SOFT} style={styles.center}>
            {price ? `${price} a month. Cancel anytime.` : 'Monthly or yearly. Cancel anytime.'}
          </Txt>
        )}
      </Animated.View>

      <Animated.View entering={arrive(1)} style={styles.card}>
        <View style={styles.column} aria-hidden />
        <View style={styles.row} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.what} />
          <Txt variant="footnote" color={SOFT} style={[styles.free, face('semibold')]}>
            Free
          </Txt>
          <Txt variant="footnote" color={LILAC} style={[styles.pro, face('bold')]}>
            Pro
          </Txt>
        </View>
        {ADDS.map(([what, free, pro], index) => (
          <Animated.View key={what} entering={arrive(2 + index)} style={[styles.row, styles.rowLine]} accessible accessibilityLabel={`${what}. Free: ${free}. Pro: ${pro}.`}>
            <Txt variant="subhead" color={WHITE} style={[styles.what, face('medium')]}>
              {what}
            </Txt>
            <Txt variant="footnote" color={SOFT} style={styles.free}>
              {free}
            </Txt>
            <Txt variant="footnote" color={WHITE} style={[styles.pro, face('semibold')]}>
              {pro}
            </Txt>
          </Animated.View>
        ))}
      </Animated.View>
    </View>
  );
}

/** Its two ways on: a white button, and Not now, each a full-size target. Over them, a trial's two dates. */
export function ProActions({ price, trialDays, onTry, onSkip }: { price: string | null; trialDays: number | null; onTry: () => void; onSkip: () => void }) {
  const ends = trialDays ? fullDay(trialEndsAt(new Date(), trialDays)) : null;
  const label = trialDays ? 'Try Pro free' : 'See Pro';
  return (
    <View style={styles.actions}>
      {ends && (
        <Animated.View entering={arrive(4)} style={styles.trial}>
          <View style={styles.rail} aria-hidden>
            <View style={styles.now} />
            <View style={styles.wire} />
            <View style={styles.then} />
          </View>
          <View style={styles.dates}>
            <View style={styles.flex}>
              <Txt variant="footnote" color={WHITE} style={face('semibold')}>
                Today
              </Txt>
              <Txt variant="footnote" color={SOFT}>
                Nothing to pay
              </Txt>
            </View>
            <View style={[styles.flex, styles.end]}>
              <Txt variant="footnote" color={WHITE} style={face('semibold')}>
                {ends}
              </Txt>
              <Txt variant="footnote" color={SOFT} style={styles.right}>
                {price ? `${price} a month starts` : 'Monthly billing starts'}
              </Txt>
            </View>
          </View>
        </Animated.View>
      )}
      <Pressable
        onPress={() => {
          haptic.tap();
          onTry();
        }}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [styles.go, pressed && { opacity: 0.86 }]}
      >
        <Txt variant="headline" color={INK} style={face('semibold')}>
          {label}
        </Txt>
      </Pressable>
      {ends && (
        <Txt variant="footnote" color={SOFT} style={styles.center}>
          Cancel before {ends} and you pay nothing. Payment details are on the next screen.
        </Txt>
      )}
      <Pressable onPress={onSkip} accessibilityRole="button" accessibilityLabel="Not now" style={({ pressed }) => [styles.skip, pressed && { opacity: 0.6 }]}>
        <Txt variant="body" color={WHITE} style={face('medium')}>
          Not now
        </Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  right: { textAlign: 'right' },
  end: { alignItems: 'flex-end' },
  wrap: { gap: 18 },
  head: { gap: 6, alignItems: 'center' },
  title: { fontSize: 33, lineHeight: 37, letterSpacing: -1.1, textAlign: 'center' },
  card: { borderRadius: 22, borderCurve: 'continuous', backgroundColor: 'rgba(255, 255, 255, 0.05)', borderWidth: 1, borderColor: LINE, overflow: 'hidden' },
  // Behind all of Pro's side, as wide as `pro` below.
  column: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '36%', ...({ backgroundImage: 'linear-gradient(rgba(124, 116, 255, 0.42), rgba(124, 116, 255, 0.14))' } as object), experimental_backgroundImage: 'linear-gradient(rgba(124, 116, 255, 0.42), rgba(124, 116, 255, 0.14))' } as object,
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
  what: { width: '34%', paddingLeft: 16, paddingVertical: 8 },
  free: { width: '30%', paddingHorizontal: 4, textAlign: 'center' },
  pro: { width: '36%', paddingHorizontal: 6, textAlign: 'center' },
  actions: { gap: 10 },
  trial: { gap: 7, paddingHorizontal: 6 },
  rail: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  now: { width: 11, height: 11, borderRadius: 6, backgroundColor: LILAC },
  wire: { flex: 1, height: 2, borderRadius: 1, ...({ backgroundImage: `linear-gradient(to right, ${LILAC}, rgba(255, 255, 255, 0.2))` } as object), experimental_backgroundImage: `linear-gradient(to right, ${LILAC}, rgba(255, 255, 255, 0.2))` } as object,
  then: { width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.55)' },
  dates: { flexDirection: 'row', gap: 12 },
  go: { height: 56, borderRadius: 28, marginTop: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: WHITE },
  skip: { height: 44, alignItems: 'center', justifyContent: 'center' },
});
