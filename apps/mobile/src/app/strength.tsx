/**
 * 1-rep max: from any set you've done (weight × reps), about the most you
 * could lift once, and the weights to train at from it. Free: the estimate,
 * and 90%, 80% and 70% of it. Pro: every step from 100% to 50%, each with
 * the plates to load it, and what you could do for 2 to 12 reps.
 *
 * It's an estimate (Epley's formula, the one Progress uses), and says so;
 * past 12 reps there's none rather than a poor one.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pressable } from '@/components/motion';
import { usePopDigits } from '@/components/craft';
import { BrandFill } from '@/components/BrandFill';
import { Icon } from '@/components/Icon';
import { PageScroll } from '@/components/PageScroll';
import { ProOffer } from '@/components/ProOffer';
import { useGlassRedraw } from '@/components/Redrawn';
import { Input, Segmented, Txt, LiveLine } from '@/components/ui';
import { ScreenOptions } from '@/components/ScreenOptions';
import { useApp } from '@/lib/app-state';
import { usePageTitle } from '@/lib/pageTitle';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { TAP_LOWER } from '@/lib/pointer';
import {
  barFor,
  FREE_PERCENTS,
  PERCENT_STEPS,
  PLATES,
  formatWeight,
  oneRepMax,
  parseReps,
  parseWeight,
  plateLoad,
  repMax,
  unitFor,
  type WeightUnit,
  tidyReps,
  tidyWeight,
} from '@/lib/training';

/** Near enough to load: 2.5 kg or 5 lb, the smallest step the usual plates make. */
const STEP: Record<WeightUnit, number> = { kg: 2.5, lb: 5 };
const nearest = (value: number, unit: WeightUnit) => Math.round(value / STEP[unit]) * STEP[unit];

