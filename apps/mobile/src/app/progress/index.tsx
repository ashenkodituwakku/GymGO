/**
 * Progress: your streak, your week against your goal, your records for every
 * exercise, your milestones, and every session you've logged. All free; the
 * chart for each exercise, your main exercises and the muscle balance are
 * Pro.
 */

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Columns, useTwoColumns, useWideContent } from '@/components/Columns';
import { GLIDE, Pressable } from '@/components/motion';
import { Icon } from '@/components/Icon';
import { useGlassRedraw } from '@/components/Redrawn';
import { MilestonesCard, MuscleBalanceCard, WeekCard } from '@/components/TrainingInsights';
import { CountUp } from '@/components/CountUp';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { PrimaryButton, Segmented, Txt, LiveLine } from '@/components/ui';
import { Group, Row, RowChevron, TILE } from '@/components/ios';
import { SkylineCard } from '@/components/solid/SkylineCard';
import { ListSkeleton } from '@/components/Skeleton';
import { focusNextWhenGone } from '@/lib/focusNext';
import { matchesWorkout, recordsByWorkout, totalsLine, totalsOf, weekRecap } from '@/lib/insights';
import { dayKey, monthLabelOf } from '@/lib/calendar';
import { SearchField } from '@/components/SearchField';
import { useCollection } from '@/lib/useCollection';
import { useActiveSessionName } from '@/lib/activeSession';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { dateLabel, timeLabel } from '@/lib/copy';
import { haptic } from '@/lib/haptics';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import {
  distanceLabel,
  durationLabel,
  formatWeight,
  fromKg,
  personalRecords,
  sessionsByDay,
  sessionsThisWeek,
  setCount,
  setsSummary,
  unitFor,
  volumeKg,
  streakOf,
  secondsLabel,
  type TrainingSession,
  recordsTimeline,
} from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';
import { downloadTrainingCsv } from '@/lib/exportData';
import { addsWeight, exerciseName } from '@/lib/workout';
import { usePageTitle } from '@/lib/pageTitle';
import { loadReminders } from '@/lib/reminders';
import { PageScroll } from '@/components/PageScroll';
import { SessionNote } from '@/components/SessionNote';
import { ProOffer } from '@/components/ProOffer';
import { ScreenOptions } from '@/components/ScreenOptions';
import { BodyWeightCard } from '@/components/BodyWeightCard';
import { RecoveryMap } from '@/components/RecoveryMap';
import { RECORD_WORD, recentRecords } from '@/lib/records';
import { forgetWorkoutPhotos } from '@/lib/workoutPhotos';
import { MainExercises } from '@/components/MainExercises';
import { LIMITED } from '@/lib/limited';
import { useTapAgain, AGAIN } from '@/lib/tapAgain';

const nameOf = exerciseName;
/** "65 kg × 6" on one line: a narrow phone wraps before it, not inside it. */
const keepTogether = (text: string) => text.replace(/ /g, '\u00A0');
/** How many days of history show at first, and how many more each "Show older" adds. */
const HISTORY_DAYS = 14;
/** How many exercises' icons a closed workout shows before "+2". */
const STRIP = 6;
/** When a session started, as "6:40 pm": the day it was is the heading above it. */
const startTime = (iso: string) => {
  const started = new Date(iso);
  return timeLabel(started.getHours() * 60 + started.getMinutes());
};

