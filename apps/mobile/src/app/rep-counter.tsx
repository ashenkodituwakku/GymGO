/**
 * Count my reps: prop the phone up, train in front of it, and GymGO counts
 * (components/RepCamera.web.tsx). First which exercise and where to put the
 * phone, then the camera, then what it saw: each rep's time, what changed as
 * the set went on, and the number to put in the workout you're doing.
 *
 * `exercise` picks the exercise; without it (or with one the camera can't
 * follow) you choose one.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarPath } from '@/components/BarPath';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { Icon, type IconName } from '@/components/Icon';
import { Group, Row } from '@/components/ios';
import { Pressy } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { COUNTS_REPS, RepCamera } from '@/components/RepCamera';
import { ProOffer } from '@/components/ProOffer';
import { ScreenOptions } from '@/components/ScreenOptions';
import { Athlete3D, STANDS } from '@/components/solid/Athlete3D';
import { PrimaryButton, Txt } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { drawsPath, repPaths, type HandFrame } from '@/lib/barPath';
import { updateSession, useActiveSession } from '@/lib/activeSession';
import { nextSetOf, withReps } from '@/lib/countedSet';
import { filmed } from '@/lib/filmable';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import type { Rep } from '@/lib/repCounter';
import { repNotes, seconds, timedReps } from '@/lib/repSummary';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { unitFor } from '@/lib/training';
import { EXERCISES, MUSCLES, exerciseById, muscleLabel, type Exercise } from '@/lib/workout';

const COUNTED = EXERCISES.filter((exercise) => filmed(exercise.id));
/** Easy to film anywhere, with little or no kit in the way. */
const EASY = ['air-squat', 'push-up', 'db-curl', 'lateral-raise', 'db-shoulder', 'pull-up'];

export default function RepCounterScreen() {
  useGlassRedraw();
  usePageTitle('Count my reps');
  const router = useRouter();
  const params = useLocalSearchParams<{ exercise?: string }>();
  const { billing } = useApp();
  const [chosen, setChosen] = useState<string | null>(params.exercise && filmed(params.exercise) ? params.exercise : null);
  const [filming, setFilming] = useState(false);
  /** The last set, as counted; and how many you say it was. */
  const [set, setSet] = useState<{ reps: Rep[]; hands: HandFrame[]; count: number } | null>(null);
  const exercise = chosen ? (exerciseById(chosen) ?? null) : null;

  if (!COUNTS_REPS) {
    return (
      <PageScroll style={styles.page} contentContainerStyle={styles.content}>
        <ScreenOptions options={{ title: 'Count my reps' }} />
        <Txt variant="title2">Not on this device yet</Txt>
        <Txt variant="body" color={color.labelSecondary}>
          Counting your reps needs a browser with a camera. Open GymGO in your phone’s browser to use it.
        </Txt>
      </PageScroll>
    );
  }

  return (
    <>
    {/* Each step starts at its top. */}
    <PageScroll key={!exercise ? 'choose' : set ? `set-${set.reps[0]!.from}` : 'ready'} style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: 'Count my reps' }} />
      {!exercise ? (
        <Choose
          onPick={(id) => {
            setSet(null);
            setChosen(id);
          }}
        />
      ) : set ? (
        <Result
          exercise={exercise}
          set={set}
          onCount={(count) => setSet({ ...set, count })}
          onAgain={() => setFilming(true)}
          onOther={() => {
            setSet(null);
            setChosen(null);
          }}
          onDone={() => (router.canGoBack() ? router.back() : router.replace('/train'))}
        />
      ) : (
        <Ready exercise={exercise} filming={filming} onStart={() => setFilming(true)} onOther={() => setChosen(null)} />
      )}
    </PageScroll>
      {filming && exercise && (
        <RepCamera
          exerciseId={exercise.id}
          name={exercise.name}
          onClose={() => setFilming(false)}
          trail={billing.isPro}
          onDone={(reps, hands) => {
            setFilming(false);
            if (reps.length === 0) return;
            haptic.success();
            setSet({ reps, hands, count: reps.length });
          }}
        />
      )}
    </>
  );
}

