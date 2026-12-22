/**
 * Templates: well-known plans (lib/templates.ts) to start from. Each card
 * shows its days and their exercises, and starts the day after the last
 * one you did; any other day can be started too. Starting one makes it
 * the workout in progress, as Build a workout does.
 */

import { programmeTitle } from '@/lib/programmes';
import { useProgramme } from '@/lib/programmeStore';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pairs, useWideContent } from '@/components/Columns';
import { Pressable } from '@/components/motion';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { Icon } from '@/components/Icon';
import { AskGymPal } from '@/components/AskGymPal';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { Card, Chip, PrimaryButton, Txt } from '@/components/ui';
import { ScreenOptions } from '@/components/ScreenOptions';
import { startSession, useActiveSessionName } from '@/lib/activeSession';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import { TEMPLATES, fitsKit, nextTemplateDay, templateDayName, templateKit, templateOfSplit, type TemplateKit, type WorkoutTemplate } from '@/lib/templates';
import { useOwnTraining } from '@/lib/ownTraining';
import { color, face, radius, space, themed } from '@/lib/theme';
import { unitFor } from '@/lib/training';
import { useTrainingLog } from '@/lib/useTraining';
import { groupName, groupOf } from '@/lib/supersets';
import { exerciseName } from '@/lib/workout';

