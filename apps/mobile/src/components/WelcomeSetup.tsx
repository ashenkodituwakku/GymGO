/**
 * The welcome tour's questions, after its story (app/welcome.tsx): only the
 * ones whose answers change something, one to a screen, each skippable.
 *
 *   1. Where do you train? Your country (chooseCountry), so GymGO opens
 *      there and Home doesn't ask again.
 *   2. What do you train for? `prefs.goal`, where the workout builder and
 *      programmes start. Each goal's figure acts it out (a squat, a curl, a
 *      rower), and the one you pick goes on through a few reps.
 *   3. How many days a week? `prefs.weeklyGoal`, the week Home and Progress
 *      count towards: tap the days you train, and the count pops up.
 *   4. Find gyms near you? Asks the phone (or browser) for your location
 *      now, while it's clear why, beside a radar that finds pins once it's
 *      on. Only while location is on in Settings.
 *
 * Then what you said, with a tick that draws itself and a little confetti,
 * and Get started. Skipping a question leaves it as it was: the country is
 * asked for again on Home, as before. With Reduce Motion nothing moves.
 * Nothing drawn here stands in for a real gym.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type ViewInstance } from 'react-native';
import Animated, {
  FadeInLeft,
  FadeInRight,
  Keyframe,
  ReduceMotion,
  ZoomIn,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { ExerciseTile } from './ExerciseGlyph';
import { Flag } from './Flag';
import { Icon, type IconName } from './Icon';
import { DrawnCheck, burst, usePopDigits } from './craft';
import { ARRIVE_CURVE, Pressable, useCalm } from './motion';
import { PrimaryButton, Txt, useSaidWhenStill } from './ui';
import { useApp } from '@/lib/app-state';
import { COUNTRIES, FOCUS_COUNTRY, builtInCountries, countryByCode, deviceCountry, searchCountries, type Country } from '@/lib/country';
import { haptic } from '@/lib/haptics';
import { LIMITED } from '@/lib/limited';
import { FIELD_FRAME, NO_WEB_OUTLINE, color, dropShadow, face, radius, space, themed } from '@/lib/theme';
import { auroraInk } from '@/components/Aurora';
import { daysLine, spreadDays } from '@/lib/onboarding';
import { GOALS, type Goal } from '@/lib/workout';

type Step = 'country' | 'goal' | 'days' | 'location' | 'done';

/** Each goal, as the builder plans it (lib/workout.ts DOSE), and the move its figure acts out. */
const GOAL_ABOUT: Record<Goal, { icon: IconName; title: string; line: string; figure: string }> = {
  muscle: { icon: 'body', title: 'Build muscle', line: '8 to 15 reps, 60 to 90 s rest', figure: 'db-curl' },
  strength: { icon: 'trophy', title: 'Get stronger', line: 'Heavier weights, sets of 5, longer rests', figure: 'back-squat' },
  endurance: { icon: 'bolt', title: 'Endurance', line: '15 to 20 reps, short rests', figure: 'row-intervals' },
};