export default function StrengthScreen() {
  useGlassRedraw();
  usePageTitle('1-rep max');
  const params = useLocalSearchParams<{ weight?: string; reps?: string; unit?: string }>();
  const router = useRouter();
  const { prefs, billing, openPro } = useApp();
  const pro = billing.isPro;
  const [picked, setPicked] = useState<WeightUnit | null>(params.unit === 'kg' || params.unit === 'lb' ? params.unit : null);
  const unit = picked ?? unitFor(prefs.country);
  const [weightText, setWeightText] = useState(params.weight ?? '');
  const [repsText, setRepsText] = useState(params.reps ?? '');
  // As typed: "100 kg" or "225lb" (converted to the unit shown) read too, and "5 reps".
  const weight = parseWeight(tidyWeight(weightText, unit));
  // Nothing typed yet isn't a mistake.
  const reps = repsText.trim() ? parseReps(tidyReps(repsText)) : null;
  const max = typeof weight === 'number' && typeof reps === 'number' ? oneRepMax(weight, reps) : null;
  const plates = (pro ? prefs.plates[unit] : null) ?? PLATES[unit];
  // Your bar (the plate calculator's Bar), else the standard one.
  const bar = barFor(unit, prefs.bar);
  const percents = pro ? [...PERCENT_STEPS] : FREE_PERCENTS;

  const openPlates = (total: number) => router.push({ pathname: '/plates', params: { weight: String(total), unit } });

  return (
    <PageScroll style={styles.page} contentContainerStyle={styles.content}>
      <ScreenOptions options={{ title: '1-rep max' }} />
      <Txt variant="subhead" color={color.labelSecondary}>
        Enter the weight and reps from a recent set.
      </Txt>
      <View style={styles.row}>
        <Input
          value={weightText}
          onChangeText={setWeightText}
          // Leaving it tidies what was typed: "225 lb" on a kg page shows as its kg.
          onBlur={() => setWeightText((typed) => tidyWeight(typed, unit))}
          placeholder={unit === 'kg' ? '100' : '225'}
          placeholderTextColor={color.labelTertiary}
          keyboardType="decimal-pad"
          inputMode="decimal"
          autoFocus={!params.weight}
          style={styles.input}
          accessibilityLabel={`Weight in ${unit}`}
        />
        <Txt variant="headline" color={color.labelSecondary}>
          ×
        </Txt>
        <Input
          value={repsText}
          onChangeText={setRepsText}
          onBlur={() => setRepsText((typed) => tidyReps(typed))}
          placeholder="5"
          placeholderTextColor={color.labelTertiary}
          keyboardType="number-pad"
          inputMode="numeric"
          style={styles.reps}
          accessibilityLabel="Reps"
        />
        <View style={styles.flex}>
          <Segmented
            options={[
              { value: 'lb', label: 'lb' },
              { value: 'kg', label: 'kg' },
            ]}
            value={unit}
            onChange={setPicked}
          />
        </View>
      </View>

      <LiveLine>
        {(weight === undefined || reps === undefined) && (
          <Txt variant="footnote" color={color.maybeInk}>
            {weight === undefined ? 'That doesn’t read as a weight.' : 'Reps are a whole number, like 5.'}
          </Txt>
        )}
      </LiveLine>
      <LiveLine>
        {typeof reps === 'number' && reps > 12 && (
          <Txt variant="footnote" color={color.maybeInk}>
            Estimates aren’t reliable above 12 reps. Try a heavier set.
          </Txt>
        )}
      </LiveLine>

      {max !== null && (
        // The answer on the accent: what the page is for.
        <View style={styles.hero} accessible accessibilityLabel={`Estimated 1-rep max: about ${formatWeight(nearest(max, unit), unit)}`}>
          <BrandFill round={radius.xl} />
          <Txt variant="label" color={color.onBrandSoft}>
            Estimated 1-rep max
          </Txt>
          <MaxNumber text={`≈ ${formatWeight(nearest(max, unit), unit)}`} />
          <Txt variant="footnote" color={color.onBrandSoft}>
            {reps === 1
              ? 'A single is your 1-rep max already.'
              : `From ${formatWeight(weight as number, unit)} × ${reps}, using Epley’s formula. Most accurate for sets of 10 reps or fewer.`}
          </Txt>
        </View>
      )}

      {max !== null && (
        <View style={styles.card}>
          <Txt variant="label" color={color.labelSecondary}>
            Percent of your max
          </Txt>
          <View>
            {percents.map((percent, index) => {
              const target = nearest((max * percent) / 100, unit);
              const load = target > bar ? plateLoad(target, unit, bar, plates) : null;
              const side = load && load.perSide.length ? `${load.perSide.map((plate) => Number(plate.toFixed(2))).join(' + ')} each side` : null;
              return (
                <Pressable
                  key={percent}
                  onPress={() => openPlates(target)}
                  accessibilityRole="button"
                  accessibilityLabel={`${percent} percent: ${formatWeight(target, unit)}. Open the plate calculator`}
                  style={({ pressed }) => [styles.percentRow, index > 0 && styles.line, pressed && { opacity: 0.6 }]}
                >
                  <View style={styles.percent}>
                    <Txt variant="footnote" color={color.brandOnTint} style={face('semibold')}>
                      {`${percent}%`}
                    </Txt>
                  </View>
                  <Txt variant="headline" style={styles.weight}>
                    {formatWeight(target, unit)}
                  </Txt>
                  <Txt variant="footnote" color={color.labelSecondary} style={styles.flex} numberOfLines={2}>
                    {pro ? (side ?? (target <= bar ? 'The bar, or lighter' : '')) : ''}
                  </Txt>
                  <Icon name="chevron" size={13} color={color.labelTertiary} />
                </Pressable>
              );
            })}
          </View>
          {pro && (
            <Txt variant="footnote" color={color.labelSecondary}>
              {`Rounded to the nearest ${formatWeight(STEP[unit], unit)}. Plates are for a ${formatWeight(bar, unit)} bar${prefs.plates[unit] ? ', from your gym’s plates' : ''}; ${TAP_LOWER} a row for the plate calculator.`}
            </Txt>
          )}
        </View>
      )}

      {max !== null && pro && (
        <View style={styles.card}>
          <Txt variant="label" color={color.labelSecondary}>
            What you could do for
          </Txt>
          <View style={styles.grid}>
            {[2, 3, 4, 5, 6, 8, 10, 12].map((count) => (
              <View key={count} style={styles.cell}>
                <Txt variant="caption" color={color.labelSecondary}>
                  {count} reps
                </Txt>
                <Txt variant="headline">{formatWeight(nearest(repMax(max, count)!, unit), unit)}</Txt>
              </View>
            ))}
          </View>
        </View>
      )}

      {max !== null && !pro && (
        <ProOffer
          icon="target"
          title="Every percentage, with plates"
          body="GymGO Pro shows 100% to 50% with plates, plus your estimated max for 2 to 12 reps."
          onPress={() => openPro('strength')}
        />
      )}

      {weightText.trim() === '' && (
        // Where the estimate will be, outlined, so the page shows what it's for before anything's typed.
        <View style={styles.ghost} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Txt variant="label" color={color.labelSecondary}>
            Estimated 1-rep max
          </Txt>
          <Txt variant="largeTitle" color={color.labelSecondary}>
            ≈ — {unit}
          </Txt>
        </View>
      )}

      {weightText.trim() === '' && (
        <View style={styles.card}>
          <Txt variant="label" color={color.labelSecondary}>
            How it works
          </Txt>
          <Txt variant="subhead" color={color.labelSecondary}>
            {`Say you got ${unit === 'kg' ? '100 kg' : '225 lb'} for 5. That puts your 1-rep max near ${formatWeight(nearest((unit === 'kg' ? 100 : 225) * (1 + 5 / 30), unit), unit)}, without testing it. Programmes often use a percentage of it, like 5 sets at 80%.`}
          </Txt>
        </View>
      )}
    </PageScroll>
  );
}

/** The estimate, its new digits rising into place one after another as the weight or reps change. */
function MaxNumber({ text }: { text: string }) {
  const digits = usePopDigits(text);
  return (
    <View ref={digits} style={styles.number}>
      <Txt variant="largeTitle" color={color.onBrand}>
        {text}
      </Txt>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    ghost: {
      gap: space[2],
      padding: space[4],
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: color.separator,
    },
    page: { flex: 1, backgroundColor: color.groupedBackground },
    content: { padding: space[4], paddingBottom: space[8], gap: space[3], width: '100%', maxWidth: 560, alignSelf: 'center' },
    flex: { flex: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    // Big, like the plate calculator's: typed at the gym, between sets.
    input: { width: 104, height: 52, borderRadius: radius.md, backgroundColor: color.card, textAlign: 'center', fontSize: 24, color: color.label, ...face('bold') },
    reps: { width: 64, height: 52, borderRadius: radius.md, backgroundColor: color.card, textAlign: 'center', fontSize: 24, color: color.label, ...face('bold') },
    card: { gap: space[2], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    percentRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 44, paddingVertical: space[1] },
    line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    percent: { width: 52, alignItems: 'center', paddingVertical: 3, borderRadius: radius.pill, backgroundColor: color.brandTint },
    weight: { minWidth: 84, fontVariant: ['tabular-nums'] },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    cell: { flexBasis: '22%', flexGrow: 1, alignItems: 'center', gap: 2, paddingVertical: space[2], borderRadius: radius.md, backgroundColor: color.fill },
    number: { alignSelf: 'flex-start' },
    hero: { gap: space[1], padding: space[4], paddingTop: space[4] + 2, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: color.brandFill },
  }),
);
