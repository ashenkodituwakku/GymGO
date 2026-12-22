/**
 * The welcome, once, straight after making an account (app/welcome.tsx). One
 * thing in the middle of the page (components/solid/SetupStage.tsx, 3D in a
 * browser) that each answer changes, with its buttons under it:
 *
 *   0. Hello: GymGO's coin on a dark page. Hold the button and it spins up;
 *      the page bursts open and the coin becomes the globe.
 *   1. Where do you train? The globe turns to the country you pick
 *      (chooseCountry), a beacon on each city with gyms built in.
 *   2. Gym or home? A bar, or dumbbells and a mat; at home, the kit you have.
 *   3. What do you train for? `prefs.goal`. The bar does that goal's reps, at
 *      its weight and pace.
 *   4. How long have you trained? The bar loads up.
 *   5. Your week: tap the days (`prefs.weeklyGoal`, the week Home and
 *      Progress count towards) and they rise as towers, as tall as the
 *      minutes you pick.
 *   6. What should it work? The body, front and back, lit where it will.
 *   7. Find gyms near you? Asks the phone (or browser) for your location
 *      now, while it's clear why, beside a radar that finds pins once it's
 *      on. Only while location is on in Settings.
 *   8. The promise: the week you picked, held into a medal with today's date
 *      on its back (lib/promise.ts keeps it, for Your medals). Only when you
 *      picked one.
 *
 * Each question is skippable. Then your first workout is built
 * (lib/firstWorkout.ts): by GymPal, once for each account, when it's on (the
 * server's POST /api/gympal/starter), else by GymGO's own builder, and the
 * screen says which. Start it now, or later from Home. Last, for a free
 * account where Pro is on sale here, Pro: its free trial when the account has
 * one (the server decides), and Not now.
 *
 * Skipping a question leaves it as it was: the country is asked for again
 * on Home, as before; the workout is built as if for a gym, for the whole
 * body, to build muscle. With Reduce Motion nothing moves, and a hold is a
 * tap. Nothing drawn here stands in for a real gym.
 */

