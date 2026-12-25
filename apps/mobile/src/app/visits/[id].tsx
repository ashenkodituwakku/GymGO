/**
 * One planned visit: the day and time, GymGO's answer for then, what to ask
 * the gym with room for what they said, and what to pack. `new` with a gym
 * is one you haven't saved yet. Everything written here stays on this
 * device; it's your note, never a fact about the gym (lib/visits.ts).
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { HeroMark } from '@/components/HeroMark';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { ChoiceChip, Input, LiveLine, PrimaryButton, TIER_COLOUR, Txt } from '@/components/ui';
import { WhenPicker } from '@/components/WhenPicker';
import { openDirections, shareLine, shareText } from '@/lib/actions';
import { useApp } from '@/lib/app-state';
import { TIER, accessLine, timeLabel } from '@/lib/copy';
import { downloadVisit } from '@/lib/exportData';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import { addressLines, callQuestions } from '@/lib/present';
import { defaultVisit, nowIn } from '@/lib/query';
import { resultFor } from '@/lib/results';
import { AGAIN, useTapAgain } from '@/lib/tapAgain';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { addVisit, changeVisit, removeVisit, visitStore } from '@/lib/visitStore';
import { PACK, visitDay, type Visit } from '@/lib/visits';

export default function VisitScreen() {
  useGlassRedraw();
  usePageTitle('Your visit');
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; gym?: string; date?: string; minute?: string }>();
  const { data, filters } = useApp();
  const saved = visitStore.use().find((visit) => visit.id === params.id) ?? null;
  const fresh = params.id === 'new';
  const gymId = saved?.gymId ?? params.gym;
  const record = useMemo(() => data.records.find((each) => each.location.id === gymId) ?? null, [data.records, gymId]);
  // Not saved yet: kept here until it is.
  const [draft, setDraft] = useState<Partial<Visit>>({});
  const visit = useMemo<Visit | null>(() => {
    if (saved) return saved;
    if (!fresh || !record) return null;
    const { location } = record;
    // As asked for (Meet in the middle), else the time you're searching for if it's the same day there, else the next hour.
    const usual = defaultVisit(new Date(), location.timezone);
    const minute = Number(params.minute);
    const asked = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && minute >= 0 && minute < 1440 ? { date: params.date, minute } : filters.visitPicked ? { date: filters.visitDate, minute: filters.visitMinuteOfDay } : usual;
    return { id: 'new', gymId: location.id, gymName: location.name, address: addressLines(location.address).join(', '), timezone: location.timezone, answers: {}, note: '', packed: [], ...asked, ...draft };
  }, [saved, fresh, record, params.date, params.minute, filters.visitPicked, filters.visitDate, filters.visitMinuteOfDay, draft]);
  const change = (next: Partial<Visit>) => (saved ? changeVisit(saved.id, next) : setDraft((now) => ({ ...now, ...next })));
  const result = useMemo(
    () => (visit && record ? resultFor({ ...filters, visitDate: visit.date, visitMinuteOfDay: visit.minute, timezone: visit.timezone, budgetMinor: null, equipment: [], hours: null, access: [] }, data.records, visit.gymId, new Date(), data.ratings) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visit?.gymId, visit?.date, visit?.minute, record, data.ratings],
  );
  const [confirm, setConfirm] = useTapAgain();
  const [said, setSaid] = useState<string | null>(null);

  if (!visit)
    return (
      <PageScroll style={styles.page} contentContainerStyle={styles.content}>
        <ScreenOptions options={{ title: 'Your visit' }} />
        <View style={styles.empty}>
          <HeroMark icon="calendar" />
          <Txt variant="title2" accessibilityRole="header" level={1} style={styles.centre}>
            {fresh ? 'Pick a gym first' : 'That visit isn’t on this device'}
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
            {fresh ? 'Open a gym and tap Plan a visit.' : 'Planned visits are kept where you made them.'}
          </Txt>
          <PrimaryButton label="Find a gym" icon="map" onPress={() => router.replace('/explore')} />
        </View>
      </PageScroll>
    );

  const tone = result ? TIER_COLOUR[result.tier] : null;
  const asked = result && result.tier !== 'confirmed' ? callQuestions(result, `at ${timeLabel(visit.minute)}`) : [];
  // A question answered at another time of day keeps its answer: it's asked under the words it had then.
  const questions = [...asked, ...Object.keys(visit.answers).filter((question) => !asked.includes(question))];
  const phone = record?.location.phone ?? null;
  const today = nowIn(visit.timezone).date;
  const when = `${visitDay(visit.date, today)}, ${timeLabel(visit.minute)}`;
  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ScreenOptions options={{ title: fresh && !saved ? 'Plan a visit' : 'Your visit' }} />
      <Pressable onPress={() => router.push({ pathname: '/gym/[id]', params: { id: visit.gymId } })} accessibilityRole="link" accessibilityLabel={`${visit.gymName}. Open the gym`} style={({ pressed }) => [styles.head, pressed && { opacity: 0.6 }]}>
        <Txt variant="title" accessibilityRole="header" level={1}>
          {visit.gymName}
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary}>
          {visit.address}
        </Txt>
      </Pressable>

      <View style={styles.card}>
        <WhenPicker today={today} date={visit.date} minute={visit.minute} onChange={(date, minute) => change({ date, minute })} />
      </View>

      {result && tone && (
        <View style={[styles.answer, { backgroundColor: tone.tint }]} accessible accessibilityLiveRegion="polite">
          <Icon name={tone.icon} size={22} color={tone.ink} />
          <View style={styles.flex}>
            <Txt variant="headline" color={tone.ink}>
              {TIER[result.tier].label}
            </Txt>
            <Txt variant="subhead">{`${accessLine(result.access.verdict, visit.minute)}.`}</Txt>
          </View>
        </View>
      )}

      {questions.length > 0 && (
        <View style={styles.card}>
          <View style={styles.askHead}>
            <Txt variant="headline" accessibilityRole="header" level={2} style={styles.flex}>
              Ask the gym
            </Txt>
            {phone && (
              <Pressable
                onPress={() => void Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => setSaid(`Call ${phone}`))}
                accessibilityRole="button"
                accessibilityLabel={`Call ${visit.gymName}`}
                style={({ pressed }) => [styles.call, pressed && { opacity: 0.7 }]}
              >
                <Icon name="call" size={14} color={color.brandOnTint} />
                <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
                  {phone}
                </Txt>
              </Pressable>
            )}
          </View>
          {questions.map((question) => (
            <View key={question} style={styles.question}>
              <Txt variant="subhead">{question}</Txt>
              <Input
                value={visit.answers[question] ?? ''}
                onChangeText={(answer) => change({ answers: { ...visit.answers, [question]: answer } })}
                placeholder="What they said"
                maxLength={300}
                accessibilityLabel={`What they said: ${question}`}
                style={styles.input}
              />
            </View>
          ))}
        </View>
      )}

      <View style={styles.card}>
        <Txt variant="headline" accessibilityRole="header" level={2}>
          Pack
        </Txt>
        <View style={styles.chips}>
          {PACK.map((item) => {
            const on = visit.packed.includes(item);
            return <ChoiceChip key={item} label={item} selected={on} onPress={() => change({ packed: on ? visit.packed.filter((each) => each !== item) : [...visit.packed, item] })} />;
          })}
        </View>
        <Input value={visit.note} onChangeText={(note) => change({ note })} placeholder="Anything else to remember" multiline maxLength={1000} accessibilityLabel="Your note" style={[styles.input, styles.note]} />
      </View>

      {saved ? (
        <>
          <PrimaryButton label="Add to your calendar" icon="calendar" onPress={() => void downloadVisit(saved).catch(() => setSaid('Couldn’t make the calendar file.'))} />
          <View style={styles.row}>
            {record && (
              <View style={styles.flex}>
                <PrimaryButton label="Directions" icon="pin" tone="quiet" onPress={() => void openDirections(record).then((ok) => !ok && setSaid('Couldn’t open your maps app.'))} />
              </View>
            )}
            <View style={styles.flex}>
              <PrimaryButton
                label="Send"
                icon="share"
                tone="quiet"
                onPress={() => void shareText(`Training at ${saved.gymName}, ${saved.address}. ${when}. https://gymgo.site/gym/${encodeURIComponent(saved.gymId)}`, saved.gymName).then((outcome) => setSaid(shareLine(outcome)))}
              />
            </View>
          </View>
          <PrimaryButton
            label={confirm ? `${AGAIN} to remove it` : 'Remove this visit'}
            tone="danger"
            onPress={() => {
              if (!confirm) return setConfirm(true);
              removeVisit(saved.id);
              if (router.canGoBack()) router.back();
              else router.replace('/visits');
            }}
          />
        </>
      ) : (
        <PrimaryButton
          label={`Save for ${when.replace(/^(Today|Tomorrow)/, (word) => word.toLowerCase())}`}
          icon="check"
          onPress={() => {
            haptic.success();
            const { id: _id, ...rest } = visit;
            const made = addVisit(rest);
            router.setParams({ id: made.id });
          }}
        />
      )}
      <LiveLine>
        {said && (
          <Txt variant="footnote" color={color.labelSecondary} style={styles.centre}>
            {said}
          </Txt>
        )}
      </LiveLine>
      <Txt variant="footnote" color={color.labelSecondary} style={styles.foot}>
        Saving it here doesn’t book anything with the gym. What you write stays on this device.
      </Txt>
    </PageScroll>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[4], paddingBottom: space[8], width: '100%', maxWidth: 560, alignSelf: 'center' },
  flex: { flex: 1, minWidth: 0 },
  centre: { textAlign: 'center' },
  empty: { alignItems: 'center', gap: space[3], paddingTop: space[6], paddingHorizontal: space[3] },
  head: { gap: 2, paddingHorizontal: space[1] },
  card: { gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
  answer: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous' },
  askHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingHorizontal: space[3], borderRadius: radius.pill, backgroundColor: color.brandTint },
  question: { gap: 6 },
  input: { minHeight: 44, paddingHorizontal: space[3], borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.fill, color: color.label, fontSize: 16 },
  note: { minHeight: 72, paddingVertical: space[2], textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  row: { flexDirection: 'row', gap: space[2] },
  foot: { paddingHorizontal: space[3] },
}));
