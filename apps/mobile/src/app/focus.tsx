/**
 * Focus mode: the workout you're doing, one set at a time and big enough to
 * use with tired hands. The athlete doing the move, the weight and reps, one
 * button; then the rest, as a clock you can read from the rack. It's the
 * same workout as the list (app/train.tsx): what you log here is there, and
 * finishing is done there.
 */

import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { AgainstLast } from '@/components/AgainstLast';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { HeroMark } from '@/components/HeroMark';
import { Icon, type IconName } from '@/components/Icon';
import { FADE_IN, Pressable, Pressy } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { BigClock, MoveOnStage, Pieces, StayAwake, useClock } from '@/components/Stage';
import { Input, LiveLine, PrimaryButton, Txt, useAnnouncer } from '@/components/ui';
import { updateSession, useActiveSession, type ActiveSession } from '@/lib/activeSession';
import { useApp } from '@/lib/app-state';
import { focusSet, neighbour, setDone, undone, type FocusSet, type FocusValues } from '@/lib/focusSet';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import { programmeProgress, programmeTitle } from '@/lib/programmes';
import { RECORD_WORD } from '@/lib/records';
import { restIsOver, setRestLeft, timeLeft } from '@/lib/restOver';
import { playSound, usePrimeOnFirstTap } from '@/lib/sounds';
import { workoutTitle } from '@/lib/templates';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { bestSoFar, clockLabel, formatWeight, parseReps, parseWeight, personalRecords, tidyReps, tidyWeight, type TrainingSession, type WeightUnit } from '@/lib/training';
import { useProgramme } from '@/lib/programmeStore';
import { useTrainingLog } from '@/lib/useTraining';
import { isAssisted } from '@/lib/workout';

const COUNT_IN = 3000;

export default function FocusScreen() {
  useGlassRedraw();
  usePageTitle('Focus');
  usePrimeOnFirstTap();
  const router = useRouter();
  const { account, billing, prefs } = useApp();
  const session = useActiveSession();
  const log = useTrainingLog(account.token);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/train'));
  if (!session || session.items.length === 0)
    return (
      <PageScroll style={styles.page} contentContainerStyle={styles.content}>
        <ScreenOptions options={{ title: 'Focus' }} />
        <View style={styles.end}>
          <HeroMark icon="workout" />
          <Txt variant="title2" accessibilityRole="header" level={1} style={styles.centre}>
            No workout going
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
            Start one, then come back to do it a set at a time.
          </Txt>
          <PrimaryButton label="Start a workout" icon="play" onPress={() => router.replace('/train')} />
        </View>
      </PageScroll>
    );
  return <Going session={session} history={log.sessions} isPro={billing.isPro} autoRest={prefs.autoRest} countIn={prefs.countIn} keepAwake={prefs.keepAwake} workoutId={prefs.sameWorkoutPrevious ? session.workoutId : null} onBack={back} />;
}

