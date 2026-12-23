/**
 * The muscle map drawn flat, front and back: in the phone apps, and in a
 * browser that can't do 3D (Body3D). Tap a muscle to pick it.
 */

import { StyleSheet, View } from 'react-native';
import { BodyFigure } from '@/components/body/BodyFigure';
import { inertFill } from '@/components/body/shapes';
import { useBodyGender } from '@/lib/bodyGender';
import { mix } from '@/lib/looks';
import type { Levels } from '@/lib/muscleMap';
import { color, space } from '@/lib/theme';
import { MUSCLES, muscleLabel, type Muscle } from '@/lib/workout';

const isMuscle = (slug: string): slug is Muscle => MUSCLES.some((muscle) => muscle.id === slug);

export function BodyFlat({ levels, shades, chosen, onChoose, height }: { levels: Levels; shades?: ReadonlyMap<Muscle, string>; chosen: Muscle | null; onChoose: (muscle: Muscle | null) => void; height: number }) {
  const gender = useBodyGender();
  const tall = Math.min(height - space[4], 400);
  const shade = (muscle: Muscle) => {
    const own = shades?.get(muscle) ?? color.brand;
    if (chosen === muscle) return own;
    const level = (levels.get(muscle) ?? 0) * (chosen ? 0.4 : 1);
    return level > 0 ? mix(color.bodyIdle, own, level) : color.bodyIdle;
  };
  return (
    <View style={[styles.row, { height }]}>
      {(['front', 'back'] as const).map((side) => (
        <BodyFigure
          key={side}
          gender={gender}
          side={side}
          width={tall / 2}
          height={tall}
          fillFor={(slug) => (isMuscle(slug) ? shade(slug) : inertFill(slug))}
          pickable={isMuscle}
          selected={(slug) => slug === chosen}
          labelFor={(slug) => (isMuscle(slug) ? muscleLabel(slug) : slug)}
          onPress={(slug) => isMuscle(slug) && onChoose(slug === chosen ? null : slug)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space[3] } });
