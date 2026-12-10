/**
 * Travel mode: your trips, and a new one. A trip is a place and a run of
 * days; open one to see the gyms there that let visitors in on those days.
 * Trips stay on this phone (src/lib/trips.ts).
 */

import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type ViewInstance } from 'react-native';
import { Pressable } from '@/components/motion';
import { Icon } from '@/components/Icon';
import { HeroMark } from '@/components/HeroMark';
import { PageScroll } from '@/components/PageScroll';
import { useGlassRedraw } from '@/components/Redrawn';
import { Card, Input, PrimaryButton, Txt } from '@/components/ui';
import { ScreenOptions } from '@/components/ScreenOptions';
import { EscapeCancels } from '@/components/EscapeCancels';
import { useApp } from '@/lib/app-state';
import { haptic } from '@/lib/haptics';
import { focusKeyWhenDrawn, focusNextWhenGone } from '@/lib/focusNext';
import { usePageTitle } from '@/lib/pageTitle';
import { tripPlaceWords } from '@/lib/copy';
import { countryName } from '@/lib/country';
import { placeContext, suggestPlaces, suggestWorldCities } from '@/lib/places';
import { addDays, atPlace, atWorldCity, nowIn, type Whereabouts } from '@/lib/query';
import { MAX_NIGHTS, todayThere, tripDatesLabel, tripWhen, useTrips } from '@/lib/trips';
import { color, face, radius, space, themed } from '@/lib/theme';
import { useTapAgainOn, AGAIN } from '@/lib/tapAgain';
import { andWeekAway } from '@/lib/weekAway';

/** Furthest ahead a trip can start: a year. */
const MAX_AHEAD_DAYS = 365;

