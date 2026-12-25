/**
 * Account: who you are to GymGO and how you sign in. Your name, your email,
 * your password (or setting one, for an account made with Google or Apple),
 * Google and Apple connected or not, your data (downloading it, deleting
 * your gym collection), signing out, and deleting the account.
 */

import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type TextInputInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { FADE_IN, FADE_OUT, GLIDE, Pressable } from '@/components/motion';
import { Icon, type IconName } from '@/components/Icon';
import { useDeleteCollection } from '@/components/CollectionData';
import { useGlassRedraw } from '@/components/Redrawn';
import { GoogleMark, SocialButtons, useSignInProviders, type TokenHandler } from '@/components/SocialSignIn';
import { ROW, ROW_RULE_INSET, RowChevron, SettingsTile, TILE } from '@/components/ios';
import { FileName, Input, PrimaryButton, Txt, LiveLine } from '@/components/ui';
import { ApiError, OfflineError, api, serverHosted, type SignInMethods, type SignInProvider } from '@/lib/api';
import { UNEXPECTED } from '@/lib/apiErrors';
import { useApp } from '@/lib/app-state';
import { serverOfflineLine } from '@/lib/copy';
import { downloadMyData } from '@/lib/exportData';
import { haptic } from '@/lib/haptics';
import { focusKeyWhenDrawn } from '@/lib/focusNext';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { usePageTitle } from '@/lib/pageTitle';
import { PageScroll } from '@/components/PageScroll';
import { ServerAwayCard } from '@/components/ServerAwayCard';
import { Avatar } from '@/components/Avatar';
import { ScreenOptions } from '@/components/ScreenOptions';
import { EscapeCancels } from '@/components/EscapeCancels';
import { pickAvatar } from '@/lib/avatar';
import { useTapAgain, AGAIN } from '@/lib/tapAgain';
import { sendOutbox } from '@/components/OutboxSender';
import { waitingCount } from '@/lib/outbox';

const PROVIDER_NAME: Record<SignInProvider, string> = { google: 'Google', apple: 'Apple' };

function messageFor(error: unknown): string {
  if (error instanceof OfflineError) return serverOfflineLine(Platform.OS, serverHosted());
  if (error instanceof ApiError) return error.message;
  return UNEXPECTED;
}

