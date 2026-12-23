/**
 * Saved: the gyms you kept, with their answer for your current search, and
 * a tick on each to pick gyms to compare side by side (2 on Free, 4 on Pro).
 * With nothing saved yet, the gyms you looked at lately, each a tap from
 * saving.
 */

import { PriceChanges } from '@/components/PriceChanges';
import { useFocusEffect, useRouter } from 'expo-router';
import { startTransition, useCallback, useEffect, useMemo, useOptimistic, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { GymRow } from '@/components/GymRow';
import { LIST_FADE_OUT, LIST_GLIDE, Pressable, Pressy, usePop } from '@/components/motion';
import { DrawnCheck, usePopDigits } from '@/components/craft';
import Animated from 'react-native-reanimated';
import { Icon } from '@/components/Icon';
import { HeroMark } from '@/components/HeroMark';
import { useGlassRedraw } from '@/components/Redrawn';
import { ListSkeleton } from '@/components/Skeleton';
import { TabScreen } from '@/components/ios';
import { LiveLine, PrimaryButton, Txt } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { timeLabel } from '@/lib/copy';
import { haptic } from '@/lib/haptics';
import { focusNextWhenGone } from '@/lib/focusNext';
import { resultsById } from '@/lib/results';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { usePageTitle } from '@/lib/pageTitle';
import { LIMITED } from '@/lib/limited';
import { andWeekAway } from '@/lib/weekAway';

export default function Saved() {
  useGlassRedraw();
  usePageTitle('Saved');
  const { data, account, filters, compare, toggleCompare, requestExplore, billing, openPro, prefsReady, recents } = useApp();
  const router = useRouter();
  const openGym = useCallback((id: string) => router.push({ pathname: '/gym/[id]', params: { id } }), [router]);
  const asOf = useMemo(() => new Date(), [filters, data.records]);
  const byId = useMemo(
    () => resultsById(filters, data.records, asOf, data.ratings, [...account.saved, ...compare, ...recents]),
    [filters, data.records, asOf, data.ratings, account.saved, compare, recents],
  );
  const saved = account.saved.map((id) => byId.get(id)).filter((result) => result !== undefined);
  // Signed in but GymGO out of reach, with no copy kept on this device: what's saved isn't known.
  const unknown = !LIMITED && account.state === 'unreachable' && !account.savedKnown;
  // Saved gyms the server says it no longer has: shown so they can be
  // removed, rather than taking a Free space nobody can see.
  const gone = account.saved.filter((id) => !byId.has(id) && data.gone.has(id));
  // A gym taken off this list can be put back for a few seconds (Apple: undo for what's easily undone, rather than
  // asking first). Only removals made here, while this tab is showing, get the offer.
  const showing = useRef(false);
  useFocusEffect(
    useCallback(() => {
      showing.current = true;
      return () => {
        showing.current = false;
      };
    }, []),
  );
  const before = useRef(account.saved);
  const [undo, setUndo] = useState<{ id: string; name: string } | null>(null);
  useEffect(() => {
    const removed = before.current.filter((id) => !account.saved.includes(id));
    before.current = account.saved;
    if (!showing.current || removed.length !== 1) return;
    // From every gym, not this list's: the one just taken off it isn't on it any more.
    const name = data.records.find((record) => record.location.id === removed[0])?.location.name;
    if (name) setUndo({ id: removed[0]!, name });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.saved]);
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(timer);
  }, [undo]);

  const picked = compare.filter((id) => byId.has(id));
  const lately = recents.map((id) => byId.get(id)).filter((result) => result !== undefined).slice(0, 5);

  return (
    <TabScreen
      title="Saved"
      eyebrow={saved.length ? `${saved.length} GYM${saved.length === 1 ? '' : 'S'} · FOR ${timeLabel(filters.visitMinuteOfDay).toUpperCase()}` : undefined}
      right={
        picked.length >= 2 ? (
          <Pressable
            onPress={() => router.push('/compare')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.compareButton, pressed && { opacity: 0.7 }]}
          >
            <CompareCount count={picked.length} />
          </Pressable>
        ) : undefined
      }
    >
      {/* Distances are from the search's place, so the list waits for your settings. */}
      {/* Signed in, your list comes with your account: its shape until then, not "Nothing saved yet… Sign in". */}
      {/* Price changes at your saved gyms since you last looked (components/PriceChanges.tsx). */}
      <PriceChanges saved={account.saved} records={data.records} loaded={prefsReady && data.status !== 'loading' && account.state !== 'loading'} />
      <LiveLine>
        {undo && (
          <View style={styles.undoRow}>
            <Txt variant="subhead" style={styles.flex} numberOfLines={2}>
              Removed {undo.name}
            </Txt>
            <Pressable
              onPress={(event) => {
                haptic.success();
                // Back on its list, the gym takes focus from the Undo that's going (its Remove button, in a browser).
                if (Platform.OS === 'web' && typeof document !== 'undefined') {
                  const name = undo.name;
                  const from = (event as unknown as { currentTarget?: unknown }).currentTarget;
                  requestAnimationFrame(() =>
                    requestAnimationFrame(() => {
                      if (document.activeElement !== document.body && document.activeElement !== from) return;
                      document.querySelector<HTMLElement>(`[aria-label="${CSS.escape(`Remove ${name} from Saved`)}"]`)?.focus();
                    }),
                  );
                }
                account.toggleSave(undo.id);
                setUndo(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Undo: put ${undo.name} back in Saved`}
              style={({ pressed }) => [styles.undoButton, pressed && { opacity: 0.7 }]}
            >
              <Txt variant="subhead" color={color.brandOnTint} style={face('semibold')}>
                Undo
              </Txt>
            </Pressable>
          </View>
        )}
      </LiveLine>
      {prefsReady && account.state === 'loading' && saved.length === 0 && <ListSkeleton rows={3} label="Loading your saved gyms" />}
      {!prefsReady || (account.state === 'loading' && saved.length === 0) ? null : saved.length === 0 && gone.length === 0 ? (
        <View style={styles.empty}>
          <HeroMark icon="saved" />
          {/* With GymGO out of reach and none on this device, your list is unknown, not empty. */}
          <Txt variant="title2" style={styles.center}>
            {unknown ? 'Couldn’t load your saved gyms' : 'Nothing saved yet'}
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
            {unknown ? (
              'GymGO can’t be reached right now. Your saved gyms show here again once it’s back, and anything you save meanwhile syncs then.'
            ) : (
              <>
                Tap Save on any gym and it lands here.{' '}
                {LIMITED
                  ? 'It’s kept on this device.'
                  : account.state === 'signed_in' || account.state === 'unreachable'
                    ? 'It follows you to your other devices.'
                    : 'Sign in and it follows you to your other devices too.'}
              </>
            )}
          </Txt>
          <PrimaryButton
            label="Find a gym"
            onPress={() => {
              requestExplore({ recentre: true });
              router.navigate('/explore');
            }}
          />
        </View>
      ) : null}
      {prefsReady && account.state !== 'loading' && saved.length === 0 && gone.length === 0 && lately.length > 0 && (
        <>
          <Txt accessibilityRole="header" level={2} variant="section" color={color.labelSecondary} style={styles.latelyHead}>
            Looked at lately
          </Txt>
          <View style={styles.list}>
            {lately.map((result, index) => {
              const id = result.record.location.id;
              return (
                <View key={id}>
                  {index > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <View style={styles.flex}>
                      <GymRow
                        result={result}
                        visitMinute={filters.visitMinuteOfDay}
                        date={filters.visitDate}
                        cover={data.covers[id] ?? null}
                        memberTypicalMinor={data.memberPrices[id]?.typicalMinor ?? null}
                        onOpen={openGym}
                      />
                    </View>
                    <Pressy
                      onPress={() => {
                        haptic.success();
                        account.toggleSave(id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Save ${result.record.location.name}`}
                      hitSlop={6}
                      style={styles.saveButton}
                    >
                      <Icon name="save" size={16} color={color.brandOnTint} />
                    </Pressy>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}
      {!prefsReady || (saved.length === 0 && gone.length === 0) ? null : (
        <>
          <Txt variant="footnote" color={color.labelSecondary}>
            Tick up to {billing.limits.compare} to compare them side by side.
            {/* Only once the plan is known: offline it's a guess (Free, in a browser that hasn't seen it), and a Pro member was told "on Free". */}
            {billing.isPro || !billing.planKnown ? '' : ` ${account.saved.length} of ${billing.limits.savedGyms} saved on Free.`}
          </Txt>
          {!billing.isPro && billing.planKnown && account.saved.length >= billing.limits.savedGyms - 2 && (
            <Pressable onPress={() => openPro('saved')} accessibilityRole="button" style={styles.upsell}>
              <Txt variant="subhead" color={color.brand} style={face('semibold')}>
                Save as many as you like with GymGO Pro ›
              </Txt>
            </Pressable>
          )}
          {saved.length > 0 && (
          <View style={styles.list}>
            {saved.map((result, index) => {
              const id = result.record.location.id;
              const on = compare.includes(id);
              return (
                <Animated.View key={id} exiting={LIST_FADE_OUT} layout={LIST_GLIDE}>
                  {index > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <View style={styles.flex}>
                      <GymRow
                        result={result}
                        visitMinute={filters.visitMinuteOfDay}
                        date={filters.visitDate}
                        cover={data.covers[id] ?? null}
                        memberTypicalMinor={data.memberPrices[id]?.typicalMinor ?? null}
                        onOpen={openGym}
                      />
                    </View>
                    <CompareTick on={on} name={result.record.location.name} onPress={() => toggleCompare(id)} />
                    {/* Taking it off the list, right here on every device (the row's long-press menu is only on a
                        phone); the Undo above puts it back. */}
                    <Pressable
                      onPress={(event) => {
                        haptic.select();
                        // Focus goes on to what's next, not with the row (lib/focusNext.ts); the Undo line says it can come back.
                        focusNextWhenGone((event as unknown as { currentTarget?: unknown }).currentTarget);
                        account.toggleSave(id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${result.record.location.name} from Saved`}
                      style={({ pressed }) => [styles.unsave, pressed && { opacity: 0.6 }]}
                    >
                      <Icon name="saved" size={18} color={color.brand} />
                    </Pressable>
                  </View>
                </Animated.View>
              );
            })}
          </View>
          )}
          {gone.length > 0 && (
            <View style={styles.list}>
              {gone.map((id, index) => (
                <Animated.View key={id} exiting={LIST_FADE_OUT} layout={LIST_GLIDE}>
                  {index > 0 && <View style={styles.goneDivider} />}
                  <View style={styles.goneRow}>
                    <Icon name="info" size={22} color={color.labelTertiary} />
                    <View style={styles.flex}>
                      {/* The limited version has only its built-in gyms to look in: one it doesn't have may still exist. */}
                      <Txt variant="headline">{LIMITED ? 'Not in this version' : 'No longer listed'}</Txt>
                      <Txt variant="footnote" color={color.labelSecondary}>
                        {LIMITED ? 'A gym you saved that isn’t among the gyms built into this version.' : 'A gym you saved that the map GymGO reads doesn’t list any more.'}
                      </Txt>
                    </View>
                    <Pressable
                      onPress={(event) => {
                        haptic.select();
                        // Focus goes on to what's next, not with the row (lib/focusNext.ts).
                        focusNextWhenGone((event as unknown as { currentTarget?: unknown }).currentTarget);
                        account.toggleSave(id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Remove this gym from Saved"
                      hitSlop={8}
                      style={({ pressed }) => [styles.remove, pressed && { opacity: 0.7 }]}
                    >
                      <Txt variant="subhead" color={color.brandOnTint} style={face('semibold')}>
                        Remove
                      </Txt>
                    </Pressable>
                  </View>
                </Animated.View>
              ))}
            </View>
          )}
          <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
            {LIMITED
              ? andWeekAway('Saved on this device.')
              : account.state === 'signed_in'
              ? 'Synced to your account.'
              : account.state === 'unreachable'
                ? 'Couldn’t connect to GymGO. Showing gyms saved on this device. New saves will sync later.'
                : (
                  <>
                    {andWeekAway('Saved on this device.')}{' '}
                    <Text style={[{ color: color.brand }, face('semibold')]} accessibilityRole="link" onPress={() => router.push('/sign-in')}>
                      Sign in
                    </Text>{' '}
                    to keep them on your other devices too.
                  </>
                )}
          </Txt>
        </>
      )}
    </TabScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  undoRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginBottom: space[3], paddingVertical: space[2], paddingLeft: space[4], paddingRight: space[2], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.card, ...shadow.plate },
  undoButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space[4], borderRadius: radius.pill, backgroundColor: color.brandTint },
  center: { textAlign: 'center' },
  compareButton: {
    paddingHorizontal: space[4],
    paddingVertical: space[2],
    borderRadius: radius.pill,
    backgroundColor: color.brandFill,
    marginBottom: 4,
  },
  empty: {
    alignItems: 'center',
    gap: space[3],
    padding: space[6],
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    backgroundColor: color.plate,
    ...shadow.plate,
  },
  list: { backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', ...shadow.plate },
  upsell: { paddingVertical: space[2] },
  latelyHead: { marginTop: space[2], marginLeft: space[4] },
  saveButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: color.brandTint },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: space[1] },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: color.separator, marginLeft: 86 },
  goneRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4] },
  goneDivider: { height: StyleSheet.hairlineWidth, backgroundColor: color.separator, marginLeft: space[4] + 22 + space[3] },
  remove: { paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.brandTint },
  tick: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: color.labelTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: { backgroundColor: color.brandFill, borderColor: color.brand },
  // 44 points to tap round the 26-point ring (Apple's default target).
  tickHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  unsave: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));

/**
 * The compare tick beside a saved gym: it sinks under a finger and pops when ticked. It ticks at once (useOptimistic)
 * and the change follows as a transition: what's being compared is the whole app's, so changing it redraws most of it.
 */
/** Compare and how many, the number's new digit rising into place as you tick another (craft.tsx). */
function CompareCount({ count }: { count: number }) {
  const digits = usePopDigits(String(count));
  return (
    <View ref={digits}>
      <Txt variant="subhead" color={color.onBrand} style={face('semibold')}>
        Compare {count}
      </Txt>
    </View>
  );
}

function CompareTick({ on: chosen, name, onPress }: { on: boolean; name: string; onPress: () => void }) {
  const [on, show] = useOptimistic(chosen);
  const pop = usePop(on);
  return (
    <Pressy
      onPress={() => {
        haptic.select();
        startTransition(() => {
          show(!on);
          onPress();
        });
      }}
      accessibilityRole="checkbox"
      aria-checked={on}
      accessibilityLabel={`Compare ${name}`}
      hitSlop={8}
      style={styles.tickHit}
    >
      <View style={[styles.tick, on && styles.tickOn]}>
        {on && (
          <Animated.View style={pop}>
            <DrawnCheck size={13} color={color.onBrand} weight={2.2} />
          </Animated.View>
        )}
      </View>
    </Pressy>
  );
}