export default function TemplatesScreen() {
  useGlassRedraw();
  const wide = useWideContent();
  usePageTitle('Templates');
  const router = useRouter();
  const { account, prefs, billing, openPro } = useApp();
  // Your own splits (Pro), above GymGO's, taking turns the same way.
  const own = useOwnTraining();
  const mine = useMemo(() => own.splits.map(templateOfSplit), [own.splits]);
  const log = useTrainingLog(account.token);
  // The workout going, by name: drawn again when it starts or ends, not with each set ticked.
  const activeName = useActiveSessionName();
  const programme = useProgramme();
  const [level, setLevel] = useState<WorkoutTemplate['level'] | null>(null);
  // And what you've got: anything, dumbbells (and a bench), or nothing at all.
  const [kit, setKit] = useState<TemplateKit | null>(null);
  const shown = TEMPLATES.filter((template) => (level === null || template.level === level) && fitsKit(templateKit(template), kit));

  // A template's day kept in My workouts (Pro), to change as your own; its id once kept.
  const saveDay = async (template: WorkoutTemplate, index: number): Promise<string | null> => {
    const token = account.token;
    if (!token) return null;
    if (!billing.isPro) {
      openPro('workouts');
      return null;
    }
    const day = template.days[index]!;
    const plan = { muscles: [], goal: null, gymName: null, items: day.items.map((item) => ({ ...item, uses: [], confirmed: false })), uncovered: [] };
    const { workout } = await api.saveWorkout(token, { name: templateDayName(template, day).slice(0, 80), gymId: null, plan });
    haptic.success();
    return workout.id;
  };

  const start = (template: WorkoutTemplate, index: number) => {
    const day = template.days[index]!;
    haptic.success();
    startSession({ name: templateDayName(template, day), workoutId: null, gymId: null, gymName: null, unit: unitFor(prefs.country), items: day.items });
    router.push('/train');
  };

  return (
    <PageScroll style={styles.page} contentContainerStyle={[styles.content, wide]}>
      <ScreenOptions options={{ title: 'Templates' }} />
      <Txt variant="subhead" color={color.labelSecondary}>
        Popular training plans, ready to start. Each one rotates through its days.
      </Txt>
      {activeName !== null && (
        <Card style={styles.busy}>
          <Txt variant="headline">{`${activeName} is still going`}</Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            Finish it or discard it before starting another.
          </Txt>
          <PrimaryButton label="Back to your workout" icon="play" onPress={() => router.push('/train')} />
        </Card>
      )}
      <Pressable
        onPress={() => router.push('/programme')}
        accessibilityRole="link"
        accessibilityLabel={programme ? `Your ${programmeTitle(programme.goal)}` : 'Training programme with planned weeks and easier weeks'}
        style={({ pressed }) => [styles.programme, pressed && { opacity: 0.8 }]}
      >
        <Icon name="workout" size={18} color={color.brand} />
        <View style={styles.flex}>
          <Txt variant="headline">{programme ? `Your ${programmeTitle(programme.goal).toLowerCase()}` : 'Training programme'}</Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            {programme ? 'Its week, its next day and what to lift' : 'A goal and days a week, planned over 6 to 12 weeks, with an easier week every fourth'}
          </Txt>
        </View>
        <Icon name="chevron" size={13} color={color.labelTertiary} />
      </Pressable>
      <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.eyebrow}>
        {mine.length > 0 ? `YOUR SPLITS · ${mine.length}` : 'YOUR SPLITS'}
      </Txt>
      <Pairs gap={space[3]}>
      {mine.map((template) => (
        <TemplateCard
          key={template.id}
          template={template}
          next={nextTemplateDay(template, log.sessions)}
          logged={log.status === 'ready' ? (log.sessions[0]?.id ?? '') : null}
          disabled={activeName !== null}
          onStart={(index) => start(template, index)}
          onChange={() => (billing.isPro ? router.push({ pathname: '/split-edit', params: { id: template.id.slice('own-'.length) } }) : openPro('splits'))}
        />
      ))}
      </Pairs>
      <Pressable
        onPress={() => (billing.isPro ? router.push('/split-edit') : openPro('splits'))}
        accessibilityRole="button"
        accessibilityLabel={billing.isPro ? 'Make your own split' : 'Make your own split, with GymGO Pro'}
        style={({ pressed }) => [styles.programme, pressed && { opacity: 0.8 }]}
      >
        <Icon name="plus" size={18} color={color.brand} />
        <View style={styles.flex}>
          <Txt variant="headline">{billing.isPro ? 'Make your own split' : 'Make your own split · Pro'}</Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            Your days and exercises, taking turns like the templates below
          </Txt>
        </View>
        <Icon name="chevron" size={13} color={color.labelTertiary} />
      </Pressable>
      <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.eyebrow}>
        GymGO’s templates
      </Txt>
      <View style={styles.levels} accessibilityLabel="Level">
        {([null, 'Beginner', 'Intermediate'] as const).map((each) => (
          <Chip
            key={each ?? 'all'}
            label={`${each ?? 'All'} ${TEMPLATES.filter((template) => each === null || template.level === each).length}`}
            // Starting with what the chip says ("All 8"), so saying it to Voice Control finds it.
            accessibilityLabel={(() => {
              const count = TEMPLATES.filter((template) => each === null || template.level === each).length;
              return each === null ? `All ${count} templates` : `${each}, ${count} templates`;
            })()}
            selected={level === each}
            onPress={() => setLevel(each)}
          />
        ))}
      </View>
      <View style={styles.levels} accessibilityLabel="Equipment">
        {([null, 'dumbbells', 'none'] as const).map((each) => (
          <Chip
            key={each ?? 'any'}
            label={each === null ? 'Any kit' : each === 'dumbbells' ? 'Dumbbells' : 'No equipment'}
            accessibilityLabel={each === null ? 'Any equipment' : each === 'dumbbells' ? 'Dumbbells and a bench at most' : 'No equipment'}
            selected={kit === each}
            onPress={() => setKit(each)}
          />
        ))}
      </View>
      {shown.length === 0 && (
        <Txt variant="subhead" color={color.labelSecondary}>
          None of these. Try another level or kit, or make your own split above.
        </Txt>
      )}
      <Pairs gap={space[3]}>
      {shown.map((template) => (
        <TemplateCard
          key={template.id}
          template={template}
          next={nextTemplateDay(template, log.sessions)}
          // Which workout is newest in your log: a new one means you've trained since a pick.
          logged={log.status === 'ready' ? (log.sessions[0]?.id ?? '') : null}
          disabled={activeName !== null}
          onStart={(index) => start(template, index)}
          onSave={account.token ? (index) => saveDay(template, index) : undefined}
          proSave={!billing.isPro}
          onOpen={(id) => router.push({ pathname: '/workouts/[id]', params: { id } })}
        />
      ))}
      </Pairs>
      <AskGymPal
        title="Not sure which? Ask GymPal"
        detail="Which suits you, and how to start"
        request={{
          question: 'Which of these templates should I start with?',
          about: 'the templates',
          context: TEMPLATES.map(
            (template) => `${template.name} (${template.level}, ${template.perWeek}): ${template.summary} Days: ${template.days.map((day) => day.name).join(', ')}.`,
          ).join('\n'),
        }}
      />
      <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
        These are general plans and not personal advice. Start lighter than you think, leave a rep or two in reserve and add weight when every set
        feels good. Swap anything that hurts.
      </Txt>
    </PageScroll>
  );
}

