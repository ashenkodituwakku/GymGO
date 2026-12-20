/**
 * Photos on one of your workouts (lib/workoutPhotos.ts): a row of them with
 * Add photo, on the workout's page and the summary after you finish. Tap
 * one to see it large; Remove takes it off this device. Kept on this device
 * only, which the card says, so friends never see them.
 */

import { useEffect, useState } from 'react';
import { Image, Modal, StyleSheet, View, useWindowDimensions } from 'react-native';
import { haptic } from '@/lib/haptics';
import { photoUri } from '@/lib/photoVault';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { MAX_WORKOUT_PHOTOS, addWorkoutPhoto, removeWorkoutPhoto, workoutPhotos } from '@/lib/workoutPhotos';
import { Backdrop } from './Backdrop';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { LiveLine, PrimaryButton, Txt } from './ui';

const THUMB = 76;

export function WorkoutPhotos({ sessionId, name }: { sessionId: string; name: string }) {
  const all = workoutPhotos.use();
  const ids = all[sessionId] ?? [];
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const add = async () => {
    if (adding) return;
    setAdding(true);
    setProblem(null);
    const result = await addWorkoutPhoto(sessionId);
    setAdding(false);
    if (result === 'failed') setProblem('Couldn’t keep that photo. Try another.');
    else if (result === 'full') setProblem(`A workout keeps up to ${MAX_WORKOUT_PHOTOS} photos.`);
    else if (result !== 'cancelled') haptic.success();
  };
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Txt variant="headline" accessibilityRole="header" style={styles.flex}>
          Photos
        </Txt>
        <Txt variant="caption" color={color.labelSecondary}>
          On this device only
        </Txt>
      </View>
      {ids.length > 0 && (
        <View style={styles.row}>
          {ids.map((id, at) => (
            <Pressable
              key={id}
              onPress={() => setOpen(id)}
              accessibilityRole="button"
              accessibilityLabel={`Photo ${at + 1} of ${ids.length} from ${name}. Open`}
              style={({ pressed }) => [pressed && { opacity: 0.8 }]}
            >
              <KeptPhoto id={id} width={THUMB} height={THUMB} />
            </Pressable>
          ))}
        </View>
      )}
      {ids.length < MAX_WORKOUT_PHOTOS && (
        <PrimaryButton label={adding ? 'Adding…' : 'Add photo'} icon="photo" tone="quiet" disabled={adding} onPress={() => void add()} />
      )}
      <LiveLine>
        {problem && (
          <Txt variant="footnote" color={color.dangerInk}>
            {problem}
          </Txt>
        )}
      </LiveLine>
      {open && (
        <PhotoView
          id={open}
          onClose={() => setOpen(null)}
          onRemove={() => {
            haptic.select();
            void removeWorkoutPhoto(sessionId, open);
            setOpen(null);
          }}
        />
      )}
    </View>
  );
}

/** One kept photo, read from this device; a grey square while it loads, and a word if it's gone. */
function KeptPhoto({ id, width, height }: { id: string; width: number; height: number }) {
  const [uri, setUri] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let gone = false;
    void photoUri(id).then((found) => {
      if (!gone) setUri(found);
    });
    return () => {
      gone = true;
    };
  }, [id]);
  if (uri === null) {
    return (
      <View style={[styles.photo, styles.missing, { width, height }]}>
        <Icon name="photo" size={18} color={color.labelTertiary} />
      </View>
    );
  }
  if (!uri) return <View style={[styles.photo, { width, height }]} />;
  return <Image source={{ uri }} style={[styles.photo, { width, height }]} resizeMode="cover" />;
}

/** A photo large, over the page: Close, or Remove from this device. */
function PhotoView({ id, onClose, onRemove }: { id: string; onClose: () => void; onRemove: () => void }) {
  const { width, height } = useWindowDimensions();
  const side = Math.min(width - 2 * space[4], height - 200, 720);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.viewer}>
        <Backdrop style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeptPhoto id={id} width={side} height={side} />
        <View style={styles.viewerButtons}>
          <Pressable onPress={onRemove} accessibilityRole="button" style={({ pressed }) => [styles.viewerButton, pressed && { opacity: 0.7 }]}>
            <Txt variant="subhead" color={color.dangerInk} style={face('semibold')}>
              Remove
            </Txt>
          </Pressable>
          <Pressable onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.viewerButton, pressed && { opacity: 0.7 }]}>
            <Txt variant="subhead" color={color.brandOnTint} style={face('semibold')}>
              Close
            </Txt>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    card: { gap: space[3], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.plate, ...shadow.plate },
    head: { flexDirection: 'row', alignItems: 'baseline', gap: space[2] },
    flex: { flex: 1 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
    photo: { borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.fill, overflow: 'hidden' },
    missing: { alignItems: 'center', justifyContent: 'center' },
    viewer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[4], backgroundColor: 'rgba(0, 0, 0, 0.8)' },
    viewerButtons: { flexDirection: 'row', gap: space[3] },
    viewerButton: { paddingHorizontal: space[5], paddingVertical: space[3], borderRadius: radius.pill, backgroundColor: color.plateSolid },
  }),
);