function Choose({ onPick }: { onPick: (id: string) => void }) {
  const groups = useMemo(
    () => MUSCLES.map(({ id }) => ({ id, exercises: COUNTED.filter((exercise) => (exercise.primary[0] ?? null) === id) })).filter((group) => group.exercises.length > 0),
    [],
  );
  const loose = COUNTED.filter((exercise) => exercise.primary.length === 0);
  return (
    <>
      <View style={styles.intro}>
        <Txt variant="title">Your phone counts, you lift</Txt>
        <Txt variant="body" color={color.labelSecondary}>
          Prop it up where it can see you. It counts each rep aloud and times it. The video stays on your phone and isn’t saved.
        </Txt>
      </View>
      <View style={styles.easy}>
        {EASY.map((id) => exerciseById(id)).filter((exercise): exercise is Exercise => Boolean(exercise)).map((exercise) => (
          <Pressy key={exercise.id} onPress={() => onPick(exercise.id)} accessibilityRole="button" accessibilityLabel={exercise.name} style={styles.easyCard}>
            <ExerciseTile exerciseId={exercise.id} size={56} />
            <Txt variant="footnote" style={[face('semibold'), styles.centre]} numberOfLines={3}>
              {exercise.name}
            </Txt>
          </Pressy>
        ))}
      </View>
      {[...groups.map((group) => ({ title: muscleLabel(group.id), exercises: group.exercises })), ...(loose.length ? [{ title: 'Conditioning', exercises: loose }] : [])].map((group) => (
        <Group key={group.title} header={group.title}>
          {group.exercises.map((exercise) => (
            <Row key={exercise.id} leading={<ExerciseTile exerciseId={exercise.id} size={36} />} title={exercise.name} onPress={() => onPick(exercise.id)} />
          ))}
        </Group>
      ))}
    </>
  );
}

function Ready({ exercise, filming, onStart, onOther }: { exercise: Exercise; filming: boolean; onStart: () => void; onOther: () => void }) {
  const low = filmed(exercise.id)?.low;
  const pro = useApp().billing.isPro;
  const tips: Array<{ icon: IconName; text: string }> = [
    { icon: 'photo', text: low ? 'Stand your phone on the floor, two or three steps from your side.' : 'Prop your phone up two or three steps away, a little to one side of you, about hip height.' },
    ...(drawsPath(exercise.id) && pro ? [{ icon: 'chart' as const, text: 'It draws the path of the weight too, best with you side-on to the phone.' }] : []),
    { icon: 'person', text: 'All of you needs to be in the picture, head to feet.' },
    { icon: 'sound', text: 'Hold still until it says Go. It counts aloud, and finishes by itself a few seconds after your last rep.' },
  ];
  return (
    <>
      {/* Not behind the camera: drawing it there took from the counting. */}
      {STANDS && (filming ? <View style={styles.stage} /> : <Athlete3D exerciseId={exercise.id} name={exercise.name} primary={exercise.primary} secondary={exercise.secondary} height={300} label="See yourself from about here" />)}
      <Txt variant="title2" accessibilityRole="header" level={2}>
        {exercise.name}
      </Txt>
      <View style={[styles.card, styles.tips]}>
        {tips.map((tip) => (
          <View key={tip.icon} style={styles.tip}>
            <Icon name={tip.icon} size={20} color={color.brand} />
            <Txt variant="subhead" style={styles.flex}>
              {tip.text}
            </Txt>
          </View>
        ))}
      </View>
      <PrimaryButton label="Start the camera" onPress={onStart} />
      <PrimaryButton label="Another exercise" tone="quiet" onPress={onOther} />
      <Txt variant="footnote" color={color.labelSecondary} style={styles.centre}>
        Your browser asks to use the camera. The video is looked at on this device and never saved or sent. The first time downloads about 8 MB.
      </Txt>
    </>
  );
}

