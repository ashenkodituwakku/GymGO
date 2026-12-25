/**
 * What you pay (lib/visitCost.ts): enter a membership or something paid
 * once, and see what each visit really costs over the last 30 or 90 days or
 * the year, from your check-ins and workouts logged at a gym. For a
 * membership at a gym that publishes a visit price, when the membership
 * beats paying each time. The amounts are yours, kept on this device only.
 */

import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import { COUNTRY_CURRENCY, priceLabel } from '@gymgo/domain';
import { HeroMark } from '@/components/HeroMark';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { Card, ChoiceChip, PrimaryButton, Segmented, TextField, Txt, LiveLine } from '@/components/ui';
import { EscapeCancels } from '@/components/EscapeCancels';
import { useApp } from '@/lib/app-state';
import { dateLabel } from '@/lib/copy';
import { haptic } from '@/lib/haptics';
import { LIMITED } from '@/lib/limited';
import { FOCUS_FROM_CODE, focusNextWhenGone, useFocusOnArrival } from '@/lib/focusNext';
import { usePageTitle } from '@/lib/pageTitle';
import { spends } from '@/lib/spendStore';
import { isRealDay, readAmount } from '@/lib/spendInput';
import { color, space, themed } from '@/lib/theme';
import { useCollection } from '@/lib/useCollection';
import { useTrainingLog } from '@/lib/useTraining';
import { EVERY, compareLine, localDay, spendReports, totals, visitDays, visitPrice, addDays, type Every, type Spend } from '@/lib/visitCost';
import { useTapAgain, AGAIN } from '@/lib/tapAgain';

const PERIODS = [
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
  { value: 365, label: 'Year' },
];

export default function SpendScreen() {
  useGlassRedraw();
  usePageTitle('What you pay');
  const router = useRouter();
  const { account, data } = useApp();
  const list = spends.use();
  const collection = useCollection();
  const log = useTrainingLog(account.token);
  const [days, setDays] = useState(30);
  const [adding, setAdding] = useState(false);
  // Added or cancelled, the form goes with the button pressed: in a browser, focus comes back to Add.
  const addButton = useRef<ViewInstance>(null);
  const doneAdding = () => {
    setAdding(false);
    requestAnimationFrame(() => (addButton.current as unknown as { focus?: () => void } | null)?.focus?.());
  };
  const today = localDay(new Date().toISOString());
  const reports = useMemo(() => spendReports(list, collection.gyms, log.sessions, today, days), [list, collection.gyms, log.sessions, today, days]);
  const sums = totals(reports);
  const bare = list.length === 0 && !adding;

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: '' }} />
      {/* Empty, it looks as Trips and the other lists do: what it's for, then the button. */}
      <View style={bare ? styles.empty : styles.intro}>
        {bare && <HeroMark icon="money" />}
        <Txt variant={bare ? 'title2' : 'largeTitle'} accessibilityRole="header" level={1} style={bare && styles.centre}>
          What each visit costs
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={bare && styles.centre}>
          {/* The limited version keeps no workouts, so its visits are check-ins alone. */}
          {LIMITED
            ? 'Add what you pay. Visits are the days you checked in at a gym, with I’m here on its page. What you enter stays on this device.'
            : 'Add what you pay. Visits are your check-ins and workouts logged at a gym. What you enter stays on this device.'}
        </Txt>
      </View>

      {list.length > 0 && (
        <>
          <Segmented options={PERIODS} value={days} onChange={(value: number) => setDays(value)} />
          {sums.map((sum) => (
            <Card key={sum.currency} style={styles.card}>
              <Txt variant="label" color={color.labelSecondary}>
                {`Last ${days === 365 ? 'year' : `${days} days`}${sums.length > 1 ? ` · ${sum.currency}` : ''}`}
              </Txt>
              <Txt variant="largeTitle">{sum.perVisitMinor !== null ? `${priceLabel(sum.perVisitMinor, sum.currency)} a visit` : 'No visits yet'}</Txt>
              <Txt variant="subhead" color={color.labelSecondary}>
                {/* "No visits yet" is the title above, so not "over 0 visits" here. */}
                {sum.visits === 0
                  ? `${priceLabel(sum.spentMinor, sum.currency)} paid in this time`
                  : `${priceLabel(sum.spentMinor, sum.currency)} over ${sum.visits} visit${sum.visits === 1 ? '' : 's'}`}
              </Txt>
            </Card>
          ))}
          {reports.map((report) => (
            <SpendCard
              key={report.spend.id}
              report={report}
              line={
                report.spend.kind === 'membership' && report.spend.gymId
                  ? compareLine(
                      report.spend,
                      visitPrice(data.records.find((record) => record.location.id === report.spend.gymId) ?? null, report.spend.currency, today),
                      visitDays(collection.gyms, log.sessions, report.spend.gymId).filter((day) => day > addDays(today, -30) && day <= today && day >= report.spend.startedOn).length,
                      (iso) => dateLabel(iso, { day: 'numeric', month: 'short', year: 'numeric' }),
                    )
                  : null
              }
              onOpenGym={report.spend.gymId ? () => router.push({ pathname: '/gym/[id]', params: { id: report.spend.gymId! } }) : null}
            />
          ))}
        </>
      )}

      {adding ? (
        <AddSpend onDone={doneAdding} />
      ) : (
        <PrimaryButton focusRef={addButton} label={list.length ? 'Add something else you pay' : 'Add what you pay'} icon="plus" tone={list.length ? 'quiet' : 'brand'} onPress={() => setAdding(true)} />
      )}
      {!bare && (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.note}>
          {`Memberships count for each day they ran. One-off payments count in the period you paid. Visits are the days you checked in${LIMITED ? '' : ' or logged a workout'} at that gym. Different currencies aren’t added together.`}
        </Txt>
      )}
    </PageScroll>
  );
}

