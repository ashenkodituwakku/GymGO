/**
 * Your week, as a card to share (app/recap.tsx): workouts, sets, gyms and
 * records, the weight you moved, your streak, and the best card from the
 * gyms you checked in at. Totals only: never which days you went, or where
 * at what time.
 *
 * No tabular digits here: the browser's picture-maker draws each digit on
 * its own without them, and a 1 then stands apart from its neighbour.
 */

import type { GymRecord } from '@gymgo/domain';
import { StyleSheet, View } from 'react-native';
import { weekRange, type WeekRecap } from '@/lib/insights';
import { cardFor, cardName } from '@/lib/rarity';
import { color, face, radius, space, themed } from '@/lib/theme';
import { fromKg, type WeightUnit } from '@/lib/training';
import { AppBadge } from './BrandMark';
import { GemCard } from './GemCard';
import { Icon, type IconName } from './Icon';
import { Txt } from './ui';

export const RECAP_WIDTH = 320;

export function RecapCard({
  recap,
  unit,
  record,
  cover,
  width = RECAP_WIDTH,
}: {
  recap: WeekRecap;
  unit: WeightUnit;
  record: GymRecord | null;
  cover: string | null;
  /** Narrower on a small phone, so it fits with room round it; RECAP_WIDTH at most. */
  width?: number;
}) {
  const lifted = Math.round(fromKg(recap.volumeKg, unit) / (unit === 'kg' ? 10 : 25)) * (unit === 'kg' ? 10 : 25);
  const best = recap.bestCard;
  return (
    <View style={[styles.card, { width }]}>
      <Txt variant="eyebrow" color="rgba(255,255,255,0.92)">
        {recap.which === 'this' ? 'MY WEEK' : 'MY LAST WEEK'}
      </Txt>
      <Txt variant="title" color={color.onBrand} style={styles.range}>
        {weekRange(recap.start)}
      </Txt>

      <View style={styles.grid}>
        <Tile icon="workout" value={recap.workouts} one="workout" many="workouts" />
        <Tile icon="check" value={recap.sets} one="set" many="sets" />
        <Tile icon="gym" value={recap.gymsVisited} one="gym" many="gyms" />
        <Tile icon="trophy" value={recap.records} one="record" many="records" />
      </View>

      {(lifted > 0 || recap.streakWeeks > 1 || recap.newGyms > 0) && (
        <View style={styles.lines}>
          {lifted > 0 && <Line icon="bolt" text={`${lifted.toLocaleString('en-AU')} ${unit} lifted`} />}
          {recap.streakWeeks > 1 && <Line icon="flame" text={`${recap.streakWeeks}-week streak`} />}
          {recap.newGyms > 0 && <Line icon="cards" text={`${recap.newGyms} new gym${recap.newGyms === 1 ? '' : 's'} collected`} />}
        </View>
      )}

      {best && (
        <View style={styles.best}>
          <View style={styles.bestText}>
            <Txt variant="caption" color="rgba(255,255,255,0.92)">
              BEST CARD
            </Txt>
            <Txt variant="headline" color={color.onBrand}>
              {cardName(cardFor(best))}
            </Txt>
          </View>
          <GemCard entry={best} record={record} cover={cover} width={150} />
        </View>
      )}

      <View style={styles.footer}>
        <AppBadge size={22} />
        <Txt variant="subhead" color={color.onBrand} style={face('semibold')}>
          GymGO
        </Txt>
      </View>
    </View>
  );
}

function Tile({ icon, value, one, many }: { icon: IconName; value: number; one: string; many: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${value} ${value === 1 ? one : many}`}>
      <Icon name={icon} size={16} color={color.onBrand} />
      <Txt variant="title" color={color.onBrand}>
        {String(value)}
      </Txt>
      <Txt variant="caption" color="rgba(255,255,255,0.92)">
        {value === 1 ? one : many}
      </Txt>
    </View>
  );
}

function Line({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.line}>
      <Icon name={icon} size={15} color={color.onBrand} />
      <Txt variant="subhead" color={color.onBrand} style={face('medium')}>
        {text}
      </Txt>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: {
      width: RECAP_WIDTH,
      gap: space[3],
      padding: space[5],
      borderRadius: radius.xl,
      borderCurve: 'continuous',
      backgroundColor: color.brandFill,
    },
    range: { marginTop: -space[2] },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    // Tiles a shade darker than the card, so small white words on them read at 4.5:1 or more with every accent
    // (a lighter tile left the captions at 3.3:1). The captions are 92% white for the same reason.
    tile: {
      flexBasis: '47%',
      flexGrow: 1,
      gap: 2,
      padding: space[3],
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: 'rgba(0,0,0,0.18)',
    },
    lines: { gap: space[1] },
    line: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    best: {
      alignItems: 'center',
      gap: space[3],
      padding: space[3],
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      backgroundColor: 'rgba(0,0,0,0.18)',
    },
    bestText: { alignSelf: 'stretch', gap: 2 },
    footer: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: space[1] },
  }),
);