function Going({ session, history, isPro, autoRest, countIn, keepAwake, workoutId, onBack }: { session: ActiveSession; history: TrainingSession[]; isPro: boolean; autoRest: boolean; countIn: boolean; keepAwake: boolean; workoutId: string | null; onBack: () => void }) {
  const { items, unit, restEndsAt } = session;
  const programme = useProgramme();
  const easier = useMemo(
    () => Boolean(programme && workoutTitle(session.name).plan === programmeTitle(programme.goal) && programmeProgress(programme, history, new Date()).easier),
    [programme, session.name, history],
  );
  /** An exercise you've gone to out of turn: until it's done. */
  const [chosen, setChosen] = useState<number | null>(null);
  const focus = useMemo(() => focusSet({ items, unit }, { history, workoutId, isPro, easier }, chosen), [items, unit, history, workoutId, isPro, easier, chosen]);
  /** The set just done, to take back, and the record it broke. */
  const [last, setLast] = useState<{ item: number; set: number; record: string | null } | null>(null);
  const records = useMemo(() => personalRecords(history), [history]);
  const { say, region } = useAnnouncer();

  const log = useCallback(
    (at: FocusSet, values: FocusValues) => {
      const after = setDone(session, at, values, { rest: autoRest, now: Date.now() });
      const best = bestSoFar(after.items[at.item]!.sets, unit, records.get(at.exerciseId), at.measure, isAssisted(at.exerciseId))[at.set];
      if (best) {
        haptic.success();
        playSound('record');
      } else haptic.tap();
      const record = best ? RECORD_WORD[best] : null;
      say(record ? `${at.name}, ${at.place} done. ${record}` : `${at.name}, ${at.place} done`);
      updateSession(() => after);
      setLast({ item: at.item, set: at.set, record });
      if (!after.items[at.item]!.sets.some((set) => !set.done)) setChosen(null);
    },
    [session, autoRest, unit, records, say],
  );
  const undo = () => {
    if (!last) return;
    haptic.select();
    updateSession((now) => undone(now, last.item, last.set));
    setChosen(last.item);
    setLast(null);
  };

  const done = items.reduce((sum, item) => sum + item.sets.filter((set) => set.done).length, 0);
  const all = items.reduce((sum, item) => sum + item.sets.length, 0);
  // Each new thing to do from its top: on a small phone the page was still down at the last one's button.
  const page = useRef<ScrollViewInstance | null>(null);
  const showing = !focus ? 'end' : restEndsAt !== null ? 'rest' : `${focus.item}-${focus.set}`;
  useEffect(() => page.current?.scrollTo({ y: 0, animated: false }), [showing]);
  const go = (to: number | null) => {
    if (to === null) return;
    haptic.select();
    setChosen(to);
  };
  return (
    <PageScroll ref={page} style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ScreenOptions options={{ title: 'Focus' }} />
      {keepAwake && <StayAwake tag="gymgo-focus" />}
      {region}
      <Pieces shares={items.map((item) => (item.sets.length ? item.sets.filter((set) => set.done).length / item.sets.length : 0))} at={focus?.item ?? null} spoken={`${done} of ${all} sets done`} />
      {!focus ? (
        <Animated.View entering={FADE_IN} style={styles.end}>
          <HeroMark icon="check" tint={color.good} size={72} />
          <Txt variant="title" accessibilityRole="header" level={1} style={styles.centre}>
            That’s every set
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
            Finish the workout to save it.
          </Txt>
          {last?.record && <Record word={last.record} />}
          <AgainstLast items={items} history={history} unit={unit} workoutId={workoutId} offer centred />
          <View style={styles.wide}>
            <PrimaryButton label="Go and finish it" icon="check" onPress={onBack} />
          </View>
          {last && <Quiet label="Undo the last set" onPress={undo} />}
        </Animated.View>
      ) : restEndsAt !== null ? (
        <Animated.View key="rest" entering={FADE_IN} style={styles.stage}>
          <Resting endsAt={restEndsAt} total={session.restTotal} />
          {last?.record && <Record word={last.record} />}
          <AgainstLast items={items} history={history} unit={unit} workoutId={workoutId} offer centred />
          <View style={styles.next}>
            <ExerciseTile exerciseId={focus.exerciseId} size={48} />
            <View style={styles.flex}>
              <Txt variant="caption" color={color.labelSecondary}>
                Up next
              </Txt>
              <Txt variant="headline" numberOfLines={2}>
                {focus.name}
              </Txt>
              <Txt variant="footnote" color={color.labelSecondary}>
                {`${focus.place} · ${standsFor(focus, unit)}`}
              </Txt>
            </View>
          </View>
          {last && <Quiet label="Undo the last set" onPress={undo} />}
        </Animated.View>
      ) : (
        <Animated.View key={`do-${focus.item}`} entering={FADE_IN} style={styles.stage}>
          <MoveOnStage exerciseId={focus.exerciseId} label={focus.group ?? ''} under={focus.measure === 'time' ? 545 : 520} />
          <View style={styles.title}>
            <Step icon="chevronBack" label="Exercise before" off={neighbour(items, focus.item, -1) === null} onPress={() => go(neighbour(items, focus.item, -1))} />
            <View style={styles.flex}>
              <Txt variant="title2" accessibilityRole="header" level={1} style={styles.centre} numberOfLines={2}>
                {focus.name}
              </Txt>
              <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
                {focus.last ? `${focus.place} · last time ${focus.last.replaceAll(' ', '\u00a0')}` : focus.place}
              </Txt>
            </View>
            <Step icon="chevron" label="Exercise after" off={neighbour(items, focus.item, 1) === null} onPress={() => go(neighbour(items, focus.item, 1))} />
          </View>
          {focus.measure === 'time' ? <Timed key={`${focus.item}-${focus.set}`} focus={focus} unit={unit} countIn={countIn} onDone={(values) => log(focus, values)} /> : <Counted key={`${focus.item}-${focus.set}`} focus={focus} unit={unit} onDone={(values) => log(focus, values)} />}
        </Animated.View>
      )}
    </PageScroll>
  );
}

