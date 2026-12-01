/**
 * Your country: the one GymGO Free covers, with every gym in it. Asked for
 * when the app first opens, and changed from Profile. Pro covers every other
 * country too, and there this only sets where the app opens.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { BrandFill } from '@/components/BrandFill';
import { Flag, hasFlag } from '@/components/Flag';
import { Pressable } from '@/components/motion';
import { Icon } from '@/components/Icon';
import { useGlassRedraw } from '@/components/Redrawn';
import { Txt, useSaidWhenStill } from '@/components/ui';
import { ScreenOptions } from '@/components/ScreenOptions';
import { useApp } from '@/lib/app-state';
import { COUNTRIES, FOCUS_COUNTRY, builtInCountries, countryByCode, deviceCountry, searchCountries, type Country } from '@/lib/country';
import { haptic } from '@/lib/haptics';
import { CITY_LIST } from '@/lib/places';
import { FIELD_FRAME, HEADER_EDGE, NO_WEB_OUTLINE, color, face, radius, space, themed } from '@/lib/theme';
import { usePageTitle } from '@/lib/pageTitle';
import { useOverhang, useScreenBottom } from '@/lib/layout';
import { LIMITED } from '@/lib/limited';

/** How many built-in cities each country has. */
const CITY_COUNT = CITY_LIST.filter((city) => !city.demo).reduce<Record<string, number>>((counts, city) => {
  counts[city.country] = (counts[city.country] ?? 0) + 1;
  return counts;
}, {});

