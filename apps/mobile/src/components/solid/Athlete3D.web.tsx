/**
 * GymGO's athlete doing an exercise in 3D (web), over and over, with the
 * muscles it works lit up: brightest as they pull, fainter as they let the
 * weight back down. Drag to turn it, slow it down, or stop it.
 *
 * It plays a set, then rests; it stops while it's off screen, and with
 * Reduce Motion it stands still until you press play. The athlete's body and
 * the drawing code load with the page, not with the app. A browser that
 * can't do it gets the drawn figure (ExerciseGlyph).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { Icon } from '@/components/Icon';
import { Pressy, useCalm } from '@/components/motion';
import { useThemeVersion } from '@/components/Redrawn';
import { Txt } from '@/components/ui';
import { exerciseTempo, hasExerciseGlyph } from '@/lib/exerciseGlyphs';
import { haptic } from '@/lib/haptics';
import { repLength } from '@/lib/solid/rep';
import { color, currentTheme, face, space, themed } from '@/lib/theme';
import type { AthleteProps } from './Athlete3D';

export const STANDS = true;

/** How many reps to a set, and how slow slow is. */
const REPS = 8;
const SLOW = 0.35;
const PITCH = 0.13;

/** What the page needs of the view once it's made. */
interface Stage {
  show: (ms: number, seconds: number) => void;
  /** Start asking for frames: `next` moves the clock on and says whether to go on. */
  run: (next: (seconds: number) => boolean) => void;
  paint: (dark: boolean) => void;
  turnRound: () => void;
  destroy: () => void;
}

export function Athlete3D({ exerciseId, name, primary, secondary, height, label }: AthleteProps) {
  const theme = useThemeVersion();
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const [playing, setPlaying] = useState(!calm);
  const [slow, setSlow] = useState(false);
  const [seen, setSeen] = useState(true);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const stage = useRef<Stage | null>(null);
  const clock = useRef(0);
  const speed = useRef(1);
  speed.current = slow ? SLOW : 1;
  const still = useRef(calm);
  still.current = calm && !playing;
  const muscles = `${primary.join()}|${secondary.join()}`;

  useEffect(() => {
    let gone = false;
    clock.current = 0;
    if (!hasExerciseGlyph(exerciseId)) return setState('flat');
    const drop = () => !gone && setState('flat');
    import('./athleteStage').then(
      ({ athleteStage }) => {
        if (gone || !canvas.current) return;
        try {
          stage.current = athleteStage(canvas.current, { exerciseId, primary, secondary, pitch: PITCH, calm: () => still.current, dark: currentTheme().scheme === 'dark' });
          canvas.current.addEventListener('webglcontextlost', drop);
          setState('ready');
        } catch {
          drop();
        }
      },
      drop,
    );
    return () => {
      gone = true;
      stage.current?.destroy();
      stage.current = null;
    };
    // The muscles by what they are, not by the array they came in.
  }, [exerciseId, muscles]);

  useEffect(() => {
    stage.current?.paint(currentTheme().scheme === 'dark');
  }, [state, theme]);

  // Nothing moves while it's scrolled away.
  useEffect(() => {
    if (!canvas.current || typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting), { threshold: 0.15 });
    watch.observe(canvas.current);
    return () => watch.disconnect();
  }, [state]);

  useEffect(() => {
    const on = stage.current;
    if (state !== 'ready' || !on || !playing || !seen) return;
    let stopped = false;
    const set = repLength(exerciseTempo(exerciseId)) * REPS;
    on.run((seconds) => {
      if (stopped) return false;
      clock.current += seconds * 1000 * speed.current;
      const over = clock.current >= set;
      if (over) clock.current = 0;
      on.show(clock.current, seconds);
      if (over) setPlaying(false);
      return !over;
    });
    return () => {
      stopped = true;
    };
  }, [state, playing, seen, exerciseId]);

  const turnRound = useCallback(() => {
    haptic.select();
    stage.current?.turnRound();
  }, []);

  const flat = state === 'flat';
  return (
    <>
      <View style={styles.head}>
        <Txt variant="label" color={color.labelSecondary} style={styles.label}>
          {label}
        </Txt>
        {state === 'ready' && (
          <View style={styles.controls}>
            <Control label="Slow motion" on={slow} text="Slow" onPress={() => setSlow((was) => !was)} />
            <Control label="Turn to its other side" text="Turn" onPress={turnRound} />
            <Control label={playing ? 'Pause' : 'Play'} icon={playing ? 'pause' : 'play'} onPress={() => setPlaying((was) => !was)} />
          </View>
        )}
      </View>
      {flat ? (
        <View style={[styles.middle, { height: Math.min(height, 240) }]}>
          <ExerciseTile exerciseId={exerciseId} size={200} moving reps={6} />
        </View>
      ) : (
        <View style={[styles.stage, { height }]}>
          <canvas
            ref={canvas}
            tabIndex={0}
            role="img"
            aria-label={`${name}, done by a figure in 3D with the muscles it works lit up. Drag it, or use the arrow keys, to turn it.`}
            style={{ display: 'block', width: '100%', height: '100%', cursor: 'grab', opacity: state === 'ready' ? 1 : 0, transition: calm ? undefined : 'opacity 320ms ease-out' }}
          />
        </View>
      )}
    </>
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
  // Out to the card's edges, so nothing it stands on is cut short of them.
  stage: { marginHorizontal: -space[4], overflow: 'hidden' },
  middle: { alignItems: 'center', justifyContent: 'center' },
  controls: { flexDirection: 'row', gap: 6 },
  control: { minWidth: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fill },
  worded: { paddingHorizontal: space[3] + 2 },
  controlOn: { backgroundColor: color.brandTint },
}));
