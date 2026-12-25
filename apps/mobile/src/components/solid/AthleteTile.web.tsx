/**
 * The exercise you're on, done by GymGO's athlete in its tile (web): a few
 * reps as you reach it and after each set you tick, then still, so nothing
 * is drawn while you lift. The drawing holds its place while the athlete
 * loads, which waits a moment so it never gets in the way of ticking a set.
 * With Reduce Motion the athlete stands still, and a browser that can't do
 * it keeps the drawing.
 */

import { useEffect, useRef, useState } from 'react';
import { ExerciseTile } from '@/components/ExerciseGlyph';
import { useCalm } from '@/components/motion';
import { useThemeVersion } from '@/components/Redrawn';
import { exerciseTempo, hasExerciseGlyph } from '@/lib/exerciseGlyphs';
import { repLength } from '@/lib/solid/rep';
import { currentTheme } from '@/lib/theme';
import type { AthleteTileProps } from './AthleteTile';
import type { AthleteStage } from './athleteStage';

const WAIT = 700;

export function AthleteTile({ exerciseId, primary, secondary, size, reps, again }: AthleteTileProps) {
  const theme = useThemeVersion();
  const calm = useCalm();
  const still = useRef(calm);
  still.current = calm;
  const [ready, setReady] = useState(false);
  const [flat, setFlat] = useState(!hasExerciseGlyph(exerciseId));
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const stage = useRef<AthleteStage | null>(null);
  const muscles = `${primary.join()}|${secondary.join()}`;

  useEffect(() => {
    if (flat) return;
    let gone = false;
    const drop = () => !gone && setFlat(true);
    const start = setTimeout(() => {
      import('./athleteStage').then(({ athleteStage }) => {
        if (gone || !canvas.current) return;
        try {
          stage.current = athleteStage(canvas.current, { exerciseId, primary, secondary, pitch: 0.1, calm: () => still.current, dark: currentTheme().scheme === 'dark' });
          canvas.current.addEventListener('webglcontextlost', drop);
          setReady(true);
        } catch {
          drop();
        }
      }, drop);
    }, WAIT);
    return () => {
      gone = true;
      clearTimeout(start);
      stage.current?.destroy();
      stage.current = null;
      setReady(false);
    };
    // The muscles by what they are, not by the array they came in.
  }, [exerciseId, muscles, flat]);

  useEffect(() => {
    if (ready) stage.current?.paint(currentTheme().scheme === 'dark');
  }, [ready, theme]);

  useEffect(() => {
    const on = stage.current;
    if (!ready || !on || calm) return;
    let stopped = false;
    let clock = 0;
    const set = repLength(exerciseTempo(exerciseId)) * reps;
    on.run((seconds) => {
      if (stopped) return false;
      clock = Math.min(set, clock + seconds * 1000);
      on.show(clock === set ? 0 : clock, seconds);
      return clock < set;
    });
    return () => {
      stopped = true;
    };
  }, [ready, again, reps, exerciseId, calm]);

  if (flat) return <ExerciseTile key={again} exerciseId={exerciseId} size={size} moving reps={reps} />;
  return (
    <ExerciseTile
      exerciseId={exerciseId}
      size={size}
      drawn={!ready}
      solid={
        <canvas
          ref={canvas}
          aria-hidden
          // Taps go to the tile, which opens it large.
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', opacity: ready ? 1 : 0, transition: calm ? undefined : 'opacity 240ms ease-out' }}
        />
      }
    />
  );
}
