/**
 * One exercise: how to do it, what it works and needs, swaps for the same
 * muscle (from the exercise library, app/exercises.tsx); then your records
 * (heaviest, strongest, biggest set, most in a session, and the heaviest for
 * each number of reps), every session you did it, and (Pro) a chart of any
 * of them over time.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Pressable } from '@/components/motion';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { GoalLine } from '@/components/GoalCard';
import { Icon } from '@/components/Icon';
import { AskGymPal } from '@/components/AskGymPal';
import { ExerciseNote } from '@/components/ExerciseNote';
import { ProgressChart } from '@/components/ProgressChart';
import { useGlassRedraw } from '@/components/Redrawn';
import { Chip, PrimaryButton, Segmented, Txt } from '@/components/ui';
import { ListSkeleton } from '@/components/Skeleton';
import { useApp } from '@/lib/app-state';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { RECORD_WORD, recordHistory } from '@/lib/records';
import {
  averageRpe,
  ASSIST_METRICS,
  BODY_METRICS,
  EXERCISE_METRICS,
  TIMED_METRICS,
  bestPace,
  clockLabel,
  distanceLabel,
  exerciseSeries,
  exerciseTotals,
  formatWeight,
  fromKg,
  paceLabel,
  pacePer,
  paceWord,
  personalRecords,
  repRecords,
  repsWords,
  secondsLabel,
  setsSummary,
  unitFor,
  type ExerciseMetric,
} from '@/lib/training';
import { useOwnTraining } from '@/lib/ownTraining';
import { useTrainingLog } from '@/lib/useTraining';
import { alternativesFor, kitText } from '@/lib/exerciseLibrary';
import { KIT_LABEL, addsWeight, exerciseName, muscleLabel, exerciseById, isAssisted, setMeasure, tracksDistance } from '@/lib/workout';
import { METRES_PER_MILE, cardioDistanceLabel, distanceUnit, followsUnit } from '@/lib/distanceUnit';
import { usePageTitle } from '@/lib/pageTitle';
import { MuscleFigures } from '@/components/MuscleFigures';
import { Athlete3D, STANDS } from '@/components/solid/Athlete3D';
import { hasExerciseGlyph } from '@/lib/exerciseGlyphs';
import { InMyWorkouts } from '@/components/InMyWorkouts';
import { PageScroll } from '@/components/PageScroll';
import { ProOffer } from '@/components/ProOffer';
import { COUNTS_REPS } from '@/components/RepCamera';
import { filmed } from '@/lib/filmable';
import { ScreenOptions } from '@/components/ScreenOptions';
import { formatDate } from '@/lib/dates';
import { canHaveGoal } from '@/lib/goals';
import { goalStore } from '@/lib/goalStore';
import { CHART_RANGES, defaultRange, inRange, rangesFor, type ChartRange } from '@/lib/chartRange';
import { mainExercises, togglePin } from '@/lib/mainExercises';

/** Sessions listed under Every time before Show older. */
const EVERY_TIME_ROWS = 20;

