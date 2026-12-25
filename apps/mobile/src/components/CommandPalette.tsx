/**
 * The command palette: one field that goes anywhere. ⌘K (Ctrl+K on Windows)
 * in a browser, or Search at the top of the sidebar, opens it over any page.
 * It finds pages and settings (a switch flips there and then), exercises by
 * any of their names, your saved workouts, gyms, suburbs and cities; answers
 * quick sums ("225 lb", "1rm 100x5", "plates 140": lib/commandAnswers.ts);
 * and, during a workout, logs a set typed the way Quick log takes it.
 *
 * All from the keyboard: the arrows move, Enter chooses, Escape closes.
 * Focus never leaves the field, and a screen reader is told which row the
 * arrows are on. Nothing typed leaves the device, unless you choose to ask
 * GymPal.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, usePathname } from 'expo-router';
import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { emptyWorkoutName } from '@/lib/again';
import { startSession, updateSession, useActiveSession } from '@/lib/activeSession';
import { api, type SavedWorkout } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { askLog } from '@/lib/askLog';
import { answer } from '@/lib/commandAnswers';
import { find, inOrder, remember, type Hit } from '@/lib/commandIndex';
import { useDialogName } from '@/lib/dialogName';
import { kitShort } from '@/lib/exerciseLibrary';
import { otherNames } from '@/lib/exerciseNames';
import { openGymPal } from '@/lib/gymPalBus';
import { haptic } from '@/lib/haptics';
import { inDialog } from '@/lib/inDialog';
import { LIMITED } from '@/lib/limited';
import { paletteFirst, setPalette, usePaletteOpen } from '@/lib/paletteBus';
import { placeContext } from '@/lib/places';
import { atPlace, atWorldCity, moveTo } from '@/lib/query';
import { SHORT, quickLog } from '@/lib/quickLog';
import { SETTINGS, searchSettings, type SettingEntry, type SettingSwitch } from '@/lib/settingsSearch';
import { matchedParts, suggest, suggestionKey, title as suggestionTitle } from '@/lib/suggest';
import { restAfter } from '@/lib/supersets';
import { color, currentTheme, face, radius, shadow, space, themed } from '@/lib/theme';
import { setThemeChoice } from '@/lib/themePrefs';
import { barFor, unitFor } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';
import { EXERCISES, muscleLabel, exerciseName, ownExercises, type Exercise } from '@/lib/workout';
import { Backdrop } from './Backdrop';
import { ExerciseTile } from './ExerciseGlyph';
import { Icon, type IconName } from './Icon';
import { TILE } from './ios';
import { ARRIVE_CURVE, Pressable } from './motion';
import { useThemeVersion } from './Redrawn';
import { Input, Txt, useAnnouncer } from './ui';

interface Command {
  id: string;
  title: string;
  detail?: string;
  /** Other words it's found by. */
  words?: readonly string[];
  icon: IconName;
  tile?: keyof typeof TILE;
  exerciseId?: string;
  /** On the right: a switch's state, or how it's done from the keyboard elsewhere. */
  value?: string;
  run: () => void;
  /** Stays open after: a switch, flipped where it is. */
  stays?: boolean;
  /** Not kept under Recent: an answer or a logged set. */
  passing?: boolean;
}
interface Group {
  key: string;
  title: string;
  hits: Array<Hit<Command>>;
}

const RECENT_KEY = 'gymgo.palette.v1';
/** Offered before anything's typed or remembered. */
const FIRST = ['do:workout', 'do:near', 'set:my-workouts', 'set:progress', 'set:exercises', 'do:theme'];
const ON_MAC = Platform.OS === 'web' && typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
/** How the shortcut is written on this computer. */
export const PALETTE_KEYS = ON_MAC ? '⌘K' : 'Ctrl K';

const PANEL_IN = ZoomIn.withInitialValues({ transform: [{ scale: 0.97 }] })
  .duration(160)
  .easing(ARRIVE_CURVE)
  .reduceMotion(ReduceMotion.System);
const DIM_IN = FadeIn.duration(140).reduceMotion(ReduceMotion.System);

