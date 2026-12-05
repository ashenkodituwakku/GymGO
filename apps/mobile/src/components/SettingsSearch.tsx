/**
 * The search box at the top of Profile, the settings hub (lib/settingsSearch.ts
 * finds what matches; Profile shows it). As in the exercise library: a pill
 * with the magnifier, a clear button once something's typed, and, with a
 * keyboard, Escape to clear it.
 */

import { Platform, StyleSheet, View } from 'react-native';
import { FIELD_FRAME, color, radius, space, themed } from '@/lib/theme';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { Input } from './ui';

export function SettingsSearchField({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  return (
    <View {...FIELD_FRAME} style={styles.search}>
      <Icon name="search" size={16} color={color.labelSecondary} />
      <Input
        value={value}
        onChangeText={onChange}
        placeholder="Search settings"
        accessibilityLabel="Search settings and tools"
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        onKeyPress={Platform.OS === 'web' ? (event) => event.nativeEvent.key === 'Escape' && onChange('') : undefined}
        style={styles.input}
      />
      {value.length > 0 && (
        <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Clear the search" hitSlop={10}>
          <Icon name="close" size={14} color={color.labelSecondary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[2],
      paddingHorizontal: space[3],
      minHeight: 44,
      marginBottom: space[4],
      borderRadius: radius.pill,
      backgroundColor: color.fill,
    },
    input: { flex: 1, minWidth: 0, fontSize: 17, paddingVertical: space[2], color: color.label, borderWidth: 0 },
  }),
);
