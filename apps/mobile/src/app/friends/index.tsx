/**
 * Friends: your friend code to send, a box for theirs, requests both ways,
 * invites to train, and your friends (open one for their cards, or to
 * invite them). Friends see your cards and totals, never the days you
 * trained; see apps/server/src/social.ts.
 */

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pressable, Pressy } from '@/components/motion';
import { BlurSwap, useShake } from '@/components/craft';
import Animated from 'react-native-reanimated';
import { BrandFill } from '@/components/BrandFill';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { HeroMark } from '@/components/HeroMark';
import { Group, Row, TILE } from '@/components/ios';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { ServerAwayCard } from '@/components/ServerAwayCard';
import { ListSkeleton } from '@/components/Skeleton';
import { Card, Input, PrimaryButton, Txt, LiveLine } from '@/components/ui';
import { ScreenOptions } from '@/components/ScreenOptions';
import { KEEP_FOCUS_ON_ENTER } from '@/lib/focusNext';
import { shareText } from '@/lib/actions';
import { api, problemText, type FriendsOverview, type Person, type TrainInvite } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { inviteWhen } from '@/lib/friends';
import { haptic } from '@/lib/haptics';
import { usePageTitle } from '@/lib/pageTitle';
import { color, face, radius, space, themed } from '@/lib/theme';
import { LIMITED } from '@/lib/limited';
import { MAX_SPOKEN, MaxBadge } from '@/components/MaxBadge';