/** The days of the week, Monday first, as tapped and as said. */
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export function WelcomeSetup({ onDone }: { onDone: () => void }) {
  const { prefs, chooseCountry, setPref, locate, billing } = useApp();
  const { width } = useWindowDimensions();
  const steps = useMemo<Step[]>(() => ['country', 'goal', 'days', ...(prefs.location ? (['location'] as const) : []), 'done'], [prefs.location]);
  const [at, setAt] = useState(0);
  const [forward, setForward] = useState(true);
  const suggested = useMemo(() => deviceCountry() ?? FOCUS_COUNTRY, []);
  const [country, setCountry] = useState<string | null>(prefs.country ?? suggested);
  const [query, setQuery] = useState('');
  const [goal, setGoal] = useState<Goal | null>(prefs.goal);
  // The days tapped, Monday first; how many is the weekly goal. Opens on your goal's usual days, if you have one.
  const [picked, setPicked] = useState<boolean[]>(() => (prefs.weeklyGoal ? spreadDays(prefs.weeklyGoal) : Array.from({ length: 7 }, () => false)));
  const days = picked.filter(Boolean).length || null;
  const [where, setWhere] = useState<'idle' | 'asking' | 'on' | 'denied' | 'unavailable'>('idle');
  // What was answered (not skipped), for the summary at the end.
  const [answered, setAnswered] = useState<Partial<Record<Step, boolean>>>({});
  const step = steps[at]!;
  const questions = steps.length - 1;
  // In a browser, each question's heading takes focus as it comes (and the first, as the tour hands over):
  // focus went to the page itself as Continue, until it's answered, can't be pressed, so a screen reader
  // heard nothing of the new question. From there Tab goes on into its answers.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const frame = requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>('[data-setup-step] [role="heading"]');
      if (!heading) return;
      heading.tabIndex = -1;
      heading.setAttribute('data-quiet-focus', '');
      heading.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [step]);

  const go = (delta: number) => {
    haptic.select();
    setForward(delta > 0);
    setAt((current) => Math.min(steps.length - 1, Math.max(0, current + delta)));
  };
  const keep = () => {
    if (step === 'country' && country) chooseCountry(country);
    if (step === 'goal' && goal) setPref('goal', goal);
    if (step === 'days' && days) setPref('weeklyGoal', days);
    setAnswered((current) => ({ ...current, [step]: true }));
    go(1);
  };
  const askWhere = async () => {
    setWhere('asking');
    const result = await locate(true);
    if (result.kind === 'denied') setWhere('denied');
    else if (result.kind === 'unavailable') setWhere('unavailable');
    else if (result.kind === 'off') setWhere('idle');
    else {
      setWhere('on');
      haptic.success();
      setAnswered((current) => ({ ...current, location: true }));
      // Long enough to see the pins land.
      setTimeout(() => go(1), 1100);
    }
  };

  // The countries to pick from: a search's matches, else those with cities built in (the limited website has only those).
  const offered = useMemo(() => {
    const builtIn = builtInCountries().map((code) => countryByCode(code)).filter((item): item is Country => item !== null);
    const pool = LIMITED ? builtIn : COUNTRIES;
    const list = query.trim() ? searchCountries(query, pool).slice(0, 8) : builtIn;
    return list.filter((item) => query.trim() || item.code !== suggested);
  }, [query, suggested]);
  const suggestedCountry = countryByCode(suggested);
  const matchesSaid = useSaidWhenStill(query.trim() ? (offered.length ? `${offered.length} countr${offered.length === 1 ? 'y' : 'ies'}` : 'No matches.') : null);
  const dot = Math.min(44, Math.floor((Math.min(width, 520) - space[6] * 2 - 6 * space[2]) / 7));

  const enter = (forward ? FadeInRight : FadeInLeft).duration(320).easing(ARRIVE_CURVE).reduceMotion(ReduceMotion.System);

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        {at > 0 && step !== 'done' ? (
          <Pressable onPress={() => go(-1)} accessibilityRole="button" accessibilityLabel="Back to the last question" hitSlop={10} style={styles.headButton}>
            <Icon name="chevronBack" size={18} color={color.brand} />
          </Pressable>
        ) : (
          <View style={styles.headButton} />
        )}
        {/* How far through the questions: a bar each, filled up to this one. */}
        <View
          style={styles.progress}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Questions"
          accessibilityValue={{ min: 0, max: questions, now: Math.min(at + 1, questions), text: step === 'done' ? 'All questions done' : `Question ${at + 1} of ${questions}` }}
          aria-valuemin={0}
          aria-valuemax={questions}
          aria-valuenow={Math.min(at + 1, questions)}
          aria-valuetext={step === 'done' ? 'All questions done' : `Question ${at + 1} of ${questions}`}
        >
          {Array.from({ length: questions }, (_, index) => (
            <StepBar key={index} on={index <= at} />
          ))}
        </View>
        {step !== 'done' ? (
          <Pressable onPress={() => go(1)} accessibilityRole="button" accessibilityLabel="Skip this question" hitSlop={10} style={styles.headButton}>
            <Txt variant="body" color={color.brand} style={face('semibold')}>
              Skip
            </Txt>
          </Pressable>
        ) : (
          <View style={styles.headButton} />
        )}
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Animated.View key={step} entering={enter} style={styles.step} {...({ dataSet: { setupStep: '' } } as object)}>
          {step === 'country' && (
            <>
              <Heading title="Where do you train?" line={LIMITED ? 'GymGO opens here.' : billing.isPro ? 'Pro covers every country. GymGO opens here.' : 'Free covers one country. Change it any time in Profile.'} />
              {suggestedCountry && !query.trim() && (
                <Choice selected={country === suggestedCountry.code} onPress={() => setCountry(suggestedCountry.code)} big label={suggestedCountry.name} note="Suggested" lead={<Flag code={suggestedCountry.code} size={30} />} />
              )}
              <View {...FIELD_FRAME} style={styles.search}>
                <Icon name="search" size={16} color={auroraInk()} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search countries"
                  placeholderTextColor={color.labelSecondaryOnFill}
                  autoCorrect={false}
                  accessibilityLabel="Search countries"
                  style={styles.searchInput}
                />
                {matchesSaid}
              </View>
              <View style={styles.list} role="radiogroup" accessibilityLabel="Countries">
                {offered.map((item) => (
                  <Choice key={item.code} selected={country === item.code} onPress={() => setCountry(item.code)} label={item.name} lead={<Flag code={item.code} size={22} />} />
                ))}
                {query.trim() !== '' && offered.length === 0 && (
                  <Txt variant="subhead" color={auroraInk()}>
                    No matches.
                  </Txt>
                )}
              </View>
            </>
          )}

          {step === 'goal' && (
            <>
              <Heading title="What do you train for?" line="Your workouts start from this. Change it any time." />
              <View style={styles.list} role="radiogroup" accessibilityLabel="Your goal">
                {GOALS.map((item, index) => {
                  const about = GOAL_ABOUT[item.id];
                  const chosen = goal === item.id;
                  return (
                    <Choice
                      key={item.id}
                      big
                      selected={chosen}
                      onPress={() => setGoal(item.id)}
                      label={about.title}
                      note={about.line}
                      lead={
                        // Each acts its goal out once as the question comes (one after another); the one picked
                        // goes on through a few reps. Keyed, so picking it again starts it afresh.
                        <ExerciseTile
                          key={chosen ? `on-${item.id}` : goal === null ? 'hello' : 'still'}
                          exerciseId={about.figure}
                          size={52}
                          moving={chosen || goal === null}
                          reps={chosen ? 3 : 1}
                          delay={chosen ? 0 : 300 + index * 650}
                        />
                      }
                    />
                  );
                })}
              </View>
            </>
          )}

          {step === 'days' && (
            <>
              <Heading title="How many days a week?" line="Tap the days you usually train." />
              <DaysCount days={days ?? 0} />
              <View style={styles.weekPick} role="group" accessibilityLabel="The days you train">
                {WEEKDAYS.map((day, index) => (
                  <DayToggle
                    key={day}
                    day={day}
                    size={dot}
                    on={picked[index] ?? false}
                    onPress={() => setPicked((current) => current.map((value, at) => (at === index ? !value : value)))}
                  />
                ))}
              </View>
              <Txt variant="subhead" color={auroraInk()} style={styles.center}>
                {days ? daysLine(days) : 'Tap one or more.'}
              </Txt>
            </>
          )}

          {step === 'location' && (
            <>
              <Radar found={where === 'on'} />
              <Heading
                title="Find gyms near you"
                line={`See the closest gyms first and check in when you arrive. Your exact location stays on your ${Platform.OS === 'web' ? 'device' : 'phone'} and is never saved or sent to GymGO.`}
              />
              {where === 'denied' && <Note tone="maybe" text="Location is off for GymGO. Turn it on in Settings, or search by place." />}
              {where === 'unavailable' && <Note tone="maybe" text="Couldn’t get your location. You can try again later." />}
              {where === 'on' && <Note tone="good" text="Location on. Nearby gyms show first." />}
            </>
          )}

          {step === 'done' && (
            <>
              <DoneMark />
              <Heading title="You’re all set" line="You can change these any time." />
              <View style={styles.summary}>
                {[
                  answered.country && country && countryByCode(country) ? <Chip key="country" lead={<Flag code={country} size={16} />} label={countryByCode(country)!.name} /> : null,
                  answered.goal && goal ? <Chip key="goal" icon={GOAL_ABOUT[goal].icon} label={GOAL_ABOUT[goal].title} /> : null,
                  answered.days && days ? <Chip key="days" icon="calendar" label={`${days} ${days === 1 ? 'day' : 'days'} a week`} /> : null,
                  answered.location ? <Chip key="where" icon="locate" label="Gyms near you" /> : null,
                ]
                  .filter((chip) => chip !== null)
                  // One after another, as the tick finishes drawing.
                  .map((chip, index) => (
                    <Animated.View key={chip!.key} entering={chipPop(420 + index * 110)}>
                      {chip}
                    </Animated.View>
                  ))}
              </View>
            </>
          )}
        </Animated.View>
      </ScrollView>

      <View style={styles.actions}>
        {step === 'location' ? (
          where === 'on' ? null : (
            <>
              <PrimaryButton label={where === 'asking' ? 'Asking…' : 'Use my location'} icon="locate" busy={where === 'asking'} onPress={() => void askWhere()} />
              <PrimaryButton label="Not now" tone="quiet" onPress={() => go(1)} />
            </>
          )
        ) : step === 'done' ? (
          <PrimaryButton label="Get started" icon="check" onPress={onDone} />
        ) : (
          <PrimaryButton
            label="Continue"
            disabled={(step === 'country' && !country) || (step === 'goal' && !goal) || (step === 'days' && !days)}
            onPress={keep}
          />
        )}
      </View>
    </View>
  );
}

