/**
 * The search bar at the top of Profile, the settings hub (lib/settingsSearch.ts
 * finds what matches; Profile shows it), drawn as iOS draws its own: a soft
 * rounded field with the magnifier, "Search", a round clear button once
 * something's typed, and Cancel beside it while you search.
 *
 * Focus shows as the field lifting (the page's card colour and a soft
 * shadow) and the magnifier darkening, not as a ring inside it: the shared
 * field's ring drew a square inside the rounded bar. With a keyboard,
 * Escape clears it; Cancel clears it and puts the keyboard away.
 */

import { useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View, type TextInputInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { FIELD_FRAME, color, radius, shadow, space, themed } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { Icon } from './Icon';
import { FADE_IN, FADE_OUT, Pressable } from './motion';
import { Input, Txt } from './ui';

export function SettingsSearchField({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const input = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const searching = focused || value.length > 0;
  const cancel = () => {
    haptic.select();
    onChange('');
    input.current?.blur();
    Keyboard.dismiss();
  };
  return (
    <View style={styles.row}>
      {/* The whole field takes a tap, not only the words in it. */}
      <Pressable
        onPress={() => input.current?.focus()}
        accessible={false}
        focusable={false}
        {...FIELD_FRAME}
        style={[styles.field, focused && styles.fieldOn]}
      >
        <Icon name="search" size={16} color={focused ? color.label : color.labelSecondary} />
        <Input
          ref={input}
          focusRing={false}
          value={value}
          onChangeText={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Search"
          accessibilityLabel="Search settings and tools"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          onKeyPress={Platform.OS === 'web' ? (event) => event.nativeEvent.key === 'Escape' && onChange('') : undefined}
          style={styles.input}
        />
        {value.length > 0 && (
          <Pressable
            onPress={() => {
              onChange('');
              input.current?.focus();
            }}
            accessibilityRole="button"
            accessibilityLabel="Clear the search"
            hitSlop={12}
            style={({ pressed }) => [styles.clear, pressed && { opacity: 0.6 }]}
          >
            <Icon name="close" size={9} color={color.plateSolid} weight="bold" />
          </Pressable>
        )}
      </Pressable>
      {searching && (
        <Animated.View entering={FADE_IN} exiting={FADE_OUT}>
          <Pressable onPress={cancel} accessibilityRole="button" accessibilityLabel="Cancel the search" hitSlop={10} style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.6 }]}>
            <Txt variant="body" color={color.brand}>
              Cancel
            </Txt>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], marginBottom: space[4] },
    field: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      height: 40,
      paddingHorizontal: 11,
      borderRadius: radius.md,
      borderCurve: 'continuous',
      backgroundColor: color.fill,
    },
    // Focused: lifted off the page, as a card.
    fieldOn: { backgroundColor: color.plate, ...shadow.plate },
    input: { flex: 1, minWidth: 0, height: 40, fontSize: 17, paddingVertical: 0, color: color.label, borderWidth: 0, backgroundColor: 'transparent' },
    // iOS's clear button: a small grey disc with a white cross.
    clear: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: color.labelTertiary },
    cancel: { minHeight: 40, justifyContent: 'center' },
  }),
);