export default function AccountScreen() {
  useGlassRedraw();
  usePageTitle('Account');
  const { account, billing } = useApp();
  const router = useRouter();
  const me = account.state === 'signed_in' ? account.account : null;
  const token = account.state === 'signed_in' ? account.token : null;
  const providers = useSignInProviders();
  const [methods, setMethods] = useState<SignInMethods | null>(null);
  const [editing, setEditing] = useState<'name' | 'password' | null>(null);
  // Escape in the name or password form closes it, back to its row (in a browser).
  const closeForm = (row: 'Name' | 'Password') => {
    setEditing(null);
    focusKeyWhenDrawn(`account-${row}`);
  };
  const [notice, setNotice] = useState<{ text: string; good: boolean } | null>(null);
  const [exported, setExported] = useState<string | null>(null);
  // The file Download my data saved, named under the section (its middle gives way on a narrow screen).
  const [savedAs, setSavedAs] = useState<string | null>(null);
  // Longer to read what deleting takes with it.
  const [confirmDelete, setConfirmDelete] = useTapAgain(20000);
  const [picturing, setPicturing] = useState(false);
  // Workouts finished with no signal and not sent yet (lib/outbox.ts): sent now if they can be, else signing out asks first.
  const [confirmLeave, setConfirmLeave] = useTapAgain(20000);
  const [leaving, setLeaving] = useState<'idle' | 'sending'>('idle');
  const leave = async () => {
    if (leaving === 'sending') return;
    if (token && !confirmLeave && waitingCount(token) > 0) {
      setLeaving('sending');
      await sendOutbox(token, account.account?.id ?? null);
      setLeaving('idle');
      if (waitingCount(token) > 0) {
        setConfirmLeave(true);
        return;
      }
    }
    await account.signOut();
  };
  const deleteCollection = useDeleteCollection();

  const loadMethods = useCallback(() => {
    if (!token) return;
    api
      .signInMethods(token)
      .then(setMethods)
      .catch(() => setMethods(null));
  }, [token]);
  useEffect(loadMethods, [loadMethods]);

  useEffect(() => {
    if (account.state === 'signed_out') router.replace('/profile');
  }, [account.state, router]);

  if (!me || !token) {
    return (
      <View style={styles.page}>
        <ScreenOptions options={{ title: 'Account' }} />
        {account.state === 'unreachable' && (
          <View style={styles.content}>
            <ServerAwayCard />
          </View>
        )}
      </View>
    );
  }

  const say = (text: string, good: boolean) => {
    (good ? haptic.success : haptic.warn)();
    setNotice({ text, good });
  };
  const hasPassword = methods?.password ?? me.hasPassword !== false;
  const connected = (provider: SignInProvider) => methods?.identities.find((item) => item.provider === provider) ?? null;

  const connect: TokenHandler = async (provider, idToken, nonce) => {
    try {
      await api.connect(token, provider, { idToken, nonce });
      say(`${PROVIDER_NAME[provider]} connected. You can sign in with it now.`, true);
      loadMethods();
    } catch (caught) {
      say(messageFor(caught), false);
    }
  };
  const disconnect = async (provider: SignInProvider) => {
    try {
      await api.disconnect(token, provider);
      say(`${PROVIDER_NAME[provider]} disconnected.`, true);
      loadMethods();
    } catch (caught) {
      say(messageFor(caught), false);
    }
  };

  // A new profile picture, or none: from your photos, cut square and shrunk before it's sent.
  const changePicture = async (remove = false) => {
    if (picturing) return;
    try {
      const picked = remove ? null : await pickAvatar();
      if (!remove && !picked) return;
      setPicturing(true);
      await account.setAvatar(picked?.data ?? null);
      say(remove ? 'Profile picture removed.' : 'Profile picture updated.', true);
      // Remove profile picture goes as it's pressed: focus goes to Profile picture.
      if (remove) focusKeyWhenDrawn('account-Profile picture');
    } catch (caught) {
      say(caught instanceof ApiError || caught instanceof OfflineError ? messageFor(caught) : 'That picture couldn’t be opened. Try another.', false);
    } finally {
      setPicturing(false);
    }
  };

  const offered = (['apple', 'google'] as const).filter((provider) => (provider === 'google' ? providers?.google : providers?.apple) || connected(provider));

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: 'Account' }} />

      <Animated.View style={styles.head}>
        <Pressable
          onPress={() => void changePicture()}
          accessibilityRole="button"
          accessibilityLabel={me.avatarUrl ? 'Change your profile picture' : 'Add a profile picture'}
          style={({ pressed }) => [styles.avatar, pressed && { opacity: 0.8 }]}
        >
          <Avatar account={me} size={84} variant="largeTitle" ring={billing.isPro ? color.groupedBackground : undefined} />
          <View style={styles.avatarBadge}>
            <Icon name="photo" size={13} color={color.onBrand} />
          </View>
        </Pressable>
        <Txt variant="title2" style={styles.center}>
          {me.displayName}
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {me.email}
        </Txt>
        {billing.isPro && (
          <View style={styles.pro}>
            <Icon name="crown" size={12} color={color.brandOnTint} />
            <Txt variant="caption" color={color.brandOnTint} style={[face('semibold'), styles.caps]}>
              GymGO Pro
            </Txt>
          </View>
        )}
      </Animated.View>

      <LiveLine fadesOut>
        {notice && (
          <Animated.View entering={FADE_IN} exiting={FADE_OUT} style={[styles.notice, notice.good ? styles.noticeGood : styles.noticeBad]}>
            <Icon name={notice.good ? 'done' : 'info'} size={16} color={notice.good ? color.goodInk : color.dangerInk} />
            <Txt variant="footnote" color={notice.good ? color.goodInk : color.dangerInk} style={styles.flex}>
              {notice.text}
            </Txt>
          </Animated.View>
        )}
      </LiveLine>

      <Section title="Profile" footer="Only you can see your profile picture. It isn’t shown with your reviews or photos, and location data is removed.">
        <Line icon="person" tile={TILE.indigo} title="Name" value={me.displayName} onPress={() => setEditing(editing === 'name' ? null : 'name')} open={editing === 'name'} />
        {editing === 'name' && (
          <EscapeCancels onCancel={() => closeForm('Name')}>
          <NameForm
            current={me.displayName}
            onSave={async (name) => {
              try {
                await account.rename(name);
                setEditing(null);
                // The form goes with the button that was pressed: focus goes back to the Name row.
                focusKeyWhenDrawn('account-Name');
                say('Name changed.', true);
              } catch (caught) {
                say(messageFor(caught), false);
              }
            }}
          />
          </EscapeCancels>
        )}
        <Line icon="mail" tile={TILE.blue} title="Email" value={me.email} first={false} />
        <Line
          icon="photo"
          tile={TILE.orange}
          title="Profile picture"
          value={picturing ? 'Sending…' : me.avatarUrl ? 'Change' : 'Add'}
          onPress={() => void changePicture()}
          first={false}
        />
        {me.avatarUrl && !picturing && <Line icon="trash" title="Remove profile picture" destructive onPress={() => void changePicture(true)} first={false} />}
      </Section>

      <Section
        title="Signing in"
        footer={
          offered.length
            ? 'Connect Apple or Google for one-tap sign-in. You can add more than one, but you can’t remove your last sign-in method.'
            : 'Signing in with Apple or Google will appear here once it’s available.'
        }
      >
        <Line
          icon="key"
          tile={TILE.grey}
          title="Password"
          value={hasPassword ? 'Change' : 'Set a password'}
          onPress={() => setEditing(editing === 'password' ? null : 'password')}
          open={editing === 'password'}
        />
        {editing === 'password' && (
          <EscapeCancels onCancel={() => closeForm('Password')}>
          <PasswordForm
            needsCurrent={hasPassword}
            onSave={async (current, next) => {
              try {
                await account.changePassword(current, next);
                setEditing(null);
                focusKeyWhenDrawn('account-Password');
                loadMethods();
                void account.refreshAccount();
                say(hasPassword ? 'Password changed. Any other device signed in as you has been signed out.' : 'Password set. You can sign in with your email too now.', true);
              } catch (caught) {
                say(messageFor(caught), false);
              }
            }}
          />
          </EscapeCancels>
        )}
        {offered.map((provider) => {
          const link = connected(provider);
          return (
            <Line
              key={provider}
              first={false}
              icon={provider === 'apple' ? 'account' : 'google'}
              tile={provider === 'google' ? '#FFFFFF' : TILE.grey}
              mark={provider === 'google' ? <GoogleMark size={17} /> : undefined}
              title={PROVIDER_NAME[provider]}
              value={link ? (link.email ?? 'Connected') : 'Not connected'}
              action={link ? { label: 'Disconnect', onPress: () => void disconnect(provider) } : undefined}
            />
          );
        })}
      </Section>
      {offered.some((provider) => !connected(provider)) && (
        <Animated.View layout={GLIDE} style={styles.connect}>
          <SocialButtons intent="connect" onToken={connect} hide={offered.filter((provider) => connected(provider))} onError={(text) => say(text, false)} />
        </Animated.View>
      )}

      <Section title="Your data" after={savedAs ? <FileName prefix="Saved as " name={savedAs} /> : undefined}>
        <Line
          icon="download"
          tile={TILE.green}
          title="Download my data"
          value={exported ?? undefined}
          chevron={false}
          onPress={async () => {
            try {
              setExported('Preparing…');
              setSavedAs(null);
              setSavedAs(await downloadMyData(token));
              setExported('Saved');
            } catch (error) {
              // A server that answered but couldn't do it isn't out of reach.
              setExported(error instanceof ApiError ? 'Couldn’t prepare it' : 'Couldn’t connect to GymGO');
            }
          }}
        />
        <Line
          icon="trophy"
          tile={TILE.red}
          // It opens a warning below, before anything is deleted.
          open={deleteCollection.opened}
          title="Delete collection data"
          value={deleteCollection.gyms === 0 ? 'Empty' : `${deleteCollection.gyms} card${deleteCollection.gyms === 1 ? '' : 's'}`}
          first={false}
          onPress={deleteCollection.gyms === 0 ? undefined : deleteCollection.toggle}
        />
        <Line icon="signOut" tile={TILE.grey} title={leaving === 'sending' ? 'Sending your workouts…' : confirmLeave ? AGAIN : 'Sign out'} first={false} chevron={false} onPress={() => void leave()} />
      </Section>
      <LiveLine>
        {confirmLeave && token ? (
          <Txt variant="footnote" color={color.dangerInk} style={styles.leaveWarning}>
            {`${waitingCount(token) === 1 ? '1 workout hasn’t' : `${waitingCount(token)} workouts haven’t`} reached your account yet. Signing out deletes ${waitingCount(token) === 1 ? 'it' : 'them'} from this ${Platform.OS === 'web' ? 'browser' : 'phone'}.`}
          </Txt>
        ) : null}
      </LiveLine>
      {deleteCollection.warning}

      <Section
        footer={
          confirmDelete
            ? `This permanently deletes your account, saved gyms, collection, workouts, reviews, photos and reports.${billing.isPro ? ' Your Pro subscription is cancelled first.' : ''}`
            : undefined
        }
      >
        <Line
          icon="trash"
          title={confirmDelete ? `${AGAIN} to delete everything` : 'Delete account'}
          destructive
          onPress={async () => {
            if (!confirmDelete) return setConfirmDelete(true);
            try {
              await account.deleteAccount();
            } catch (caught) {
              setConfirmDelete(false);
              say(`${messageFor(caught)} Nothing was deleted.`, false);
            }
          }}
        />
      </Section>
    </PageScroll>
  );
}

