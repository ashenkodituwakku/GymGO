/**
 * A workout in the friends' feed: who, when, what it was, how long, how much
 * was lifted, how many sets and records; the first few exercises with their
 * best set; who liked it; and Like and Comment. Tapping it opens the whole
 * workout and its comments (app/feed/[id].tsx).
 */

import { memo, useLayoutEffect, useRef } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { Avatar } from './Avatar';
import { ExerciseGlyph } from './ExerciseGlyph';
import { Icon } from './Icon';
import { PIcon } from './PIcon';
import { Pressable, Pressy, usePop } from './motion';
import { burst, pileHover, usePopDigits } from './craft';
import { useGlassRedraw } from './Redrawn';
import { Txt } from './ui';
import type { FeedItem } from '@/lib/api';
import { bestSetLine, feedCardLabel, feedExerciseName, feedWhen, firstName, likedLine, recordsFor, timeLine, volumeLine } from '@/lib/feed';
import { workingSets } from '@/lib/training';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { ProBadge } from './ProBadge';

/** Exercises on a card; the rest are a tap away. */
const SHOWN = 3;

export const FeedCard = memo(function FeedCard({
  item,
  onOpen,
  onLike,
  onComment,
}: {
  item: FeedItem;
  onOpen: () => void;
  onLike: () => void;
  onComment: () => void;
}) {
  // Memoised, so the screen drawing again skips it: Liquid Glass changed on its own still reaches it.
  useGlassRedraw();
  const more = item.exercises.length - SHOWN;
  const liked = likedLine(item);
  const whose = item.you ? 'your' : `${firstName(item.person)}’s`;
  // Which workout, by name and when (as the card says it): in a feed, every Like and Comment was heard the same.
  const which = `${whose} workout, ${item.name}, ${feedWhen(item.finishedAt)}`;
  return (
    <View style={styles.card}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${feedCardLabel(item)}. Open the workout`} style={({ pressed }) => [styles.body, pressed && styles.pressed]}>
        <FeedByline item={item} />
        <Txt variant="title2" style={styles.title}>
          {item.name}
        </Txt>
        <FeedStats item={item} />

        {/* The first few exercises: its picture, how many sets, the best one, any record. */}
        <View style={styles.exercises}>
          {item.exercises.slice(0, SHOWN).map((exercise, index) => {
            const sets = workingSets(exercise.sets).length;
            const best = bestSetLine(exercise.sets, item.unit, exercise.exerciseId);
            const records = recordsFor(item.records, exercise.exerciseId);
            return (
              <View key={`${exercise.exerciseId}-${index}`} style={styles.exercise}>
                <View style={styles.glyph}>
                  <ExerciseGlyph exerciseId={exercise.name ? 'custom' : exercise.exerciseId} size={34} ink={color.label} accent={color.brand} />
                </View>
                <View style={styles.flex}>
                  <Txt variant="subhead" numberOfLines={1}>
                    {feedExerciseName(exercise)}
                  </Txt>
                  <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
                    {`${sets} set${sets === 1 ? '' : 's'}${best ? ` · ${best}` : ''}`}
                  </Txt>
                </View>
                {!!records && (
                  <View style={styles.record} accessible accessibilityLabel={records}>
                    <Icon name="trophy" size={13} color={color.maybeInk} />
                    <Txt variant="caption" color={color.maybeInk} style={face('semibold')} numberOfLines={1}>
                      {records.split(' · ')[0]}
                    </Txt>
                  </View>
                )}
              </View>
            );
          })}
          {more > 0 && (
            <Txt variant="footnote" color={color.labelSecondary} style={styles.more}>
              {`See ${more} more exercise${more === 1 ? '' : 's'}`}
            </Txt>
          )}
        </View>
      </Pressable>

      {/* Likes and comments. */}
      <View style={styles.foot}>
        {!!liked && (
          <View style={styles.likedRow}>
            <FacePile people={item.likedBy} total={item.likes} youFirst={item.liked} />
            <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1} style={styles.likedLine}>
              {liked}
            </Txt>
          </View>
        )}
        <View style={styles.actions}>
          <LikeButton liked={item.liked} likes={item.likes} which={which} onLike={onLike} />
          <Pressy onPress={onComment} accessibilityRole="button" accessibilityLabel={item.comments > 0 ? `${item.comments} comment${item.comments === 1 ? '' : 's'} on ${which}. Read or add one` : `Comment on ${which}`} style={styles.action}>
            <PIcon name="chat-circle" size={20} weight="regular" color={color.labelSecondary} />
            <Txt variant="subhead" color={color.labelSecondary} style={face('semibold')}>
              {item.comments > 0 ? String(item.comments) : 'Comment'}
            </Txt>
          </Pressy>
        </View>
      </View>
    </View>
  );
});

/** Faces shown in a pile before the rest are counted. */
const PILE = 3;
const FACE = 22;

/**
 * Who liked it, as a small pile of faces before the line that names them
 * (which says it all, so a screen reader skips these): up to three, then
 * how many more. Under a mouse the face lifts, its neighbours with it
 * (craft.tsx). Your own face first when you've liked it, as the line has
 * You first.
 */
export function FacePile({ people, total, youFirst }: { people: FeedItem['likedBy']; total: number; youFirst: boolean }) {
  const shown = people.slice(0, PILE);
  if (shown.length === 0) return null;
  const more = total - shown.length;
  return (
    <View style={styles.pile} {...pileHover()} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {shown.map((person, index) => (
        <View key={person.id} style={[styles.face, index > 0 && styles.faceOver, { zIndex: PILE + 1 - index }]}>
          <Avatar account={{ displayName: person.displayName, avatarUrl: person.avatarUrl }} size={FACE} variant="caption" person={youFirst && index === 0 ? undefined : person.displayName} />
        </View>
      ))}
      {more > 0 && (
        <View style={[styles.face, styles.faceOver, styles.moreFaces]}>
          <Txt variant="caption" color={color.labelSecondary} style={face('semibold')} maxFontSizeMultiplier={1.2}>
            +{more}
          </Txt>
        </View>
      )}
    </View>
  );
}

/**
 * A Like's heart: it pops as it fills, and when you've just liked (`asked`
 * set as you press) a few red specks scatter from it, in a browser
 * (craft.tsx). The workout's own page has it too.
 */
export function LikeHeart({ liked, asked }: { liked: boolean; asked: { current: boolean } }) {
  const heart = useRef<ViewInstance>(null);
  const pop = usePop(liked);
  // Once the like is drawn, from where the heart is then: liking can add the "likes this" line above it, which moves it down.
  useLayoutEffect(() => {
    if (liked && asked.current) burst(heart.current, [color.danger], { count: 7, reach: 20 });
    asked.current = false;
  }, [liked, asked]);
  return (
    <Animated.View ref={heart} style={pop}>
      <PIcon name="heart" size={20} weight={liked ? 'fill' : 'regular'} color={liked ? color.danger : color.labelSecondary} />
    </Animated.View>
  );
}

/** Like: the heart (above), and the count's new digit rising into place. */
function LikeButton({ liked, likes, which, onLike }: { liked: boolean; likes: number; which: string; onLike: () => void }) {
  const count = likes > 0 ? String(likes) : 'Like';
  const digits = usePopDigits(count);
  const asked = useRef(false);
  return (
    <Pressy
      onPress={() => {
        asked.current = !liked;
        onLike();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: liked }}
      accessibilityLabel={liked ? `Liked ${which}. Take your like back` : `Like ${which}`}
      style={styles.action}
    >
      <LikeHeart liked={liked} asked={asked} />
      <View ref={digits}>
        <Txt variant="subhead" color={liked ? color.dangerInk : color.labelSecondary} style={face('semibold')}>
          {count}
        </Txt>
      </View>
    </Pressy>
  );
}

/** Who and when (and, on your own, whether your friends can see it). */
export function FeedByline({ item, gym = true }: { item: FeedItem; /** The gym after the time (a page that shows it as a link of its own says false). */ gym?: boolean }) {
  return (
    <View style={styles.head}>
      <Avatar account={{ displayName: item.person.displayName, avatarUrl: item.person.avatarUrl }} size={40} variant="headline" person={item.you ? undefined : item.person.displayName} />
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <Txt variant="subhead" numberOfLines={1} style={[styles.name, face('semibold')]}>
            {item.you ? 'You' : item.person.displayName}
          </Txt>
          {item.person.pro && <ProBadge />}
        </View>
        <Txt variant="footnote" color={color.labelSecondary} numberOfLines={1}>
          {feedWhen(item.finishedAt)}
          {gym && item.gym ? ` · ${item.gym.name}` : ''}
          {item.you && item.hidden ? ' · Hidden from friends' : ''}
        </Txt>
      </View>
    </View>
  );
}

/** The numbers, as a row of small facts: time, volume, sets, records. */
export function FeedStats({ item }: { item: FeedItem }) {
  return (
    <View style={styles.stats}>
      <Stat label="Time" value={timeLine(item)} />
      {item.volumeKg > 0 && <Stat label="Volume" value={volumeLine(item.volumeKg, item.unit)} />}
      <Stat label="Sets" value={String(item.sets)} />
      {item.records.length > 0 && <Stat label={item.records.length === 1 ? 'Record' : 'Records'} value={String(item.records.length)} icon />}
    </View>
  );
}

function Stat({ label, value, icon = false }: { label: string; value: string; icon?: boolean }) {
  return (
    <View style={styles.stat} accessible={false}>
      <Txt variant="caption" color={color.labelSecondary}>
        {label}
      </Txt>
      <View style={styles.statValue}>
        {icon && <Icon name="trophy" size={14} color={color.maybeInk} />}
        <Txt variant="headline" numberOfLines={1}>
          {value}
        </Txt>
      </View>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: { backgroundColor: color.plate, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', ...shadow.card },
    body: { padding: space[4], paddingBottom: space[3], gap: space[3] },
    pressed: { backgroundColor: color.pressed },
    head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    // The name, then a Pro badge when they're on Pro; a long name shortens before the badge does.
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    name: { flexShrink: 1 },
    flex: { flex: 1, minWidth: 0 },
    title: { marginTop: -space[1] },
    stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[6], rowGap: space[2] },
    stat: { gap: 2 },
    statValue: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    exercises: { gap: space[2], paddingTop: space[3], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
    exercise: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
    glyph: { width: 44, height: 44, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.fill, alignItems: 'center', justifyContent: 'center' },
    record: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '40%', paddingHorizontal: space[2], paddingVertical: 3, borderRadius: radius.pill, backgroundColor: color.maybeTint },
    more: { paddingLeft: 44 + space[3] },
    foot: { paddingHorizontal: space[4], paddingBottom: space[2], gap: space[1], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator, paddingTop: space[2] },
    likedRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    likedLine: { flex: 1, minWidth: 0 },
    pile: { flexDirection: 'row', alignItems: 'center', paddingVertical: 2 },
    // Each face ringed in the card's colour, so where they overlap reads as one in front of the next.
    face: { borderRadius: (FACE + 4) / 2, borderWidth: 2, borderColor: color.card, backgroundColor: color.card },
    faceOver: { marginLeft: -7 },
    moreFaces: { minWidth: FACE + 4, height: FACE + 4, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
    actions: { flexDirection: 'row', gap: space[2], marginLeft: -space[2] },
    action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: space[2], borderRadius: radius.md },
  }),
);
