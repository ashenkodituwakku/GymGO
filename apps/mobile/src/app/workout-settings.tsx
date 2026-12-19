/**
 * Workout settings (Profile → Workouts): how a workout in progress
 * behaves. The rest after each set of an exercise you add, whether a rest
 * starts by itself, RPE, last time's numbers, the count-in before a hold,
 * your units (weight, body measurements, cardio's distance), the week's
 * first day, and the screen staying on. Each is kept on this device as you change it
 * (lib/app-state.tsx prefs), the way iOS's own settings work: no Save.
 */

import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { ChoiceSheet } from '@/components/ChoiceSheet';
import { Group, Row, TILE } from '@/components/ios';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import { color, space, themed } from '@/lib/theme';
import { distanceUnit } from '@/lib/distanceUnit';
import { lengthUnitFor } from '@/lib/bodyMeasures';
import { WEEK_STARTS, firstWeekday, type WeekStart } from '@/lib/weekStart';
import { WARM_UP_STYLES, restLabel, unitFor } from '@/lib/training';

/** The default rests on offer, in seconds; 'own' is each exercise's own suggestion. */
const REST_OPTIONS = ['own', '0', '30', '45', '60', '90', '120', '180', '300'] as const;
type RestOption = (typeof REST_OPTIONS)[number];

/** How a default rest reads: "Suggested", "Off", "1½ min". */
const restDefaultLabel = (seconds: number | null) => (seconds === null ? 'Suggested' : seconds === 0 ? 'Off' : restLabel(seconds));