export default function FriendsScreen() {
  useGlassRedraw();
  usePageTitle('Friends');
  const router = useRouter();
  const { account } = useApp();
  const token = account.token;
  const [view, setView] = useState<FriendsOverview | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [adding, setAdding] = useState(false);
  /** What sending your code did, when it wasn't a share sheet: copied (on a computer), or neither. */
  const [sent, setSent] = useState<'copied' | 'failed' | null>(null);
  // What the last add or answer did; a problem shows in red, and typing a new code clears it.
  const [note, setNote] = useState<{ text: string; problem: boolean } | null>(null);
  // A code that didn't work shakes its row, smaller each time.
  const { style: shakeStyle, shake } = useShake();

  const load = useCallback(() => {
    if (!token) return;
    api
      .friends(token)
      .then((answer) => {
        setView(answer);
        setProblem(null);
      })
      .catch((error) => setProblem(problemText(error, 'Couldn’t reach GymGO. Try again in a moment.')));
  }, [token]);
  useFocusEffect(load);

  const act = async (work: () => Promise<unknown>, done?: string) => {
    try {
      await work();
      if (done) setNote({ text: done, problem: false });
      load();
    } catch (error) {
      haptic.warn();
      setNote({ text: problemText(error), problem: true });
    }
  };

  const add = async () => {
    if (!token || !code.trim()) return;
    setAdding(true);
    setNote(null);
    try {
      const answer = await api.addFriend(token, code);
      haptic.success();
      setCode('');
      setNote({
        text: answer.status === 'accepted' ? `You and ${answer.friend.displayName} are friends now.` : `Asked ${answer.friend.displayName}. You’ll be friends once they accept.`,
        problem: false,
      });
      load();
    } catch (error) {
      haptic.warn();
      shake();
      setNote({ text: problemText(error), problem: true });
    } finally {
      setAdding(false);
    }
  };

  // Signed in, but the server can't be reached: say so, rather than asking them to sign in.
  if (account.state === 'unreachable' || account.state === 'loading') {
    return (
      <PageScroll style={styles.page} contentContainerStyle={styles.content}>
        <ScreenOptions options={{ title: 'Friends' }} />
        {/* While your account is confirmed, the shape of what's coming rather than a blank page. */}
        {account.state === 'unreachable' ? <ServerAwayCard /> : <ListSkeleton rows={2} card={false} label="Loading your friends" />}
      </PageScroll>
    );
  }

  if (!token || !account.account) {
    return (
      <View style={styles.signedOut}>
        <ScreenOptions options={{ title: 'Friends' }} />
        <HeroMark icon="people" />
        <Txt variant="title2" style={styles.centre}>
          Collect with friends
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
          {LIMITED ? 'Friends come with the full version of GymGO.' : 'Sign in to add friends by code, see each other’s cards, and invite each other to train.'}
        </Txt>
        {!LIMITED && <PrimaryButton label="Sign in" onPress={() => router.push('/sign-in')} />}
      </View>
    );
  }

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: 'Friends' }} />
      <LiveLine>
        {problem && (
          <Txt variant="footnote" color={color.noInk}>
            {problem}
          </Txt>
        )}
      </LiveLine>

      {/* Your code on the accent: the one thing here to send. */}
      <View style={styles.hero}>
        <BrandFill round={radius.xl} />
        <Txt variant="label" color={color.onBrandSoft}>
          Your friend code
        </Txt>
        <View accessible accessibilityLabel={view ? `Your friend code: ${view.code.split('').join(' ')}` : 'Loading your friend code'}>
          <Txt variant="largeTitle" color={color.onBrand} style={styles.code}>
            {view?.code ?? '····-····'}
          </Txt>
        </View>
        <Txt variant="footnote" color={color.onBrandSoft}>
          Send this code to a friend. Once you accept their request, you can see each other’s cards, but not when you trained.
        </Txt>
        <Pressy
          disabled={!view}
          onPress={() => view && void shareText(`Add me on GymGO: my friend code is ${view.code}`, 'My GymGO friend code').then((outcome) => setSent(outcome === 'copied' || outcome === 'failed' ? outcome : null))}
          accessibilityRole="button"
          accessibilityLabel="Send your code to a friend"
          style={styles.send}
        >
          {/* The accent on white: white words on a faint wash of white read at under 4.5:1 here. */}
          <Icon name={sent === 'copied' ? 'check' : 'share'} size={15} color={color.brandFill} />
          {/* On a computer it's copied instead, and the button says so, its words crossing over. */}
          <BlurSwap of={sent ?? 'send'}>
            <Txt variant="subhead" color={color.brandFill} style={face('semibold')}>
              {sent === 'copied' ? 'Copied, ready to paste' : sent === 'failed' ? 'Couldn’t share it' : 'Send your code'}
            </Txt>
          </BlurSwap>
        </Pressy>
      </View>

      <Card style={styles.card}>
        <Txt variant="headline">Add a friend</Txt>
        <Animated.View style={[styles.addRow, shakeStyle]}>
          <Input
            value={code}
            onChangeText={(text) => {
              setCode(text);
              setNote(null);
            }}
            placeholder="e.g. K7QM-2XPH"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            accessibilityLabel="Your friend’s code"
            onSubmitEditing={() => void add()}
            {...KEEP_FOCUS_ON_ENTER}
            style={styles.input}
          />
          <PrimaryButton label="Add" busy={adding} disabled={!code.trim()} onPress={() => void add()} />
        </Animated.View>
        {/* Said as it changes ("No one has that code", "You and Sam are friends now"): always there, so a screen reader hears it. */}
        <LiveLine>
          {note && (
            <Txt variant="footnote" color={note.problem ? color.dangerInk : color.labelSecondary}>
              {note.text}
            </Txt>
          )}
        </LiveLine>
      </Card>

      {view && view.incoming.length > 0 && (
        <Section title="Asked to be your friend">
          {view.incoming.map((who) => (
            <PersonRow key={who.id} person={who}>
              <SmallButton label="Accept" onPress={() => void act(() => api.acceptFriend(token, who.id), `You and ${who.displayName} are friends now.`)} />
              <SmallButton label="Decline" quiet onPress={() => void act(() => api.removeFriend(token, who.id))} />
            </PersonRow>
          ))}
        </Section>
      )}

      {view && view.invites.incoming.length > 0 && (
        <Section title="Invites to train">
          {view.invites.incoming.map((invite) => (
            <InviteRow key={invite.id} invite={invite} mine={false}>
              {invite.answer ? (
                <Txt variant="footnote" color={invite.answer === 'yes' ? color.goodInk : color.labelSecondary} style={face('semibold')}>
                  {invite.answer === 'yes' ? 'You’re going' : 'You said no'}
                </Txt>
              ) : (
                <>
                  <SmallButton label="I’m in" onPress={() => void act(() => api.answerInvite(token, invite.id, 'yes'))} />
                  <SmallButton label="Can’t" quiet onPress={() => void act(() => api.answerInvite(token, invite.id, 'no'))} />
                </>
              )}
            </InviteRow>
          ))}
        </Section>
      )}

      {/* Their workouts, newest first, to like and comment on. */}
      {view && view.friends.length > 0 && (
        <Group>
          <Row icon="workout" tile={TILE.orange} title="Feed" subtitle="Your friends’ workouts, newest first" onPress={() => router.push('/feed')} />
        </Group>
      )}

      <Section title={view ? `Friends (${view.friends.length})` : 'Friends'}>
        {!view && !problem && <ListSkeleton rows={2} card={false} label="Loading your friends" />}
        {view && view.friends.length === 0 && (
          <View style={styles.empty}>
            <View style={styles.emptyMark}>
              <Icon name="people" size={20} color={color.brand} />
            </View>
            <View style={styles.flex}>
              <Txt variant="headline">No friends yet</Txt>
              <Txt variant="footnote" color={color.labelSecondary}>
                Send your code, or add theirs above.
              </Txt>
            </View>
          </View>
        )}
        {view?.friends.map((friend) => (
          <Pressable
            key={friend.id}
            onPress={() => {
              haptic.tap();
              router.push({ pathname: '/friends/[id]', params: { id: friend.id, name: friend.displayName } });
            }}
            accessibilityRole="button"
            accessibilityLabel={`${friend.displayName}${friend.max ? MAX_SPOKEN : ''}: ${friend.totals.gyms} gyms in ${friend.totals.cities} cities. See their cards`}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.fill }]}
          >
            <Avatar account={{ displayName: friend.displayName, avatarUrl: friend.avatarUrl }} size={40} variant="headline" person={friend.displayName} />
            <View style={styles.flex}>
              <View style={styles.nameRow}>
                <Txt variant="headline" numberOfLines={1} style={styles.name}>
                  {friend.displayName}
                </Txt>
                {friend.max && <MaxBadge />}
              </View>
              <Txt variant="footnote" color={color.labelSecondary}>
                {friend.totals.gyms === 0
                  ? 'No gyms collected yet'
                  : `${friend.totals.gyms} gym${friend.totals.gyms === 1 ? '' : 's'} · ${friend.totals.cities} cit${friend.totals.cities === 1 ? 'y' : 'ies'} · ${friend.totals.visits} visit${friend.totals.visits === 1 ? '' : 's'}`}
              </Txt>
            </View>
            <Icon name="chevron" size={14} color={color.labelTertiary} />
          </Pressable>
        ))}
      </Section>

      {view && view.invites.outgoing.length > 0 && (
        <Section title="Invites you sent">
          {view.invites.outgoing.map((invite) => (
            <InviteRow key={invite.id} invite={invite} mine>
              <Txt variant="footnote" color={invite.answer === 'yes' ? color.goodInk : color.labelSecondary} style={face('semibold')}>
                {invite.answer === 'yes' ? 'Going' : invite.answer === 'no' ? 'Can’t make it' : 'No answer yet'}
              </Txt>
              <SmallButton label="Cancel" quiet onPress={() => void act(() => api.cancelInvite(token, invite.id))} />
            </InviteRow>
          ))}
        </Section>
      )}

      {view && view.outgoing.length > 0 && (
        <Section title="Waiting for them to accept">
          {view.outgoing.map((who) => (
            <PersonRow key={who.id} person={who}>
              <SmallButton label="Take back" quiet onPress={() => void act(() => api.removeFriend(token, who.id))} />
            </PersonRow>
          ))}
        </Section>
      )}

      {/* As Profile lists them: rows to open, not a stack of buttons. */}
      <Group>
        <Row icon="trophy" tile={TILE.teal} title="Leaderboard" subtitle="Most gyms collected, if you join" onPress={() => router.push('/leaderboard')} />
        <Row icon="target" tile={TILE.red} title="Monthly challenge" subtitle="Training days this month, with friends" onPress={() => router.push('/challenges')} />
      </Group>
    </PageScroll>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt variant="eyebrow" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.sectionTitle}>
        {title.toUpperCase()}
      </Txt>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function PersonRow({ person, children }: { person: Person; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Avatar account={{ displayName: person.displayName, avatarUrl: person.avatarUrl }} size={36} variant="subhead" person={person.displayName} />
      <Txt variant="headline" numberOfLines={1} style={styles.flex}>
        {person.displayName}
      </Txt>
      {children}
    </View>
  );
}