/** Listens for the shortcut, and draws the palette while it's open. */
export function CommandPalette() {
  const open = usePaletteOpen();
  const pathname = usePathname();
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      // Another dialog is open (GymPal, a menu): it keeps the keyboard until it's closed.
      if (!open && inDialog(document.activeElement)) return;
      event.preventDefault();
      setPalette(!open);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  // A page opened any other way (the browser's back) closes it.
  useEffect(() => setPalette(false), [pathname]);
  if (!open) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => setPalette(false)} statusBarTranslucent>
      <Palette />
    </Modal>
  );
}

/** A page as a command. */
const page = (id: string, title: string, icon: IconName, href: string, detail: string, words: string[] = [], tile: keyof typeof TILE = 'indigo'): Command => ({
  id,
  title,
  icon,
  tile,
  detail,
  words,
  run: () => (href === '/' || href === '/explore' || href === '/profile' || href === '/saved' ? router.navigate(href as never) : router.push(href as never)),
});

/** Pages Profile's own search doesn't list. */
const PAGES: Command[] = [
  page('go:home', 'Home', 'home', '/', 'Page', ['start']),
  page('go:explore', 'Explore', 'map', '/explore', 'Page', ['map', 'gyms', 'search'], 'green'),
  page('go:profile', 'Profile', 'person', '/profile', 'Page', ['settings', 'me']),
];
const TRAINING_PAGES: Command[] = [
  page('go:templates', 'Workout templates', 'list', '/templates', 'Training', ['programme', 'split', 'push pull legs', 'full body'], 'teal'),
  page('go:month', 'Monthly report', 'chart', '/month', 'Training', ['this month', 'stats'], 'blue'),
  page('go:recap', 'Your week', 'share', '/recap', 'Training', ['weekly recap', 'share'], 'pink'),
  page('go:year', 'Year in review', 'calendar', '/year-review', 'Training', ['wrapped', 'yearly', 'recap'], 'red'),
  page('go:machines', 'Find a machine', 'locate', '/machines', 'Gyms', ['equipment', 'kit', 'nearby'], 'green'),
];

const allNames = new Map<string, readonly string[]>();
/** An exercise's name, then its other names. */
function exerciseNames(exercise: Exercise): readonly string[] {
  let names = allNames.get(exercise.id);
  if (!names || names[0] !== exercise.name) {
    names = [exercise.name, ...otherNames(exercise.id), ...Object.keys(SHORT).filter((short) => SHORT[short] === exercise.id)];
    allNames.set(exercise.id, names);
  }
  return names;
}

const exerciseAbout = (exercise: Exercise): readonly string[] => [...exercise.primary.map(muscleLabel), kitShort(exercise)];

/** Your saved workouts, kept between openings so they're there at once the next time. */
let keptWorkouts: { token: string; list: SavedWorkout[] } | null = null;