export default function WorkoutSettingsScreen() {
  useGlassRedraw();
  usePageTitle('Workout settings');
  const { prefs, setPref } = useApp();
  const [choosingRest, setChoosingRest] = useState(false);
  const [choosing, setChoosing] = useState<'distance' | 'weight' | 'length' | 'week' | 'warmups' | null>(null);
  const warmUpsNow = prefs.warmUps ?? 'standard';
  const weightNow = unitFor(prefs.country);
  const lengthNow = lengthUnitFor(weightNow);
  const restNow: RestOption = prefs.restDefault === null ? 'own' : (REST_OPTIONS.find((option) => option === String(prefs.restDefault)) ?? 'own');

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: 'Workout settings' }} />
      <Group header="Rest timer" footer="Change any exercise’s rest during a workout with its Rest button.">
        <Row
          icon="timer"
          tile={TILE.blue}
          title="Rest for exercises you add"
          subtitle={prefs.restDefault === null ? 'Each exercise’s own: 1½ min for big lifts, 1 min for smaller moves' : undefined}
          value={restDefaultLabel(prefs.restDefault)}
          onPress={() => {
            haptic.select();
            setChoosingRest(true);
          }}
        />
        <Row
          icon="play"
          tile={TILE.green}
          title="Start rest after each set"
          subtitle={prefs.autoRest ? undefined : 'Start one yourself at the top of the workout'}
          toggle={{ value: prefs.autoRest, onChange: (value) => setPref('autoRest', value) }}
        />
      </Group>

      <Group header="Sets">
        <Row
          icon="flame"
          tile={TILE.orange}
          title="RPE on sets"
          subtitle={prefs.rpe ? 'Rate each set from 6 to 10 by reps left in the tank' : 'Off'}
          toggle={{ value: prefs.rpe, onChange: (value) => setPref('rpe', value) }}
        />
        <Row
          icon="thermometer"
          tile={TILE.green}
          title="Warm-ups"
          subtitle={WARM_UP_STYLES.find((item) => item.id === warmUpsNow)!.about}
          value={WARM_UP_STYLES.find((item) => item.id === warmUpsNow)!.label}
          onPress={() => {
            haptic.select();
            setChoosing('warmups');
          }}
        />
        <Row
          icon="history"
          tile={TILE.indigo}
          title="Last time from the same workout"
          subtitle={prefs.sameWorkoutPrevious ? 'A saved workout shows its own last numbers first' : 'Last time you did each exercise, in any workout'}
          toggle={{ value: prefs.sameWorkoutPrevious, onChange: (value) => setPref('sameWorkoutPrevious', value) }}
        />
        <Row
          icon="clock"
          tile={TILE.pink}
          title="Count in timed holds"
          subtitle={prefs.countIn ? '3, 2, 1 before the stopwatch starts, to get into position' : 'The stopwatch starts as you tap it'}
          toggle={{ value: prefs.countIn, onChange: (value) => setPref('countIn', value) }}
        />
        <Row
          icon="list"
          tile={TILE.teal}
          title="Scroll to the next exercise"
          subtitle={prefs.scrollNext ? 'After its last set, and between the exercises of a superset' : 'The page stays where it is'}
          toggle={{ value: prefs.scrollNext, onChange: (value) => setPref('scrollNext', value) }}
        />
      </Group>

      <Group header="Units" footer="Distance is a treadmill’s or bike’s, with its pace. A rower and a carry stay in metres.">
        <Row
          icon="plates"
          tile={TILE.indigo}
          title="Weight"
          value={weightNow === 'lb' ? 'Pounds' : 'Kilograms'}
          onPress={() => {
            haptic.select();
            setChoosing('weight');
          }}
        />
        <Row
          icon="body"
          tile={TILE.pink}
          title="Body measurements"
          value={lengthNow === 'in' ? 'Inches' : 'Centimetres'}
          onPress={() => {
            haptic.select();
            setChoosing('length');
          }}
        />
        <Row
          icon="map"
          tile={TILE.green}
          title="Distance"
          value={distanceUnit() === 'mi' ? 'Miles' : 'Kilometres'}
          onPress={() => {
            haptic.select();
            setChoosing('distance');
          }}
        />
      </Group>

      <Group header="Calendar" footer="Your calendar, weekly charts, week goal and streak count weeks from it.">
        <Row
          icon="calendar"
          tile={TILE.blue}
          title="First day of the week"
          value={WEEK_STARTS.find((item) => item.day === firstWeekday())!.label}
          onPress={() => {
            haptic.select();
            setChoosing('week');
          }}
        />
      </Group>

      <Group header="Screen">
        <Row
          icon="sunrise"
          tile={TILE.orange}
          title="Keep the screen on"
          subtitle={prefs.keepAwake ? 'While a workout is open, so it doesn’t lock between sets' : 'It locks as it usually would'}
          toggle={{ value: prefs.keepAwake, onChange: (value) => setPref('keepAwake', value) }}
        />
      </Group>

      {choosing === 'distance' && (
        <ChoiceSheet
          title="Distance"
          message="For a treadmill or bike."
          options={[
            { key: 'km', label: 'Kilometres' },
            { key: 'mi', label: 'Miles' },
          ]}
          selected={distanceUnit()}
          onPick={(unit) => setPref('distance', unit)}
          onClose={() => setChoosing(null)}
        />
      )}
      {choosing === 'weight' && (
        <ChoiceSheet
          title="Weight"
          message="For your workouts, records, charts and body weight."
          options={[
            { key: 'kg', label: 'Kilograms' },
            { key: 'lb', label: 'Pounds' },
          ]}
          selected={weightNow}
          onPick={(unit) => setPref('weight', unit)}
          onClose={() => setChoosing(null)}
        />
      )}
      {choosing === 'length' && (
        <ChoiceSheet
          title="Body measurements"
          options={[
            { key: 'cm', label: 'Centimetres' },
            { key: 'in', label: 'Inches' },
          ]}
          selected={lengthNow}
          onPick={(unit) => setPref('length', unit)}
          onClose={() => setChoosing(null)}
        />
      )}
      {choosing === 'warmups' && (
        <ChoiceSheet
          title="Warm-ups"
          message="What Add warm-ups puts before your first working set. With dumbbells or a machine, one step fewer."
          options={[
            { key: 'quick', label: 'Quick (2 sets)' },
            { key: 'standard', label: 'Standard (4 sets)' },
            { key: 'thorough', label: 'Thorough (5 sets)' },
          ]}
          selected={warmUpsNow}
          onPick={(style) => setPref('warmUps', style)}
          onClose={() => setChoosing(null)}
        />
      )}
      {choosing === 'week' && (
        <ChoiceSheet
          title="First day of the week"
          options={WEEK_STARTS.map((item) => ({ key: String(item.day), label: item.label }))}
          selected={String(firstWeekday())}
          onPick={(day) => setPref('weekStart', Number(day) as WeekStart)}
          onClose={() => setChoosing(null)}
        />
      )}
      {choosingRest && (
        <ChoiceSheet
          title="Rest for exercises you add"
          message="The rest after each set of an exercise you add to a workout, or put in an empty one."
          options={REST_OPTIONS.map((option) => ({
            key: option,
            label: option === 'own' ? 'Suggested for each exercise' : option === '0' ? 'No rest' : restLabel(Number(option)),
          }))}
          selected={restNow}
          onPick={(option) => setPref('restDefault', option === 'own' ? null : Number(option))}
          onClose={() => setChoosingRest(false)}
        />
      )}
    </PageScroll>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    // Space between the groups, as on Profile: a group's footnote ran into the next one's heading.
    content: { padding: space[4], paddingBottom: space[8], gap: space[5], width: '100%', maxWidth: 560, alignSelf: 'center' },
  }),
);
