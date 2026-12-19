/**
 * My workouts: the plans you've saved to your account (a Pro feature). They
 * stay here if Pro ends; only saving new ones stops. Sorted into folders
 * of your own (lib/workoutFolders.ts, app/workout-folder.tsx), each one
 * folding away, and in the order you put them (Reorder); moving, renaming
 * and reordering are tidying, so they work on Free too.
 */

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Pressable } from '@/components/motion';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { Icon } from '@/components/Icon';
import { HeroMark } from '@/components/HeroMark';
import { Group, Row, TILE } from '@/components/ios';
import { useGlassRedraw } from '@/components/Redrawn';
import { PrimaryButton, Txt, LiveLine } from '@/components/ui';
import { ListSkeleton } from '@/components/Skeleton';
import { ReorderSheet } from '@/components/ReorderSheet';
import { leadExercise } from '@/lib/exerciseGlyphs';
import { useActiveSessionGlance } from '@/lib/activeSession';
import { api, failureText, type SavedWorkout } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import { libraryDetails, libraryTitle, startSavedWorkout, doneLine, workoutUse } from '@/lib/savedWorkouts';
import { useTrainingLog } from '@/lib/useTraining';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { unitFor } from '@/lib/training';
import { usePageTitle } from '@/lib/pageTitle';
import { groupByFolder } from '@/lib/workoutFolders';
import { PageScroll } from '@/components/PageScroll';
import { LIMITED } from '@/lib/limited';