export default function ProgressScreen() {
  useGlassRedraw();
  const twoColumns = useTwoColumns();
  const wide = useWideContent();
  usePageTitle('Progress');
  const { account, prefs, setPref, billing, openPro } = useApp();
  // Kept while the server is away too: loading then fails and says so,
  // where a missing token would ask a signed-in person to sign in.
  const token = account.token;
  const log = useTrainingLog(token);
  const known = log.status === 'ready';
  // Pro's streak freeze carries the run through one missed week a month; on Free, what one would have kept.
  const streak = useMemo(() => streakOf(log.sessions, new Date(), billing.isPro), [log.sessions, billing.isPro]);
  const couldKeep = useMemo(() => (billing.isPro ? null : streakOf(log.sessions, new Date(), true)), [log.sessions, billing.isPro]);
  // Whether a workout's going: a name, so Progress isn't drawn again with each set ticked under it.
  const active = useActiveSessionName() !== null;
  const router = useRouter();
  const unit = unitFor(prefs.country);
  // Whether training reminders are on, read again each time Progress comes back into view (after Reminders).
  const [remindersOn, setRemindersOn] = useState<boolean | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return;
      void loadReminders().then((kept) => setRemindersOn(kept.on));
    }, []),
  );
  // Your week as a picture to share: this week's, or last week's until this one has something.
  const { gyms } = useCollection();
  const recap = useMemo(() => weekRecap(log.sessions, gyms), [log.sessions, gyms]);
  // Your records, the ones you do most first; or the ones done lately, or A to Z.
  const [recordOrder, setRecordOrder] = useState<'most' | 'recent' | 'name'>('most');
  const records = useMemo(() => {
    const last = new Map<string, number>();
    for (const session of log.sessions) {
      const at = Date.parse(session.finishedAt);
      for (const logged of session.exercises) if (at > (last.get(logged.exerciseId) ?? 0)) last.set(logged.exerciseId, at);
    }
    const byName = (a: string, b: string) => nameOf(a).localeCompare(nameOf(b));
    return [...personalRecords(log.sessions)].sort((a, b) =>
      recordOrder === 'name'
        ? byName(a[0], b[0])
        : recordOrder === 'recent'
          ? (last.get(b[0]) ?? 0) - (last.get(a[0]) ?? 0) || byName(a[0], b[0])
          : b[1].sessions - a[1].sessions || byName(a[0], b[0]),
    );
  }, [log.sessions, recordOrder]);
  // History, or what a search of it finds (by name, gym, note or exercise).
  const [query, setQuery] = useState('');
  const found = useMemo(() => (query.trim() ? log.sessions.filter((session) => matchesWorkout(session, query)) : null), [log.sessions, query]);
  const days = useMemo(() => sessionsByDay(found ?? log.sessions), [log.sessions, found]);
  // Each month's totals, of what's listed: "December 2026" over its days.
  const monthTotals = useMemo(() => {
    const byMonth = new Map<string, TrainingSession[]>();
    for (const session of found ?? log.sessions) {
      const key = dayKey(new Date(session.finishedAt)).slice(0, 7);
      byMonth.set(key, [...(byMonth.get(key) ?? []), session]);
    }
    return new Map([...byMonth].map(([key, sessions]) => [key, totalsOf(sessions)]));
  }, [log.sessions, found]);
  // A line for the Lifetime card: workouts and weight, all told.
  const lifetimeLine = useMemo(() => {
    const kg = log.sessions.reduce((sum, session) => sum + volumeKg(session), 0);
    const lifted = Math.round(fromKg(kg, unit));
    return `${log.sessions.length.toLocaleString('en')} workout${log.sessions.length === 1 ? '' : 's'}${lifted > 0 ? ` · ${lifted.toLocaleString('en')} ${unit} lifted` : ''}`;
  }, [log.sessions, unit]);
  // The latest days first, more on request: a year's log drawn at once (each
  // workout with its icons) would keep a phone busy for nothing.
  const [shownDays, setShownDays] = useState(HISTORY_DAYS);
  const olderSessions = days.slice(shownDays).reduce((sum, day) => sum + day.sessions.length, 0);
  // The records each workout broke, in one pass through the log (lib/training.ts recordsTimeline), for the trophies on
  // those shown: Show more reads them from it rather than going through the log again.
  const timeline = useMemo(() => recordsTimeline(log.sessions), [log.sessions]);
  const recent = useMemo(() => recentRecords(log.sessions, timeline), [log.sessions, timeline]);
  const recordCounts = useMemo(
    () => recordsByWorkout(log.sessions, new Set(days.slice(0, shownDays).flatMap((day) => day.sessions.map((session) => session.id))), timeline),
    [log.sessions, days, shownDays, timeline],
  );
  const [open, setOpen] = useState<string | null>(null);

  const start = active ? (
    <PrimaryButton label="Back to your workout" icon="play" onPress={() => router.push('/train')} />
  ) : (
    <PrimaryButton label="Start a workout" icon="play" onPress={() => router.push({ pathname: '/workout/[id]', params: { id: 'any' } })} />
  );

  if (!token) {
    return (
      <View style={styles.empty}>
        <ScreenOptions options={{ title: 'Progress' }} />
        <Icon name="chart" size={34} color={color.brand} />
        <Txt variant="title2" style={styles.center}>
          Keep a training log
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {LIMITED
            ? 'The full version of GymGO saves every workout, with your records and streak. Workouts, templates and timers work here too.'
            : 'Sign in to save your workouts, records and streak. It’s free.'}
        </Txt>
        {!LIMITED && <PrimaryButton label="Sign in" onPress={() => router.push('/sign-in')} />}
      </View>
    );
  }

  // The page's parts: in one column, in this order; on a computer's wide window, your training on the left and your body beside it.
  const weeksPart = (
    <>
      <Animated.View style={styles.stats}>
        <Stat value={known ? streak.weeks : null} one="week in a row" many="weeks in a row" />
        <View style={styles.statDivider} />
        <Stat value={known ? sessionsThisWeek(log.sessions) : null} one="this week" many="this week" />
        <View style={styles.statDivider} />
        <Stat value={known ? log.sessions.length : null} one="workout" many="workouts" />
      </Animated.View>
      {known && streak.frozen.length > 0 && (
        <View style={styles.freeze} accessible>
          <Icon name="flame" size={18} color={color.brandOnTint} />
          <Txt variant="footnote" color={color.labelSecondaryOnTint} style={styles.flex}>
            {`Streak freeze used for the week${streak.frozen.length > 1 ? 's' : ''} of ${streak.frozen
              .map((monday) => new Date(monday).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))
              .join(' and ')}. Your streak continues. Pro covers 1 missed week a month.`}
          </Txt>
        </View>
      )}
      {known && couldKeep && couldKeep.weeks > streak.weeks && (
        <Pressable onPress={() => openPro('freeze')} accessibilityRole="button" style={({ pressed }) => [styles.freeze, pressed && { opacity: 0.7 }]}>
          <Icon name="flame" size={18} color={color.brandOnTint} />
          <Txt variant="footnote" color={color.labelSecondaryOnTint} style={styles.flex}>
            {`A streak freeze would have saved your ${couldKeep.weeks}-week streak. GymGO Pro covers 1 missed week a month.`}
          </Txt>
          <Icon name="chevron" size={13} color={color.labelTertiary} />
        </Pressable>
      )}
      {start}

      {log.status === 'loading' && <ListSkeleton rows={10} label="Loading your log" />}
      <LiveLine>
        {log.error && (
          <View style={styles.problem}>
            <Txt variant="footnote" color={color.dangerInk}>
              {log.error}
            </Txt>
            <PrimaryButton label="Try again" tone="quiet" onPress={log.reload} />
          </View>
        )}
      </LiveLine>
      {log.status === 'ready' && log.sessions.length === 0 && (
        <Txt variant="subhead" color={color.labelSecondary}>
          Nothing logged yet. Build a workout, tap Start, and tick your sets as you go.
        </Txt>
      )}

      {known && (
        <>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            YOUR WEEKS
          </Txt>
          <Animated.View>
            <WeekCard sessions={log.sessions} goal={prefs.weeklyGoal} onGoal={(goal) => setPref('weeklyGoal', goal)} />
          </Animated.View>
          {recap && (
            <PrimaryButton label={recap.which === 'this' ? 'Share your week' : 'Share last week'} tone="quiet" icon="share" onPress={() => router.push('/recap')} />
          )}
          {/* A goal is easier kept with a nudge: offered here while reminders are off (phones only). */}
          {prefs.weeklyGoal !== null && remindersOn === false && (
            <PrimaryButton label="Remind me on training days" tone="quiet" icon="bell" onPress={() => router.push('/reminders')} />
          )}
        </>
      )}
    </>
  );
  const bodyPart = (
    <>
      {known && (
        <>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            YOUR BODY
          </Txt>
          <BodyWeightCard unit={unit} />
          <Pressable
            onPress={() => router.push('/measurements')}
            accessibilityRole="link"
            accessibilityLabel="Body measurements, stored on this device only"
            style={({ pressed }) => [styles.photosRow, pressed && { opacity: 0.8 }]}
          >
            <Icon name="body" size={18} color={color.brand} />
            <View style={styles.photosText}>
              <Txt variant="headline">Body measurements</Txt>
              <Txt variant="footnote" color={color.labelSecondary}>
                Waist, chest, arms and more, on this device only
              </Txt>
            </View>
            <Icon name="chevron" size={13} color={color.labelTertiary} />
          </Pressable>
        </>
      )}

      {known && log.sessions.length > 0 && (
        <Animated.View>
          <RecoveryMap sessions={log.sessions} />
        </Animated.View>
      )}

      {known && log.sessions.length > 0 && (
        <Animated.View>
          <MuscleBalanceCard sessions={log.sessions} isPro={billing.isPro} onPro={() => openPro('balance')} />
        </Animated.View>
      )}
    </>
  );
  const recordsPart = (
    <>
      {log.sessions.length > 0 && (
        <Pressable
          onPress={() => router.push('/calendar')}
          accessibilityRole="link"
          accessibilityLabel="Calendar, every day you trained"
          style={({ pressed }) => [styles.photosRow, pressed && { opacity: 0.8 }]}
        >
          <Icon name="calendar" size={18} color={color.brand} />
          <View style={styles.photosText}>
            <Txt variant="headline">Calendar</Txt>
            <Txt variant="footnote" color={color.labelSecondary}>
              Every day you trained, month by month
            </Txt>
          </View>
          <Icon name="chevron" size={13} color={color.labelTertiary} />
        </Pressable>
      )}

      {log.sessions.length > 0 && (
        <Pressable
          onPress={() => router.push('/month')}
          accessibilityRole="link"
          accessibilityLabel="Monthly report, compared with the month before"
          style={({ pressed }) => [styles.photosRow, pressed && { opacity: 0.8 }]}
        >
          <Icon name="calendar" size={18} color={color.brand} />
          <View style={styles.photosText}>
            <Txt variant="headline">Monthly report</Txt>
            <Txt variant="footnote" color={color.labelSecondary}>
              Compare each month with the one before
            </Txt>
          </View>
          <Icon name="chevron" size={13} color={color.labelTertiary} />
        </Pressable>
      )}

      <Pressable
        onPress={() => router.push('/photos')}
        accessibilityRole="link"
        accessibilityLabel="Progress photos, kept on this device only"
        style={({ pressed }) => [styles.photosRow, pressed && { opacity: 0.8 }]}
      >
        <Icon name="photo" size={18} color={color.brand} />
        <View style={styles.photosText}>
          <Txt variant="headline">Progress photos</Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            Stored on this device only
          </Txt>
        </View>
        <Icon name="chevron" size={13} color={color.labelTertiary} />
      </Pressable>

      {/* Your main lifts at a glance, each with a small line of it (Pro, as the exercise charts are). */}
      {billing.isPro && records.length > 0 && (
        <>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            MAIN EXERCISES
          </Txt>
          <MainExercises sessions={log.sessions} pinned={prefs.mainExercises} unit={unit} />
        </>
      )}

      {/* The latest records broken, across every exercise: what's moving lately. */}
      {recent.length > 0 && (
        <>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            RECENT RECORDS
          </Txt>
          <View style={styles.group}>
            {recent.map((record, index) => (
              <Pressable
                key={`${record.sessionId}-${record.exerciseId}`}
                onPress={() => router.push({ pathname: '/progress/[exercise]', params: { exercise: record.exerciseId } })}
                accessibilityRole="button"
                accessibilityLabel={`${nameOf(record.exerciseId)}: ${RECORD_WORD[record.kind].toLowerCase()}${record.line ? `, ${record.line}` : ''}, ${dateLabel(record.date)}`}
                style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
              >
                <ExerciseTile exerciseId={record.exerciseId} size={40} />
                <View style={styles.flex}>
                  <Txt variant="body" style={face('medium')} numberOfLines={1}>
                    {nameOf(record.exerciseId)}
                  </Txt>
                  <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                    {record.line ? `${RECORD_WORD[record.kind]} · ${keepTogether(record.line)}` : RECORD_WORD[record.kind]}
                  </Txt>
                </View>
                <Icon name="trophy" size={15} color={color.maybeInk} />
                <Txt variant="footnote" color={color.labelSecondary} style={styles.recentDate}>
                  {dateLabel(record.date)}
                </Txt>
              </Pressable>
            ))}
          </View>
        </>
      )}

      {records.length > 0 && (
        <>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            YOUR RECORDS
          </Txt>
          {records.length > 3 && (
            <Segmented
              options={[
                { value: 'most', label: 'Most done' },
                { value: 'recent', label: 'Recent' },
                { value: 'name', label: 'A to Z' },
              ]}
              value={recordOrder}
              onChange={setRecordOrder}
            />
          )}
          <Animated.View layout={GLIDE} style={styles.group}>
            {records.map(([exerciseId, record], index) => {
              const best = record.heaviestSet;
              return (
                <Pressable
                  key={exerciseId}
                  onPress={() => router.push({ pathname: '/progress/[exercise]', params: { exercise: exerciseId } })}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && { backgroundColor: color.fill }]}
                >
                  <ExerciseTile exerciseId={exerciseId} size={40} />
                  <View style={styles.flex}>
                    <Txt variant="body" style={face('medium')}>
                      {nameOf(exerciseId)}
                    </Txt>
                    <Txt variant="footnote" color={color.labelSecondary}>
                      {best
                        ? `Heaviest ${keepTogether(`${formatWeight(Number(fromKg(record.heaviestKg!, unit).toFixed(1)), unit)} × ${best.reps}`)}`
                        : record.mostReps !== null
                          ? `Most reps ${record.mostReps}`
                          : record.leastAssistKg !== null && record.leastAssistSet
                            ? `Least help ${keepTogether(`${formatWeight(Number(fromKg(record.leastAssistKg, unit).toFixed(1)), unit)} × ${record.leastAssistSet.reps}`)}`
                            : record.longestSeconds !== null
                              ? `Longest ${secondsLabel(record.longestSeconds)}`
                              : record.furthestMetres !== null
                                ? `Furthest ${distanceLabel(record.furthestMetres)}`
                                : 'No sets yet'}
                    </Txt>
                  </View>
                  {/* The estimated 1-rep max on the right, the figure to watch grow. */}
                  {record.e1rmKg !== null && (
                    <View style={styles.max} accessible accessibilityLabel={`1-rep max about ${formatWeight(Math.round(fromKg(record.e1rmKg, unit)), unit)}`}>
                      <Txt variant="headline" style={styles.figure}>
                        {`≈ ${formatWeight(Math.round(fromKg(record.e1rmKg, unit)), unit)}`}
                      </Txt>
                      <Txt variant="caption" color={color.labelSecondary}>
                        1-rep max
                      </Txt>
                    </View>
                  )}
                  <Icon name="chevron" size={13} color={color.labelTertiary} />
                </Pressable>
              );
            })}
          </Animated.View>
        </>
      )}
    </>
  );
  const milestonesPart = (
    <>
      {known && log.sessions.length > 0 && (
        <>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            MILESTONES
          </Txt>
          <Animated.View>
            <MilestonesCard sessions={log.sessions} onOpen={(medal) => router.push({ pathname: '/medals', params: { m: medal } })} />
          </Animated.View>
          <SkylineCard sessions={log.sessions} />
          {/* Your lifetime in numbers: a page of its own with Pro, an offer without. */}
          {billing.isPro ? (
            <Pressable
              onPress={() => router.push('/lifetime')}
              accessibilityRole="button"
              accessibilityLabel={`Your lifetime: ${lifetimeLine}. Open`}
              style={({ pressed }) => [styles.lifetime, pressed && { opacity: 0.8 }]}
            >
              <View style={styles.lifetimeMark}>
                <Icon name="trophy" size={18} color={color.brand} />
              </View>
              <View style={styles.flex}>
                <Txt variant="headline">Your lifetime</Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {lifetimeLine}
                </Txt>
              </View>
              <Icon name="chevron" size={13} color={color.labelTertiary} />
            </Pressable>
          ) : (
            <ProOffer
              icon="trophy"
              title="Your lifetime in numbers"
              body="See your all-time totals and favourite exercises."
              onPress={() => openPro('lifetime')}
            />
          )}
        </>
      )}
    </>
  );
  const historyPart = (
    <>
      {log.sessions.length > 0 && (
        <>
          <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.section}>
            HISTORY
          </Txt>
          {log.sessions.length > 1 && (
            <SearchField value={query} onChange={setQuery} placeholder="Search your workouts" accessibilityLabel="Search your workouts by name, gym, note or exercise" />
          )}
          <LiveLine>
            {found && (
              <Txt variant="footnote" color={color.labelSecondary} style={styles.dayLabel}>
                {found.length === 0 ? `No workouts match “${query.trim()}”.` : `${found.length} ${found.length === 1 ? 'workout' : 'workouts'} found`}
              </Txt>
            )}
          </LiveLine>
          <Animated.View layout={GLIDE} style={styles.days}>
            {days.slice(0, shownDays).map((day, at, shown) => {
              // A heading where a month starts, with its totals.
              const monthOf = (of: (typeof shown)[number]) => dayKey(new Date(of.sessions[0]!.finishedAt)).slice(0, 7);
              const month = monthOf(day);
              const totals = at === 0 || monthOf(shown[at - 1]!) !== month ? monthTotals.get(month) : undefined;
              return (
              <View key={day.key} style={styles.day}>
                {totals && (
                  <View style={[styles.monthHead, at > 0 && styles.monthGap]}>
                    <Txt variant="headline" accessibilityRole="header" level={3}>
                      {monthLabelOf(Number(month.slice(0, 4)), Number(month.slice(5)) - 1)}
                    </Txt>
                    <Txt variant="footnote" color={color.labelSecondary} style={styles.tabular}>
                      {`${totals.workouts} ${totals.workouts === 1 ? 'workout' : 'workouts'} · ${totalsLine(totals, unit)}`}
                    </Txt>
                  </View>
                )}
                <Txt variant="footnote" color={color.labelSecondary} accessibilityRole="header" level={3} style={[face('semibold'), styles.dayLabel]}>
                  {day.label}
                </Txt>
                <View style={styles.group}>
                  {day.sessions.map((session, index) => (
                    <SessionRow
                      key={session.id}
                      session={session}
                      first={index === 0}
                      records={recordCounts.get(session.id) ?? 0}
                      open={open === session.id}
                      onToggle={() => setOpen(open === session.id ? null : session.id)}
                      onDelete={async () => {
                        await api.deleteTraining(token, session.id);
                        void forgetWorkoutPhotos(session.id);
                        log.remove(session.id);
                      }}
                    />
                  ))}
                </View>
              </View>
              );
            })}
          </Animated.View>
        </>
      )}

      {olderSessions > 0 && (
        <PrimaryButton
          label={`Show older workouts (${olderSessions})`}
          icon="history"
          tone="quiet"
          onPress={() => setShownDays((shown) => shown + HISTORY_DAYS)}
        />
      )}
    </>
  );
  const toolsPart = (
    <>
      {/* Tools, as rows to open (Profile lists them the same way), not a stack of buttons. */}
      <Group
        footer={
          known && log.sessions.length > 0
            ? 'The export has a row for every set, for Excel, Numbers or Google Sheets. Apple Health and Google Fit can only be connected from a version of GymGO built for the App Store or Play Store, which Expo Go can’t run; this file is the way to take your log elsewhere until then.'
            : undefined
        }
      >
        <Row icon="plates" tile={TILE.teal} title="Plate calculator" subtitle="What to put on each side of the bar" onPress={() => router.push('/plates')} />
        {known && log.sessions.length > 0 && (
          <Row icon="download" tile={TILE.blue} title="Export your log" subtitle="A CSV file of every set" onPress={() => void downloadTrainingCsv(log.sessions).catch(() => undefined)} />
        )}
        {/* One done without tracking it, typed in afterwards on its day (app/session-edit.tsx). */}
        {account.token && <Row icon="calendar" tile={TILE.green} title="Log a past workout" subtitle="One you did without tracking it" onPress={() => router.push('/session-edit')} />}
        {/* From another workout app's export, or GymGO's own (app/import.tsx). */}
        {account.token && <Row icon="refresh" tile={TILE.indigo} title="Import workouts" subtitle="From another app’s CSV file" onPress={() => router.push('/import')} />}
      </Group>
    </>
  );

  return (
    <PageScroll style={styles.page} contentContainerStyle={[styles.content, wide]}>
      <ScreenOptions options={{ title: 'Progress' }} />
      {twoColumns ? (
        <Columns even gap={space[3]} main={<>{weeksPart}{recordsPart}{historyPart}</>} beside={<>{bodyPart}{milestonesPart}{toolsPart}</>} />
      ) : (
        <>{weeksPart}{bodyPart}{recordsPart}{milestonesPart}{historyPart}{toolsPart}</>
      )}
    </PageScroll>
  );
}