/** "80 kg × 8", "12 reps", "45 s", "20 m". */
function standsFor({ measure, values, weighs }: FocusSet, unit: WeightUnit): string {
  const weight = values.weight ? `${weighs === 'Added weight' ? '+' : weighs === 'Help' ? '\u2212' : ''}${formatWeight(values.weight, unit)}` : null;
  const what = measure === 'time' ? clockLabel(values.seconds) : measure === 'distance' ? `${values.metres}\u00a0m` : weight ? String(values.reps) : `${values.reps} rep${values.reps === 1 ? '' : 's'}`;
  return weight ? `${weight}\u00a0×\u00a0${what}` : what;
}

function Record({ word }: { word: string }) {
  return (
    <View style={styles.record}>
      <Icon name="trophy" size={15} color={color.maybeInk} />
      <Txt variant="subhead" color={color.maybeInk} style={face('semibold')}>
        {word}
      </Txt>
    </View>
  );
}

function Resting({ endsAt, total }: { endsAt: number; total: number }) {
  const now = useClock(true);
  const left = timeLeft(endsAt, Math.max(now, Date.now()));
  const over = left === 0;
  useEffect(() => {
    if (over) restIsOver(endsAt);
  }, [over, endsAt]);
  const change = (seconds: number) => {
    haptic.select();
    setRestLeft(seconds);
  };
  return (
    <>
      <BigClock left={left} total={total} spoken={`Rest, ${Math.ceil(left)} seconds left`}>
        <Txt variant="subhead" color={color.labelSecondary}>
          Rest
        </Txt>
      </BigClock>
      <View style={styles.restRow}>
        <Pressy onPress={() => change(Math.max(0, timeLeft(endsAt, Date.now()) - 15))} accessibilityRole="button" accessibilityLabel="Fifteen seconds less" style={styles.restButton}>
          <Txt variant="headline">−15</Txt>
        </Pressy>
        <Pressy onPress={() => change(0)} accessibilityRole="button" accessibilityLabel="Skip the rest" style={[styles.restButton, styles.skip]}>
          <Txt variant="headline" color={color.onBrand}>
            Skip
          </Txt>
        </Pressy>
        <Pressy onPress={() => change(timeLeft(endsAt, Date.now()) + 15)} accessibilityRole="button" accessibilityLabel="Fifteen seconds more" style={styles.restButton}>
          <Txt variant="headline">+15</Txt>
        </Pressy>
      </View>
    </>
  );
}

