/**
 * Check-up (Pro): what your last 8 weeks say (lib/checkup.ts). What's
 * moving, what's levelled off, muscles that dropped out, each with the
 * numbers it came from and somewhere to go with it. Free sees how many
 * lifts are going which way and one finding. No score, and nobody else's
 * numbers.
 */

import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AccountPage } from '@/components/AccountPage';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { HeroMark } from '@/components/HeroMark';
import { Icon, type IconName } from '@/components/Icon';
import { Pressable } from '@/components/motion';
import { MuscleFigures } from '@/components/MuscleFigures';
import { PageScroll } from '@/components/PageScroll';
import { ProOffer } from '@/components/ProOffer';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { ListSkeleton } from '@/components/Skeleton';
import { LiveLine, PrimaryButton, Txt } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { ENOUGH, checkup, type Finding, type LiftTrend } from '@/lib/checkup';
import { usePageTitle } from '@/lib/pageTitle';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { formatWeight, fromKg, unitFor, type WeightUnit } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';
import { exerciseName, muscleLabel } from '@/lib/workout';

const KIND_ICON: Record<Finding['kind'], IconName> = { moving: 'chart', stalled: 'pause', slipping: 'chart', muscle: 'body', balance: 'compare', rhythm: 'calendar', fade: 'timer' };
const FIRST_LIFTS = 6;

export default function CheckupScreen() {
  useGlassRedraw();
  usePageTitle('Check-up');
  const router = useRouter();
  const { account, prefs, billing, openPro } = useApp();
  const log = useTrainingLog(account.token);
  const unit = unitFor(prefs.country);
  const found = useMemo(() => checkup(log.sessions, { unit, goal: prefs.weeklyGoal }), [log.sessions, unit, prefs.weeklyGoal]);
  const [all, setAll] = useState(false);

  if (!account.token)
    return (
      <AccountPage
        icon="chart"
        title="See how your training’s going"
        limited="The full version reads your training log and says what’s moving and what isn’t."
        signIn="Sign in, log a few weeks, and GymGO says what’s moving and what isn’t."
      />
    );

  const ways = { up: 0, steady: 0, down: 0 };
  for (const lift of found?.trends ?? []) ways[lift.way] += 1;
  const pro = billing.isPro;
  // Free sees one, something good if there is one.
  const shown = !found ? [] : pro ? found.findings : [found.findings.find((item) => item.tone === 'good') ?? found.findings[0]].filter((item): item is Finding => item !== undefined);
  const hidden = found ? found.findings.length - shown.length : 0;
  const look = shown.filter((item) => item.tone === 'look');
  const good = shown.filter((item) => item.tone === 'good');

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: 'Check-up' }} />
      {log.status === 'loading' && <ListSkeleton rows={6} label="Loading your log" />}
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

      {log.status === 'ready' && !found && (
        <View style={styles.empty}>
          <HeroMark icon="chart" />
          <Txt variant="title2" accessibilityRole="header" level={1} style={styles.center}>
            Come back in a few weeks
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
            {`A check-up needs ${ENOUGH.workouts} workouts over ${ENOUGH.weeks} weeks, from the last 8. Fewer than that and it would be guessing.`}
          </Txt>
          <PrimaryButton label="Start a workout" icon="play" onPress={() => router.push({ pathname: '/workout/[id]', params: { id: 'any' } })} />
        </View>
      )}

      {found && (
        <>
          <View style={styles.head}>
            <Txt variant="title" accessibilityRole="header" level={1}>
              {headline(ways)}
            </Txt>
            <Txt variant="subhead" color={color.labelSecondary}>
              {`From ${found.workouts} workouts in the last 8 weeks. Your last 4 weeks are compared with the 4 before.`}
            </Txt>
          </View>

          {found.trends.length > 0 && (
            <View style={styles.counts}>
              <Count value={ways.up} label="Going up" tint={ways.up > 0 ? color.goodInk : color.label} />
              <View style={styles.countRule} />
              <Count value={ways.steady} label="Steady" tint={color.label} />
              <View style={styles.countRule} />
              <Count value={ways.down} label="Down" tint={ways.down > 0 ? color.maybeInk : color.label} />
            </View>
          )}

          {look.length > 0 && (
            <Section title="Worth a look">
              {look.map((item) => (
                <FindingCard key={item.id} finding={item} go={(href) => router.push(href)} />
              ))}
            </Section>
          )}
          {good.length > 0 && (
            <Section title="Going well">
              {good.map((item) => (
                <FindingCard key={item.id} finding={item} go={(href) => router.push(href)} />
              ))}
            </Section>
          )}
          {shown.length === 0 && (
            <Txt variant="subhead" color={color.labelSecondary}>
              Nothing stands out this time.
            </Txt>
          )}

          {!pro && (
            <ProOffer
              icon="chart"
              title={hidden > 0 ? `${hidden} more finding${hidden === 1 ? '' : 's'}` : 'The full check-up'}
              body="What’s levelled off, muscles you’ve let go, and what to try, each with the numbers behind it."
              onPress={() => openPro('checkup')}
            />
          )}

          {pro && found.trends.length > 0 && (
            <Section title="Your lifts, 4 weeks on 4">
              <View style={styles.group}>
                {(all ? found.trends : found.trends.slice(0, FIRST_LIFTS)).map((lift, index) => (
                  <LiftRow key={lift.exerciseId} lift={lift} unit={unit} first={index === 0} onPress={() => router.push({ pathname: '/progress/[exercise]', params: { exercise: lift.exerciseId } })} />
                ))}
              </View>
              {found.trends.length > FIRST_LIFTS && !all && <PrimaryButton label={`Show all ${found.trends.length}`} tone="quiet" onPress={() => setAll(true)} />}
            </Section>
          )}

          <Txt variant="footnote" color={color.labelSecondary} style={styles.foot}>
            It’s worked out from the sets you log and compares you only with yourself. It can’t see sleep, food or a sore shoulder, so go by how you feel too.
          </Txt>
        </>
      )}
    </PageScroll>
  );
}