/** A summary chip popping in: from small to a touch over its size, and settling (a spring overshot far more). */
const chipPop = (delay: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.6 }] },
    60: { opacity: 1, transform: [{ scale: 1.06 }] },
    100: { opacity: 1, transform: [{ scale: 1 }] },
  })
    .duration(340)
    .delay(delay)
    .reduceMotion(ReduceMotion.System);

/** One question's bar at the top, filling from the left as you reach it. */
function StepBar({ on }: { on: boolean }) {
  const calm = useCalm();
  const fill = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    fill.value = calm ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: 380 });
  }, [on, calm, fill]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));
  return (
    <View style={styles.progressBar}>
      <Animated.View style={[styles.progressFill, style]} />
    </View>
  );
}

/** How many days are tapped, big, its new digit rising into place (craft.tsx). */
function DaysCount({ days }: { days: number }) {
  const digits = usePopDigits(String(days));
  return (
    <View style={styles.countRow}>
      <View ref={digits}>
        <Txt variant="largeTitle" style={styles.count}>
          {String(days)}
        </Txt>
      </View>
      <Txt variant="headline" color={auroraInk()}>
        {days === 1 ? 'day a week' : 'days a week'}
      </Txt>
    </View>
  );
}

/** A day of the week to tap: it fills with your accent, with a little pop. */
function DayToggle({ day, on, size, onPress }: { day: string; on: boolean; size: number; onPress: () => void }) {
  const calm = useCalm();
  const pop = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!calm) pop.value = withSequence(withTiming(on ? 1.16 : 0.9, { duration: 110 }), withSpring(1, { damping: 11, stiffness: 260 }));
  }, [on, calm, pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="checkbox"
      aria-checked={on}
      accessibilityState={{ checked: on }}
      accessibilityLabel={day}
      hitSlop={4}
    >
      <Animated.View style={[styles.dayPick, { width: size, height: size, borderRadius: size / 2 }, on && styles.dayPickOn, style]}>
        <Txt variant="headline" color={on ? color.onBrand : color.label}>
          {day[0]}
        </Txt>
      </Animated.View>
    </Pressable>
  );
}