/** Weight and reps (or metres), each a figure to press up and down or type over. */
function Counted({ focus, unit, onDone }: { focus: FocusSet; unit: WeightUnit; onDone: (values: FocusValues) => void }) {
  const far = focus.measure === 'distance';
  const [weightText, setWeightText] = useState(focus.values.weight ? String(focus.values.weight) : '');
  const [countText, setCountText] = useState(String(far ? focus.values.metres : focus.values.reps));
  const [problem, setProblem] = useState<string | null>(null);
  const weight = parseWeight(tidyWeight(weightText, unit));
  const count = parseReps(tidyReps(countText));
  const press = (set: () => void) => {
    haptic.select();
    setProblem(null);
    set();
  };
  const done = () => {
    if (focus.weighs && weight === undefined) return setProblem(`That weight doesn’t read as a number of ${unit}.`);
    if (!count) return setProblem(far ? 'Type how far it was, in metres.' : 'Type how many reps you did.');
    onDone({ ...focus.values, weight: weight ?? null, ...(far ? { metres: count } : { reps: count }) });
  };
  const by = far ? 5 : 1;
  return (
    <>
      <View style={styles.dials}>
        {focus.weighs && (
          <Dial
            label={focus.weighs}
            unit={unit}
            value={weightText}
            blank={focus.weighs === 'Added weight' ? '0' : '–'}
            decimal
            onChange={setWeightText}
            onLess={() => press(() => setWeightText(shift(weight, -focus.step)))}
            onMore={() => press(() => setWeightText(shift(weight, focus.step)))}
            spoken={`${focus.step} ${unit}`}
          />
        )}
        <Dial
          label={far ? 'Distance' : 'Reps'}
          unit={far ? 'm' : focus.plan && /^\d/.test(focus.plan) ? `aim ${focus.plan}` : ''}
          value={countText}
          blank="0"
          onChange={setCountText}
          onLess={() => press(() => setCountText(String(Math.max(by, (count ?? by) - by))))}
          onMore={() => press(() => setCountText(String((count ?? 0) + by)))}
          spoken={far ? '5 metres' : '1 rep'}
        />
      </View>
      <LiveLine>
        {problem && (
          <Txt variant="footnote" color={color.maybeInk} style={styles.centre}>
            {problem}
          </Txt>
        )}
      </LiveLine>
      <PrimaryButton label="Done" icon="check" onPress={done} />
    </>
  );
}

/** A weight a step up or down; nothing left is a blank, not a 0. */
const shift = (weight: number | null | undefined, by: number) => {
  const next = Number(((weight ?? 0) + by).toFixed(2));
  return next > 0 ? String(next) : '';
};

function Dial({ label, unit, value, blank, decimal = false, onChange, onLess, onMore, spoken }: { label: string; unit: string; value: string; blank: string; decimal?: boolean; onChange: (text: string) => void; onLess: () => void; onMore: () => void; spoken: string }) {
  return (
    <View style={styles.dial}>
      <Txt variant="footnote" color={color.labelSecondary} style={face('semibold')}>
        {label}
      </Txt>
      <Input
        value={value}
        onChangeText={onChange}
        placeholder={blank}
        placeholderTextColor={color.labelTertiary}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        inputMode={decimal ? 'decimal' : 'numeric'}
        selectTextOnFocus
        maxLength={7}
        accessibilityLabel={`${label}${unit && !unit.startsWith('aim') ? ` in ${unit}` : ''}`}
        style={styles.figure}
      />
      <Txt variant="footnote" color={color.labelSecondary}>
        {unit || ' '}
      </Txt>
      <View style={styles.presses}>
        <Step icon="minus" label={`${label}: ${spoken} less`} onPress={onLess} big />
        <Step icon="plus" label={`${label}: ${spoken} more`} onPress={onMore} big />
      </View>
    </View>
  );
}