function headline({ up, steady, down }: { up: number; steady: number; down: number }): string {
  const all = up + steady + down;
  if (all === 0) return 'Your last 8 weeks';
  if (up === all) return all === 1 ? 'Your main lift is going up' : 'Everything’s going up';
  if (up > all / 2) return 'Most of your lifts are going up';
  if (down > all / 2) return 'Most of your lifts are down';
  if (up === 0) return 'Your lifts are holding steady';
  return `${up} of ${all} lifts are going up`;
}

function Count({ value, label, tint }: { value: number; label: string; tint: string }) {
  return (
    <View style={styles.count} accessible accessibilityLabel={`${label}: ${value}`}>
      <Txt variant="title" color={tint} style={styles.figure}>
        {String(value)}
      </Txt>
      <Txt variant="caption" color={color.labelSecondary}>
        {label}
      </Txt>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.sectionTitle}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

/** Where each finding leads: the exercise, or what trains the muscle. */
function wayOn(finding: Finding): { label: string; href: Href } | null {
  if (finding.exerciseId) return { label: 'Open the exercise', href: { pathname: '/progress/[exercise]', params: { exercise: finding.exerciseId } } };
  if (finding.muscle) return { label: `Exercises for ${muscleLabel(finding.muscle).toLowerCase()}`, href: { pathname: '/exercises', params: { muscle: finding.muscle } } };
  if (finding.kind === 'rhythm') return { label: 'See your calendar', href: '/calendar' };
  if (finding.kind === 'fade' && finding.tone === 'look') return { label: 'Change your rest time', href: '/workout-settings' };
  return null;
}

function FindingCard({ finding, go }: { finding: Finding; go: (href: Href) => void }) {
  const way = wayOn(finding);
  return (
    <View style={styles.card}>
      <View style={styles.finding}>
        {finding.exerciseId ? (
          <ExerciseTile exerciseId={finding.exerciseId} size={44} />
        ) : finding.muscle ? (
          <View style={styles.mark}>
            <MuscleFigures primary={[finding.muscle]} secondary={[]} width={20} />
          </View>
        ) : (
          <View style={styles.mark}>
            <Icon name={KIND_ICON[finding.kind]} size={20} color={color.brand} />
          </View>
        )}
        <View style={styles.flex}>
          <Txt variant="headline" accessibilityRole="header" level={3}>
            {finding.title}
          </Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            {finding.detail}
          </Txt>
        </View>
      </View>
      {finding.tip && <Txt variant="subhead">{finding.tip}</Txt>}
      {way && (
        <Pressable onPress={() => go(way.href)} accessibilityRole="link" accessibilityLabel={`${way.label}: ${finding.title}`} style={({ pressed }) => [styles.way, pressed && { opacity: 0.6 }]}>
          <Txt variant="footnote" color={color.brand} style={face('semibold')}>
            {way.label}
          </Txt>
          <Icon name="chevron" size={11} color={color.brand} />
        </Pressable>
      )}
    </View>
  );
}

function LiftRow({ lift, unit, first, onPress }: { lift: LiftTrend; unit: WeightUnit; first: boolean; onPress: () => void }) {
  const show = (value: number) => (lift.reps ? `${Math.round(value)}` : formatWeight(Math.round(fromKg(value, unit)), unit));
  const percent = Math.round(Math.abs(lift.change) * 100);
  const change = percent === 0 ? 'Same' : `${lift.change > 0 ? '+' : '−'}${percent}%`;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${exerciseName(lift.exerciseId)}: ${show(lift.before)} to ${show(lift.now)}${lift.reps ? ' reps' : ' estimated 1-rep max'}, ${percent === 0 ? 'the same' : `${lift.change > 0 ? 'up' : 'down'} ${percent} percent`}`}
      style={({ pressed }) => [styles.row, !first && styles.rowLine, pressed && { backgroundColor: color.fill }]}
    >
      <View style={styles.flex}>
        <Txt variant="body" style={face('medium')} numberOfLines={2}>
          {exerciseName(lift.exerciseId)}
        </Txt>
        <Txt variant="footnote" color={color.labelSecondary} style={styles.figure}>
          {`${show(lift.before)} to ${show(lift.now)}${lift.reps ? ' reps' : ''}`}
        </Txt>
      </View>
      <Txt variant="headline" color={lift.way === 'up' ? color.goodInk : lift.way === 'down' ? color.maybeInk : color.labelSecondary} style={styles.figure}>
        {change}
      </Txt>
      <Icon name="chevron" size={13} color={color.labelTertiary} />
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[5], paddingBottom: space[8], maxWidth: 560, width: '100%', alignSelf: 'center' },
  problem: { gap: space[2] },
  empty: { alignItems: 'center', gap: space[3], paddingTop: space[6], paddingHorizontal: space[3] },
  center: { textAlign: 'center' },
  head: { gap: space[1], paddingHorizontal: space[1] },
  counts: { flexDirection: 'row', borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  count: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space[3] },
  countRule: { width: StyleSheet.hairlineWidth, marginVertical: space[3], backgroundColor: color.separator },
  figure: { fontVariant: ['tabular-nums'] },
  section: { gap: space[3] },
  sectionTitle: { marginLeft: space[4] },
  card: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', padding: space[4], gap: space[3], ...shadow.plate },
  finding: { flexDirection: 'row', gap: space[3], alignItems: 'center' },
  mark: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', minHeight: 24 },
  group: { backgroundColor: color.plate, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  foot: { paddingHorizontal: space[3] },
}));