/** `value` is null until the log has loaded: a dash, not a zero, so a log that didn't load doesn't read as no training. */
function Stat({ value, one, many }: { value: number | null; one: string; many: string }) {
  const label = value === 1 ? one : many;
  return (
    <View style={styles.stat} accessible accessibilityLabel={value === null ? `${many}: not loaded` : `${value} ${label}`}>
      {value === null ? (
        <Txt variant="title" style={face('bold')}>
          —
        </Txt>
      ) : (
        <CountUp id={`progress.${many}`} value={value} style={face('bold')} />
      )}
      <Txt variant="caption" color={color.labelSecondary} style={styles.center}>
        {label}
      </Txt>
    </View>
  );
}

function SessionRow({
  session,
  first,
  records,
  open,
  onToggle,
  onDelete,
}: {
  session: TrainingSession;
  first: boolean;
  /** Records it broke, against everything before it. */
  records: number;
  open: boolean;
  onToggle: () => void;
  onDelete: () => Promise<void>;
}) {
  const [confirm, setConfirm] = useTapAgain();
  const [problem, setProblem] = useState<string | null>(null);
  const router = useRouter();
  const volume = fromKg(volumeKg(session), session.unit);
  return (
    <View style={[!first && styles.rowLine]}>
      <Pressable
        onPress={() => {
          haptic.select();
          setConfirm(false);
          onToggle();
        }}
        accessibilityRole="button"
        aria-expanded={open}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.fill }]}
      >
        <View style={styles.flex}>
          <View style={styles.nameLine}>
            <Txt variant="body" style={styles.nameText}>
              {session.name}
            </Txt>
            {records > 0 && (
              <View style={styles.trophy} accessibilityLabel={`${records} ${records === 1 ? 'record' : 'records'}`}>
                <Icon name="trophy" size={12} color={color.maybeInk} />
                <Txt variant="caption" color={color.maybeInk} style={face('semibold')} aria-hidden>
                  {records}
                </Txt>
              </View>
            )}
          </View>
          <Txt variant="footnote" color={color.labelSecondary}>
            {[startTime(session.startedAt), session.gymName ?? null, durationLabel(Date.parse(session.finishedAt) - Date.parse(session.startedAt)), `${setCount(session)} set${setCount(session) === 1 ? '' : 's'}`, volume > 0 ? `${Math.round(volume).toLocaleString()} ${session.unit}` : null]
              .filter(Boolean)
              .join(' · ')}
          </Txt>
          {/* What it was, at a glance: each exercise's icon, closed. */}
          {!open && session.exercises.length > 0 && (
            <View style={styles.strip}>
              {session.exercises.slice(0, STRIP).map((logged, index) => (
                <ExerciseTile key={`${logged.exerciseId}-${index}`} exerciseId={logged.exerciseId} size={26} />
              ))}
              {session.exercises.length > STRIP && (
                <Txt variant="caption" color={color.labelSecondary} style={face('semibold')}>
                  {`+${session.exercises.length - STRIP}`}
                </Txt>
              )}
            </View>
          )}
          {/* The note's first line, closed; the whole note (to edit) when it's open. */}
          {session.note && !open && (
            <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1} style={styles.notePeek}>
              {session.note}
            </Txt>
          )}
        </View>
        <RowChevron expanded={open} />
      </Pressable>
      {open && (
        <View style={styles.detail}>
          <SessionNote session={session} compact />
          {session.exercises.map((logged, index) => (
            <View key={`${logged.exerciseId}-${index}`} style={styles.logged}>
              <ExerciseTile exerciseId={logged.exerciseId} size={32} />
              <View style={styles.flex}>
                <Txt variant="footnote" style={face('semibold')}>
                  {nameOf(logged.exerciseId)}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {setsSummary(logged.sets, session.unit, addsWeight(logged.exerciseId), logged.exerciseId)}
                </Txt>
              </View>
            </View>
          ))}
          <View style={styles.rowActions}>
            {/* Its own page: every set, the muscles it worked, Do it again (app/feed/[id].tsx). */}
            <Pressable
              onPress={() => router.push({ pathname: '/feed/[id]', params: { id: session.id } })}
              accessibilityRole="link"
              accessibilityLabel={`Open ${session.name}`}
              style={styles.delete}
            >
              <Txt variant="footnote" color={color.brand} style={face('semibold')}>
                Open
              </Txt>
            </Pressable>
            {/* A typo, a set forgotten, the wrong unit: changed in place, records and totals following. */}
            <Pressable
              onPress={() => router.push({ pathname: '/session-edit', params: { id: session.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${session.name}`}
              style={styles.delete}
            >
              <Txt variant="footnote" color={color.brand} style={face('semibold')}>
                Edit
              </Txt>
            </Pressable>
            <Pressable
              onPress={(event) => {
                if (!confirm) return setConfirm(true);
                // Focus goes on to what's next, not with the workout (lib/focusNext.ts); if it isn't deleted, it stays here.
                focusNextWhenGone((event as unknown as { currentTarget?: unknown }).currentTarget);
                onDelete().catch(() => setProblem('Couldn’t delete it. Try again.'));
              }}
              accessibilityRole="button"
              style={styles.delete}
            >
              <Txt variant="footnote" color={color.dangerInk} style={face('semibold')}>
                {confirm ? `${AGAIN} to delete this workout` : 'Delete'}
              </Txt>
            </Pressable>
          </View>
          <LiveLine>
            {problem && (
              <Txt variant="footnote" color={color.dangerInk}>
                {problem}
              </Txt>
            )}
          </LiveLine>
        </View>
      )}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  photosRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  photosText: { flex: 1, minWidth: 0, gap: 2 },
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[3], paddingBottom: space[8], width: '100%', maxWidth: 640, alignSelf: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[6], backgroundColor: color.groupedBackground },
  center: { textAlign: 'center' },
  flex: { flex: 1, gap: 2 },
  // One card, its three figures parted by hairlines: calmer than three boxes.
  stats: { flexDirection: 'row', borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space[3] },
  statDivider: { width: StyleSheet.hairlineWidth, marginVertical: space[3], backgroundColor: color.separator },
  freeze: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], borderRadius: radius.lg, backgroundColor: color.brandTint },
  problem: { gap: space[2] },
  section: { marginTop: space[3], marginLeft: space[4] },
  days: { gap: space[4] },
  day: { gap: space[2] },
  dayLabel: { marginLeft: space[4] },
  monthHead: { gap: 2, marginLeft: space[4] },
  monthGap: { marginTop: space[3] },
  tabular: { fontVariant: ['tabular-nums'] },
  recentDate: { minWidth: 44, textAlign: 'right' },
  group: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  notePeek: { fontStyle: 'italic' },
  max: { alignItems: 'flex-end' },
  figure: { fontVariant: ['tabular-nums'] },
  lifetime: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  lifetimeMark: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  strip: { flexDirection: 'row', alignItems: 'center', gap: space[1], marginTop: space[1] },
  logged: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: 2 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  detail: { paddingHorizontal: space[4], paddingBottom: space[3], gap: space[2] },
  delete: { alignSelf: 'flex-start', paddingVertical: space[2] },
  rowActions: { flexDirection: 'row', gap: space[5] },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  nameText: { flexShrink: 1 },
  trophy: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: color.maybeTint },
}));