export default function CountryScreen() {
  useGlassRedraw();
  usePageTitle('Country');
  const screenBottom = useScreenBottom();
  // A long list: its last countries must scroll into view on every phone.
  const { measureRef, onLayout, overhang } = useOverhang();
  const params = useLocalSearchParams<{ first?: string }>();
  const first = params.first === '1';
  const router = useRouter();
  const { prefs, chooseCountry, billing } = useApp();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  // The device's own region, or GymGO's main market when it doesn't say.
  const suggested = useMemo(() => deviceCountry() ?? FOCUS_COUNTRY, []);

  const sections = useMemo(() => {
    const pick = (codes: Array<string | null | undefined>) =>
      [...new Set(codes)].map((code) => countryByCode(code)).filter((country): country is Country => country !== null);
    // The limited website has only its built-in cities to show (lib/limited.ts): only their countries are offered.
    const offered = LIMITED ? new Set(builtInCountries()) : null;
    const only = (list: Country[]) => (offered ? list.filter((country) => offered.has(country.code)) : list);
    if (query.trim()) return [{ title: '', data: only(searchCountries(query)) }];
    const top = only(pick([prefs.country, suggested]));
    return [
      ...(top.length ? [{ title: prefs.country ? 'Yours' : 'Suggested', data: top }] : []),
      // Less the ones already on top, so the first thing you see isn't there twice.
      { title: 'With cities built in', data: pick(builtInCountries()).filter((country) => !top.includes(country)) },
      ...(LIMITED ? [] : [{ title: 'Every country', data: COUNTRIES }]),
    ];
  }, [query, prefs.country, suggested]);
  const matches = query.trim() ? (sections[0]?.data.length ?? 0) : null;
  const matchesSaid = useSaidWhenStill(matches === null ? null : matches ? `${matches} countr${matches === 1 ? 'y' : 'ies'}` : 'No country by that name.');

  const choose = (code: string) => {
    haptic.success();
    chooseCountry(code);
    if (router.canGoBack()) router.back();
    else router.replace('/explore');
  };

  // Held across redraws: the list redraws with every letter of a search.
  const notNow = useMemo(
    () =>
      first
        ? {
            headerLeft: () => null,
            headerRight: () => (
              <Pressable
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
                accessibilityRole="button"
                hitSlop={8}
                style={styles.notNow}
              >
                <Txt variant="body" color={color.brand}>
                  Not now
                </Txt>
              </Pressable>
            ),
          }
        : null,
    [first, router],
  );

  return (
    <>
      {/* The first time, there's nowhere to go back to: skipping is the choice,
          so it says so. GymGO then opens on the device's own country and asks
          again next launch. */}
      {notNow && <ScreenOptions options={notNow} />}
      <View ref={measureRef} onLayout={onLayout} style={styles.fill}>
        <SectionList
          style={styles.screen}
          contentContainerStyle={[styles.content, { paddingBottom: screenBottom + overhang }]}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          sections={sections}
          keyExtractor={(item, index) => `${item.code}-${index}`}
          ListHeaderComponent={
            <View style={styles.header}>
              <Txt variant="title" accessibilityRole="header">
                {first ? 'Where do you train?' : 'Your country'}
              </Txt>
              <Txt variant="subhead" color={color.labelSecondary}>
                {LIMITED
                  ? 'This sets where GymGO opens. Every city built into this version is open to you.'
                  : billing.isPro
                  ? 'You have GymGO Pro, so every country is open to you. This sets where GymGO opens.'
                  : 'GymGO Free covers one country, with every gym in it. GymGO Pro adds every other country, for when you travel.'}
              </Txt>
              <View {...FIELD_FRAME} style={[styles.search, focused && styles.searchFocused]}>
                <Icon name="search" size={16} color={color.labelSecondary} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  placeholder="Search countries"
                  placeholderTextColor={color.labelSecondaryOnFill}
                  autoCorrect={false}
                  autoFocus={!first && Platform.OS === 'web'}
                  style={styles.input}
                  accessibilityLabel="Search countries"
                />
                {matchesSaid}
              </View>
            </View>
          }
          renderSectionHeader={({ section }) =>
            section.title ? (
              <Txt variant="footnote" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.sectionTitle}>
                {section.title.toUpperCase()}
              </Txt>
            ) : null
          }
          ListEmptyComponent={
            <Txt variant="subhead" color={color.labelSecondary} style={styles.empty}>
              No country by that name.
            </Txt>
          }
          renderItem={({ item, index, section }) => {
            const on = item.code === prefs.country;
            const cities = CITY_COUNT[item.code] ?? 0;
            const detail = cities > 0 ? `${cities} ${cities === 1 ? 'city' : 'cities'} built in` : item.capital ? `Opens on ${item.capital}` : 'Search it on the map';
            return (
              <Pressable
                onPress={() => choose(item.code)}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}${on ? ', your country' : ''}`}
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [
                  styles.row,
                  index === 0 && styles.rowFirst,
                  index === section.data.length - 1 && styles.rowLast,
                  pressed && { backgroundColor: color.fill },
                ]}
              >
                {/* The country's Noto 3D flag, the same everywhere (Windows draws flag emoji as two letters); its code if there's no picture. */}
                {hasFlag(item.code) ? (
                  <View style={styles.flag}>
                    <Flag code={item.code} size={MARK - 4} />
                  </View>
                ) : (
                  <View style={[styles.code, on && styles.codeOn]}>
                    {/* Rainbow's and Camo's paint, as every other filled accent has. */}
                    {on && <BrandFill round={7} />}
                    <Txt variant="caption" color={on ? color.onBrand : color.brand} style={face('semibold')}>
                      {item.code}
                    </Txt>
                  </View>
                )}
                <View style={styles.flex}>
                  <Txt variant="body">{item.name}</Txt>
                  <Txt variant="footnote" color={color.labelSecondary}>
                    {detail}
                  </Txt>
                </View>
                {on && <Icon name="check" size={18} color={color.brand} />}
                {/* Inset like Settings' dividers: from the name, not the card's edge. */}
                {index < section.data.length - 1 && <View style={styles.rule} />}
              </Pressable>
            );
          }}
        />
      </View>
    </>
  );
}

/** The width of a country's flag, or its code. */
const MARK = 34;

const styles = themed(() => StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: color.groupedBackground },
  content: { padding: space[4], paddingBottom: space[8], width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { gap: space[2], marginBottom: space[2] },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    marginTop: space[2],
    paddingHorizontal: space[3],
    height: 40,
    borderRadius: radius.md,
    backgroundColor: color.fill,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  // The field's own focus ring, in the accent, instead of the browser's box.
  searchFocused: { borderColor: color.brand },
  // minWidth 0: a browser text field won't otherwise shrink below its own width.
  // The box's full height (it was 20 of its 40), so a tap anywhere across it lands in the field.
  input: { flex: 1, minWidth: 0, alignSelf: 'stretch', fontSize: 17, color: color.label, ...NO_WEB_OUTLINE, ...face('regular') },
  sectionTitle: { marginTop: space[5], marginBottom: space[2], marginLeft: space[4], letterSpacing: 0.5, ...face('semibold') },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    minHeight: 58,
    backgroundColor: color.plate,
  },
  // The same corners as the other settings lists.
  rowFirst: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderCurve: 'continuous' },
  rowLast: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg, borderCurve: 'continuous' },
  // From the name, past the flag or code.
  rule: { position: 'absolute', left: space[4] + MARK + space[3], right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: color.separator },
  flag: { width: MARK, alignItems: 'center' },
  code: {
    width: MARK,
    height: 26,
    borderRadius: 7,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.brandTint,
  },
  // Your country's code, filled with the accent.
  codeOn: { backgroundColor: color.brandFill },
  flex: { flex: 1, gap: 2 },
  empty: { textAlign: 'center', marginTop: space[6] },
  notNow: { paddingHorizontal: HEADER_EDGE },
}));
