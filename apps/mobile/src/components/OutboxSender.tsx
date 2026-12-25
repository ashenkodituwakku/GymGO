/**
 * Sends workouts finished with no signal (lib/outbox.ts): as GymGO opens,
 * as it comes back to the front, when the connection comes back, and every
 * half minute while any are waiting. Draws nothing.
 *
 * `WaitingWorkouts` says so on Progress while there are some, with a way to
 * try now, and why if GymGO's server won't take one.
 */

import { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { ApiError, api } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { claimWaiting, sendWaiting, useWaiting, type Post } from '@/lib/outbox';
import { color, face, radius, space, themed } from '@/lib/theme';
import { addToLog, refreshStaleLog } from '@/lib/useTraining';
import { movePhotos } from '@/lib/workoutPhotos';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { LiveLine, Txt } from './ui';

const EVERY = 30_000;
/** Refusals that pass: signed out, too slow, too many at once. */
const PASSING = new Set([401, 408, 425, 429]);

export function sendOutbox(token: string, user: string | null): Promise<void> {
  const post: Post = {
    log: async ({ id: _id, hidden: _hidden, ...body }) => (await api.logTraining(token, body)).session,
    hide: (id) => api.hideTraining(token, id, true),
    refused: (error) => (error instanceof ApiError && error.status >= 400 && error.status < 500 && !PASSING.has(error.status) ? error.message : null),
    onSent: (was, session) => {
      addToLog(session);
      void movePhotos(was, session.id);
    },
  };
  return sendWaiting(token, user, post);
}

export function OutboxSender() {
  const { account } = useApp();
  const token = account.token;
  const user = account.account?.id ?? null;
  const waiting = useWaiting(token).some((item) => !item.problem);
  useEffect(() => {
    if (!token) return;
    const go = () =>
      void sendOutbox(token, user).then(() => {
        refreshStaleLog(token);
      });
    if (user) void claimWaiting(token, user).then(go);
    else go();
    const state = AppState.addEventListener('change', (next) => next === 'active' && go());
    if (Platform.OS === 'web') window.addEventListener('online', go);
    return () => {
      state.remove();
      if (Platform.OS === 'web') window.removeEventListener('online', go);
    };
  }, [token, user]);
  useEffect(() => {
    if (!token || !waiting) return;
    const timer = setInterval(() => void sendOutbox(token, user), EVERY);
    return () => clearInterval(timer);
  }, [token, user, waiting]);
  return null;
}

export function WaitingWorkouts({ token }: { token: string | null }) {
  const { account } = useApp();
  const waiting = useWaiting(token);
  const [trying, setTrying] = useState(false);
  if (!token || waiting.length === 0) return <LiveLine>{null}</LiveLine>;
  const refused = waiting.find((item) => item.problem);
  const count = waiting.length;
  const where = Platform.OS === 'web' ? 'in this browser' : 'on this phone';
  return (
    <LiveLine>
      <View style={styles.card}>
        <Icon name="cloud" size={18} color={color.labelSecondary} />
        <View style={styles.words}>
          <Txt variant="subhead" style={face('semibold')}>
            {count === 1 ? '1 workout to send' : `${count} workouts to send`}
          </Txt>
          <Txt variant="footnote" color={refused ? color.dangerInk : color.labelSecondary}>
            {refused
              ? `${refused.session.name} couldn’t be saved to your account. ${refused.problem} Edit it to try again.`
              : `Saved ${where}. ${count === 1 ? 'It goes' : 'They go'} to your account when you’re back online.`}
          </Txt>
        </View>
        {!refused && (
          <Pressable
            onPress={() => {
              setTrying(true);
              void sendOutbox(token, account.account?.id ?? null).finally(() => setTrying(false));
            }}
            disabled={trying}
            accessibilityRole="button"
            accessibilityLabel="Send now"
            hitSlop={8}
            style={({ pressed }) => [styles.now, (pressed || trying) && { opacity: 0.6 }]}
          >
            <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
              {trying ? 'Sending…' : 'Send now'}
            </Txt>
          </Pressable>
        )}
      </View>
    </LiveLine>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[3],
      padding: space[3],
      paddingLeft: space[4],
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: color.fill,
    },
    words: { flex: 1, minWidth: 0, gap: 2 },
    now: { paddingHorizontal: space[3], paddingVertical: 7, borderRadius: radius.pill, backgroundColor: color.brandTint },
  }),
);
