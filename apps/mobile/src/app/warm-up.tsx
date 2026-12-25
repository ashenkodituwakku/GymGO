/**
 * Guided warm-up: a few easy moves for the muscles you're about to train
 * (lib/warmUp.ts), the athlete doing each one and a clock running it, hands
 * free. Opened from a workout, it's for that workout; otherwise you say what
 * you're training. Nothing is logged: a warm-up isn't a set.
 */

import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { HeroMark } from '@/components/HeroMark';
import { Icon, type IconName } from '@/components/Icon';
import { Group, Row } from '@/components/ios';
import { FADE_IN, Pressy } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { BigClock, MoveOnStage, Pieces, StayAwake, useClock } from '@/components/Stage';
import { Chip, PrimaryButton, Segmented, Txt } from '@/components/ui';
import { useActiveSession } from '@/lib/activeSession';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import { playSound, usePrimeOnFirstTap } from '@/lib/sounds';
import { color, shadow, space, themed } from '@/lib/theme';
import { startOf, warmUpAt, warmUpFor, warmUpSeconds, type WarmUpLength, type WarmUpStep } from '@/lib/warmUp';
import { exerciseById, exerciseName, type Muscle } from '@/lib/workout';

const DAYS: Array<{ id: string; label: string; muscles: Muscle[] }> = [
  { id: 'full', label: 'Full body', muscles: ['quadriceps', 'chest', 'upper-back'] },
  { id: 'legs', label: 'Legs', muscles: ['quadriceps', 'hamstring', 'gluteal'] },
  { id: 'push', label: 'Push', muscles: ['chest', 'deltoids', 'triceps'] },
  { id: 'pull', label: 'Pull', muscles: ['upper-back', 'biceps'] },
  { id: 'core', label: 'Core', muscles: ['abs', 'obliques'] },
];

export default function WarmUpScreen() {
  useGlassRedraw();
  usePageTitle('Warm-up');
  usePrimeOnFirstTap();
  const router = useRouter();
  const session = useActiveSession();
  const training = useMemo(() => [...new Set((session?.items ?? []).flatMap((item) => exerciseById(item.exerciseId)?.primary ?? []))], [session?.items]);
  const [day, setDay] = useState('full');
  const [length, setLength] = useState<WarmUpLength>('short');
  const [jumping, setJumping] = useState(true);
  const [going, setGoing] = useState(false);
  const muscles = training.length > 0 ? training : DAYS.find((each) => each.id === day)!.muscles;
  const steps = useMemo(() => warmUpFor(muscles, length, jumping), [muscles, length, jumping]);
  const minutes = Math.max(1, Math.round(warmUpSeconds(steps) / 60));
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/train'));

  if (going) return <Running steps={steps} inWorkout={session !== null} onStop={() => setGoing(false)} onLeave={leave} />;
  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: 'Warm-up' }} />
      <View style={styles.head}>
        <Txt variant="title" accessibilityRole="header" level={1}>
          {`About ${minutes} minutes`}
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary}>
          {training.length > 0 ? 'Easy moves for the muscles in this workout. Go gently: you should finish warm, not tired.' : 'Easy moves for what you’re about to train. Go gently: you should finish warm, not tired.'}
        </Txt>
      </View>
      {training.length === 0 && (
        <View style={styles.chips} role="radiogroup" aria-label="What you’re training">
          {DAYS.map((each) => (
            <Chip key={each.id} radio label={each.label} selected={day === each.id} onPress={() => setDay(each.id)} />
          ))}
        </View>
      )}
      <Segmented
        options={[
          { value: 'short', label: 'Short' },
          { value: 'long', label: 'Longer' },
        ]}
        value={length}
        onChange={(next: WarmUpLength) => setLength(next)}
      />
      <Group footer="No kit needed. If a move hurts, skip it.">
        {steps.map((step) => (
          <Row key={step.exerciseId} leading={<ExerciseTile exerciseId={step.exerciseId} size={40} />} title={exerciseName(step.exerciseId)} value={`${step.seconds} s`} onPress={() => router.push({ pathname: '/progress/[exercise]', params: { exercise: step.exerciseId } })} />
        ))}
        <Row title="Jumping" subtitle="Off for a quiet start, or upstairs" toggle={{ value: jumping, onChange: setJumping }} />
      </Group>
      <PrimaryButton
        label="Start"
        icon="play"
        onPress={() => {
          haptic.success();
          setGoing(true);
        }}
      />
    </PageScroll>
  );
}