function Palette() {
  useThemeVersion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { account, billing, prefs, setPref, data, filters, openPro, requestExplore } = useApp();
  const session = useActiveSession();
  const { sessions } = useTrainingLog(LIMITED ? null : account.token);
  const dialog = useDialogName('Search GymGO');
  const { say, region } = useAnnouncer();
  const [query, setQuery] = useState(paletteFirst);
  const typed = useDeferredValue(query.trim());
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [workouts, setWorkouts] = useState<SavedWorkout[]>(keptWorkouts && keptWorkouts.token === account.token ? keptWorkouts.list : []);
  const input = useRef<TextInputInstance | null>(null);
  const scroller = useRef<ScrollViewInstance | null>(null);
  const keyedAt = useRef(0);
  const signedIn = Boolean(account.account);
  const unit = session?.unit ?? unitFor(prefs.country);
  const close = () => setPalette(false);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_KEY)
      .then((raw) => {
        const list: unknown = raw ? JSON.parse(raw) : [];
        if (Array.isArray(list)) setRecent(list.filter((id): id is string => typeof id === 'string').slice(0, 6));
      })
      .catch(() => undefined);
    const token = account.token;
    if (!token || LIMITED) return;
    api
      .workouts(token)
      .then(({ workouts: list }) => {
        keptWorkouts = { token, list };
        setWorkouts(list);
      })
      // Without them the rest still works.
      .catch(() => undefined);
  }, [account.token]);

  // --- What there is ---------------------------------------------------------------

  const dark = currentTheme().scheme === 'dark';
  const actions: Command[] = [
    ...(!LIMITED && signedIn
      ? [
          session
            ? {
                id: 'do:workout',
                title: 'Go to your workout',
                detail: session.name,
                words: ['resume', 'continue', 'train'],
                icon: 'play' as const,
                tile: 'green' as const,
                run: () => router.push('/train'),
              }
            : {
                id: 'do:workout',
                title: 'Start an empty workout',
                detail: 'Add exercises as you go',
                words: ['begin', 'train', 'log', 'new workout'],
                icon: 'play' as const,
                tile: 'green' as const,
                run: () => {
                  startSession({ name: emptyWorkoutName(), workoutId: null, gymId: null, gymName: null, unit, items: [] });
                  router.push('/train');
                },
              },
          ...(session ? [page('do:focus', 'Focus mode', 'expand', '/focus', 'One set at a time', ['full screen'], 'orange')] : []),
          page('do:build', 'Build a workout', 'body', '/workout/any', 'Pick muscles, get a plan', ['generate', 'plan', 'muscles'], 'orange'),
          page('do:make', 'Make your own workout', 'plus', '/workout-edit', 'From scratch', ['new routine', 'create'], 'blue'),
          page('do:weigh', 'Log your weight', 'body', '/measurements', 'Body measurements', ['weigh in', 'scales', 'body weight'], 'teal'),
        ]
      : []),
    {
      id: 'do:near',
      title: 'Gyms near me',
      detail: 'Uses your location',
      words: ['nearby', 'closest', 'find a gym', 'locate'],
      icon: 'locate',
      tile: 'blue',
      run: () => {
        requestExplore({ locate: true });
        router.navigate('/explore');
      },
    },
    {
      id: 'do:theme',
      title: dark ? 'Switch to light' : 'Switch to dark',
      detail: 'Appearance',
      words: ['dark mode', 'light mode', 'theme', 'night'],
      icon: dark ? 'sunrise' : 'moon',
      tile: 'grey',
      stays: true,
      run: () => setThemeChoice({ appearance: dark ? 'light' : 'dark' }),
    },
  ];

  const context = { signedIn, full: !LIMITED, gymPalOn: prefs.gymPal };
  /** A page or setting from Profile's index. Null for one that only opens inside Profile. */
  const setting = (entry: SettingEntry): Command | null => {
    const go = entry.go;
    const base = { id: `set:${entry.id}`, title: entry.title, detail: entry.where, words: entry.words, icon: entry.icon, tile: entry.tile };
    if ('route' in go) return { ...base, run: () => router.push({ pathname: go.route, params: go.params } as never) };
    if ('toggle' in go) {
      if (go.toggle === 'google') return null;
      const key: Exclude<SettingSwitch, 'google'> = go.toggle;
      return {
        ...base,
        value: prefs[key] ? 'On' : 'Off',
        stays: true,
        run: () => {
          say(`${entry.title} ${prefs[key] ? 'off' : 'on'}`);
          setPref(key, !prefs[key]);
        },
      };
    }
    if (go.action === 'pro') return { ...base, run: () => openPro() };
    if (go.action === 'gymPal') return { ...base, run: () => openGymPal() };
    if (go.action === 'terms' || go.action === 'privacy' || go.action === 'refunds' || go.action === 'community') {
      const doc = go.action;
      return { ...base, run: () => router.push({ pathname: '/legal/[doc]', params: { doc } }) };
    }
    return null;
  };
  const exercise = (item: Exercise): Command => ({
    id: `ex:${item.id}`,
    title: item.name,
    detail: item.primary.map(muscleLabel).join(', ') || 'Conditioning',
    icon: 'workout',
    exerciseId: item.id,
    run: () => router.push({ pathname: '/progress/[exercise]', params: { exercise: item.id } }),
  });
  const workout = (item: SavedWorkout): Command => ({
    id: `wo:${item.id}`,
    title: item.name,
    detail: `${item.plan.items.length} ${item.plan.items.length === 1 ? 'exercise' : 'exercises'}`,
    icon: 'workout',
    tile: 'orange',
    run: () => router.push({ pathname: '/workouts/[id]', params: { id: item.id } }),
  });

  // --- What fits -------------------------------------------------------------------

  const pages = LIMITED || !signedIn ? PAGES : [...PAGES, ...TRAINING_PAGES];
  const exercises = useMemo(() => [...EXERCISES, ...ownExercises()], []);
  const gyms = useMemo(
    () => (typed.length < 2 ? [] : suggest(typed, { centre: filters.centre, home: prefs.country, records: data.records, limit: 5 }).filter((hit) => hit.kind !== 'town')),
    [typed, filters.centre, prefs.country, data.records],
  );
  const logged = session && /\d|same|again/i.test(typed) ? quickLog(typed, session.items, session.unit, { restDefault: prefs.restDefault }) : null;
  const said = useMemo(() => (typed && sessions.length > 0 ? askLog(typed, sessions, unit) : null), [typed, sessions, unit]);
  // Questions to try, about what you do most: choosing one asks it.
  const examples = useMemo((): Command[] => {
    const times = new Map<string, number>();
    for (const each of sessions) for (const logged of each.exercises) times.set(logged.exerciseId, (times.get(logged.exerciseId) ?? 0) + 1);
    const most = [...times].sort((a, b) => b[1] - a[1])[0]?.[0];
    const ask = most ? [`best ${exerciseName(most).toLowerCase()}`, 'workouts this month'] : [];
    return ask.map((text) => ({
      id: `ask:${text}`,
      title: text[0]!.toUpperCase() + text.slice(1),
      icon: 'chart' as const,
      tile: 'green' as const,
      passing: true,
      stays: true,
      run: () => setQuery(text),
    }));
  }, [sessions]);
  const sum = typed ? answer(typed, { unit, bar: barFor(unit, prefs.bar), plates: billing.isPro ? prefs.plates[unit] : undefined }) : null;

  const groups = ((): Group[] => {
    if (!typed) {
      const known = (id: string): Command | null => {
        const kind = id.slice(0, id.indexOf(':'));
        const rest = id.slice(id.indexOf(':') + 1);
        if (kind === 'do') return actions.find((each) => each.id === id) ?? null;
        if (kind === 'go') return pages.find((each) => each.id === id) ?? null;
        if (kind === 'set') {
          const entry = SETTINGS.find((each) => each.id === rest);
          return entry && !entry.needs?.some((need) => !context[need as keyof typeof context]) ? setting(entry) : null;
        }
        if (kind === 'ex') {
          const found = exercises.find((each) => each.id === rest);
          return found ? exercise(found) : null;
        }
        const saved = workouts.find((each) => each.id === rest);
        return kind === 'wo' && saved ? workout(saved) : null;
      };
      const list = (ids: readonly string[]) =>
        ids
          .map(known)
          .filter((each): each is Command => each !== null)
          .map((item) => ({ item, score: 0 }));
      const last = list(recent);
      return [
        { key: 'recent', title: 'Recent', hits: last },
        { key: 'examples', title: 'Ask your log', hits: examples.map((item) => ({ item, score: 0 })) },
        {
          key: 'first',
          title: last.length || examples.length ? 'Suggested' : '',
          hits: list(FIRST.filter((id) => !recent.includes(id))).slice(0, Math.max(3, 7 - last.length)),
        },
      ].filter((group) => group.hits.length > 0);
    }
    const search = (forgive: boolean): Group[] => {
      const names = (each: Command) => [each.title, ...(each.words ?? [])];
      const settings = (
        forgive
          ? find(
              typed,
              SETTINGS.filter((entry) => !entry.needs?.some((need) => !context[need as keyof typeof context])),
              (entry) => [entry.title, ...(entry.words ?? [])],
              4,
              true,
            )
          : searchSettings(typed, context, SETTINGS, 6).map((item, at) => ({
              item,
              score: find(typed, [item], (entry) => [entry.title, ...(entry.words ?? [])], 1)[0]?.score ?? 20 - at,
            }))
      ).flatMap(({ item, score }) => {
        const command = setting(item);
        return command ? [{ item: command, score }] : [];
      });
      return inOrder([
        { key: 'do', title: 'Do', hits: find(typed, actions, names, 3, forgive).map((hit) => ({ ...hit, score: hit.score + (forgive ? 0 : 15) })) },
        {
          key: 'workouts',
          title: 'My workouts',
          hits: find(typed, workouts, (each) => [each.name, each.folder ?? ''], 4, forgive).map((hit) => ({ ...hit, item: workout(hit.item) })),
        },
        { key: 'go', title: 'Go to', hits: [...find(typed, pages, names, 3, forgive), ...settings].sort((a, b) => b.score - a.score).slice(0, 5) },
        ...(LIMITED
          ? []
          : [
              {
                key: 'exercises',
                title: 'Exercises',
                hits: find(typed, exercises, exerciseNames, 5, forgive, exerciseAbout).map((hit) => ({ ...hit, item: exercise(hit.item) })),
              },
            ]),
        {
          key: 'gyms',
          title: 'Gyms and places',
          hits: forgive
            ? []
            : gyms.map((hit) => ({
                score: hit.match * 0.9,
                item: {
                  id: suggestionKey(hit),
                  title: suggestionTitle(hit),
                  detail:
                    hit.kind === 'gym'
                      ? [hit.record.location.address.suburb, 'Gym'].filter(Boolean).join(' · ')
                      : hit.kind === 'place'
                        ? placeContext(hit.place)
                        : 'City',
                  icon: hit.kind === 'gym' ? ('gym' as const) : ('pin' as const),
                  tile: hit.kind === 'gym' ? ('indigo' as const) : ('green' as const),
                  passing: true,
                  run: () => {
                    if (hit.kind === 'gym') return router.push({ pathname: '/gym/[id]', params: { id: hit.record.location.id } });
                    const where = hit.kind === 'place' ? atPlace(hit.place) : atWorldCity(hit.city);
                    requestExplore({ recentre: true, filters: (current) => moveTo(current, where) });
                    router.navigate('/explore');
                  },
                },
              })),
        },
      ]);
    };
    const quick: Array<Hit<Command>> = [];
    if (session && logged && !('problem' in logged)) {
      quick.push({
        score: 100,
        item: {
          id: 'quick:log',
          title: `Log ${logged.said}`,
          detail: session.name,
          icon: 'done',
          tile: 'green',
          passing: true,
          run: () => {
            const last = logged.logged.at(-1);
            updateSession((current) => {
              const seconds = last && prefs.autoRest ? restAfter(logged.items, last.index, last.at) : 0;
              return { ...current, items: logged.items, ...(seconds > 0 ? { restEndsAt: Date.now() + seconds * 1000, restTotal: seconds } : {}) };
            });
            haptic.success();
            // To see it where it went.
            router.navigate('/train');
          },
        },
      });
    }
    if (sum) {
      const go = sum.go;
      quick.push({
        score: 100,
        item: {
          id: 'quick:sum',
          title: sum.title,
          detail: sum.detail,
          icon: 'compare',
          tile: 'blue',
          passing: true,
          stays: !go,
          run: () => go && router.push({ pathname: go.route, params: go.params }),
        },
      });
    }
    if (said) {
      const go = said.go;
      quick.push({
        score: 100,
        item: {
          id: 'quick:said',
          title: said.title,
          detail: said.detail,
          icon: 'chart',
          tile: 'green',
          passing: true,
          run: () => router.push(('params' in go ? { pathname: go.route, params: go.params } : go.route) as never),
        },
      });
    }
    let found = search(false);
    if (found.length === 0 && quick.length === 0) found = search(true);
    const ask: Group[] =
      prefs.gymPal && signedIn && !LIMITED && typed.length > 2 && !sum && !said
        ? [
            {
              key: 'ask',
              title: '',
              hits: [
                {
                  score: 0,
                  item: { id: 'quick:ask', title: `Ask GymPal “${typed}”`, icon: 'sparkle', tile: 'indigo', passing: true, run: () => openGymPal({ question: typed }) },
                },
              ],
            },
          ]
        : [];
    return [...(quick.length ? [{ key: 'quick', title: '', hits: quick }] : []), ...found, ...ask];
  })();
  const rows = groups.flatMap((group) => group.hits.map((hit) => hit.item));
  const at = Math.min(active, Math.max(0, rows.length - 1));
  const chosen = rows[at];

  const choose = (command: Command | undefined) => {
    if (!command) return;
    haptic.select();
    if (!command.passing) {
      const next = remember(recent, command.id);
      setRecent(next);
      AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => undefined);
    }
    if (!command.stays) close();
    command.run();
  };

  // The arrows keep their row in sight.
  const tops = useRef(new Map<string, { y: number; height: number }>());
  const groupTops = useRef(new Map<string, number>());
  const seen = useRef({ y: 0, height: 0 });
  const move = (to: number) => {
    keyedAt.current = Date.now();
    setActive(to);
    const next = rows[to];
    const group = groups.find((each) => each.hits.some((hit) => hit.item === next));
    const place = next ? tops.current.get(next.id) : undefined;
    if (!next || !group || !place) return;
    const top = (groupTops.current.get(group.key) ?? 0) + place.y;
    if (to === 0) scroller.current?.scrollTo({ y: 0, animated: false });
    else if (top < seen.current.y) scroller.current?.scrollTo({ y: top - 8, animated: false });
    else if (top + place.height > seen.current.y + seen.current.height) scroller.current?.scrollTo({ y: top + place.height - seen.current.height + 8, animated: false });
  };
  const onKey = (event: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
    const key = event.nativeEvent.key;
    if (key === 'Escape') {
      event.preventDefault?.();
      close();
    } else if ((key === 'ArrowDown' || key === 'ArrowUp') && rows.length > 0) {
      event.preventDefault?.();
      move((at + (key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length);
    }
  };

  const wide = width >= 700;
  const optionId = (command: Command) => `palette-${command.id.replace(/[^a-z0-9]+/gi, '-')}`;
  return (
    <View ref={dialog} style={styles.fill}>
      <Animated.View entering={DIM_IN} style={[StyleSheet.absoluteFill, styles.dim]} />
      <Backdrop onPress={close} style={StyleSheet.absoluteFill} />
      <View style={[styles.place, { paddingTop: insets.top + (wide ? Math.max(24, height * 0.12) : 12) }]} pointerEvents="box-none">
        <Animated.View entering={PANEL_IN} style={[styles.panel, { maxHeight: wide ? Math.min(520, height * 0.7) : height - insets.top - insets.bottom - 24 }]}>
          <View style={styles.head}>
            <Icon name="search" size={18} color={color.labelSecondary} />
            <Input
              ref={input}
              autoFocus
              focusRing={false}
              value={query}
              onChangeText={(next) => {
                setQuery(next);
                setActive(0);
                scroller.current?.scrollTo({ y: 0, animated: false });
              }}
              onKeyPress={onKey as never}
              onSubmitEditing={() => choose(chosen)}
              submitBehavior="submit"
              blurOnSubmit={false}
              placeholder={session ? 'Search, or log a set' : 'Search GymGO'}
              placeholderTextColor={color.labelTertiary}
              accessibilityLabel={session ? 'Search GymGO, or log a set' : 'Search GymGO'}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="go"
              maxLength={160}
              style={styles.input}
              {...({
                role: 'combobox',
                'aria-expanded': rows.length > 0,
                'aria-controls': 'palette-results',
                'aria-activedescendant': chosen ? optionId(chosen) : undefined,
                'aria-autocomplete': 'list',
              } as object)}
            />
            <Pressable
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="Close search"
              hitSlop={8}
              style={({ pressed }) => [styles.esc, pressed && { opacity: 0.6 }]}
            >
              {wide ? (
                <Txt variant="caption" color={color.labelSecondary} style={face('medium')}>
                  esc
                </Txt>
              ) : (
                <Icon name="close" size={12} color={color.labelSecondary} />
              )}
            </Pressable>
          </View>
          <View style={styles.rule} />
          <ScrollView
            ref={scroller}
            keyboardShouldPersistTaps="handled"
            style={styles.scroll}
            contentContainerStyle={styles.list}
            scrollEventThrottle={16}
            onScroll={(event) => (seen.current.y = event.nativeEvent.contentOffset.y)}
            onLayout={(event) => (seen.current.height = event.nativeEvent.layout.height)}
            {...({ role: 'listbox', id: 'palette-results', 'aria-label': 'Results', tabIndex: -1 } as object)}
          >
            {groups.map((group) => (
              <View
                key={group.key}
                onLayout={(event) => groupTops.current.set(group.key, event.nativeEvent.layout.y)}
                {...({ role: 'group', 'aria-label': group.title || undefined } as object)}
              >
                {group.title ? (
                  <Txt variant="caption" color={color.labelSecondary} style={[styles.groupTitle, face('semibold')]} aria-hidden>
                    {group.title}
                  </Txt>
                ) : null}
                {group.hits.map(({ item }) => {
                  const on = item === chosen;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => choose(item)}
                      onHoverIn={() => {
                        // Not the rows sliding under a still pointer as the arrows scroll the list.
                        if (Date.now() - keyedAt.current > 250) setActive(rows.indexOf(item));
                      }}
                      onLayout={(event) => tops.current.set(item.id, event.nativeEvent.layout)}
                      accessibilityLabel={[item.title, item.detail, item.value].filter(Boolean).join(', ')}
                      style={[styles.row, on && styles.rowOn]}
                      {...({ role: 'option', id: optionId(item), 'aria-selected': on, tabIndex: -1 } as object)}
                    >
                      {item.exerciseId ? (
                        <ExerciseTile exerciseId={item.exerciseId} size={32} />
                      ) : (
                        <View style={[styles.tile, { backgroundColor: TILE[item.tile ?? 'grey'] }]}>
                          <Icon name={item.icon} size={16} color="#FFFFFF" />
                        </View>
                      )}
                      <View style={styles.words}>
                        <Txt variant="subhead" numberOfLines={1} style={styles.title}>
                          {typed && !item.passing
                            ? matchedParts(item.title, typed).map((part, index) => (
                                <Fragment key={index}>
                                  {part.hit ? (
                                    <Txt variant="subhead" style={face('bold')}>
                                      {part.text}
                                    </Txt>
                                  ) : (
                                    part.text
                                  )}
                                </Fragment>
                              ))
                            : item.title}
                        </Txt>
                        {item.detail ? (
                          <Txt variant="caption" color={color.labelSecondary} numberOfLines={item.passing ? 2 : 1}>
                            {item.detail}
                          </Txt>
                        ) : null}
                      </View>
                      {item.value ? (
                        <Txt variant="footnote" color={item.value === 'On' ? color.brand : color.labelSecondary} style={face('semibold')}>
                          {item.value}
                        </Txt>
                      ) : on && wide ? (
                        <Txt variant="footnote" color={color.labelTertiary}>
                          ↵
                        </Txt>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
            {rows.length === 0 && (
              <View style={styles.none}>
                <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
                  {`Nothing for “${typed}”. Try an exercise, a suburb or a setting.`}
                </Txt>
              </View>
            )}
          </ScrollView>
        </Animated.View>
      </View>
      {region}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    fill: { flex: 1 },
    dim: { backgroundColor: currentTheme().scheme === 'dark' ? 'rgba(0, 0, 0, 0.55)' : 'rgba(0, 0, 0, 0.28)' },
    place: { flex: 1, alignItems: 'center', paddingHorizontal: 12 },
    panel: {
      width: '100%',
      maxWidth: 620,
      borderRadius: radius.xl,
      borderCurve: 'continuous',
      overflow: 'hidden',
      backgroundColor: color.plateSolid,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: color.separator,
      ...shadow.float,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingLeft: space[4], paddingRight: space[3], height: 56 },
    input: { flex: 1, minWidth: 0, height: 56, fontSize: 18, paddingVertical: 0, color: color.label, borderWidth: 0, backgroundColor: 'transparent' },
    esc: { minWidth: 30, height: 26, paddingHorizontal: 7, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: color.separator },
    scroll: { flexShrink: 1 },
    list: { padding: space[2] },
    groupTitle: { paddingHorizontal: space[2], paddingTop: space[2], paddingBottom: space[1] },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      minHeight: 46,
      paddingHorizontal: space[2],
      paddingVertical: 6,
      borderRadius: radius.md,
      borderCurve: 'continuous',
    },
    rowOn: { backgroundColor: color.fill },
    tile: { width: 32, height: 32, borderRadius: Math.min(8, radius.md), borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
    words: { flex: 1, minWidth: 0 },
    title: { color: color.label },
    none: { paddingVertical: space[6], paddingHorizontal: space[4] },
    center: { textAlign: 'center' },
  }),
);
