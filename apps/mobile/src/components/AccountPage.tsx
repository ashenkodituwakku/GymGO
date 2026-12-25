/**
 * A page that needs an account, opened without one: what it's for in a line,
 * then the way on. In the full app that's Sign in. The limited version has no
 * accounts to sign in to (lib/limited.ts), so it lists what works here now
 * instead of ending at the sentence.
 *
 * One page for all of them, so they look and sit the same: sixteen had each
 * drawn their own, some centred, some at the top, most with nothing to tap.
 */

import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { LIMITED } from '@/lib/limited';

import { color, space, themed } from '@/lib/theme';
import { HeroMark } from './HeroMark';
import type { IconName } from './Icon';
import { PageScroll } from './PageScroll';
import { COUNTS_REPS } from './RepCamera';
import { ScreenOptions } from './ScreenOptions';
import { Group, Row, TILE } from './ios';
import { PrimaryButton, Txt } from './ui';

interface Way {
  icon: IconName;
  tile: string;
  title: string;
  line: string;
  href: Href;
}

const ways = (kind: 'train' | 'friends'): Way[] => {
  const build: Way = { icon: 'body', tile: TILE.indigo, title: 'Build a workout', line: 'Pick muscles and get a plan', href: { pathname: '/workout/[id]', params: { id: 'any' } } };
  if (kind === 'friends')
    return [
      { icon: 'map', tile: TILE.green, title: 'Find a gym', line: 'Real gyms on the map', href: '/explore' },
      build,
      { icon: 'globe', tile: TILE.blue, title: 'Around the world', line: 'Every city GymGO knows, on a globe', href: '/globe' },
    ];
  return [
    build,
    { icon: 'list', tile: TILE.blue, title: 'Templates', line: 'Popular plans, ready to start', href: '/templates' },
    ...(COUNTS_REPS ? [{ icon: 'eye', tile: TILE.teal, title: 'Count my reps', line: 'Your camera counts and times each one', href: '/rep-counter' } satisfies Way] : []),
    { icon: 'book', tile: TILE.orange, title: 'Muscle map', line: 'Tap a muscle to see what trains it', href: '/muscles' },
  ];
};

export function AccountPage({
  icon,
  title,
  limited,
  signIn,
  kind = 'train',
}: {
  icon: IconName;
  title: string;
  /** What to say in the limited version. */
  limited: string;
  /** What to say where you can sign in. */
  signIn: string;
  /** Which pages to offer in the limited version. */
  kind?: 'train' | 'friends';
}) {
  const router = useRouter();
  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: '' }} />
      <View style={styles.head}>
        <HeroMark icon={icon} />
        <Txt variant="title2" accessibilityRole="header" level={1} style={styles.center}>
          {title}
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
          {LIMITED ? limited : signIn}
        </Txt>
      </View>
      {LIMITED ? (
        <Group header="You can use these now">
          {ways(kind).map((way) => (
            <Row key={way.title} icon={way.icon} tile={way.tile} title={way.title} subtitle={way.line} onPress={() => router.push(way.href)} />
          ))}
        </Group>
      ) : (
        <PrimaryButton label="Sign in" onPress={() => router.push('/sign-in')} />
      )}
    </PageScroll>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[5], maxWidth: 560, width: '100%', alignSelf: 'center' },
  head: { alignItems: 'center', gap: space[2], paddingTop: space[6], paddingHorizontal: space[3] },
  center: { textAlign: 'center' },
}));
