/** Visits you've planned: the ones to come, soonest first, then the last couple of months' (lib/visits.ts). */

import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { HeroMark } from '@/components/HeroMark';
import { Group, Row, TILE } from '@/components/ios';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { PrimaryButton, Txt } from '@/components/ui';
import { timeLabel } from '@/lib/copy';
import { usePageTitle } from '@/lib/pageTitle';
import { nowIn } from '@/lib/query';
import { color, space, themed } from '@/lib/theme';
import { visitStore } from '@/lib/visitStore';
import { sortVisits, visitDay, type Visit } from '@/lib/visits';

export default function VisitsScreen() {
  useGlassRedraw();
  usePageTitle('Planned visits');
  const router = useRouter();
  const visits = visitStore.use();
  const { ahead, past } = useMemo(() => sortVisits(visits), [visits]);
  const row = (visit: Visit) => (
    <Row
      key={visit.id}
      icon="calendar"
      tile={ahead.includes(visit) ? TILE.blue : TILE.grey}
      title={visit.gymName}
      subtitle={`${visitDay(visit.date, nowIn(visit.timezone).date)}, ${timeLabel(visit.minute)}`}
      onPress={() => router.push({ pathname: '/visits/[id]', params: { id: visit.id } })}
    />
  );
  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: 'Planned visits' }} />
      {visits.length === 0 && (
        <View style={styles.empty}>
          <HeroMark icon="calendar" />
          <Txt variant="title2" accessibilityRole="header" level={1} style={styles.centre}>
            Plan a visit
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.centre}>
            Open a gym and tap Plan a visit. Pick a day, note what they say when you call, and put it in your calendar.
          </Txt>
        </View>
      )}
      {ahead.length > 0 && <Group header="Coming up">{ahead.map(row)}</Group>}
      {past.length > 0 && <Group header="Been and gone">{past.map(row)}</Group>}
      <PrimaryButton label="Find a gym" icon="map" tone={visits.length ? 'quiet' : 'brand'} onPress={() => router.navigate('/explore')} />
      <PrimaryButton label="Meet a friend halfway" icon="people" tone="quiet" onPress={() => router.push('/meet')} />
      {visits.length > 0 && (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.foot}>
          Kept on this device only. Past ones go after two months.
        </Txt>
      )}
    </PageScroll>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], gap: space[3], paddingBottom: space[8], width: '100%', maxWidth: 560, alignSelf: 'center' },
  empty: { alignItems: 'center', gap: space[3], paddingVertical: space[6], paddingHorizontal: space[3] },
  centre: { textAlign: 'center' },
  foot: { paddingHorizontal: space[3] },
}));