/** Where pins land on the radar, as a share of its size from its middle: no real gyms, just the idea. */
const PINS = [
  { x: -0.3, y: -0.22 },
  { x: 0.27, y: -0.3 },
  { x: 0.36, y: 0.12 },
  { x: -0.36, y: 0.18 },
  { x: 0.06, y: 0.34 },
];

/** You in the middle, rings going out; once location's on, gyms' pins drop in round you. */
function Radar({ found }: { found: boolean }) {
  const calm = useCalm();
  const size = 168;
  return (
    <View style={[styles.radar, { width: size, height: size }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.radarDisc, { width: size, height: size, borderRadius: size / 2 }]} />
      {!calm && [0, 1].map((ring) => <RadarRing key={ring} size={size} delay={ring * 1300} />)}
      <View style={[styles.radarRing, { width: size * 0.56, height: size * 0.56, borderRadius: size * 0.28 }]} />
      <View style={styles.you}>
        <View style={styles.youDot} />
      </View>
      {found &&
        PINS.map((pin, index) => (
          <Animated.View
            key={index}
            entering={ZoomIn.delay(index * 110).springify().damping(12).reduceMotion(ReduceMotion.System)}
            style={[styles.pin, { left: size / 2 + pin.x * size - 15, top: size / 2 + pin.y * size - 15 }]}
          >
            <Icon name="pin" size={15} color={color.onBrand} />
          </Animated.View>
        ))}
    </View>
  );
}