/** "25 Sep", with the year only when it isn't this one. */
const dayLabel = (iso: string) => {
  const date = new Date(iso);
  return formatDate(date, { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
};

export default function ExerciseProgressScreen() {
  useGlassRedraw();
  const window = useWindowDimensions();
  const { exercise: exerciseId = '' } = useLocalSearchParams<{ exercise: string }>();
  const { account, prefs, setPref, billing, openPro } = useApp();
  // Your own exercises, so one changed or deleted shows as it is now.
  useOwnTraining();
  // Kept while the server is away too: loading then fails and says so,
  // where a missing token would ask a signed-in person to sign in.
  const token = account.token;
  const log = useTrainingLog(token);
  const router = useRouter();
  const unit = unitFor(prefs.country);
  const exercise = exerciseById(exerciseId) ?? null;
  const solid = STANDS && exercise !== null && hasExerciseGlyph(exercise.id);
  const kind = exercise?.cardio ? 'Conditioning' : exercise?.compound ? 'Compound' : 'Isolation';
  // Beside the athlete's buttons on a phone there's room for a word.
  const how = exercise?.own ? 'Your own exercise' : solid && window.width < 700 ? kind : `How to do it · ${kind}`;
  // An id GymGO doesn't list (a mistyped link, or an exercise since renamed): its words, readably.
  const title = exerciseName(exerciseId);
  usePageTitle(title);
  const record = useMemo(() => personalRecords(log.sessions).get(exerciseId) ?? null, [log.sessions, exerciseId]);
  const [picked, setPicked] = useState<ExerciseMetric | null>(null);
  // A plank's chart is its longest set, a carry's its furthest; nothing else of a weight's applies.
  const measure = setMeasure(exerciseId);
  // A rower's or treadmill's sets can have metres beside their time: both charts, once there's a distance.
  // And its pace: a set's time for each 500 m (a rower's split), or each km or mile (Workout settings → Distance).
  const both = measure === 'time' && tracksDistance(exerciseId) && record?.furthestMetres != null;
  // A treadmill's or bike's distance in your unit, km or mi; a rower's or a carry's in metres.
  const cardio = followsUnit(exerciseId, measure === 'time');
  const chartPer = pacePer(exerciseId) ?? 500;
  // A move done at body weight (a pull-up, a push-up) charts its reps, and its weights too once one's been added.
  const bodyWeight = measure === 'reps' && (addsWeight(exerciseId) || (record !== null && record.heaviestKg === null && record.mostReps !== null));
  const weighted = record?.heaviestKg != null;
  // A move on an assisted machine charts its help, lower being better, and its reps.
  const assisted = measure === 'reps' && (isAssisted(exerciseId) || record?.leastAssistKg != null);
  const metrics =
    measure === 'reps'
      ? assisted
        ? ASSIST_METRICS
        : bodyWeight
        ? [...BODY_METRICS, ...(weighted ? EXERCISE_METRICS.filter((item) => item.id !== 'reps') : [])]
        : EXERCISE_METRICS
      : TIMED_METRICS.filter((item) => (both ? true : item.id === (measure === 'time' ? 'longest' : 'furthest')));
  // Until you pick one, the 1-rep max; for a move done at body weight, the most reps in a set, as the rest have nothing to show.
  const metric: ExerciseMetric =
    measure === 'time'
      ? both && (picked === 'furthest' || picked === 'pace')
        ? picked
        : 'longest'
      : measure === 'distance'
        ? 'furthest'
        : picked && metrics.some((item) => item.id === picked)
          ? picked
          : assisted
            ? record?.leastAssistKg != null || !record
              ? 'help'
              : 'bestReps'
            : bodyWeight
              ? 'bestReps'
              : 'e1rm';
  const [noting, setNoting] = useState(false);
  const goals = goalStore.use().filter((goal) => goal.exerciseId === exerciseId);
  const series = useMemo(() => exerciseSeries(log.sessions, exerciseId, metric, chartPer), [log.sessions, exerciseId, metric, chartPer]);
  // How far back it looks: the last 3 months, the last year or all time, once there's more than 3 months to show.
  const [range, setRange] = useState<ChartRange | null>(null);
  const ranges = useMemo(() => rangesFor(series), [series]);
  const shownRange = range && ranges.includes(range) ? range : defaultRange(series);
  const shownSeries = useMemo(() => (ranges.length ? inRange(series, shownRange) : series), [series, ranges, shownRange]);
  const shownMetric = [...EXERCISE_METRICS, ...BODY_METRICS, ...ASSIST_METRICS, ...TIMED_METRICS].find((item) => item.id === metric)!;
  const reps = useMemo(() => repRecords(log.sessions, exerciseId), [log.sessions, exerciseId]);
  // Whether it's under Main exercises on Progress (pinned, or one of the three you log most until you pin any).
  const onProgress = useMemo(() => mainExercises(log.sessions, prefs.mainExercises).ids.includes(exerciseId), [log.sessions, prefs.mainExercises, exerciseId]);
  // Each record it's broken, newest first (lib/records.ts).
  // Every record, for the trophies on Every time; the latest ten for Record history.
  const allMoments = useMemo(() => recordHistory(log.sessions, exerciseId, Number.POSITIVE_INFINITY), [log.sessions, exerciseId]);
  const moments = allMoments.slice(0, 10);
  const recordsIn = useMemo(() => {
    const kinds = new Map<string, string[]>();
    for (const moment of allMoments) kinds.set(moment.sessionId, [...(kinds.get(moment.sessionId) ?? []), RECORD_WORD[moment.kind]]);
    return kinds;
  }, [allMoments]);
  /** A big weight with its thousands marked, in your unit: "4,250 kg". */
  const tonnage = (kg: number) => `${Math.round(fromKg(kg, unit)).toLocaleString()}\u00a0${unit}`;
  /** A weight from a record, in your unit, to a tenth. */
  const weightOf = (kg: number) => formatWeight(Number(fromKg(kg, unit).toFixed(1)), unit);
  const done = useMemo(() => log.sessions.filter((session) => session.exercises.some((item) => item.exerciseId === exerciseId)), [log.sessions, exerciseId]);
  // Every time, the latest first, 20 at a time: a long log drew a row for each of its sessions as the page opened.
  const [everyShown, setEveryShown] = useState(EVERY_TIME_ROWS);
  // Over the whole log: sets, reps, weight lifted, and when you last did it.
  const totals = useMemo(() => exerciseTotals(log.sessions, exerciseId), [log.sessions, exerciseId]);
  // A rower's best split, or a treadmill's or bike's best pace, over every session.
  const per = pacePer(exerciseId);
  const pace = useMemo(() => (per ? bestPace(done.flatMap((session) => session.exercises.filter((item) => item.exerciseId === exerciseId).flatMap((item) => item.sets)), per) : null), [per, done, exerciseId]);
  const swaps = useMemo(() => (exercise ? alternativesFor(exercise) : []), [exercise]);

  if (!exercise && done.length === 0 && log.status !== 'loading') {
    return (
      <PageScroll style={styles.page} contentContainerStyle={styles.content}>
        <ScreenOptions options={{ title: '' }} />
        <Txt variant="title2" accessibilityRole="header" level={1}>
          No exercise by that name
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary}>
          GymGO doesn’t list “{title}”, and you haven’t logged it. Your exercises are on the Progress page.
        </Txt>
        <PrimaryButton label="Back to Progress" tone="quiet" onPress={() => (router.canGoBack() ? router.back() : router.replace('/progress'))} />
      </PageScroll>
    );
  }

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: '' }} />
      <Txt variant="largeTitle" accessibilityRole="header" level={1}>
        {title}
      </Txt>

      {exercise && (
        <>
          {/* How to do it: the move going through its rep, and its cue. */}
          <View style={styles.card}>
            {!solid && (
              <Txt variant="label" color={color.labelSecondary}>
                {how}
              </Txt>
            )}
            {/* In a browser, GymGO's athlete does it in 3D, over the words (components/solid/Athlete3D); the phone apps have the drawing beside them. */}
            {solid && <Athlete3D exerciseId={exercise.id} name={exercise.name} primary={exercise.primary} secondary={exercise.secondary} height={window.width < 700 ? 330 : 400} label={how} />}
            <View style={styles.how}>
              {/* A few reps, then still: on a loop it drew the picture again every frame while the page was open. */}
              {!solid && <ExerciseTile exerciseId={exercise.id} size={96} moving reps={6} />}
              <Txt variant="headline" style={styles.flex}>
                {exercise.cue || (exercise.own ? 'Say how to do it when you change it.' : '')}
              </Txt>
            </View>
            {COUNTS_REPS && filmed(exercise.id) && <PrimaryButton label="Count my reps" icon="eye" tone="quiet" onPress={() => router.push({ pathname: '/rep-counter', params: { exercise: exercise.id } })} />}
          </View>
          <View style={[styles.card, styles.cardRow]}>
            <View style={styles.cardText}>
            <Detail label="Works">
              {exercise.primary.length === 0 && <Pill text="Conditioning" strong />}
              {exercise.primary.map((muscle) => (
                <Pill key={muscle} text={muscleLabel(muscle)} strong />
              ))}
              {exercise.secondary.map((muscle) => (
                <Pill key={muscle} text={muscleLabel(muscle)} />
              ))}
            </Detail>
            <Detail label="Needs">
              {exercise.needs.map((option, index) => (
                <View key={index} style={styles.option}>
                  {index > 0 && (
                    <Txt variant="caption" color={color.labelSecondary}>
                      or
                    </Txt>
                  )}
                  <Pill text={option.length === 0 ? 'Body weight' : option.map((kit) => KIT_LABEL[kit]).join(' + ')} />
                </View>
              ))}
            </Detail>
            {(exercise.timed || exercise.distance) && (
              <Detail label="Counted">
                <Pill text={exercise.timed ? 'For a time' : 'For a distance'} />
              </Detail>
            )}
            </View>
            {/* What it works, on the body: the main muscles in the accent, the rest lighter. */}
            {exercise.primary.length + exercise.secondary.length > 0 && (
              <MuscleFigures primary={exercise.primary} secondary={exercise.secondary} width={window.width < 360 ? 38 : 46} />
            )}
          </View>
          {exercise.own && !exercise.own.archived && (
            <PrimaryButton
              label={billing.isPro ? 'Change this exercise' : 'Change this exercise · Pro'}
              icon="settings"
              tone="quiet"
              onPress={() => (billing.isPro ? router.push({ pathname: '/exercise-edit', params: { id: exercise.id } }) : openPro('exercises'))}
            />
          )}
          {exercise.own?.archived && (
            <Txt variant="footnote" color={color.labelSecondary}>
              You deleted this exercise. It’s kept here for your past workouts.
            </Txt>
          )}
          <AskGymPal
            title="Ask GymPal about this exercise"
            detail="Form, common mistakes, what to swap in"
            request={{
              question: `How do I do ${exercise.name.toLowerCase()} well?`,
              about: exercise.name,
              context: [
                `Exercise: ${exercise.name} (${exercise.cardio ? 'conditioning' : exercise.compound ? 'compound' : 'isolation'}).`,
                `GymGO's cue: ${exercise.cue}`,
                `Works: ${[...exercise.primary, ...exercise.secondary].map(muscleLabel).join(', ') || 'conditioning'}.`,
                `Needs: ${exercise.needs.map((option) => (option.length === 0 ? 'body weight' : option.map((kit) => KIT_LABEL[kit]).join(' + '))).join(', or ')}.`,
              ].join('\n'),
            }}
          />
        </>
      )}

      {/* What you're working towards with it (app/goals.tsx). */}
      {token && canHaveGoal(exerciseId) && !exercise?.own?.archived && (
        <View style={styles.group}>
          {goals.map((goal, index) => (
            <GoalLine key={goal.id} goal={goal} sessions={log.sessions} unit={unit} first={index === 0} named={false} onPress={() => router.push('/goals')} />
          ))}
          {goals.length === 0 && (
            <Pressable
              onPress={() => router.push({ pathname: '/goals', params: { exercise: exerciseId } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.fill }]}
            >
              <Icon name="target" size={20} color={color.brand} />
              <View style={styles.flex}>
                <Txt variant="body" style={face('medium')}>
                  Set a goal
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  Pick a number and see how close you are
                </Txt>
              </View>
              <Icon name="chevron" size={13} color={color.labelTertiary} />
            </Pressable>
          )}
        </View>
      )}

      {/* Your note on it, pinned in every workout with it too; kept on this device. */}
      <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
        Your note
      </Txt>
      <View style={styles.card}>
        <ExerciseNote exerciseId={exerciseId} name={title} editing={noting} onEditing={setNoting} showAdd />
      </View>

      {record && (
        <View style={styles.facts}>
          {/* The figure alone on its line, what it's of under it: on a 320-point phone "85 kg × 6" broke after the ×. */}
          {record.heaviestKg !== null ? (
            <Fact
              label="Heaviest"
              value={formatWeight(Number(fromKg(record.heaviestKg, unit).toFixed(1)), unit)}
              detail={record.heaviestSet ? `for ${record.heaviestSet.reps} rep${record.heaviestSet.reps === 1 ? '' : 's'}` : undefined}
              spoken={record.heaviestSet ? `Heaviest: ${formatWeight(Number(fromKg(record.heaviestKg, unit).toFixed(1)), unit)} for ${record.heaviestSet.reps} reps` : undefined}
            />
          ) : (
            // Done at body weight (push-ups, say): there's no heaviest or 1-rep max, so its best set instead.
            record.mostReps !== null && <Fact label="Most reps" value={String(record.mostReps)} detail="in one set" />
          )}
          {/* Done with help (an assisted pull-up): the least help is the record, below zero as it's logged. */}
          {record.leastAssistKg !== null && record.leastAssistSet && (
            <Fact
              label="Least help"
              value={`\u2212${formatWeight(Number(fromKg(record.leastAssistKg, unit).toFixed(1)), unit)}`}
              detail={`for ${record.leastAssistSet.reps} rep${record.leastAssistSet.reps === 1 ? '' : 's'}`}
              spoken={`Least help: ${formatWeight(Number(fromKg(record.leastAssistKg, unit).toFixed(1)), unit)} for ${record.leastAssistSet.reps} reps`}
            />
          )}
          {record.e1rmKg !== null && <Fact label="1-rep max" value={formatWeight(Math.round(fromKg(record.e1rmKg, unit)), unit)} detail="estimated" />}
          {/* By the clock or the tape: the longest or furthest set. */}
          {record.longestSeconds !== null && <Fact label="Longest" value={secondsLabel(record.longestSeconds)} detail="in one set" />}
          {record.furthestMetres !== null && <Fact label="Furthest" value={cardio ? cardioDistanceLabel(record.furthestMetres) : distanceLabel(record.furthestMetres)} detail="in one set" />}
          {pace && per && <Fact label="Best pace" value={pace.label.split(' /')[0]!} detail={`per ${paceWord(per)}`} />}
          <Fact label="Sessions" value={String(record.sessions)} detail={totals.last ? `last ${dayLabel(totals.last)}` : undefined} />
          {totals.sets > 0 && (
            <Fact
              label="Sets"
              value={totals.sets.toLocaleString()}
              detail={totals.reps > 0 ? `${totals.reps.toLocaleString()} reps` : undefined}
              spoken={`${totals.sets} sets${totals.reps > 0 ? `, ${totals.reps} reps` : ''}, all time`}
            />
          )}
          {totals.volumeKg > 0 && <Fact label="Lifted" value={tonnage(totals.volumeKg)} detail="all time" />}
        </View>
      )}

      {/* Most reps is a tile above when nothing was lifted with a weight, so not again here. */}
      {record && (record.setVolumeSet || record.sessionVolumeKg !== null || (record.mostReps !== null && record.heaviestKg !== null)) && (
        <>
          <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            Records
          </Txt>
          <View style={styles.group}>
            {[
              record.setVolumeSet && record.setVolumeKg !== null
                ? { label: 'Biggest set', value: `${formatWeight(record.setVolumeSet.weight, record.setVolumeSet.unit)} × ${record.setVolumeSet.reps}`, detail: `${tonnage(record.setVolumeKg)} in one set · ${dayLabel(record.setVolumeSet.date)}` }
                : null,
              record.sessionVolumeKg !== null && record.sessionVolumeDate
                ? { label: 'Most in a session', value: tonnage(record.sessionVolumeKg), detail: `Every working set added up · ${dayLabel(record.sessionVolumeDate)}` }
                : null,
              record.mostReps !== null && record.heaviestKg !== null ? { label: 'Most reps', value: repsWords([record.mostReps]), detail: 'In one set at body weight' } : null,
            ]
              .filter((row): row is { label: string; value: string; detail: string } => row !== null)
              .map((row, index) => (
                <View key={row.label} style={[styles.row, index > 0 && styles.rowLine]} accessible accessibilityLabel={`${row.label}: ${row.value}. ${row.detail}`}>
                  <View style={styles.flex}>
                    <Txt variant="body">{row.label}</Txt>
                    <Txt variant="footnote" color={color.labelSecondary}>
                      {row.detail}
                    </Txt>
                  </View>
                  <Txt variant="headline">{row.value}</Txt>
                </View>
              ))}
          </View>
        </>
      )}

      {reps.length > 0 && (
        <>
          <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            Rep records
          </Txt>
          <View style={styles.group}>
            {reps.map((row, index) => (
              <View
                key={row.reps}
                style={[styles.row, index > 0 && styles.rowLine]}
                accessible
                accessibilityLabel={`${repsWords([row.reps])}: ${weightOf(row.kg)}, ${dayLabel(row.set.date)}`}
              >
                <Txt variant="body" style={styles.repCount}>
                  {repsWords([row.reps])}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary} style={styles.flex}>
                  {dayLabel(row.set.date)}
                </Txt>
                <Txt variant="headline">{weightOf(row.kg)}</Txt>
              </View>
            ))}
          </View>
          <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
            Your heaviest weight for each rep count, up to 20. Weights beaten by a heavier set with more reps aren’t shown.
          </Txt>
        </>
      )}

      {moments.length > 0 && (
        <>
          <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            Record history
          </Txt>
          <View style={styles.group}>
            {moments.map((moment, index) => (
              <Pressable
                key={`${moment.sessionId}-${moment.kind}`}
                onPress={() => router.push({ pathname: '/feed/[id]', params: { id: moment.sessionId } })}
                accessibilityRole="link"
                accessibilityLabel={`${dayLabel(moment.date)}, ${RECORD_WORD[moment.kind]}: ${moment.line}, in ${moment.name}. Open the workout`}
                style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
              >
                <Txt variant="footnote" color={color.labelSecondary} style={styles.date}>
                  {dayLabel(moment.date)}
                </Txt>
                <View style={styles.flex}>
                  <View style={styles.momentHead}>
                    <Icon name="trophy" size={12} color={color.maybeInk} />
                    <Txt variant="footnote" color={color.maybeInk} style={face('semibold')}>
                      {RECORD_WORD[moment.kind]}
                    </Txt>
                  </View>
                  <Txt variant="subhead">{moment.line}</Txt>
                  <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                    {moment.name}
                  </Txt>
                </View>
                <Icon name="chevron" size={13} color={color.labelTertiary} />
              </Pressable>
            ))}
          </View>
        </>
      )}

      {billing.isPro ? (
        <View style={styles.card}>
          {/* What the chart follows: the estimated 1-rep max, the heaviest weight, the biggest set, the day's volume or reps. */}
          {metrics.length > 1 && (
            <View style={styles.metrics} role="radiogroup" accessibilityLabel="What the chart shows">
              {metrics.map((item) => (
                <Chip key={item.id} radio label={item.label} selected={metric === item.id} accessibilityLabel={item.title.toLowerCase().includes(item.label.toLowerCase()) ? item.title : `${item.label}: ${item.title}`} onPress={() => setPicked(item.id)} />
              ))}
            </View>
          )}
          {series.length > 0 ? (
            <ProgressChart
              // Cardio's furthest in your unit, km or mi (kept in metres); a carry's in metres.
              points={metric === 'furthest' && cardio ? shownSeries.map((point) => ({ date: point.date, kg: point.kg / (distanceUnit() === 'mi' ? METRES_PER_MILE : 1000) })) : shownSeries}
              unit={unit}
              title={shownMetric.title}
              count={metric === 'reps' || metric === 'bestReps' ? 'reps' : metric === 'longest' ? 's' : metric === 'furthest' ? (cardio ? distanceUnit() : 'm') : undefined}
              format={metric === 'pace' ? (value) => paceLabel(value, chartPer) : undefined}
              axis={metric === 'pace' ? (value) => clockLabel(Math.round(value)) : undefined}
              lowerBetter={metric === 'pace' || metric === 'help'}
              // A point's workout (the one the day's best came from), to open from its readout.
              onOpen={(index) => {
                const session = log.sessions.find((item) => item.finishedAt === shownSeries[index]?.date);
                if (session) router.push({ pathname: '/feed/[id]', params: { id: session.id } });
              }}
            />
          ) : (
            <Txt variant="subhead" color={color.labelSecondary}>
              {metric === 'e1rm'
                ? 'This chart needs a weighted set of 12 reps or fewer.'
                : metric === 'pace'
                  ? 'This chart needs a set with both a time and a distance.'
                  : metric === 'help'
                    ? 'This chart needs a set done with help.'
                    : metric === 'reps' || metric === 'bestReps' || metric === 'longest' || metric === 'furthest'
                      ? 'Nothing logged yet.'
                      : 'This chart needs a set with a weight on it.'}
            </Txt>
          )}
          {ranges.length > 0 && <Segmented options={CHART_RANGES.filter((item) => ranges.includes(item.id)).map(({ id, label }) => ({ value: id, label }))} value={shownRange} onChange={setRange} />}
          <Txt variant="footnote" color={color.labelSecondary}>
            {measure === 'reps' ? `${shownMetric.about} Your next target shows beside the exercise when you start a workout.` : shownMetric.about}
          </Txt>
          {/* Shown under Main exercises on Progress, with a small line of it. */}
          {series.length > 0 && (
            <PrimaryButton
              label={onProgress ? 'Remove from main exercises' : 'Add to main exercises'}
              icon="pin"
              tone="quiet"
              onPress={() => setPref('mainExercises', togglePin(log.sessions, prefs.mainExercises, exerciseId))}
            />
          )}
        </View>
      ) : (
        <ProOffer
          icon="chart"
          title="See it on a chart"
          body="GymGO Pro charts every exercise over time and suggests what to lift next during your workout."
          onPress={() => openPro('progress')}
        />
      )}

      <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
        Every time
      </Txt>
      <View style={styles.group}>
        {done.length === 0 &&
          (log.status === 'loading' ? (
            <View style={styles.row}>
              <ListSkeleton rows={3} card={false} label="Loading your log" />
            </View>
          ) : (
            <Txt variant="subhead" color={color.labelSecondary} style={styles.row}>
              {log.error ?? 'Not logged yet.'}
            </Txt>
          ))}
        {done.slice(0, everyShown).map((session, index) => {
          const logged = session.exercises.find((item) => item.exerciseId === exerciseId)!;
          const summary = setsSummary(logged.sets, session.unit, addsWeight(exerciseId), exerciseId);
          // How hard it felt, where you rated the sets (RPE, Workout settings): their average, to a half.
          const rpe = averageRpe(logged.sets);
          // A trophy where it set a record, as Record history counts them.
          const records = recordsIn.get(session.id) ?? [];
          // Which workout it was in, and a tap to open it (app/feed/[id].tsx).
          return (
            <Pressable
              key={session.id}
              onPress={() => router.push({ pathname: '/feed/[id]', params: { id: session.id } })}
              accessibilityRole="link"
              accessibilityLabel={`${dayLabel(session.finishedAt)}, ${session.name}: ${summary}.${rpe !== null ? ` RPE ${rpe}.` : ''}${records.length ? ` ${records.join(', ')}.` : ''} Open the workout`}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
            >
              <Txt variant="footnote" color={color.labelSecondary} style={styles.date}>
                {dayLabel(session.finishedAt)}
              </Txt>
              <View style={styles.flex}>
                <Txt variant="subhead">{summary}</Txt>
                <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                  {rpe !== null ? `${session.name} · RPE ${rpe}` : session.name}
                </Txt>
              </View>
              {records.length > 0 && (
                <View style={styles.trophies} aria-hidden>
                  <Icon name="trophy" size={13} color={color.maybeInk} />
                  {records.length > 1 && (
                    <Txt variant="footnote" color={color.maybeInk} style={face('semibold')}>
                      {records.length}
                    </Txt>
                  )}
                </View>
              )}
              <Icon name="chevron" size={13} color={color.labelTertiary} />
            </Pressable>
          );
        })}
      </View>
      {done.length > everyShown && (
        <PrimaryButton label={`Show older (${done.length - everyShown})`} icon="history" tone="quiet" onPress={() => setEveryShown((shown) => shown + EVERY_TIME_ROWS)} />
      )}

      {swaps.length > 0 && (
        <>
          <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            Swap for
          </Txt>
          <View style={styles.group}>
            {swaps.map((swap, index) => (
              <Pressable
                key={swap.id}
                onPress={() => router.push({ pathname: '/progress/[exercise]', params: { exercise: swap.id } })}
                accessibilityRole="button"
                accessibilityLabel={`${swap.name}. ${kitText(swap)}`}
                style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
              >
                <ExerciseTile exerciseId={swap.id} size={40} />
                <View style={styles.flex}>
                  <Txt variant="body">{swap.name}</Txt>
                  <Txt variant="footnote" color={color.labelSecondary}>
                    {kitText(swap)}
                  </Txt>
                </View>
                <Icon name="chevron" size={13} color={color.labelTertiary} />
              </Pressable>
            ))}
          </View>
        </>
      )}

      {/* The saved workouts it's in, and how it's planned there. */}
      <InMyWorkouts exerciseId={exerciseId} />

      <PrimaryButton label="Back" tone="quiet" onPress={() => (router.canGoBack() ? router.back() : router.replace('/progress'))} />
    </PageScroll>
  );
}

