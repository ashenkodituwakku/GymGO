/**
 * Around the world: every city GymGO has gyms built in for, on a globe you
 * can turn, with day and night where they are now (lib/solid/globe.ts). Pick
 * one, on the globe or from the list, for its time, how many gyms it has and
 * how far it is, and go to its gyms on the map. Cities where you've checked
 * in at a gym are green. Opened from Home's cities. Free, and on the limited
 * website too.
 */

import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { haversineKm } from '@gymgo/domain';
import { Flag } from '@/components/Flag';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/motion';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw, useThemeVersion } from '@/components/Redrawn';
import { ScreenOptions } from '@/components/ScreenOptions';
import { Globe3D, TURNS } from '@/components/solid/Globe3D';
import { LiveLine, PrimaryButton, Txt } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { REGIONS } from '@/lib/cityRegions';
import { timeLabel } from '@/lib/copy';
import { countryName } from '@/lib/country';
import { haptic } from '@/lib/haptics';
import { mix } from '@/lib/looks';
import { usePageTitle } from '@/lib/pageTitle';
import { activeCities, cityPlace, distanceLabel, type City } from '@/lib/places';
import { TAP_LOWER } from '@/lib/pointer';
import { atPlace, moveTo, nowIn } from '@/lib/query';
import { gymsByCity, sunAt, sunHeight, type GlobeCity } from '@/lib/solid/globe';
import { color, currentTheme, face, radius, shadow, space, themed } from '@/lib/theme';
import { useCollection } from '@/lib/useCollection';

function useMinute(): number {
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    const timer = setInterval(() => setMinute(Math.floor(Date.now() / 60_000)), 10_000);
    return () => clearInterval(timer);
  }, []);
  return minute * 60_000;
}