function Running({ steps, inWorkout, onStop, onLeave }: { steps: WarmUpStep[]; inWorkout: boolean; onStop: () => void; onLeave: () => void }) {
  // The clock, not a count of ticks: when it (re)started, and the seconds run before that.
  const [started, setStarted] = useState<number | null>(() => Date.now());
  const [banked, setBanked] = useState(0);
  const now = useClock(started !== null);
  const elapsed = banked + (started === null ? 0 : Math.max(0, (now - started) / 1000));
  const moment = warmUpAt(steps, elapsed);
  const step = steps[moment.step]!;
  const next = steps[moment.step + 1];
  const cue = moment.kind === 'done' ? 'done' : moment.left <= 3 ? `${moment.step}${moment.kind}${Math.ceil(moment.left)}` : `${moment.step}${moment.kind}`;
  const heard = useRef<string | null>(null);
  useEffect(() => {
    if (cue === heard.current) return;
    heard.current = cue;
    if (cue === 'done') {
      haptic.success();
      playSound('rest-done');
    } else if (/(ready|move)[123]$/.test(cue)) playSound('timer-count');
    else if (cue.endsWith('move')) {
      haptic.tap();
      playSound('timer-go');
    }
  }, [cue]);
  const jump = (to: number) => {
    haptic.select();
    setBanked(to >= steps.length ? warmUpSeconds(steps) : startOf(steps, to));
    if (started !== null) setStarted(Date.now());
  };
  const pause = () => {
    haptic.select();
    if (started === null) return setStarted(Date.now());
    setBanked(elapsed);
    setStarted(null);
  };
  if (moment.kind === 'done')
    return (
      <PageScroll style={styles.page} contentContainerStyle={styles.content}>
        <ScreenOptions options={{ title: 'Warm-up' }} />
        <Animated.View entering={FADE_IN} style={styles.end}>
          <HeroMark icon="check" tint={color.good} size={72} />
          <Txt variant="title" accessibilityRole="header" level={1} style={styles.centre}>
            You’re warmed up
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
            {inWorkout ? 'Do a light set or two of your first exercise before the heavy ones.' : 'Start light, and build up.'}
          </Txt>
          <View style={styles.wide}>
            <PrimaryButton label={inWorkout ? 'Back to your workout' : 'Done'} onPress={onLeave} />
          </View>
          <View style={styles.wide}>
            <PrimaryButton label="Go through it again" tone="quiet" onPress={onStop} />
          </View>
        </Animated.View>
      </PageScroll>
    );
  const ready = moment.kind === 'ready';
  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: 'Warm-up' }} />
      <StayAwake tag="gymgo-warm-up" />
      <Pieces shares={steps.map((_, k) => (k < moment.step ? 1 : k === moment.step && !ready ? 1 - moment.left / moment.total : 0))} at={moment.step} spoken={`Move ${moment.step + 1} of ${steps.length}`} />
      <MoveOnStage exerciseId={step.exerciseId} label="" under={610} />
      <View style={styles.move} accessibilityLiveRegion="polite">
        <Txt variant="footnote" color={color.labelSecondary} style={styles.centre}>
          {ready ? 'Get ready for' : `${moment.step + 1} of ${steps.length}`}
        </Txt>
        <Txt variant="title2" accessibilityRole="header" level={1} style={styles.centre}>
          {exerciseName(step.exerciseId)}
        </Txt>
      </View>
      <BigClock size={170} left={moment.left} total={moment.total} tint={ready ? color.labelTertiary : undefined} spoken={`${Math.ceil(moment.left)} seconds ${ready ? 'until it starts' : 'left'}`} />
      <View style={styles.controls}>
        <Control icon="chevronBack" label="The move before" off={moment.step === 0} onPress={() => jump(moment.step - 1)} />
        <Control icon={started === null ? 'play' : 'pause'} label={started === null ? 'Go on' : 'Pause'} main onPress={pause} />
        <Control icon="chevron" label={next ? 'The next move' : 'Finish'} onPress={() => jump(moment.step + 1)} />
      </View>
      <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
        {next ? `Then ${exerciseName(next.exerciseId).toLowerCase()}` : 'The last one'}
      </Txt>
    </PageScroll>
  );
}

function Control({ icon, label, main = false, off = false, onPress }: { icon: IconName; label: string; main?: boolean; off?: boolean; onPress: () => void }) {
  return (
    <Pressy onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} style={[styles.control, main && styles.main, off && styles.off]}>
      <Icon name={icon} size={main ? 26 : 18} color={main ? color.onBrand : color.label} />
    </Pressy>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { flexGrow: 1, padding: space[4], gap: space[4], paddingBottom: space[8], width: '100%', maxWidth: 520, alignSelf: 'center' },
  head: { gap: space[1] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  centre: { textAlign: 'center' },
  end: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space[2] },
  wide: { alignSelf: 'stretch', marginTop: space[2] },
  move: { gap: 2 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[5] },
  control: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: color.plate, ...shadow.plate },
  main: { width: 72, height: 72, borderRadius: 36, backgroundColor: color.brandFill },
  off: { opacity: 0.35 },
}));