function InviteRow({ invite, mine, children }: { invite: TrainInvite; mine: boolean; children: React.ReactNode }) {
  const who = mine ? invite.to : invite.from;
  return (
    <View style={[styles.row, styles.inviteRow]}>
      <Avatar account={{ displayName: who.displayName, avatarUrl: who.avatarUrl }} size={36} variant="subhead" person={who.displayName} />
      <View style={styles.flex}>
        <Txt variant="subhead" style={face('semibold')} numberOfLines={2}>
          {mine ? `You invited ${who.displayName}` : `${who.displayName} invited you`}
        </Txt>
        <Txt variant="footnote" color={color.labelSecondary} numberOfLines={2}>
          {`${invite.gymName} · ${inviteWhen(invite.at)}`}
        </Txt>
        {!!invite.note && (
          <Txt variant="footnote" numberOfLines={3}>
            {`“${invite.note}”`}
          </Txt>
        )}
        <View style={styles.inviteActions}>{children}</View>
      </View>
    </View>
  );
}

function SmallButton({ label, quiet = false, onPress }: { label: string; quiet?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      hitSlop={8}
      style={({ pressed }) => [styles.small, quiet ? styles.smallQuiet : styles.smallBrand, pressed && { opacity: 0.7 }]}
    >
      <Txt variant="footnote" color={quiet ? color.brandOnTint : color.onBrand} style={face('semibold')}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], paddingBottom: space[8], gap: space[3], width: '100%', maxWidth: 560, alignSelf: 'center' },
    signedOut: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[6], backgroundColor: color.groupedBackground },
    centre: { textAlign: 'center' },
    flex: { flex: 1, minWidth: 0 },
    // A friend's name, then a Max badge when they're on Max.
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    name: { flexShrink: 1 },
    card: { gap: space[2] },
    hero: { gap: space[2], padding: space[4], paddingTop: space[4] + 2, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: color.brandFill },
    code: { letterSpacing: 3, fontVariant: ['tabular-nums'] },
    send: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[2],
      alignSelf: 'flex-start',
      minHeight: 40,
      marginTop: space[1],
      paddingHorizontal: space[4],
      borderRadius: radius.pill,
      backgroundColor: color.onBrand,
    },
    addRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    input: { flex: 1, minWidth: 0, height: 48, paddingHorizontal: space[3], borderRadius: radius.md, backgroundColor: color.fill, color: color.label, fontSize: 17 },
    section: { gap: space[2], marginTop: space[2] },
    sectionTitle: { marginLeft: space[4] },
    sectionBody: { borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, overflow: 'hidden', padding: space[1] },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], borderRadius: radius.md },
    // In line with the rows' text.
    empty: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3] },
    emptyMark: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    inviteRow: { alignItems: 'flex-start' },
    inviteActions: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: space[2], flexWrap: 'wrap' },
    small: { paddingHorizontal: space[3], paddingVertical: 6, borderRadius: radius.pill },
    smallBrand: { backgroundColor: color.brandFill },
    smallQuiet: { backgroundColor: color.brandTint },
  }),
);