/** A labelled row of pills: what it works, what it needs. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.detail}>
      <Txt variant="label" color={color.labelSecondary}>
        {label}
      </Txt>
      <View style={styles.pills}>{children}</View>
    </View>
  );
}

/** A muscle or a piece of kit: `strong` for the muscles it mainly works. */
function Pill({ text, strong = false }: { text: string; strong?: boolean }) {
  return (
    <View style={[styles.pill, strong && styles.pillStrong]}>
      <Txt variant="footnote" color={strong ? color.brandOnTint : color.label} style={strong ? face('semibold') : undefined}>
        {text}
      </Txt>
    </View>
  );
}

function Fact({ label, value, detail, spoken }: { label: string; value: string; detail?: string; spoken?: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={spoken ?? `${label}: ${value}${detail ? `, ${detail}` : ''}`}>
      <Txt variant="caption" color={color.labelSecondary} numberOfLines={1}>
        {label}
      </Txt>
      <Txt variant="headline">{value}</Txt>
      {detail && (
        <Txt variant="caption" color={color.labelSecondary} numberOfLines={1}>
          {detail}
        </Txt>
      )}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[3], paddingBottom: space[8], width: '100%', maxWidth: 640, alignSelf: 'center' },
  flex: { flex: 1 },
  // Up to five tiles: three to a row on a phone, all in one on a wide screen, each wide enough for "52,300 kg".
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  fact: { flexGrow: 1, flexBasis: 100, gap: 2, padding: space[3], borderRadius: radius.lg, backgroundColor: color.plate, ...shadow.plate },
  card: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', padding: space[4], gap: space[3], ...shadow.plate },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start' },
  cardText: { flex: 1, minWidth: 0, gap: space[3] },
  section: { marginTop: space[3], marginLeft: space[4] },
  group: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  date: { width: 80 },
  trophies: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  momentHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  repCount: { width: 76 },
  note: { marginHorizontal: space[4] },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  how: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  detail: { gap: space[2] },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
  option: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  pill: { paddingHorizontal: space[3], paddingVertical: 6, borderRadius: radius.pill, backgroundColor: color.fill },
  pillStrong: { backgroundColor: color.brandTint },
}));