function SpendCard({ report, line, onOpenGym }: { report: ReturnType<typeof spendReports>[number]; line: string | null; onOpenGym: (() => void) | null }) {
  const { spend } = report;
  const [confirm, setConfirm] = useTapAgain();
  const every = EVERY.find((entry) => entry.id === spend.every);
  const today = localDay(new Date().toISOString());
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Txt variant="headline">{spend.label}</Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            {`${spend.gymName ?? 'Any gym'} · ${priceLabel(spend.amountMinor, spend.currency)}${every ? ` ${every.label}` : ', paid once'} · since ${dateLabel(spend.startedOn)}${spend.endedOn ? `, ended ${dateLabel(spend.endedOn)}` : ''}`}
          </Txt>
        </View>
        {onOpenGym && (
          <Pressable onPress={onOpenGym} accessibilityRole="link" accessibilityLabel={`Open ${spend.gymName}`} hitSlop={8}>
            <Icon name="chevron" size={14} color={color.labelTertiary} />
          </Pressable>
        )}
      </View>
      <Txt variant="subhead">
        {report.perVisitMinor !== null
          ? `${priceLabel(report.perVisitMinor, spend.currency)} a visit: ${priceLabel(report.spentMinor, spend.currency)} over ${report.visits} visit${report.visits === 1 ? '' : 's'}`
          : report.spentMinor > 0
            ? `${priceLabel(report.spentMinor, spend.currency)} so far, and no visits in this time`
            : 'Nothing paid in this time'}
      </Txt>
      {line && (
        <Txt variant="footnote" color={color.labelSecondary}>
          {line}
        </Txt>
      )}
      <View style={styles.actions}>
        {spend.kind === 'membership' && !spend.endedOn && (
          <PrimaryButton
            label="It ended today"
            tone="quiet"
            onPress={() => {
              haptic.select();
              // This button goes once it has ended: focus goes on to Remove, not to the page.
              if (typeof document !== 'undefined') focusNextWhenGone(document.activeElement);
              spends.update((now) => now.map((each) => (each.id === spend.id ? { ...each, endedOn: today } : each)));
            }}
          />
        )}
        <PrimaryButton
          label={confirm ? `${AGAIN} to remove it` : 'Remove'}
          tone="danger"
          onPress={() => {
            if (!confirm) return setConfirm(true);
            // Focus goes on to what's next, not with the card (lib/focusNext.ts).
            if (typeof document !== 'undefined') focusNextWhenGone(document.activeElement);
            spends.update((now) => now.filter((each) => each.id !== spend.id));
          }}
        />
      </View>
    </Card>
  );
}