function Result({ exercise, set, onCount, onAgain, onOther, onDone }: { exercise: Exercise; set: { reps: Rep[]; hands: HandFrame[]; count: number }; onCount: (count: number) => void; onAgain: () => void; onOther: () => void; onDone: () => void }) {
  const session = useActiveSession();
  const place = nextSetOf(session, exercise.id);
  const reps = useMemo(() => timedReps(set.reps, filmed(exercise.id)?.lift ?? 'first'), [set.reps, exercise.id]);
  const notes = useMemo(() => repNotes(reps), [reps]);
  const { billing, openPro, prefs } = useApp();
  const liftFirst = (filmed(exercise.id)?.lift ?? 'first') === 'first';
  const paths = useMemo(() => (billing.isPro && drawsPath(exercise.id) ? repPaths(set.hands, set.reps) : null), [billing.isPro, exercise.id, set.hands, set.reps]);
  const thing = exercise.id === 'pulldown' || exercise.needs.some((option) => option.includes('barbells')) ? 'bar path' : 'path';
  const longest = Math.max(1, ...reps.map((rep) => rep.total));
  const use = () => {
    if (!place) return;
    updateSession((now) => withReps(now, place, set.count));
    haptic.success();
    onDone();
  };
  return (
    <>
      <View style={[styles.card, styles.total]}>
        <Txt variant="subhead" color={color.labelSecondary}>
          {exercise.name}
        </Txt>
        <View style={styles.counter}>
          <Step icon="minus" label="One rep fewer" off={set.count <= 1} onPress={() => onCount(set.count - 1)} />
          <View accessible accessibilityLabel={`${set.count} rep${set.count === 1 ? '' : 's'}`} style={styles.numberBox}>
            <Txt variant="largeTitle" style={styles.number}>
              {set.count}
            </Txt>
            <Txt variant="footnote" color={color.labelSecondary}>
              {set.count === 1 ? 'rep' : 'reps'}
            </Txt>
          </View>
          <Step icon="plus" label="One rep more" onPress={() => onCount(set.count + 1)} />
        </View>
        {set.count !== set.reps.length && (
          <Txt variant="footnote" color={color.labelSecondary}>
            The camera counted {set.reps.length}.
          </Txt>
        )}
      </View>

      <View style={[styles.card, styles.chartCard]}>
        <Txt variant="headline" accessibilityRole="header" level={2}>
          Rep by rep
        </Txt>
        <View style={styles.key}>
          <View style={[styles.dot, { backgroundColor: color.brand }]} />
          <Txt variant="caption" color={color.labelSecondary}>
            Lifting
          </Txt>
          <View style={[styles.dot, { backgroundColor: color.brandTint }]} />
          <Txt variant="caption" color={color.labelSecondary}>
            Lowering
          </Txt>
        </View>
        <View style={styles.bars}>
          {reps.map((rep, k) => (
            <View key={k} style={styles.barColumn} accessible accessibilityLabel={`Rep ${k + 1}: ${seconds(rep.lift)} to lift, ${seconds(rep.lower)} to lower`}>
              {/* Past a dozen the bars are too thin for their times: the notes say what matters. */}
              {reps.length <= 12 && (
                <Txt variant="caption" color={color.labelSecondary} numberOfLines={1} style={styles.barText}>
                  {rep.total.toFixed(1)}
                </Txt>
              )}
              <View style={[styles.bar, { height: Math.max(10, (rep.total / longest) * 120) }]}>
                <View style={{ flex: Math.max(0.05, rep.lower), backgroundColor: color.brandTint }} />
                <View style={{ flex: Math.max(0.05, rep.lift), backgroundColor: color.brand }} />
              </View>
              {(reps.length <= 12 || (k + 1) % 5 === 0 || k === 0) && (
                <Txt variant="caption" color={color.labelSecondary} numberOfLines={1}>
                  {k + 1}
                </Txt>
              )}
            </View>
          ))}
        </View>
        {notes.map((note) => (
          <Txt key={note} variant="subhead">
            {note}
          </Txt>
        ))}
        <Txt variant="footnote" color={color.labelSecondary}>
          Seconds a rep, as the camera saw them. It counts and times; it can’t judge your form.
        </Txt>
      </View>

      {paths && <BarPath paths={paths} liftFirst={liftFirst} thing={thing} inches={unitFor(prefs.country) === 'lb'} />}
      {!billing.isPro && drawsPath(exercise.id) && (
        <ProOffer icon="chart" title={`See your ${thing}`} body="The line the weight takes on each rep, beside a plumb line, and how far it strays." onPress={() => openPro('barPath')} />
      )}

      {place ? (
        <PrimaryButton label={`Put ${set.count} ${set.count === 1 ? 'rep' : 'reps'} in set ${place.set + 1}`} onPress={use} />
      ) : (
        <PrimaryButton label="Done" onPress={onDone} />
      )}
      <PrimaryButton label="Count another set" tone="quiet" onPress={onAgain} />
      <PrimaryButton label="Another exercise" tone="quiet" onPress={onOther} />
    </>
  );
}

function Step({ icon, label, off = false, onPress }: { icon: IconName; label: string; off?: boolean; onPress: () => void }) {
  return (
    <Pressy onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} style={[styles.step, off && styles.stepOff]}>
      <Icon name={icon} size={20} color={color.brandOnTint} />
    </Pressy>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], gap: space[4], paddingBottom: space[8] * 2, width: '100%', maxWidth: 560, alignSelf: 'center' },
    flex: { flex: 1 },
    centre: { textAlign: 'center' },
    intro: { gap: space[2] },
    card: { backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', padding: space[4], ...shadow.plate },
    easy: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
    easyCard: { flexGrow: 1, flexBasis: '30%', alignItems: 'center', gap: space[2], padding: space[3], backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', ...shadow.plate },
    stage: { height: 300 },
    tips: { gap: space[4] },
    tip: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    total: { alignItems: 'center', gap: space[2] },
    counter: { flexDirection: 'row', alignItems: 'center', gap: space[6] },
    numberBox: { alignItems: 'center', minWidth: 110 },
    number: { fontSize: 88, lineHeight: 94, letterSpacing: -3, fontVariant: ['tabular-nums'] },
    step: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandTint },
    stepOff: { opacity: 0.4 },
    chartCard: { gap: space[3] },
    key: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    dot: { width: 10, height: 10, borderRadius: 5 },
    bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, minHeight: 160 },
    barColumn: { flex: 1, maxWidth: 44, alignItems: 'center', gap: 4 },
    bar: { width: '100%', borderRadius: 7, borderCurve: 'continuous', overflow: 'hidden' },
    barText: { fontVariant: ['tabular-nums'] },
  }),
);