export default function GlobeScreen() {
  useGlassRedraw();
  usePageTitle('Around the world');
  const theme = useThemeVersion();
  const router = useRouter();
  const { data, filters, requestExplore, mayExplore, prefs } = useApp();
  const collection = useCollection();
  const { width } = useWindowDimensions();
  const now = useMinute();
  // Every part of the world's gyms, to count them (the limited website brings yours in first).
  const { fetchGyms } = data;
  useEffect(() => void fetchGyms(), [fetchGyms]);
  const built = useMemo(() => activeCities(), []);
  const placed = useMemo(() => gymsByCity(built, data.listed.map(({ location }) => ({ id: location.id, position: location.position }))), [built, data.listed]);
  const visited = useMemo(() => new Set(Object.keys(collection.gyms).map((id) => placed.cityOf.get(id))), [collection.gyms, placed]);
  const cities = useMemo<GlobeCity[]>(() => built.map(({ id, name, centre }) => ({ id, name, centre, gyms: placed.counts.get(id) ?? 0, visited: visited.has(id) })), [built, placed, visited]);
  const [picked, setPicked] = useState<string | null>(null);
  const city = built.find((each) => each.id === picked) ?? null;
  const colours = useMemo(() => {
    const dark = currentTheme().scheme === 'dark';
    return {
      sea: dark ? mix('#14162B', color.brand, 0.1) : mix('#EEF1FC', color.brand, 0.1),
      land: color.brand,
      city: dark ? '#FFD66B' : '#FF8A3D',
      visited: dark ? '#4ADE80' : '#1FA84F',
      picked: '#FF4F6D',
      halo: `${mix(color.brand, dark ? '#FFFFFF' : color.brand, dark ? 0.1 : 0)}${dark ? '55' : '2E'}`,
    };
  }, [theme]);

  const countries = new Set(built.map((each) => each.country)).size;
  const total = [...placed.counts.values()].reduce((sum, count) => sum + count, 0);
  const seen = cities.filter((each) => each.visited).length;
  const pick = (id: string) => setPicked(id);
  const go = (to: City) => {
    haptic.select();
    requestExplore({ recentre: true, filters: (current) => moveTo(current, atPlace(cityPlace(to))) });
    router.navigate('/explore');
  };
  const about = city && {
    time: timeLabel(nowIn(city.timezone, new Date(now)).minute),
    day: sunHeight(city.centre, sunAt(new Date(now)).towards) > -0.01,
    gyms: placed.counts.get(city.id) ?? 0,
    km: haversineKm(filters.centre, city.centre),
  };

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: '' }} />
      <View>
        <Txt variant="largeTitle" accessibilityRole="header" level={1}>
          Around the world
        </Txt>
        <Txt variant="subhead" color={color.labelSecondary} style={styles.tabular}>
          {`${total.toLocaleString('en')} gyms in ${built.length} cities and ${countries} countries${seen > 0 ? `. You’ve trained in ${seen}` : ''}`}
        </Txt>
      </View>

      <View style={styles.stage}>
        <Globe3D
          cities={cities}
          picked={picked}
          home={filters.centre}
          now={now}
          height={Math.round(Math.min(width * 0.96, 440))}
          colours={colours}
          onPick={pick}
          label={`A globe with the ${built.length} cities GymGO has gyms in, and day and night as they are now.`}
        />
      </View>

      <View style={styles.card}>
        <LiveLine>
          {city && about ? (
            <View style={styles.head}>
              <Flag code={city.country} size={34} />
              <View style={styles.flex}>
                <Txt variant="title2">{city.name}</Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {countryName(city.country)}
                </Txt>
              </View>
              <View style={styles.clock} accessible accessibilityLabel={`${about.time} there, ${about.day ? 'daytime' : 'night'}`}>
                <Icon name={about.day ? 'sunrise' : 'moon'} size={16} color={about.day ? color.maybeInk : color.brand} />
                <Txt variant="headline" style={styles.tabular}>
                  {about.time}
                </Txt>
              </View>
            </View>
          ) : (
            <Txt variant="subhead" color={color.labelSecondary}>
              {TURNS ? `Drag the globe to turn it, and ${TAP_LOWER} a city’s beacon, or pick one below. It’s day and night where it is now.` : 'Pick a city below to see it on the globe.'}
            </Txt>
          )}
        </LiveLine>
        {city && about && (
          <>
            <Txt variant="subhead" color={color.labelSecondary} style={styles.tabular}>
              {`${about.gyms.toLocaleString('en')} ${about.gyms === 1 ? 'gym' : 'gyms'}${about.km > 30 ? ` · ${distanceLabel(Math.round(about.km), prefs.country ?? city.country)} from ${filters.placeName}` : ''}${visited.has(city.id) ? ' · you’ve trained here' : ''}`}
            </Txt>
            <PrimaryButton label={mayExplore(city.country) ? `Gyms in ${city.name}` : `Gyms in ${city.name}, with Pro`} icon="map" onPress={() => go(city)} />
          </>
        )}
      </View>

      {REGIONS.map(({ label, has }) => {
        const list = built.filter(has);
        if (list.length === 0) return null;
        return (
          <View key={label} style={styles.region}>
            <Txt variant="headline" accessibilityRole="header" level={2}>
              {label}
            </Txt>
            <View style={styles.chips}>
              {list.map((each) => {
                const on = each.id === picked;
                return (
                  <Pressable
                    key={each.id}
                    onPress={() => {
                      haptic.select();
                      pick(each.id);
                    }}
                    accessibilityRole="button"
                    aria-pressed={on}
                    accessibilityLabel={`${each.name}, ${countryName(each.country)}${visited.has(each.id) ? ', you’ve trained here' : ''}`}
                    style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { opacity: 0.7 }]}
                  >
                    {visited.has(each.id) && <View style={[styles.dot, { backgroundColor: colours.visited }]} />}
                    <Txt variant="subhead" color={on ? color.onBrand : color.label} style={face('medium')}>
                      {each.name}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
      <Txt variant="footnote" color={color.labelSecondary}>
        Beacons stand taller where GymGO has more gyms. Gym locations © OpenStreetMap contributors; land from Natural Earth.
      </Txt>
    </PageScroll>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], gap: space[4], paddingBottom: space[8], width: '100%', maxWidth: 600, alignSelf: 'center' },
    flex: { flex: 1, minWidth: 0 },
    tabular: { fontVariant: ['tabular-nums'] },
    stage: { marginHorizontal: -space[4], marginVertical: -space[2] },
    card: { gap: space[3], padding: space[4], borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    clock: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    region: { gap: space[2] },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: space[4], borderRadius: radius.pill, backgroundColor: color.plate, ...shadow.plate },
    chipOn: { backgroundColor: color.brandFill },
    dot: { width: 8, height: 8, borderRadius: 4 },
  }),
);