function AddSpend({ onDone }: { onDone: () => void }) {
  const { account, data, prefs } = useApp();
  const collection = useCollection();
  // Your gyms: saved ones, then ones you've checked in at.
  const gyms = useMemo(() => {
    const names = new Map<string, { name: string; country: string | null }>();
    for (const id of account.saved) {
      const record = data.records.find((each) => each.location.id === id);
      if (record) names.set(id, { name: record.location.name, country: record.location.address.countryCode });
    }
    for (const gym of Object.values(collection.gyms)) if (!names.has(gym.id)) names.set(gym.id, { name: gym.name, country: gym.countryCode });
    return [...names].slice(0, 10).map(([id, gym]) => ({ id, ...gym }));
  }, [account.saved, data.records, collection.gyms]);
  const [gymId, setGymId] = useState<string | null>(gyms[0]?.id ?? null);
  const gym = gyms.find((each) => each.id === gymId) ?? null;
  const [kind, setKind] = useState<Spend['kind']>('membership');
  const [every, setEvery] = useState<Every>('week');
  const [amount, setAmount] = useState('');
  const defaultCurrency = COUNTRY_CURRENCY[gym?.country ?? prefs.country ?? ''] ?? '';
  const [currency, setCurrency] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [startedOn, setStartedOn] = useState(localDay(new Date().toISOString()));
  const [problem, setProblem] = useState<string | null>(null);
  // The form takes the button's place, and in a browser focus went with the button, to the page itself: its heading
  // takes focus as it opens, so a screen reader says what's there and Tab goes on into it.
  const arrived = useFocusOnArrival<ViewInstance>();

  const save = () => {
    const value = readAmount(amount);
    const code = (currency ?? defaultCurrency).trim().toUpperCase();
    if (value === null) return setProblem('Enter what you pay as a number, like 19.99.');
    if (!/^[A-Z]{3}$/.test(code)) return setProblem('Enter the currency as three letters, like AUD, USD, EUR or GBP.');
    if (!isRealDay(startedOn)) return setProblem('Enter a real date as year-month-day, like 2026-10-01.');
    haptic.success();
    spends.update((now) => [
      ...now,
      {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        gymId,
        gymName: gym?.name ?? null,
        kind,
        label: label.trim().slice(0, 60) || (kind === 'membership' ? 'Membership' : 'Pass'),
        amountMinor: Math.round(value * 100),
        currency: code,
        every: kind === 'membership' ? every : null,
        startedOn,
        endedOn: null,
      },
    ]);
    onDone();
  };

  return (
    <EscapeCancels onCancel={onDone}>
    <Card style={styles.card}>
      <View ref={arrived} {...FOCUS_FROM_CODE}>
        <Txt variant="headline">Add what you pay</Txt>
      </View>
      <Txt variant="footnote" color={color.labelSecondary}>
        For
      </Txt>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {gyms.map((each) => (
          <ChoiceChip key={each.id} label={each.name} selected={gymId === each.id} onPress={() => setGymId(each.id)} />
        ))}
        <ChoiceChip label="Any gym (a chain’s, say)" selected={gymId === null} onPress={() => setGymId(null)} />
      </View>
      <Segmented
        options={[
          { value: 'membership', label: 'Membership' },
          { value: 'once', label: 'Paid once' },
        ]}
        value={kind}
        onChange={(value: Spend['kind']) => setKind(value)}
      />
      {kind === 'membership' && <Segmented options={EVERY.map((entry) => ({ value: entry.id, label: entry.label.replace('a ', '') }))} value={every} onChange={(value: Every) => setEvery(value)} />}
      <View style={styles.fields}>
        <View style={styles.flex}>
          <TextField label="Amount" inSheet={false} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="19.99" />
        </View>
        <View style={styles.currency}>
          <TextField label="Currency" inSheet={false} value={currency ?? defaultCurrency} onChangeText={(text) => setCurrency(text.toUpperCase())} autoCapitalize="characters" maxLength={3} placeholder="AUD" />
        </View>
      </View>
      <TextField label={kind === 'membership' ? 'Started on' : 'Paid on'} inSheet={false} value={startedOn} onChangeText={setStartedOn} placeholder="2026-10-01" />
      <TextField label="Name (optional)" inSheet={false} value={label} onChangeText={setLabel} placeholder={kind === 'membership' ? 'Membership' : '10-visit pass'} maxLength={60} />
      <LiveLine>
        {problem && (
          <Txt variant="footnote" color={color.dangerInk}>
            {problem}
          </Txt>
        )}
      </LiveLine>
      <View style={styles.actions}>
        <PrimaryButton label="Add it" icon="check" onPress={save} />
        <PrimaryButton label="Cancel" tone="quiet" onPress={onDone} />
      </View>
    </Card>
    </EscapeCancels>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], paddingBottom: space[8], gap: space[3], width: '100%', maxWidth: 560, alignSelf: 'center' },
    intro: { gap: space[1] },
    empty: { alignItems: 'center', gap: space[3], paddingVertical: space[6], paddingHorizontal: space[3] },
    centre: { textAlign: 'center' },
    card: { gap: space[2] },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    flex: { flex: 1, minWidth: 0, gap: 2 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    fields: { flexDirection: 'row', gap: space[2] },
    currency: { width: 110 },
    actions: { gap: space[2] },
    note: { paddingHorizontal: space[4], textAlign: 'center' },
  }),
);