function TemplateCard({
  template,
  next,
  logged,
  disabled,
  onStart,
  onChange,
  onSave,
  proSave = false,
  onOpen,
}: {
  template: WorkoutTemplate;
  /** One of yours: a way to change it. */
  onChange?: () => void;
  /** GymGO's: keeps the shown day in My workouts, to change as your own (Pro); its id once kept. */
  onSave?: (index: number) => Promise<string | null>;
  /** Saving is Pro and you're on Free: the button says so. */
  proSave?: boolean;
  onOpen?: (id: string) => void;
  next: number;
  /** The newest workout in your log, or null while it loads. */
  logged: string | null;
  disabled: boolean;
  onStart: (index: number) => void;
}) {
  // The day you picked, else the next one (known only once your log has
  // loaded, so it isn't copied in at first draw). A pick lasts until a
  // workout is logged, however it was started: then the card offers the next
  // day, not the one just done. One started and discarded keeps it.
  const [picked, setPicked] = useState<{ day: number; logged: string | null } | null>(null);
  const day = picked && (picked.logged === null || picked.logged === logged) ? picked.day : next;
  const setDay = (chosen: number) => setPicked({ day: chosen, logged });
  // A pick made while the log loaded belongs to the log as it arrives.
  useEffect(() => {
    if (logged !== null) setPicked((now) => (now && now.logged === null ? { ...now, logged } : now));
  }, [logged]);
  const [open, setOpen] = useState(false);
  // Each day kept in My workouts this visit, by its place: its id, or a problem.
  const [kept, setKept] = useState<Record<number, string | 'saving' | 'failed'>>({});
  // A split of yours can lose a day while a later one was picked.
  const at = Math.min(day, template.days.length - 1);
  const shown = template.days[at]!;
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Txt variant="title2" numberOfLines={2}>
            {template.name}
          </Txt>
          <Txt variant="footnote" color={color.brand} style={face('semibold')}>
            {`${template.level} · ${template.perWeek}`}
          </Txt>
        </View>
        {onChange && (
          <Pressable onPress={onChange} accessibilityRole="button" accessibilityLabel={`Change ${template.name}`} hitSlop={8} style={({ pressed }) => [styles.change, pressed && { opacity: 0.6 }]}>
            <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
              Change
            </Txt>
          </Pressable>
        )}
      </View>
      {template.summary !== '' && (
        <Txt variant="subhead" color={color.labelSecondary}>
          {template.summary}
        </Txt>
      )}
      <View style={styles.chips}>
        {template.days.map((option, index) => (
          <Chip key={option.name} label={index === next ? `${option.name} (next)` : option.name} selected={at === index} onPress={() => setDay(index)} />
        ))}
      </View>
      {!open && (
        <View style={styles.strip} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
          {shown.items.map((item) => (
            <ExerciseTile key={item.exerciseId} exerciseId={item.exerciseId} size={38} />
          ))}
        </View>
      )}
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel={open ? `Hide exercises: ${shown.name}` : `${shown.items.length} exercises in ${shown.name}: show them`} style={styles.toggle}>
        <Txt variant="footnote" color={color.brand} style={face('semibold')}>
          {open ? 'Hide exercises' : `${shown.items.length} exercises`}
        </Txt>
        <Icon name={open ? 'collapse' : 'expand'} size={14} color={color.brand} />
      </Pressable>
      {open && (
        <View style={styles.list}>
          {shown.items.map((item, index) => {
            const group = groupOf(shown.items, index);
            return (
              <View key={item.exerciseId} style={[styles.row, group && styles.grouped, group?.position === 1 && styles.groupStart]}>
                <ExerciseTile exerciseId={item.exerciseId} size={40} />
                <View style={styles.flex}>
                  <Txt variant="subhead" numberOfLines={2}>
                    {exerciseName(item.exerciseId)}
                  </Txt>
                  {group && (
                    <Txt variant="caption" color={color.brandOnTint} style={face('semibold')}>
                      {`${groupName(group)} · ${group.position} of ${group.members.length}`}
                    </Txt>
                  )}
                </View>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {`${item.sets} × ${item.reps}`}
                </Txt>
              </View>
            );
          })}
        </View>
      )}
      <PrimaryButton
        label={`Start ${shown.name}`}
        icon="play"
        disabled={disabled}
        onPress={() => onStart(at)}
      />
      {onSave && (
        <PrimaryButton
          label={
            kept[at] === 'saving'
              ? 'Saving…'
              : kept[at] && kept[at] !== 'failed'
                ? 'Open in My workouts'
                : proSave
                  ? 'Save to my workouts · Pro'
                  : 'Save to my workouts'
          }
          icon={kept[at] && kept[at] !== 'failed' && kept[at] !== 'saving' ? 'saved' : 'save'}
          tone="quiet"
          disabled={kept[at] === 'saving'}
          onPress={async () => {
            const now = kept[at];
            if (now && now !== 'failed' && now !== 'saving') return onOpen?.(now);
            setKept((all) => ({ ...all, [at]: 'saving' }));
            const id = await onSave(at).catch(() => 'failed' as const);
            setKept(({ [at]: _was, ...rest }) => (id ? { ...rest, [at]: id } : rest));
          }}
        />
      )}
      {kept[at] === 'failed' && (
        <Txt variant="footnote" color={color.dangerInk}>
          Couldn’t save it. Try again.
        </Txt>
      )}
    </Card>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], paddingBottom: space[8], gap: space[3], width: '100%', maxWidth: 560, alignSelf: 'center' },
    busy: { gap: space[2] },
    card: { gap: space[3] },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    flex: { flex: 1, minWidth: 0 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    // At least 28 points tall, so it's an easy target on a phone and in a browser (hitSlop doesn't reach a browser); the negative margin keeps the spacing as it was.
    toggle: { flexDirection: 'row', alignItems: 'center', gap: space[1], alignSelf: 'flex-start', minHeight: 28, marginVertical: -5 },
    strip: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1] + 2 },
    list: { gap: 2, padding: space[2], borderRadius: radius.md, backgroundColor: color.fill },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: 5, paddingHorizontal: space[1] },
    // A superset's exercises share a bar down their left, as in a workout.
    grouped: { borderLeftWidth: 3, borderLeftColor: color.brand, paddingLeft: space[2] },
    groupStart: { marginTop: space[1] },
    levels: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    // Capitals by style, so a name in it is read as written (VoiceOver spelt out "GYMGO").
    eyebrow: { marginTop: space[2], marginLeft: space[4], textTransform: 'uppercase' },
    change: { paddingHorizontal: space[3], paddingVertical: 6, borderRadius: radius.pill, backgroundColor: color.brandTint },
    note: { paddingHorizontal: space[4], textAlign: 'center' },
    programme: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate },
  }),
);
