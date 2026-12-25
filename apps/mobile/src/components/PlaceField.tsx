/**
 * Where someone sets out from: a place typed and picked from GymGO's own
 * list, or where you are now (asked for only when you press it, used on this
 * device and not kept).
 */

import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { countryName, deviceTimeZone } from '@/lib/country';
import { tripPlaceWords } from '@/lib/copy';
import { focusKeyWhenDrawn } from '@/lib/focusNext';
import { haptic } from '@/lib/haptics';
import { currentFix } from '@/lib/location';
import { cityNear, placeContext, suggestPlaces, suggestWorldCities, whereaboutsAt } from '@/lib/places';
import { YOUR_LOCATION, atPlace, atWorldCity, type Whereabouts } from '@/lib/query';
import { color, face, radius, space, themed } from '@/lib/theme';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { Input, LiveLine, Txt } from './ui';

export function PlaceField({
  label,
  where,
  onChange,
  country,
  canLocate = false,
  onRemove,
  focusKey,
}: {
  label: string;
  where: Whereabouts | null;
  onChange: (where: Whereabouts | null) => void;
  /** Your country, whose places come first. */
  country: string | null;
  canLocate?: boolean;
  onRemove?: () => void;
  focusKey: string;
}) {
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const found = useMemo(() => {
    if (!query.trim() || where) return [];
    const places = suggestPlaces(query, 4, undefined, country).map((place) => ({ key: `${place.city}:${place.name}`, title: place.name, detail: placeContext(place), where: atPlace(place) }));
    const world = suggestWorldCities(query, Math.max(0, 4 - places.length), country).map((city) => ({ key: `${city.country}:${city.name}`, title: city.name, detail: countryName(city.country), where: atWorldCity(city) }));
    return [...places, ...world];
  }, [query, where, country]);
  const pick = (place: Whereabouts) => {
    haptic.select();
    setQuery('');
    setProblem(null);
    onChange(place);
    focusKeyWhenDrawn(focusKey);
  };
  const locate = async () => {
    if (asking) return;
    setAsking(true);
    setProblem(null);
    const fix = await currentFix(true).catch(() => 'unavailable' as const);
    setAsking(false);
    if (typeof fix === 'string') return setProblem(fix === 'denied' ? 'Location is off for GymGO. Type a place instead.' : fix === 'off' ? 'Location is switched off in Profile. Type a place instead.' : 'Couldn’t find where you are. Type a place instead.');
    const city = cityNear(fix.position);
    const zone = deviceTimeZone();
    const guess = city ? null : whereaboutsAt(fix.position, country ?? 'AU', zone);
    pick({ centre: fix.position, placeName: YOUR_LOCATION, timezone: city?.timezone ?? guess?.timezone ?? zone ?? 'UTC', countryCode: city?.country ?? guess?.countryCode ?? 'AU' });
  };
  return (
    <View style={styles.field}>
      <View style={styles.head}>
        <Txt variant="footnote" color={color.labelSecondary} style={face('semibold')}>
          {label}
        </Txt>
        {onRemove && (
          <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${label}`} hitSlop={8} style={({ pressed }) => [styles.remove, pressed && { opacity: 0.6 }]}>
            <Txt variant="footnote" color={color.labelSecondary}>
              Remove
            </Txt>
          </Pressable>
        )}
      </View>
      {where ? (
        <Pressable
          onPress={() => onChange(null)}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${where.placeName}. Change`}
          {...({ dataSet: { focusKey } } as object)}
          style={({ pressed }) => [styles.box, styles.picked, pressed && { opacity: 0.7 }]}
        >
          <Icon name="pin" size={16} color={color.brandOnTint} />
          <Txt variant="body" style={[styles.flex, face('semibold')]} numberOfLines={1}>
            {where.placeName === YOUR_LOCATION ? 'Where I am now' : where.placeName}
          </Txt>
          <Txt variant="footnote" color={color.brandOnTint}>
            Change
          </Txt>
        </Pressable>
      ) : (
        <>
          <Input value={query} onChangeText={setQuery} placeholder={tripPlaceWords(country)} autoCorrect={false} returnKeyType="done" onSubmitEditing={() => found[0] && pick(found[0].where)} accessibilityLabel={`${label}: suburb or city`} style={styles.box} />
          {found.map((item) => (
            <Pressable key={item.key} onPress={() => pick(item.where)} accessibilityRole="button" accessibilityLabel={`${item.title}, ${item.detail}`} style={({ pressed }) => [styles.found, pressed && { backgroundColor: color.fill }]}>
              <Icon name="pin" size={15} color={color.labelSecondary} />
              <View style={styles.flex}>
                <Txt variant="body" numberOfLines={1}>
                  {item.title}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                  {item.detail}
                </Txt>
              </View>
            </Pressable>
          ))}
          {query.trim().length >= 2 && found.length === 0 && (
            <Txt variant="footnote" color={color.labelSecondary}>
              No town by that name on GymGO’s list yet. Try the nearest city.
            </Txt>
          )}
          {canLocate && !query.trim() && (
            <Pressable onPress={() => void locate()} accessibilityRole="button" style={({ pressed }) => [styles.here, pressed && { opacity: 0.6 }]}>
              <Icon name="fit" size={15} color={color.brand} />
              <Txt variant="subhead" color={color.brand} style={face('semibold')}>
                {asking ? 'Finding you' : 'Use where I am now'}
              </Txt>
            </Pressable>
          )}
          <LiveLine>
            {problem && (
              <Txt variant="footnote" color={color.maybeInk}>
                {problem}
              </Txt>
            )}
          </LiveLine>
        </>
      )}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  field: { gap: space[2] },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  remove: { minHeight: 24, justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  box: { height: 48, paddingHorizontal: space[3], borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.fill, color: color.label, fontSize: 17 },
  picked: { flexDirection: 'row', alignItems: 'center', gap: space[2], backgroundColor: color.brandTint },
  found: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[2], paddingHorizontal: space[2], borderRadius: radius.sm },
  here: { flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 36, alignSelf: 'flex-start' },
}));