export default function MyWorkouts() {
  useGlassRedraw();
  usePageTitle('My workouts');
  const { account, billing, openPro, prefs } = useApp();
  const active = useActiveSessionGlance();
  // A 320-point phone: the Start button goes round, to give the workout's name the room.
  const narrow = useWindowDimensions().width < 360;
  const router = useRouter();
  const [workouts, setWorkouts] = useState<SavedWorkout[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Folders folded away on this visit.
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  // The order sheet, open.
  const [ordering, setOrdering] = useState(false);
  // Kept while the server is away too: loading then fails and says so,
  // where a missing token would ask a signed-in person to sign in.
  const token = account.token;
  // How often each has been done, and when last, from your log.
  const log = useTrainingLog(token);
  const use = useMemo(() => workoutUse(log.sessions), [log.sessions]);

  // Reload whenever the screen shows, so a delete on the next screen is reflected.
  const load = useCallback(() => {
    if (!token) return;
    api
      .workouts(token)
      .then((result) => {
        setWorkouts(result.workouts);
        setProblem(null);
      })
      .catch((error: unknown) => setProblem(failureText(error, 'Couldn’t connect to GymGO to load your saved workouts.')));
  }, [token]);
  useFocusEffect(load);

  if (!token) {
    return (
      <View style={styles.empty}>
        <Txt variant="title2">Your workouts</Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {LIMITED ? 'Saving workouts comes with the full version of GymGO.' : 'Sign in to see the workouts you’ve saved.'}
        </Txt>
        {!LIMITED && <PrimaryButton label="Sign in" onPress={() => router.push('/sign-in')} />}
      </View>
    );
  }

  const details = workouts ? libraryDetails(workouts) : new Map<string, string>();
  const start = (workout: SavedWorkout) => {
    haptic.success();
    startSavedWorkout(workout, unitFor(prefs.country));
    router.push('/train');
  };

  const groups = workouts ? groupByFolder(workouts) : [];
  const row = (workout: SavedWorkout, index: number): ReactNode => {
              const title = libraryTitle(workout.name, workout.plan.gymName);
              return (
                <View key={workout.id} style={[styles.row, index > 0 && styles.rowLine]}>
                  <Pressable
                    onPress={() => router.push({ pathname: '/workouts/[id]', params: { id: workout.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`${title}, ${details.get(workout.id) ?? ''}${use.get(workout.id) ? `. ${doneLine(use.get(workout.id)!)}` : ''}`}
                    style={({ pressed }) => [styles.open, pressed && styles.pressed]}
                  >
                    <ExerciseTile exerciseId={leadExercise(workout.plan.items.map((item) => item.exerciseId))} size={46} />
                    <View style={styles.flex}>
                      {/* Up to three lines: beside the Start button, wider text (WCAG 1.4.12) needed more than two. */}
                      <Txt variant="headline" numberOfLines={3}>
                        {title}
                      </Txt>
                      <Txt variant="footnote" color={color.labelSecondary} numberOfLines={3}>
                        {details.get(workout.id)}
                      </Txt>
                      {use.get(workout.id) && (
                        <Txt variant="footnote" color={color.labelSecondary}>
                          {doneLine(use.get(workout.id)!)}
                        </Txt>
                      )}
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => router.push({ pathname: '/workout-folder', params: { id: workout.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={workout.folder ? `Move ${title} out of ${workout.folder} or to another folder` : `Move ${title} to a folder`}
                    hitSlop={6}
                    style={({ pressed }) => [styles.folderButton, pressed && styles.pressed]}
                  >
                    <Icon name="folder" size={15} color={color.labelSecondary} />
                  </Pressable>
                  {!active && (
                    <Pressable
                      onPress={() => start(workout)}
                      accessibilityRole="button"
                      accessibilityLabel={`Start ${title}`}
                      hitSlop={6}
                      style={({ pressed }) => [styles.startPill, narrow && styles.startRound, pressed && styles.pressed]}
                    >
                      <Icon name="play" size={13} color={color.brandOnTint} />
                      {/* On a narrow phone the button is its ▷ alone, as on Workout, so the name has the room. */}
                      {!narrow && (
                        <Txt variant="subhead" color={color.brandOnTint} style={face('semibold')}>
                          Start
                        </Txt>
                      )}
                    </Pressable>
                  )}
                </View>
              );
  };

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      {active && (
        <Pressable onPress={() => router.push('/train')} accessibilityRole="button" style={styles.notice}>
          <Txt variant="footnote" color={color.labelSecondary}>
            {active.name} is in progress. <Txt variant="footnote" color={color.brandOnTint}>Back to it ›</Txt>
          </Txt>
        </Pressable>
      )}
      <LiveLine>
        {problem && (
          <View style={styles.problem}>
            <Txt variant="footnote" color={color.dangerInk}>
              {problem}
            </Txt>
            {workouts === null && <PrimaryButton label="Try again" icon="refresh" tone="quiet" onPress={load} />}
          </View>
        )}
      </LiveLine>
      {!billing.isPro && workouts !== null && workouts.length > 0 && (
        <Pressable onPress={() => openPro('workouts')} accessibilityRole="button" style={styles.notice}>
          <Txt variant="footnote" color={color.labelSecondary}>
            Your workouts stay here. Saving new ones is part of GymGO Pro. <Txt variant="footnote" color={color.brandOnTint}>See Pro ›</Txt>
          </Txt>
        </Pressable>
      )}
      {workouts === null && !problem && <ListSkeleton rows={3} label="Loading your workouts" />}
      {workouts !== null && workouts.length === 0 && (
        <View style={styles.emptyCard}>
          <HeroMark icon="workout" />
          <Txt variant="title2" style={styles.center}>
            No saved workouts yet
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
            {billing.isPro ? 'Make one of your own, or build one and tap Save.' : 'With GymGO Pro, the workouts you make or build are kept here.'}
          </Txt>
          <PrimaryButton label="Make your own" icon="plus" onPress={() => router.push('/workout-edit')} />
          <PrimaryButton label="Build one from muscles" icon="body" tone="quiet" onPress={() => router.push({ pathname: '/workout/[id]', params: { id: 'any' } })} />
          <Pressable onPress={() => router.push('/templates')} accessibilityRole="link" style={styles.textLink}>
            <Txt variant="subhead" color={color.brand} style={face('semibold')}>
              Or start from a template
            </Txt>
          </Pressable>
        </View>
      )}
      {workouts !== null && workouts.length > 0 && (
        <>
          {groups.map((group) => {
            const open = group.folder === null || !folded.has(group.folder);
            const count = group.workouts.length;
            return (
              <View key={group.folder ?? '-'} style={styles.section}>
                {group.folder !== null ? (
                  <View style={styles.folderHead}>
                    <Pressable
                      onPress={() => {
                        haptic.select();
                        setFolded((now) => {
                          const next = new Set(now);
                          if (next.has(group.folder!)) next.delete(group.folder!);
                          else next.add(group.folder!);
                          return next;
                        });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${group.folder}, ${count} ${count === 1 ? 'workout' : 'workouts'}`}
                      aria-expanded={open}
                      style={({ pressed }) => [styles.folderToggle, pressed && styles.pressed]}
                    >
                      <Icon name="folder" size={16} color={color.brand} />
                      <Txt variant="headline" numberOfLines={1} style={styles.flexShrink}>
                        {group.folder}
                      </Txt>
                      <Txt variant="footnote" color={color.labelSecondary}>
                        {count}
                      </Txt>
                      <View style={open ? styles.chevronOpen : styles.chevronShut}>
                        <Icon name="chevron" size={11} color={color.labelTertiary} />
                      </View>
                    </Pressable>
                    <Pressable
                      onPress={() => router.push({ pathname: '/workout-folder', params: { rename: group.folder! } })}
                      accessibilityRole="button"
                      accessibilityLabel={`Rename ${group.folder}`}
                      hitSlop={6}
                      style={({ pressed }) => [styles.folderAction, pressed && styles.pressed]}
                    >
                      <Txt variant="footnote" color={color.brand} style={face('semibold')}>
                        Rename
                      </Txt>
                    </Pressable>
                  </View>
                ) : (
                  groups.length > 1 && (
                    <Txt variant="footnote" color={color.labelSecondary} style={[styles.looseHead, face('semibold')]} accessibilityRole="header">
                      Not in a folder
                    </Txt>
                  )
                )}
                {open && <View style={styles.list}>{group.workouts.map((workout, index) => row(workout, index))}</View>}
              </View>
            );
          })}
          {workouts.length > 1 && <PrimaryButton label="Reorder" icon="sort" tone="quiet" onPress={() => setOrdering(true)} />}
          <Txt variant="footnote" color={color.labelSecondary} style={styles.footer}>
            Saved to your account and available on all your devices. Tap a workout to view, edit, share or delete it, or the folder to sort it.
          </Txt>
          {billing.isPro && (
            <Group>
              <Row icon="plus" title="Make your own" subtitle="Your exercises, sets and rest" onPress={() => router.push('/workout-edit')} />
              <Row icon="body" tile={TILE.green} title="Build one from muscles" subtitle="Pick muscles, get a plan" onPress={() => router.push({ pathname: '/workout/[id]', params: { id: 'any' } })} />
            </Group>
          )}
        </>
      )}
      {ordering && workouts && (
        // Folder by folder, as they're shown: the order within each is yours, the folders stay A to Z.
        <ReorderSheet
          title="Reorder workouts"
          items={groups.flatMap((group) => group.workouts).map((workout) => ({ exerciseId: workout.id }))}
          nameOf={(id) => {
            const workout = workouts.find((each) => each.id === id);
            return workout ? libraryTitle(workout.name, workout.plan.gymName) : '';
          }}
          tileOf={(id) => leadExercise(workouts.find((each) => each.id === id)?.plan.items.map((item) => item.exerciseId) ?? [])}
          detail={(item) => {
            const workout = workouts.find((each) => each.id === item.exerciseId);
            if (!workout) return '';
            const count = workout.plan.items.length;
            return `${workout.folder ? `${workout.folder} · ` : ''}${count} ${count === 1 ? 'exercise' : 'exercises'}`;
          }}
          onDone={(items) => {
            const ids = items.map((item) => item.exerciseId);
            const before = workouts;
            setWorkouts(ids.map((id) => before.find((each) => each.id === id)!).filter(Boolean));
            api.orderWorkouts(token, ids).catch((error: unknown) => {
              setWorkouts(before);
              setProblem(failureText(error, 'Couldn’t connect to GymGO to keep the new order.'));
            });
          }}
          onClose={() => setOrdering(false)}
        />
      )}
    </PageScroll>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[3], paddingBottom: space[8], width: '100%', maxWidth: 640, alignSelf: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[6], backgroundColor: color.groupedBackground },
  // A plain link, a step down from the two buttons over it; 44 points tall to tap.
  textLink: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: space[2] },
  emptyCard: { backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', padding: space[5], paddingTop: space[6], gap: space[3], ...shadow.plate },
  notice: { padding: space[3], borderRadius: radius.md, backgroundColor: color.fill },
  problem: { gap: space[2] },
  list: { backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingRight: space[3] },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingLeft: space[4], paddingRight: space[1], paddingVertical: space[3] },
  pressed: { opacity: 0.6 },
  startPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space[3], paddingVertical: 7, borderRadius: 999, backgroundColor: color.brandTint },
  startRound: { width: 36, height: 36, paddingHorizontal: 0, paddingVertical: 0, justifyContent: 'center' },
  footer: { paddingHorizontal: space[4] },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  flexShrink: { flexShrink: 1, minWidth: 0 },
  section: { gap: space[2] },
  folderHead: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[1] },
  folderToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 44, paddingHorizontal: space[3], borderRadius: radius.md },
  folderAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space[3], borderRadius: radius.md },
  looseHead: { paddingHorizontal: space[4], paddingTop: space[2] },
  chevronOpen: { transform: [{ rotate: '90deg' }] },
  chevronShut: { transform: [{ rotate: '0deg' }] },
  folderButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
}));