function Section({ title, footer, after, children }: { title?: string; footer?: string; /** Under the footer: something more than words (a file's name). */ after?: ReactNode; children: ReactNode }) {
  return (
    <Animated.View layout={GLIDE} style={styles.section}>
      {title && (
        <Txt variant="section" color={color.labelSecondary} style={styles.sectionTitle}>
          {title}
        </Txt>
      )}
      <View style={styles.group}>{children}</View>
      {!!footer && (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.footer}>
          {footer}
        </Txt>
      )}
      {after ? <View style={styles.footer}>{after}</View> : null}
    </Animated.View>
  );
}

function Line({
  icon,
  tile,
  title,
  value,
  onPress,
  open,
  first = true,
  destructive = false,
  chevron = Boolean(onPress) && !destructive,
  action,
  mark,
}: {
  icon: IconName;
  /** Its tile's colour, as on Profile (red for something destructive). */
  tile?: string;
  title: string;
  value?: string;
  onPress?: () => void;
  open?: boolean;
  first?: boolean;
  destructive?: boolean;
  action?: { label: string; onPress: () => void };
  /** A brand's own mark in place of the icon. */
  mark?: ReactNode;
  /** A chevron at the end: for a row that opens something, not one that does something there and then. */
  chevron?: boolean;
}) {
  const body = (
    <>
      {/* The rule between rows starts at the text, as on Profile. */}
      {!first && <View style={styles.rule} />}
      <SettingsTile icon={icon} tile={tile ?? (destructive ? TILE.red : TILE.indigo)}>
        {mark}
      </SettingsTile>
      <Txt variant="body" color={destructive ? color.dangerInk : color.label} style={styles.flex}>
        {title}
      </Txt>
      {value !== undefined && (
        <Txt variant="body" color={color.labelSecondary} numberOfLines={1} style={styles.value}>
          {value}
        </Txt>
      )}
      {action && (
        <Pressable onPress={action.onPress} accessibilityRole="button" accessibilityLabel={`${action.label} ${title}`} hitSlop={8}>
          <Txt variant="subhead" color={color.dangerInk} style={face('medium')}>
            {action.label}
          </Txt>
        </Pressable>
      )}
      {chevron && <RowChevron expanded={open} />}
    </>
  );
  const style = styles.line;
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      aria-expanded={open}
      {...({ dataSet: { focusKey: `account-${title}` } } as object)}
      style={({ pressed }) => [style, pressed && { backgroundColor: color.fill }]}
    >
      {body}
    </Pressable>
  );
}

