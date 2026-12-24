/**
 * An exercise done by GymGO's athlete, on its page (app/progress/[exercise].tsx)
 * and over a workout (HowToSheet.tsx): a solid figure you can turn round, its
 * working muscles lit. The same code draws it in a browser (Athlete3D.web.tsx)
 * and in the phone apps (here, through GLBox.tsx). A phone without the GL
 * view, or whose graphics can't, keeps the drawn one.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { useCalm } from '@/components/motion';
import { useThemeVersion } from '@/components/Redrawn';
import { exerciseTempo, hasExerciseGlyph } from '@/lib/exerciseGlyphs';
import { haptic } from '@/lib/haptics';
import { repLength } from '@/lib/solid/rep';
import { currentTheme, space } from '@/lib/theme';
import type { Muscle } from '@/lib/workout';
import { AthleteHead, PITCH, REPS, SLOW } from './AthleteHead';
import type { AthleteStage } from './athleteStage';
import { GLBox, HAS_GL, type PhoneCanvas } from './GLBox';

export interface AthleteProps {
  exerciseId: string;
  name: string;
  primary: readonly Muscle[];
  secondary: readonly Muscle[];
  height: number;
  /** Written over it, its buttons on the other side. */
  label: string;
}

/** Whether there's a solid athlete here at all. */
export const STANDS = HAS_GL;

/** Another exercise is another athlete: a GL view belongs to the scene it was made for. */
export function Athlete3D(props: AthleteProps) {
  return <Standing key={`${props.exerciseId}|${props.primary.join()}|${props.secondary.join()}`} {...props} />;
}

function Standing({ exerciseId, name, primary, secondary, height, label }: AthleteProps) {
  const theme = useThemeVersion();
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>(HAS_GL && hasExerciseGlyph(exerciseId) ? 'loading' : 'flat');
  const [playing, setPlaying] = useState(!calm);
  const [slow, setSlow] = useState(false);
  const stage = useRef<AthleteStage | null>(null);
  const clock = useRef(0);
  const speed = useRef(1);
  speed.current = slow ? SLOW : 1;
  const still = useRef(calm);
  still.current = calm && !playing;
  const gone = useRef(false);
  /** How many times it's been made: the phone can take the view's drawing away and give it another (GLBox.tsx). */
  const [made, setMade] = useState(0);
  const latest = useRef<PhoneCanvas | null>(null);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stage.current?.destroy();
      stage.current = null;
    };
  }, []);

  const make = (canvas: PhoneCanvas) => {
    latest.current = canvas;
    import('./athleteStage')
      .then(({ athleteStage }) => {
        if (gone.current || latest.current !== canvas) return;
        stage.current?.destroy();
        stage.current = athleteStage(canvas as unknown as HTMLCanvasElement, { exerciseId, primary, secondary, pitch: PITCH, calm: () => still.current, dark: currentTheme().scheme === 'dark' });
        setState('ready');
        setMade((times) => times + 1);
      })
      .catch((why) => {
        if (gone.current) return;
        console.warn('Drawn flat, as 3D didn’t start:', why);
        setState('flat');
      });
  };

  useEffect(() => {
    stage.current?.paint(currentTheme().scheme === 'dark');
  }, [state, made, theme]);

  // A set, then it rests: nothing is drawn after that until you play it again.
  useEffect(() => {
    const on = stage.current;
    if (state !== 'ready' || !on || !playing) return;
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
  }, [state, made, playing, exerciseId]);

  const turnRound = useCallback(() => {
    haptic.select();
    stage.current?.turnRound();
  }, []);

  return (
    <>
      <AthleteHead label={label} ready={state === 'ready'} slow={slow} playing={playing} onSlow={() => setSlow((was) => !was)} onTurn={turnRound} onPlay={() => setPlaying((was) => !was)} />
      {state === 'flat' ? (
        <View style={[styles.middle, { height: Math.min(height, 240) }]}>
          <ExerciseTile exerciseId={exerciseId} size={200} moving reps={6} />
        </View>
      ) : (
        <GLBox
          style={[styles.stage, { height }]}
          onMade={make}
          onSized={() => stage.current?.paint(currentTheme().scheme === 'dark')}
          label={`${name}, done by a figure in 3D with the muscles it works lit up. Drag it to turn it.`}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  // Out to the card's edges, so nothing it stands on is cut short of them.
  stage: { marginHorizontal: -space[4], overflow: 'hidden' },
  middle: { alignItems: 'center', justifyContent: 'center' },
});
