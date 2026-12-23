/**
 * The day of your visit, drawn: when visitors get in, when someone's at the
 * front desk and when members can use it, on one line of the day each, with
 * the time you're thinking of going marked across all three. They're three
 * different things (a 24-hour members' door lets no visitor in at 9 pm), so
 * they're never merged, and hours nobody has published are an empty dashed
 * line that says so, not a closed one.
 *
 * Nothing when none of the three is known: the answer above says that.
 */

import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { hoursOn, type AccessSchedule } from '@gymgo/domain';
import { dateLabel, timeLabel } from '@/lib/copy';
import { addDays, nowIn } from '@/lib/query';
import { alpha } from '@/lib/looks';
import { color, currentLook, face, radius, shadow, space, themed, type } from '@/lib/theme';
import { Txt } from './ui';

const DAY = 1440;
/** Marks along the foot of the day. */
const TICKS = [360, 720, 1080];
const share = (minute: number): `${number}%` => `${Math.round((minute / DAY) * 10000) / 100}%`;

/** "Hours today", "Hours tomorrow", "Hours on Friday 25 December". */
function dayTitle(date: string, timezone: string): string {
  const today = nowIn(timezone).date;
  if (date === today) return 'Hours today';
  if (date === addDays(today, 1)) return 'Hours tomorrow';
  return `Hours on ${dateLabel(date, { weekday: 'long', day: 'numeric', month: 'long' })}`;
}

export function HoursToday({
  visitor,
  staffed,
  member,
  date,
  minute,
  timezone,
  source,
}: {
  visitor: AccessSchedule | null;
  staffed: AccessSchedule | null;
  member: AccessSchedule | null;
  date: string;
  /** When the visit is, in minutes from midnight. */
  minute: number;
  timezone: string;
  /** Where the hours were read, and when. */
  source?: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const rows = [
    { name: 'Visitors', hours: hoursOn(visitor, date), strong: true },
    { name: 'Front desk', hours: hoursOn(staffed, date), strong: false },
    { name: 'Members', hours: hoursOn(member, date), strong: false },
  ];
  if (rows.every((row) => !row.hours.known)) return null;
  const at = timeLabel(minute);
  // Side by side, three times want about 140 points of day; with less (a small phone, large text) noon goes.
  const roomy = width * 0.5 > 45 * 3.4 * (type.caption.fontSize / 12);
  const ticks = roomy ? TICKS : TICKS.filter((tick) => tick !== 720);
  const notes = [...new Set(rows.flatMap((row) => (row.hours.note ? [row.hours.note] : [])))];
  // The time keeps inside the drawing at either end of the day.
  const side = minute < DAY * 0.14 ? 'left' : minute > DAY * 0.86 ? 'right' : 'middle';
  return (
    <View style={styles.card}>
      <Txt variant="headline" accessibilityRole="header" level={2}>
        {dayTitle(date, timezone)}
      </Txt>
      {notes.map((note) => (
        <Txt key={note} variant="footnote" color={color.maybeInk}>
          {note}
        </Txt>
      ))}
      <View>
        {/* When you're going, over the line that runs down through the rows. */}
        <View style={styles.row} aria-hidden>
          <View style={styles.name} />
          <View style={styles.plot}>
            <View style={[styles.markerLabel, side === 'left' ? styles.atLeft : side === 'right' ? styles.atRight : { left: share(minute), transform: [{ translateX: '-50%' }] }]}>
              <Txt variant="caption" style={face('semibold')}>
                {at}
              </Txt>
            </View>
            {/* As tall as the time is, at any text size. */}
            <Txt variant="caption"> </Txt>
          </View>
        </View>
        {rows.map(({ name, hours, strong }) => (
          <View key={name} style={styles.row} accessible accessibilityLabel={`${name}: ${hours.known ? hours.label : 'not published'}`}>
            <View style={[styles.name, styles.words]}>
              <Txt variant="footnote" color={strong ? color.label : color.labelSecondary} style={face('semibold')}>
                {name}
              </Txt>
              <Txt variant="caption" color={hours.known ? color.labelSecondary : color.maybeInk}>
                {hours.known ? hours.label : 'Not published'}
              </Txt>
            </View>
            <View style={[styles.plot, styles.plotRow]}>
              <View style={[styles.track, hours.known ? styles.trackKnown : styles.trackUnknown]}>
                {hours.spans.map((span) => (
                  <View key={span.from} style={[styles.span, { left: share(span.from), width: share(Math.max(12, span.to - span.from)), backgroundColor: strong ? color.brand : alpha(solid(color.labelSecondary), 0.55) }]} />
                ))}
              </View>
              <View style={[styles.marker, { left: share(minute) }]} />
            </View>
          </View>
        ))}
        <View style={styles.row} aria-hidden>
          <View style={styles.name} />
          <View style={styles.plot}>
            {ticks.map((tick) => (
              <View key={tick} style={[styles.tick, { left: share(tick) }]}>
                <Txt variant="caption" color={color.labelSecondary} style={styles.tickText}>
                  {tick === 720 ? 'noon' : timeLabel(tick)}
                </Txt>
              </View>
            ))}
            <Txt variant="caption"> </Txt>
          </View>
        </View>
      </View>
      {source}
    </View>
  );
}

/** A hex colour to thin: a look's greys always are, but nothing here should depend on it. */
const solid = (value: string) => (value.startsWith('#') ? value : '#8E8E93');

const styles = themed(() =>
  StyleSheet.create({
    card: { gap: space[2], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.cardGlass, ...(currentLook().solid ? shadow.card : shadow.plate) },
    row: { flexDirection: 'row', gap: space[4] },
    name: { width: '40%', maxWidth: 200 },
    words: { paddingVertical: space[1] },
    plot: { flex: 1 },
    plotRow: { justifyContent: 'center' },
    track: { height: 10, borderRadius: 5 },
    trackKnown: { backgroundColor: color.fill, overflow: 'hidden' },
    trackUnknown: { borderWidth: 1, borderStyle: 'dashed', borderColor: color.labelTertiary },
    span: { position: 'absolute', top: 0, bottom: 0, borderRadius: 5 },
    // Your visit, down through all three.
    marker: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: color.label },
    markerLabel: { position: 'absolute', top: 0, bottom: 0 },
    atLeft: { left: 0 },
    atRight: { right: 0 },
    tick: { position: 'absolute', top: 0, width: 72, marginLeft: -36, alignItems: 'center' },
    tickText: { textAlign: 'center' },
  }),
);