function NameForm({ current, onSave }: { current: string; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  const ready = !!name.trim() && name.trim() !== current;
  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    await onSave(name.trim());
    setBusy(false);
  };
  return (
    <Animated.View entering={FADE_IN} style={styles.form}>
      <Input
        value={name}
        onChangeText={setName}
        autoFocus
        maxLength={40}
        autoComplete="name"
        autoCapitalize="words"
        // Autocorrect would turn a name it doesn't know into a word it does.
        autoCorrect={false}
        spellCheck={false}
        style={styles.input}
        accessibilityLabel="Your name"
        placeholderTextColor={color.labelTertiary}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
      />
      <PrimaryButton label="Save name" busy={busy} disabled={!ready} onPress={() => void save()} />
    </Animated.View>
  );
}

function PasswordForm({ needsCurrent, onSave }: { needsCurrent: boolean; onSave: (current: string, next: string) => Promise<void> }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const nextRef = useRef<TextInputInstance>(null);
  const ready = !(needsCurrent && !current) && next.length >= 8;
  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    await onSave(current, next);
    setBusy(false);
  };
  return (
    <Animated.View entering={FADE_IN} style={styles.form}>
      {needsCurrent && (
        <Input
          value={current}
          onChangeText={setCurrent}
          secureTextEntry
          placeholder="Current password"
          autoComplete="current-password"
          style={styles.input}
          accessibilityLabel="Current password"
          placeholderTextColor={color.labelSecondaryOnFill}
          returnKeyType="next"
          onSubmitEditing={() => nextRef.current?.focus()}
        />
      )}
      <Input
        ref={nextRef}
        value={next}
        onChangeText={setNext}
        secureTextEntry
        placeholder="New password, 8 characters or more"
        autoComplete="new-password"
        style={styles.input}
        accessibilityLabel="New password"
        placeholderTextColor={color.labelSecondaryOnFill}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
      />
      {next.length > 0 && next.length < 8 && (
        <Txt variant="footnote" color={color.labelSecondary}>
          {`${8 - next.length} more character${8 - next.length === 1 ? '' : 's'} to go.`}
        </Txt>
      )}
      <PrimaryButton label={needsCurrent ? 'Change password' : 'Set password'} busy={busy} disabled={!ready} onPress={() => void save()} />
    </Animated.View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    // Drawn in capitals, written as words: VoiceOver spells out a name typed in capitals ("G-Y-M-G-O").
    caps: { textTransform: 'uppercase' },
    leaveWarning: { paddingHorizontal: space[4], paddingTop: space[1] },
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], paddingBottom: space[8], gap: space[2], width: '100%', maxWidth: 560, alignSelf: 'center' },
    head: { alignItems: 'center', gap: 4, paddingVertical: space[4] },
    avatar: { marginBottom: space[2] },
    // A camera-roll badge on the picture's corner, so it reads as tappable.
    avatarBadge: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 28,
      height: 28,
      borderRadius: Math.min(14, radius.pill),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color.brandFill,
      borderWidth: 2,
      borderColor: color.groupedBackground,
    },
    center: { textAlign: 'center' },
    pro: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: space[1], paddingHorizontal: space[2], paddingVertical: 3, borderRadius: radius.pill, backgroundColor: color.brandTint },
    flex: { flex: 1 },
    notice: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], padding: space[3], borderRadius: radius.md },
    noticeGood: { backgroundColor: color.goodTint },
    noticeBad: { backgroundColor: color.dangerTint },
    section: { marginTop: space[3] },
    sectionTitle: { marginLeft: space[4], marginBottom: space[2] },
    group: { borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, overflow: 'hidden', ...shadow.plate },
    footer: { marginHorizontal: space[4], marginTop: space[2] },
    // Profile's row measures (components/ios.tsx), so the two lists match.
    line: { flexDirection: 'row', alignItems: 'center', gap: ROW.gap, minHeight: ROW.minHeight, paddingHorizontal: ROW.paddingHorizontal, paddingVertical: ROW.paddingVertical },
    rule: { position: 'absolute', top: 0, right: 0, left: ROW_RULE_INSET, height: StyleSheet.hairlineWidth, backgroundColor: color.separator },
    value: { maxWidth: '68%' },
    form: { gap: space[2], paddingHorizontal: space[4], paddingBottom: space[4] },
    input: {
      height: 46,
      paddingHorizontal: space[3],
      borderRadius: radius.md,
      backgroundColor: color.fill,
      fontSize: 17,
      color: color.label,
      ...face('regular'),
    },
    connect: { marginTop: space[2] },
  }),
);