import { proPrice, formatPlanPrice, type BillingCurrency } from '@gymgo/domain';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type ViewInstance } from 'react-native';
import Animated, {
  FadeIn,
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
import { MuscleFigures } from './MuscleFigures';
import { BuildingFigures, FirstWorkoutCard, KitChip, LevelBars, Pill, ProCrown, ProRows } from './WelcomeSetupParts';
import { DrawnCheck, burst, shimmer } from './craft';
import { HoldButton } from './HoldButton';
import { SetupStage, type StageHandle } from './solid/SetupStage';
import { ARRIVE_CURVE, Pressable, useCalm } from './motion';
import { PrimaryButton, Txt, useSaidWhenStill } from './ui';
import { startSession } from '@/lib/activeSession';
import { api, apiBase } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { COUNTRIES, FOCUS_COUNTRY, builtInCountries, countryByCode, deviceCountry, searchCountries, type Country } from '@/lib/country';
import {
  FOCUS_MUSCLES,
  FOCUS_NAME,
  HOME_KIT,
  MINUTES,
  buildLocally,
  lengthFor,
  starterAnswers,
  starterCatalogue,
  type FirstWorkoutPlan,
  type Focus,
  type HomeKit,
  type Level,
  type Minutes,
  type Place,
  type SetupAnswers,
} from '@/lib/firstWorkout';
import { firstWorkoutStore } from '@/lib/firstWorkoutStore';
import { fullDay } from '@/lib/calendar';
import { haptic } from '@/lib/haptics';
import { promiseStore } from '@/lib/promise';
import { playSound } from '@/lib/sounds';
import { GOAL_REPS, LEVEL_PLATES, type SetupScene } from '@/lib/solid/setup';
import { LIMITED } from '@/lib/limited';
import { CAN_BUY_HERE } from '@/lib/purchase';
import { FIELD_FRAME, NO_WEB_OUTLINE, color, dropShadow, face, radius, space, themed } from '@/lib/theme';
import { unitFor } from '@/lib/training';
import { auroraInk } from '@/components/Aurora';
import { daysLine, spreadDays } from '@/lib/onboarding';
import { GOALS, KIT_LABEL, type Goal } from '@/lib/workout';

type Step = 'hello' | 'country' | 'place' | 'goal' | 'level' | 'week' | 'focus' | 'location' | 'promise' | 'build' | 'workout' | 'pro';
/** The questions, which the bars at the top count. */
const ASKS: readonly Step[] = ['country', 'place', 'goal', 'level', 'week', 'focus', 'location'];

/** Each goal, as the builder plans it (lib/workout.ts DOSE), and the move its figure acts out. */
const GOAL_ABOUT: Record<Goal, { icon: IconName; title: string; line: string; figure: string }> = {
  muscle: { icon: 'body', title: 'Build muscle', line: '8 to 15 reps, 60 to 90 s rest', figure: 'db-curl' },
  strength: { icon: 'trophy', title: 'Get stronger', line: 'Heavier weights, sets of 5, longer rests', figure: 'back-squat' },
  endurance: { icon: 'bolt', title: 'Endurance', line: '15 to 20 reps, short rests', figure: 'row-intervals' },
};

/** How long you've trained, and how many of the bars that says. */
const LEVEL_ABOUT: Array<{ id: Level; title: string; line: string; bars: 1 | 2 | 3 }> = [
  { id: 'new', title: 'Just starting', line: 'New to lifting, or back after a break', bars: 1 },
  { id: 'some', title: 'A year or two', line: 'You know the main lifts', bars: 2 },
  { id: 'lots', title: 'Years', line: 'Training is part of your week', bars: 3 },
];

const PLACE_ABOUT: Array<{ id: Place; icon: IconName; title: string; line: string }> = [
  { id: 'gym', icon: 'gym', title: 'At a gym', line: 'Racks, machines and cables' },
  { id: 'home', icon: 'home', title: 'At home', line: 'With what you have, or nothing at all' },
];

const FOCUS_ABOUT: Array<{ id: Focus; line: string }> = [
  { id: 'full', line: 'Legs, push, pull and core' },
  { id: 'upper', line: 'Chest, back, shoulders and arms' },
  { id: 'lower', line: 'Quads, hamstrings, glutes and calves' },
  { id: 'core', line: 'Abs, obliques and lower back' },
];

/** The days of the week, Monday first, as tapped and as said. */
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

/** Long enough to see the workout come together, even when it's built at once (calm: barely). */
const BUILD_AT_LEAST = 1700;
/** How long GymPal may take before Skip the wait shows. */
const WAIT_BEFORE_SKIP = 8000;

/** Where the tour goes once it's done: a workout started, Pro's screen, or wherever you were going. */
export type SetupEnd = '/train' | '/pro' | null;

export function WelcomeSetup({ onDone, onBegin }: { onDone: (to: SetupEnd) => void; /** Hello's done: the dark page opens. */ onBegin: () => void }) {
  const { prefs, chooseCountry, setPref, locate, billing, account } = useApp();
  const { width, height } = useWindowDimensions();
  const calm = useCalm();
  // Asked once: location on now stays on for this tour (a step that went away would move every later one).
  const [withLocation] = useState(prefs.location);
  // Pro, last: a free account, where Pro can be bought here and the server sells it.
  const offerPro = !LIMITED && Boolean(account.token) && billing.planKnown && !billing.isPro && CAN_BUY_HERE && billing.sale === 'on';
  const [at, setAt] = useState(0);
  const [forward, setForward] = useState(true);
  const suggested = useMemo(() => deviceCountry() ?? FOCUS_COUNTRY, []);
  const [country, setCountry] = useState<string | null>(prefs.country ?? suggested);
  const [query, setQuery] = useState('');
  const [goal, setGoal] = useState<Goal | null>(prefs.goal);
  const [level, setLevel] = useState<Level | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [kit, setKit] = useState<HomeKit[]>([]);
  const [minutes, setMinutes] = useState<Minutes | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  // The days tapped, Monday first; how many is the weekly goal. Opens on your goal's usual days, if you have one.
  const [picked, setPicked] = useState<boolean[]>(() => (prefs.weeklyGoal ? spreadDays(prefs.weeklyGoal) : Array.from({ length: 7 }, () => false)));
  const days = picked.filter(Boolean).length || null;
  const [where, setWhere] = useState<'idle' | 'asking' | 'on' | 'denied' | 'unavailable'>('idle');
  // What was answered (not skipped), for the summary at the end.
  const [answered, setAnswered] = useState<Partial<Record<Step, boolean>>>({});
  const promising = answered.week === true;
  const steps = useMemo<Step[]>(
    () => ['hello', 'country', 'place', 'goal', 'level', 'week', 'focus', ...(withLocation ? (['location'] as const) : []), ...(promising ? (['promise'] as const) : []), 'build', 'workout', ...(offerPro ? (['pro'] as const) : [])],
    [withLocation, promising, offerPro],
  );
  const [promised, setPromised] = useState(false);
  const [today] = useState(() => new Date());
  const stage = useRef<StageHandle>(null);
  const step = steps[Math.min(at, steps.length - 1)]!;
  const asks = steps.filter((each) => ASKS.includes(each));
  const questions = asks.length;
  const question = asks.indexOf(step);
  const asking = question >= 0;
  // In a browser, each question's heading takes focus as it comes (and the first, as the tour hands over):
  // focus went to the page itself as Continue, until it's answered, can't be pressed, so a screen reader
  // heard nothing of the new question. From there Tab goes on into its answers.
  // It's hidden until its entrance starts, and a hidden element can't take focus: tried again until it can
  // (once was too soon, and focus stayed on the page). Never taken from something in the question they've
  // moved to meanwhile.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const attempt = () => {
      const heading = document.querySelector<HTMLElement>('[data-setup-step] [role="heading"]');
      if (heading) {
        heading.tabIndex = -1;
        heading.setAttribute('data-quiet-focus', '');
        const from = document.activeElement;
        if (from === heading || from?.closest('[data-setup-step]')) return;
        heading.focus({ preventScroll: true });
        if (document.activeElement === heading) return;
      }
      tries += 1;
      if (tries < 30) timer = setTimeout(attempt, 50);
    };
    const frame = requestAnimationFrame(attempt);
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, [step]);

  const go = (delta: number) => {
    haptic.select();
    setForward(delta > 0);
    setAt((current) => Math.min(steps.length - 1, Math.max(0, current + delta)));
  };
  const keep = () => {
    if (step === 'country' && country) chooseCountry(country);
    if (step === 'goal' && goal) setPref('goal', goal);
    if (step === 'week' && days) setPref('weeklyGoal', days);
    setAnswered((current) => ({ ...current, [step]: true }));
    go(1);
  };
  const begin = () => {
    playSound('record');
    onBegin();
    setForward(true);
    setAt(1);
  };
  const promise = () => {
    if (!days) return;
    playSound('record');
    setPromised(true);
    promiseStore.set({ days, at: today.toISOString(), accountId: account.account?.id ?? null });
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

  // What the workout is built from: the answers given; a question skipped is as if unasked.
  const answers: SetupAnswers = {
    goal: answered.goal ? goal : null,
    level: answered.level ? level : null,
    place: answered.place ? place : null,
    kit: answered.place && place === 'home' ? kit : [],
    minutes: answered.week ? minutes : null,
    focus: answered.focus ? focus : null,
    days: answered.week ? days : null,
  };
  const answersNow = useRef(answers);
  answersNow.current = answers;

  // Whether GymPal can build this account's first workout: asked while the questions are answered.
  const [gymPalReady, setGymPalReady] = useState(false);
  useEffect(() => {
    if (LIMITED || !account.token || apiBase() === null) return;
    let live = true;
    api
      .gymPal()
      .then((status) => live && setGymPalReady(Boolean(status.on) && status.starter !== false))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [account.token]);

  // Building: GymPal's, when it can; GymGO's own when it can't, or takes too long for you.
  const [built, setBuilt] = useState<FirstWorkoutPlan | null>(null);
  const [byGymPal, setByGymPal] = useState(false);
  const [slow, setSlow] = useState(false);
  const stopWaiting = useRef<AbortController | null>(null);
  useEffect(() => {
    if (step !== 'build') return;
    let live = true;
    const began = Date.now();
    const now = answersNow.current;
    const viaGymPal = gymPalReady;
    setByGymPal(viaGymPal);
    setSlow(false);
    const waited = setTimeout(() => live && setSlow(true), WAIT_BEFORE_SKIP);
    void (async () => {
      let plan: FirstWorkoutPlan | null = null;
      if (viaGymPal) {
        const controller = new AbortController();
        stopWaiting.current = controller;
        try {
          const { workout } = await api.gymPalStarter({ answers: starterAnswers(now), exercises: starterCatalogue(now) }, controller.signal);
          if (workout.items.length > 0) plan = { ...workout, by: 'gympal' };
        } catch {
          // GymGO's own, below.
        }
        stopWaiting.current = null;
      }
      plan ??= buildLocally(now, began % 100_000);
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, (calm ? 300 : BUILD_AT_LEAST) - (Date.now() - began))));
      if (!live) return;
      clearTimeout(waited);
      setBuilt(plan);
      setForward(true);
      setAt((current) => current + 1);
    })();
    return () => {
      live = false;
      clearTimeout(waited);
      stopWaiting.current?.abort();
    };
    // Built once, as the step comes; what it's built from is read then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Away: the workout started, or kept for Home; then Pro's screen, the workout, or wherever you were going.
  const [choice, setChoice] = useState<'start' | 'later' | null>(null);
  const hasWorkout = built !== null && built.items.length > 0;
  const finish = (picked: 'start' | 'later' | null, toPro: boolean) => {
    if (built && hasWorkout && picked === 'start') {
      startSession({ name: built.name, workoutId: null, gymId: null, gymName: null, unit: unitFor(prefs.country ?? country), items: built.items });
    } else if (built && hasWorkout && picked === 'later') {
      firstWorkoutStore.set({ ...built, accountId: account.account?.id ?? null, madeAt: new Date().toISOString() });
    }
    onDone(toPro ? '/pro' : picked === 'start' ? '/train' : null);
  };
  const choose = (picked: 'start' | 'later' | null) => {
    setChoice(picked);
    if (steps.includes('pro')) go(1);
    else finish(picked, false);
  };

  // Pro's price as the Pro screen shows it: A$ in Australia and New Zealand, US$ elsewhere.
  const home = prefs.country ?? country;
  const currency: BillingCurrency = home === 'AU' || home === 'NZ' ? 'aud' : 'usd';
  const monthly = proPrice('month', currency, billing.prices);
  const trial = billing.trial;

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
  const unit = unitFor(prefs.country ?? country);

  // What's in the middle of the page: this answer so far. The body and the radar draw their own.
  const scene = useMemo<SetupScene>(() => {
    if (step === 'hello') return { kind: 'coin', promise: null };
    if (step === 'country') return { kind: 'globe', country };
    if (step === 'place') return place === 'home' ? { kind: 'kit', dumbbells: kit.includes('dumbbells') || kit.length === 0 } : { kind: 'bar', plates: GOAL_REPS.muscle.plates[unit], reps: null };
    if (step === 'goal') return goal ? { kind: 'bar', plates: GOAL_REPS[goal].plates[unit], reps: GOAL_REPS[goal] } : { kind: 'bar', plates: LEVEL_PLATES.some[unit], reps: null };
    if (step === 'level') return { kind: 'bar', plates: level ? LEVEL_PLATES[level][unit] : [], reps: null };
    if (step === 'week' || step === 'focus' || step === 'location') return { kind: 'week', days: picked, minutes };
    return { kind: 'coin', promise: { days: days ?? 0, struck: promised, on: fullDay(today).toUpperCase() } };
  }, [step, country, place, kit, goal, level, unit, picked, minutes, days, promised, today]);
  const staged = step === 'hello' || (asking && step !== 'focus' && step !== 'location') || step === 'promise' || (step === 'build' && promised);
  const stageHeight = Math.round(step === 'hello' ? Math.min(height * 0.46, 420) : step === 'promise' ? Math.min(height * 0.42, 380) : Math.max(150, Math.min(height * 0.3, 280)));

  const enter = (forward ? FadeInRight : FadeInLeft).duration(320).easing(ARRIVE_CURVE).reduceMotion(ReduceMotion.System);

  // What was answered, as chips: on the way to the workout, and in the summary when there's none.
  const chips = [
    answered.country && country && countryByCode(country) ? <Chip key="country" lead={<Flag code={country} size={16} />} label={countryByCode(country)!.name} /> : null,
    answers.place ? <Chip key="place" icon={answers.place === 'home' ? 'home' : 'gym'} label={answers.place === 'home' ? 'At home' : 'At a gym'} /> : null,
    answers.goal ? <Chip key="goal" icon={GOAL_ABOUT[answers.goal].icon} label={GOAL_ABOUT[answers.goal].title} /> : null,
    answers.level ? <Chip key="level" icon="chart" label={LEVEL_ABOUT.find((item) => item.id === answers.level)!.title} /> : null,
    answers.days ? <Chip key="days" icon="calendar" label={`${answers.days} ${answers.days === 1 ? 'day' : 'days'} a week`} /> : null,
    answers.minutes ? <Chip key="minutes" icon="timer" label={`${answers.minutes} min`} /> : null,
    answers.focus ? <Chip key="focus" icon="body" label={FOCUS_NAME[answers.focus]} /> : null,
    answered.location ? <Chip key="where" icon="locate" label="Gyms near you" /> : null,
  ].filter((chip) => chip !== null);
  const poppingChips = (from: number) => (
    <View style={styles.summary}>
      {chips.map((chip, index) => (
        // One after another.
        <Animated.View key={chip!.key} entering={chipPop(from + index * 110)}>
          {chip}
        </Animated.View>
      ))}
    </View>
  );

  return (
    <View style={styles.wrap}>
      <View style={[styles.head, step === 'hello' && styles.gone]} aria-hidden={step === 'hello'}>
        {question > 0 || step === 'promise' ? (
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
          accessibilityValue={{ min: 0, max: questions, now: asking ? question + 1 : questions, text: asking ? `Question ${question + 1} of ${questions}` : 'All questions done' }}
          aria-valuemin={0}
          aria-valuemax={questions}
          aria-valuenow={asking ? question + 1 : questions}
          aria-valuetext={asking ? `Question ${question + 1} of ${questions}` : 'All questions done'}
        >
          {Array.from({ length: questions }, (_, index) => (
            <StepBar key={index} on={!asking || index <= question} />
          ))}
        </View>
        {asking ? (
          <Pressable onPress={() => go(1)} accessibilityRole="button" accessibilityLabel="Skip this question" hitSlop={10} style={styles.headButton}>
            <Txt variant="body" color={color.brand} style={face('semibold')}>
              Skip
            </Txt>
          </Pressable>
        ) : (
          <View style={styles.headButton} />
        )}
      </View>

      <View style={[styles.stage, !staged && styles.unstaged]}>
        <SetupStage ref={stage} scene={scene} height={stageHeight} unit={unit} onDay={(day) => setPicked((current) => current.map((value, at) => (at === day ? !value : value)))} />
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={[styles.body, staged && styles.bodyStaged]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        // The workout has nothing in it to press: in a browser, the keyboard scrolls the list itself.
        {...(Platform.OS === 'web' && step === 'workout' ? ({ tabIndex: 0, role: 'region', 'aria-label': 'Your first workout' } as object) : null)}
      >
        <Animated.View key={step} entering={enter} style={styles.step} {...({ dataSet: { setupStep: '' } } as object)}>
          {step === 'hello' && (
            <View style={styles.heading}>
              <Txt variant="largeTitle" color="#FFFFFF" accessibilityRole="header" level={2} style={[styles.center, styles.hello]}>
                Welcome to GymGO
              </Txt>
              <Txt variant="title2" color="rgba(255, 255, 255, 0.82)" style={[styles.center, face('medium')]}>
                Find a gym. Train. Collect it.
              </Txt>
            </View>
          )}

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

          {step === 'place' && (
            <>
              <Heading title="Gym or home?" line="Your first workout uses the kit you have." />
              <View style={styles.list} role="radiogroup" accessibilityLabel="Where you train">
                {PLACE_ABOUT.map((item) => (
                  <Choice
                    key={item.id}
                    big
                    selected={place === item.id}
                    onPress={() => setPlace(item.id)}
                    label={item.title}
                    note={item.line}
                    lead={
                      <View style={[styles.iconTile, place === item.id && styles.iconTileOn]}>
                        <Icon name={item.icon} size={26} color={place === item.id ? color.onBrand : color.brand} />
                      </View>
                    }
                  />
                ))}
              </View>
              {place === 'home' && (
                <Animated.View entering={FadeIn.duration(260).reduceMotion(ReduceMotion.System)} style={styles.kitBlock}>
                  <Txt variant="headline" accessibilityRole="header" level={3}>
                    What do you have?
                  </Txt>
                  <View style={styles.kitRow} role="group" accessibilityLabel="Your kit at home">
                    {HOME_KIT.map((item) => (
                      <KitChip
                        key={item}
                        label={KIT_LABEL[item]}
                        on={kit.includes(item)}
                        onPress={() => setKit((current) => (current.includes(item) ? current.filter((other) => other !== item) : [...current, item]))}
                      />
                    ))}
                  </View>
                  <Txt variant="footnote" color={auroraInk()}>
                    Body-weight moves are always in.
                  </Txt>
                </Animated.View>
              )}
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

          {step === 'level' && (
            <>
              <Heading title="How long have you trained?" line="Your first workout starts at the right level." />
              <View style={styles.list} role="radiogroup" accessibilityLabel="How long you’ve trained">
                {LEVEL_ABOUT.map((item) => (
                  <Choice
                    key={item.id}
                    big
                    selected={level === item.id}
                    onPress={() => setLevel(item.id)}
                    label={item.title}
                    note={item.line}
                    lead={<LevelBars key={level === item.id ? 'lit' : 'still'} level={item.bars} lit={level === item.id} />}
                  />
                ))}
              </View>
            </>
          )}

          {step === 'week' && (
            <>
              <Heading title="Your week" line={days ? `${days} ${days === 1 ? 'day' : 'days'}${minutes ? `, ${minutes} minutes each` : ''}. ${daysLine(days)}` : 'Tap the days you usually train.'} />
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
              <Txt variant="headline" accessibilityRole="header" level={3} style={[styles.center, styles.minutesHead]}>
                Minutes a session
              </Txt>
              <View style={styles.pills} role="radiogroup" accessibilityLabel="Minutes a session">
                {MINUTES.map((each) => (
                  <Pill key={each} label={String(each)} spoken={`${each} minutes`} selected={minutes === each} onPress={() => setMinutes(each)} />
                ))}
              </View>
              {minutes && (
                <Txt variant="footnote" color={auroraInk()} style={styles.center}>
                  {`Room for about ${lengthFor(minutes)} exercises.`}
                </Txt>
              )}
            </>
          )}

          {step === 'focus' && (
            <>
              <Heading large title="What should it work?" line="For your first workout. Pick any muscles later." />
              {/* The body, lit where the workout will work it. */}
              <Animated.View key={focus ?? 'none'} entering={FadeIn.duration(240).reduceMotion(ReduceMotion.System)} style={styles.figures}>
                <MuscleFigures primary={focus ? FOCUS_MUSCLES[focus] : []} secondary={[]} width={64} />
              </Animated.View>
              <View style={styles.list} role="radiogroup" accessibilityLabel="What it works">
                {FOCUS_ABOUT.map((item) => (
                  <Choice key={item.id} selected={focus === item.id} onPress={() => setFocus(item.id)} label={FOCUS_NAME[item.id]} note={item.line} />
                ))}
              </View>
            </>
          )}

          {step === 'location' && (
            <>
              <Radar found={where === 'on'} />
              <Heading
                large
                title="Find gyms near you"
                line={`See the closest gyms first and check in when you arrive. Your exact location stays on your ${Platform.OS === 'web' ? 'device' : 'phone'} and is never saved or sent to GymGO.`}
              />
              {where === 'denied' && <Note tone="maybe" text="Location is off for GymGO. Turn it on in Settings, or search by place." />}
              {where === 'unavailable' && <Note tone="maybe" text="Couldn’t get your location. You can try again later." />}
              {where === 'on' && <Note tone="good" text="Location on. Nearby gyms show first." />}
            </>
          )}

          {step === 'promise' && (
            <View aria-live="polite">
              {promised ? (
                <Heading large title="It’s a promise" line="Your first medal, with today’s date on its back. It’s in Your medals." />
              ) : (
                <Heading large title="Make it a promise" line={`${days} ${days === 1 ? 'day' : 'days'} a week. Hold to strike it into your first medal.`} />
              )}
            </View>
          )}

          {step === 'build' && (
            <>
              {!promised && <BuildingFigures focus={answers.focus} />}
              <View style={styles.heading}>
                <Txt variant="largeTitle" accessibilityRole="header" level={2} style={styles.center} {...shimmer(!calm)}>
                  Building your workout
                </Txt>
                <Txt variant="body" color={auroraInk()} style={styles.center}>
                  {byGymPal ? 'GymPal, GymGO’s AI, is building it from your answers.' : 'Putting it together from your answers.'}
                </Txt>
              </View>
              {poppingChips(300)}
            </>
          )}

          {step === 'workout' &&
            (built && hasWorkout ? (
              <>
                <DoneMark small />
                <Heading large title="Your first workout" line={built.by === 'gympal' ? 'Built by GymPal, GymGO’s AI, from your answers.' : 'Built from your answers.'} />
                <FirstWorkoutCard plan={built} />
              </>
            ) : (
              <>
                <DoneMark />
                <Heading large title="You’re all set" line="You can change these any time." />
                {poppingChips(420)}
              </>
            ))}

          {step === 'pro' && (
            <>
              <ProCrown />
              <Heading
                large
                title={trial ? `Try Pro free for ${trial.days} days` : 'Get more with GymGO Pro'}
                line={
                  monthly
                    ? `${trial ? 'Then ' : ''}${formatPlanPrice(monthly.amountMinor, currency)} a month. Cancel anytime.`
                    : trial
                      ? `Free for ${trial.days} days, then monthly. Cancel anytime.`
                      : 'Monthly or yearly. Cancel anytime.'
                }
              />
              <ProRows />
            </>
          )}
        </Animated.View>
      </ScrollView>

      <View style={styles.actions}>
        {step === 'hello' ? (
          <HoldButton key="hello" night label="Hold to begin" onProgress={(share) => stage.current?.charge(share)} onDone={begin} />
        ) : step === 'promise' ? (
          promised ? (
            <PrimaryButton label="Continue" onPress={() => go(1)} />
          ) : (
            <>
              <HoldButton key="promise" label="Hold to promise" icon="trophy" onDone={promise} />
              <PrimaryButton label="Not now" tone="quiet" onPress={() => go(1)} />
            </>
          )
        ) : step === 'location' ? (
          where === 'on' ? null : (
            <>
              <PrimaryButton label={where === 'asking' ? 'Asking…' : 'Use my location'} icon="locate" busy={where === 'asking'} onPress={() => void askWhere()} />
              <PrimaryButton label="Not now" tone="quiet" onPress={() => go(1)} />
            </>
          )
        ) : step === 'build' ? (
          // GymPal taking its time: GymGO's own, now (and GymPal's one isn't used up).
          byGymPal && slow ? <PrimaryButton label="Skip the wait" tone="quiet" onPress={() => stopWaiting.current?.abort()} /> : null
        ) : step === 'workout' ? (
          hasWorkout ? (
            <>
              <PrimaryButton label="Start workout" icon="play" onPress={() => choose('start')} />
              <PrimaryButton label="Start later" tone="quiet" onPress={() => choose('later')} />
            </>
          ) : (
            <PrimaryButton label={steps.includes('pro') ? 'Continue' : 'Get started'} icon={steps.includes('pro') ? undefined : 'check'} onPress={() => choose(null)} />
          )
        ) : step === 'pro' ? (
          <>
            <PrimaryButton label={trial ? 'Try Pro free' : 'See Pro'} icon="crown" onPress={() => finish(choice, true)} />
            <PrimaryButton label="Not now" tone="quiet" onPress={() => finish(choice, false)} />
          </>
        ) : (
          <PrimaryButton
            label="Continue"
            disabled={
              (step === 'country' && !country) ||
              (step === 'place' && !place) ||
              (step === 'goal' && !goal) ||
              (step === 'level' && !level) ||
              (step === 'week' && (!days || !minutes)) ||
              (step === 'focus' && !focus)
            }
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
/** `small` above the first workout, so it and its list fit a phone. */
function DoneMark({ small = false }: { small?: boolean }) {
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
    <Animated.View ref={mark} entering={ZoomIn.springify().damping(13).reduceMotion(ReduceMotion.System)} style={[styles.doneMark, small && styles.doneMarkSmall]}>
      <Svg width={small ? 32 : 44} height={small ? 32 : 44} viewBox="0 0 24 24">
        <AnimatedPath d="M5 12.5l4.5 4.5L19 7.5" stroke={color.onBrand} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={TICK} animatedProps={tick} />
      </Svg>
    </Animated.View>
  );
}

/** `large` where nothing stands over it: under the stage it's a size down, so a question's answers fit a phone. */
function Heading({ title, line, large = false }: { title: string; line: string; large?: boolean }) {
  return (
    <View style={[styles.heading, !large && styles.headingTight]}>
      <Txt variant={large ? 'largeTitle' : 'title'} accessibilityRole="header" level={2} style={styles.center}>
        {title}
      </Txt>
      <Txt variant={large ? 'body' : 'subhead'} color={auroraInk()} style={styles.center}>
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
    bodyStaged: { justifyContent: 'flex-start', paddingTop: space[2], paddingBottom: space[3] },
    step: { gap: space[3], width: '100%', maxWidth: 520, alignSelf: 'center' },
    heading: { gap: space[2], marginBottom: space[2] },
    headingTight: { gap: 4, marginBottom: 0 },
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
    choiceBig: { minHeight: 68 },
    choiceOn: { borderColor: color.brand, backgroundColor: color.brandWash },
    radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: color.separator, alignItems: 'center', justifyContent: 'center' },
    radioOn: { backgroundColor: color.brand, borderColor: color.brand },

    search: { flexDirection: 'row', alignItems: 'center', gap: space[2], height: 46, paddingHorizontal: space[3], borderRadius: radius.md, backgroundColor: color.fill },
    searchInput: { flex: 1, minWidth: 0, height: '100%', fontSize: 16, color: color.label, ...NO_WEB_OUTLINE, ...face('regular') },
    gone: { opacity: 0, pointerEvents: 'none' },
    stage: { width: '100%', maxWidth: 640, alignSelf: 'center' },
    // Kept, out of sight: one canvas for the whole of it.
    unstaged: { display: 'none' },
    hello: { fontSize: 44, lineHeight: 48 },
    minutesHead: { marginTop: space[2] },
    weekPick: { flexDirection: 'row', justifyContent: 'center', gap: space[2] },
    dayPick: { alignItems: 'center', justifyContent: 'center', backgroundColor: color.plate, borderWidth: 1.5, borderColor: color.separator, ...dropShadow(0.05, 6, 2, 1) },
    dayPickOn: { backgroundColor: color.brandFill, borderColor: color.brandFill },
    radar: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
    radarDisc: { position: 'absolute', backgroundColor: color.brandWash },
    radarRing: { position: 'absolute', borderWidth: 1.5, borderColor: color.brandBorder },
    radarPulse: { borderColor: color.brand },
    you: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: color.card, ...dropShadow(0.18, 8, 2, 3) },
    youDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: color.brand },
    pin: { position: 'absolute', width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brand, borderWidth: 2, borderColor: color.card, ...dropShadow(0.2, 6, 2, 3) },
    doneMark: { alignSelf: 'center', width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: color.good, ...dropShadow(0.16, 16, 6, 4) },
    doneMarkSmall: { width: 60, height: 60, borderRadius: 30 },
    note: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], padding: space[3], borderRadius: radius.md },
    summary: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space[2] },
    iconTile: { width: 52, height: 52, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandWash },
    iconTileOn: { backgroundColor: color.brand },
    kitBlock: { gap: space[3], paddingTop: space[2] },
    kitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
    figures: { alignSelf: 'center' },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.plate, ...dropShadow(0.06, 8, 2, 2) },
    actions: { gap: space[2], paddingHorizontal: space[4], paddingTop: space[2], width: '100%', maxWidth: 480, alignSelf: 'center' },
  }),
);
