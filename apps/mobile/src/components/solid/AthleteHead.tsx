/**
 * What the solid athlete has over it wherever it's drawn (Athlete3D.web.tsx,
 * Athlete3D.tsx): what kind of exercise it is, and Slow, Turn and Play.
 */

import { StyleSheet, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Pressy } from '@/components/motion';
import { Txt } from '@/components/ui';
import { color, face, space, themed } from '@/lib/theme';

/** How many reps to a set, and how slow slow is. */
export const REPS = 8;
export const SLOW = 0.35;
export const PITCH = 0.13;

export function AthleteHead({
  label,
  ready,
  slow,
  playing,
  onSlow,
  onTurn,
  onPlay,
}: {
  label: string;
  /** It's there to be turned and stopped. */
  ready: boolean;
  slow: boolean;
  playing: boolean;
  onSlow: () => void;
  onTurn: () => void;
  onPlay: () => void;
}) {
  return (
    <View style={styles.head}>
      <Txt variant="label" color={color.labelSecondary} style={styles.label}>
        {label}
      </Txt>
      {ready && (
        <View style={styles.controls}>
          <Control label="Slow motion" on={slow} text="Slow" onPress={onSlow} />
          <Control label="Turn to its other side" text="Turn" onPress={onTurn} />
          <Control label={playing ? 'Pause' : 'Play'} icon={playing ? 'pause' : 'play'} onPress={onPlay} />
        </View>
      )}
    </View>
  );
}

function Control({ label, icon, text, on, onPress }: { label: string; icon?: 'play' | 'pause'; text?: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressy
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-pressed={on}
      style={[styles.control, text ? styles.worded : null, on ? styles.controlOn : null]}
    >
      {icon && <Icon name={icon} size={18} color={color.label} />}
      {text && (
        <Txt variant="footnote" color={on ? color.brandOnTint : color.label} style={face('semibold')}>
          {text}
        </Txt>
      )}
    </Pressy>
  );
}

const styles = themed(() => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], minHeight: 40, marginTop: -space[1] },
  label: { flexShrink: 1 },
  controls: { flexDirection: 'row', gap: 6 },
  control: { minWidth: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
  worded: { paddingHorizontal: space[3] + 2 },
  controlOn: { backgroundColor: color.brandTint },
}));