/** A hold: a stopwatch that counts down to last time's (or the plan's) and on past it. */
function Timed({ focus, unit, countIn, onDone }: { focus: FocusSet; unit: WeightUnit; countIn: boolean; onDone: (values: FocusValues) => void }) {
  const [since, setSince] = useState<number | null>(null);
  const now = useClock(since !== null, 100);
  const target = focus.values.seconds;
  const gone = since === null ? 0 : (now - since) / 1000;
  const waiting = since !== null && gone < 0;
  const over = gone >= target;
  // Each beep once: 3, 2, 1 into it, 3, 2, 1 to the target, then the target.
  const cue = since === null ? null : waiting ? `in${Math.ceil(-gone)}` : over ? 'over' : target - gone <= 3 ? `to${Math.ceil(target - gone)}` : 'on';
  const heard = useRef<string | null>(null);
  useEffect(() => {
    if (cue === heard.current) return;
    const first = heard.current === null || heard.current.startsWith('in');
    heard.current = cue;
    if (cue === null) return;
    if (cue === 'over' || (cue === 'on' && first)) {
      haptic.success();
      playSound('timer-go');
    } else if (cue !== 'on') playSound('timer-count');
  }, [cue]);
  const weight = focus.values.weight;
  return (
    <>
      <BigClock
        size={190}
        left={since === null ? target : waiting ? target : Math.max(0, target - gone)}
        total={target}
        tint={over ? color.good : undefined}
        shown={waiting ? String(Math.ceil(-gone)) : over ? `+${clockLabel(gone - target)}` : undefined}
        spoken={since === null ? `${Math.round(target)} seconds to aim for` : `${Math.max(0, Math.floor(gone))} seconds done`}
      >
        <Txt variant="footnote" color={color.labelSecondary}>
          {since === null ? 'to aim for' : waiting ? 'get ready' : over ? 'past it' : 'to go'}
        </Txt>
      </BigClock>
      {weight ? (
        <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
          {`With ${formatWeight(weight, unit)}`}
        </Txt>
      ) : null}
      {since === null ? (
        <>
          <PrimaryButton
            label="Start the clock"
            icon="play"
            onPress={() => {
              haptic.tap();
              setSince(Date.now() + (countIn ? COUNT_IN : 0));
            }}
          />
          <Quiet label={`I did ${clockLabel(target)} already`} onPress={() => onDone(focus.values)} />
        </>
      ) : (
        <PrimaryButton
          label={waiting ? 'Cancel' : 'Stop'}
          tone={waiting ? 'quiet' : 'brand'}
          icon={waiting ? undefined : 'check'}
          onPress={() => {
            const seconds = Math.floor((Date.now() - since) / 1000);
            heard.current = null;
            setSince(null);
            // Stopped while still counting in: nothing was timed.
            if (seconds >= 1) onDone({ ...focus.values, seconds });
          }}
        />
      )}
    </>
  );
}

function Step({ icon, label, off = false, big = false, onPress }: { icon: IconName; label: string; off?: boolean; big?: boolean; onPress: () => void }) {
  return (
    <Pressy onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} style={[styles.step, big && styles.stepBig, off && styles.off]}>
      <Icon name={icon} size={big ? 22 : 15} color={big ? color.brandOnTint : color.labelSecondary} />
    </Pressy>
  );
}

function Quiet({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.quiet, pressed && { opacity: 0.6 }]}>
      <Txt variant="subhead" color={color.brand} style={face('semibold')}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { flexGrow: 1, padding: space[4], gap: space[4], paddingBottom: space[6], width: '100%', maxWidth: 520, alignSelf: 'center' },
  flex: { flex: 1, minWidth: 0 },
  centre: { textAlign: 'center' },
  wide: { alignSelf: 'stretch', marginTop: space[3] },
  end: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space[2], paddingVertical: space[6] },
  stage: { flexGrow: 1, justifyContent: 'center', gap: space[4] },
  title: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  step: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
  stepBig: { flex: 1, width: undefined, height: 56, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.brandTint },
  off: { opacity: 0.3 },
  dials: { flexDirection: 'row', gap: space[3] },
  dial: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingTop: space[3], paddingHorizontal: space[2], paddingBottom: space[2], borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  figure: { alignSelf: 'stretch', height: 60, textAlign: 'center', fontSize: 46, letterSpacing: -1.5, color: color.label, ...face('bold'), fontVariant: ['tabular-nums'], borderRadius: radius.md },
  presses: { alignSelf: 'stretch', flexDirection: 'row', gap: space[2], marginTop: space[2] },
  restRow: { flexDirection: 'row', gap: space[2] },
  restButton: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.fill },
  skip: { backgroundColor: color.brandFill },
  next: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  record: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6, paddingHorizontal: space[4], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.maybeTint },
  quiet: { alignSelf: 'center', minHeight: 40, justifyContent: 'center', paddingHorizontal: space[3] },
}));