function RadarRing({ size, delay }: { size: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2600 }), -1, false));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({ opacity: (1 - t.value) * 0.55, transform: [{ scale: 0.25 + t.value * 0.75 }] }));
  return <Animated.View style={[styles.radarRing, styles.radarPulse, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** The tick's length in its 24-point drawing, for drawing it in. */
const TICK = 20;

/** All set: a green disc that springs in, its tick drawing itself, and a little confetti from it (in a browser). */
function DoneMark() {
  const calm = useCalm();
  const drawn = useSharedValue(calm ? 1 : 0);
  const mark = useRef<ViewInstance>(null);
  useEffect(() => {
    haptic.success();
    if (calm) return;
    drawn.value = withDelay(260, withTiming(1, { duration: 420 }));
    const timer = setTimeout(() => burst(mark.current, [color.brand, color.good, color.maybe, color.onBrand], { count: 18, reach: 64, confetti: true }), 520);
    return () => clearTimeout(timer);
  }, [calm, drawn]);
  const tick = useAnimatedProps(() => ({ strokeDashoffset: TICK * (1 - drawn.value) }));
  return (
    <Animated.View ref={mark} entering={ZoomIn.springify().damping(13).reduceMotion(ReduceMotion.System)} style={styles.doneMark}>
      <Svg width={44} height={44} viewBox="0 0 24 24">
        <AnimatedPath d="M5 12.5l4.5 4.5L19 7.5" stroke={color.onBrand} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={TICK} animatedProps={tick} />
      </Svg>
    </Animated.View>
  );
}

function Heading({ title, line }: { title: string; line: string }) {
  return (
    <View style={styles.heading}>
      <Txt variant="largeTitle" accessibilityRole="header" level={2} style={styles.center}>
        {title}
      </Txt>
      <Txt variant="body" color={auroraInk()} style={styles.center}>
        {line}
      </Txt>
    </View>
  );
}

/** One answer to pick: a row (or a big tile) with a lead (a flag, an icon), ticked when it's the one. */
function Choice({ selected, onPress, label, note, lead, big = false }: { selected: boolean; onPress: () => void; label: string; note?: string; lead?: ReactNode; big?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityState={{ selected }}
      accessibilityLabel={note ? `${label}. ${note}` : label}
      style={({ pressed }) => [styles.choice, big && styles.choiceBig, selected && styles.choiceOn, pressed && { opacity: 0.85 }]}
    >
      {lead}
      <View style={styles.flex}>
        <Txt variant={big ? 'headline' : 'body'} style={!big && face('medium')}>
          {label}
        </Txt>
        {note && (
          <Txt variant="footnote" color={auroraInk()}>
            {note}
          </Txt>
        )}
      </View>
      <View style={[styles.radio, selected && styles.radioOn]}>{selected && <DrawnCheck size={13} color={color.onBrand} weight={2.2} />}</View>
    </Pressable>
  );
}

function Note({ tone, text }: { tone: 'good' | 'maybe'; text: string }) {
  return (
    <View style={[styles.note, { backgroundColor: tone === 'good' ? color.goodTint : color.maybeTint }]} accessibilityLiveRegion="polite">
      <Icon name={tone === 'good' ? 'good' : 'info'} size={16} color={tone === 'good' ? color.goodInk : color.maybeInk} />
      <Txt variant="subhead" color={tone === 'good' ? color.goodInk : color.maybeInk} style={styles.flex}>
        {text}
      </Txt>
    </View>
  );
}

function Chip({ icon, lead, label }: { icon?: IconName; lead?: ReactNode; label: string }) {
  return (
    <View style={styles.chip}>
      {lead ?? (icon ? <Icon name={icon} size={15} color={color.brand} /> : null)}
      <Txt variant="subhead" style={face('semibold')}>
        {label}
      </Txt>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    wrap: { flex: 1 },
    flex: { flex: 1, minWidth: 0 },
    center: { textAlign: 'center' },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], height: 48, width: '100%', maxWidth: 640, alignSelf: 'center' },
    headButton: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    progress: { flex: 1, flexDirection: 'row', gap: 6 },
    progressBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.fill, overflow: 'hidden' },
    progressFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.brand, transformOrigin: 'left' },
    body: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space[6], paddingVertical: space[6] },
    step: { gap: space[4], width: '100%', maxWidth: 520, alignSelf: 'center' },
    heading: { gap: space[2], marginBottom: space[2] },
    list: { gap: space[2] },
    choice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      minHeight: 52,
      paddingHorizontal: space[4],
      paddingVertical: space[2],
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: color.plate,
      borderWidth: 1.5,
      borderColor: 'transparent',
      ...dropShadow(0.06, 10, 3, 2),
    },
    choiceBig: { minHeight: 76, paddingVertical: space[3] },
    choiceOn: { borderColor: color.brand, backgroundColor: color.brandWash },
    radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.separator, alignItems: 'center', justifyContent: 'center' },
    radioOn: { backgroundColor: color.brand, borderColor: color.brand },

    search: { flexDirection: 'row', alignItems: 'center', gap: space[2], height: 46, paddingHorizontal: space[3], borderRadius: radius.md, backgroundColor: color.fill },
    searchInput: { flex: 1, minWidth: 0, height: '100%', fontSize: 16, color: color.label, ...NO_WEB_OUTLINE, ...face('regular') },
    countRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: space[2] },
    count: { fontSize: 56, lineHeight: 64, fontVariant: ['tabular-nums'] },
    weekPick: { flexDirection: 'row', justifyContent: 'center', gap: space[2] },
    dayPick: { alignItems: 'center', justifyContent: 'center', backgroundColor: color.plate, borderWidth: 1.5, borderColor: color.separator, ...dropShadow(0.05, 6, 2, 1) },
    dayPickOn: { backgroundColor: color.brand, borderColor: color.brand },
    radar: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
    radarDisc: { position: 'absolute', backgroundColor: color.brandWash },
    radarRing: { position: 'absolute', borderWidth: 1.5, borderColor: color.brandBorder },
    radarPulse: { borderColor: color.brand },
    you: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: color.card, ...dropShadow(0.18, 8, 2, 3) },
    youDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: color.brand },
    pin: { position: 'absolute', width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brand, borderWidth: 2, borderColor: color.card, ...dropShadow(0.2, 6, 2, 3) },
    doneMark: { alignSelf: 'center', width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: color.good, ...dropShadow(0.16, 16, 6, 4) },
    note: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], padding: space[3], borderRadius: radius.md },
    summary: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space[2] },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.plate, ...dropShadow(0.06, 8, 2, 2) },
    actions: { gap: space[2], paddingHorizontal: space[4], paddingTop: space[2], width: '100%', maxWidth: 480, alignSelf: 'center' },
  }),
);