export default function TripsScreen() {
  useGlassRedraw();
  usePageTitle('Trips');
  const router = useRouter();
  const { prefs } = useApp();
  const today = nowIn(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC').date;
  const { trips, loaded, addTrip, removeTrip } = useTrips(today);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [where, setWhere] = useState<Whereabouts | null>(null);
  // A place picked (Enter, or a suggestion): the field and the list go, and in a browser focus went
  // with them. It goes to the place, which is also how you change it.
  const pick = (place: Whereabouts) => {
    setWhere(place);
    focusKeyWhenDrawn('trip-where');
  };
  const [from, setFrom] = useState(addDays(today, 1));
  const [stay, setStay] = useState(2);
  // The trip whose bin was tapped once: a second tap removes it.
  const [removing, setRemoving] = useTapAgainOn<string>();

  const suggestions = useMemo(() => {
    if (!query.trim() || where) return [];
    const places = suggestPlaces(query, 5, undefined, prefs.country).map((place) => ({ key: `${place.city}:${place.name}`, title: place.name, detail: placeContext(place), where: atPlace(place) }));
    const world = suggestWorldCities(query, Math.max(0, 6 - places.length), prefs.country).map((city) => ({
      key: `${city.country}:${city.name}`,
      title: city.name,
      detail: countryName(city.country),
      where: atWorldCity(city),
    }));
    return [...places, ...world];
  }, [query, where, prefs.country]);

  // Add a trip, to come back to when the form closes without adding one (Cancel).
  const addButton = useRef<ViewInstance>(null);
  const startOver = () => {
    setAdding(false);
    setQuery('');
    setWhere(null);
    setFrom(addDays(today, 1));
    setStay(2);
  };

  // Cancel (or Escape in the form): back to Add a trip.
  const cancelAdding = () => {
    startOver();
    requestAnimationFrame(() => (addButton.current as unknown as { focus?: () => void } | null)?.focus?.());
  };

  const save = () => {
    if (!where) return;
    haptic.success();
    const trip = addTrip({ placeName: where.placeName, centre: where.centre, timezone: where.timezone, countryCode: where.countryCode, from, to: addDays(from, stay) });
    startOver();
    router.push({ pathname: '/trips/[id]', params: { id: trip.id } });
  };

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: 'Trips' }} />

      {loaded && trips.length === 0 && !adding && (
        <View style={styles.empty}>
          <HeroMark icon="globe" />
          <Txt variant="title2" style={styles.center}>
            Training away from home?
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary} style={styles.center}>
            Add where and when you’re travelling to see gyms that take visitors on those days.
          </Txt>
        </View>
      )}

      {trips.map((trip) => (
        // The trip and its remove button side by side: a button can't hold another.
        <View key={trip.id} style={styles.trip}>
          <Pressable
            onPress={() => {
              haptic.tap();
              router.push({ pathname: '/trips/[id]', params: { id: trip.id } });
            }}
            accessibilityRole="button"
            accessibilityLabel={`${trip.placeName}, ${tripDatesLabel(trip)}, ${tripWhen(trip, todayThere(trip))}`}
            style={({ pressed }) => [styles.tripMain, pressed && { opacity: 0.7 }]}
          >
            <View style={styles.tripIcon}>
              <Icon name="globe" size={20} color={color.brand} />
            </View>
            <View style={styles.flex}>
              <Txt variant="headline" numberOfLines={1}>
                {trip.placeName}
              </Txt>
              <Txt variant="footnote" color={color.labelSecondary}>
                {`${tripDatesLabel(trip)} · ${tripWhen(trip, todayThere(trip))}`}
              </Txt>
            </View>
            <Icon name="chevron" size={14} color={color.labelTertiary} />
          </Pressable>
          {/* One button that asks again in place, so keyboard focus stays on it between the two taps. */}
          <Pressable
            onPress={(event) => {
              if (removing !== trip.id) {
                haptic.tap();
                return setRemoving(trip.id);
              }
              haptic.warn();
              // Focus goes on to the next trip (or Add another trip), not with this one.
              focusNextWhenGone(event.currentTarget);
              setRemoving(null);
              removeTrip(trip.id);
            }}
            accessibilityRole="button"
            accessibilityLabel={removing === trip.id ? `${AGAIN} to remove the trip to ${trip.placeName}` : `Remove the trip to ${trip.placeName}`}
            hitSlop={8}
            style={({ pressed }) => [removing === trip.id ? styles.confirm : styles.remove, pressed && { opacity: removing === trip.id ? 0.7 : 0.6 }]}
          >
            {removing === trip.id ? (
              <Txt variant="footnote" color={color.onBrand} style={face('semibold')}>
                Remove
              </Txt>
            ) : (
              <Icon name="trash" size={17} color={color.labelTertiary} />
            )}
          </Pressable>
        </View>
      ))}

      {adding ? (
        <EscapeCancels onCancel={cancelAdding}>
        <Card style={styles.form}>
          <Txt variant="headline">Where to?</Txt>
          {where ? (
            <Pressable
              onPress={() => setWhere(null)}
              accessibilityRole="button"
              accessibilityLabel={`${where.placeName}. Change`}
              {...({ dataSet: { focusKey: 'trip-where' } } as object)}
              style={styles.picked}
            >
              <Icon name="pin" size={16} color={color.brandOnTint} />
              <Txt variant="body" style={[styles.flex, face('semibold')]}>
                {where.placeName}
              </Txt>
              <Txt variant="footnote" color={color.brandOnTint}>
                Change
              </Txt>
            </Pressable>
          ) : (
            <Input
              value={query}
              onChangeText={setQuery}
              placeholder={tripPlaceWords(prefs.country)}
              autoCorrect={false}
              autoFocus
              accessibilityLabel="Where you’re going"
              style={styles.input}
              returnKeyType="done"
              onSubmitEditing={() => suggestions[0] && pick(suggestions[0].where)}
            />
          )}
          {!where && query.trim().length >= 2 && suggestions.length === 0 && (
            <Txt variant="footnote" color={color.labelSecondary}>
              No town by that name on GymGO’s list yet. Try the nearest city.
            </Txt>
          )}
          {suggestions.map((item) => (
            <Pressable
              key={item.key}
              onPress={() => {
                haptic.select();
                pick(item.where);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${item.detail}`}
              style={({ pressed }) => [styles.suggestion, pressed && { backgroundColor: color.fill }]}
            >
              {/* A place's pin, as Explore's search lists places. */}
              <View style={styles.suggestionGlyph}>
                <Icon name="pin" size={16} color={color.onBrand} />
              </View>
              <View style={styles.suggestionText}>
                <Txt variant="body" numberOfLines={1}>
                  {item.title}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                  {item.detail}
                </Txt>
              </View>
            </Pressable>
          ))}

          <Txt variant="headline">When?</Txt>
          <Stepper
            label="Arriving"
            value={tripDatesLabel({ from, to: from })}
            onLess={from > today ? () => setFrom(addDays(from, -1)) : undefined}
            onMore={from < addDays(today, MAX_AHEAD_DAYS) ? () => setFrom(addDays(from, 1)) : undefined}
          />
          <Stepper
            label="Staying"
            value={stay === 0 ? 'Day trip' : `${stay} night${stay === 1 ? '' : 's'}`}
            onLess={stay > 0 ? () => setStay(stay - 1) : undefined}
            onMore={stay < MAX_NIGHTS ? () => setStay(stay + 1) : undefined}
          />
          <Txt variant="footnote" color={color.labelSecondary}>
            {andWeekAway(`${tripDatesLabel({ from, to: addDays(from, stay) })}. Kept ${Platform.OS === 'web' ? 'in this browser' : 'on this phone'} only.`)}
          </Txt>
          <PrimaryButton label="Add trip" icon="plus" disabled={!where} onPress={save} />
          <PrimaryButton label="Cancel" tone="quiet" onPress={cancelAdding} />
        </Card>
        </EscapeCancels>
      ) : (
        <PrimaryButton focusRef={addButton} label={trips.length ? 'Add another trip' : 'Add a trip'} icon="plus" onPress={() => setAdding(true)} />
      )}
    </PageScroll>
  );
}

function Stepper({ label, value, onLess, onMore }: { label: string; value: string; onLess?: () => void; onMore?: () => void }) {
  return (
    <View style={styles.stepper}>
      <Txt variant="subhead" color={color.labelSecondary} style={styles.stepperLabel}>
        {label}
      </Txt>
      <StepButton icon="minus" label={`Earlier or shorter: ${label}`} onPress={onLess} />
      <Txt variant="body" style={[styles.stepperValue, face('semibold')]}>
        {value}
      </Txt>
      <StepButton icon="plus" label={`Later or longer: ${label}`} onPress={onMore} />
    </View>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'minus' | 'plus'; label: string; onPress?: () => void }) {
  return (
    <Pressable
      onPress={() => {
        if (!onPress) return;
        haptic.select();
        onPress();
      }}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={!onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.step, !onPress && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={16} color={color.brandOnTint} />
    </Pressable>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], paddingBottom: space[8], gap: space[3], width: '100%', maxWidth: 560, alignSelf: 'center' },
    empty: { alignItems: 'center', gap: space[3], paddingVertical: space[6], paddingHorizontal: space[4] },
    center: { textAlign: 'center' },
    flex: { flex: 1, minWidth: 0 },
    trip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[1],
      paddingRight: space[2],
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: color.plate,
    },
    tripIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    tripMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3] },
    remove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
    confirm: { paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.danger },
    form: { gap: space[3] },
    input: {
      height: 44,
      paddingHorizontal: space[3],
      borderRadius: radius.md,
      backgroundColor: color.fill,
      color: color.label,
      fontSize: 17,
    },
    picked: { flexDirection: 'row', alignItems: 'center', gap: space[2], padding: space[3], borderRadius: radius.md, backgroundColor: color.brandTint },
    suggestion: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[2], paddingHorizontal: space[2], borderRadius: radius.sm },
    suggestionGlyph: { width: 30, height: 30, borderRadius: 15, backgroundColor: color.danger, alignItems: 'center', justifyContent: 'center' },
    suggestionText: { flex: 1, minWidth: 0 },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    stepperLabel: { width: 72 },
    stepperValue: { flex: 1, textAlign: 'center' },
    step: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
  }),
);
