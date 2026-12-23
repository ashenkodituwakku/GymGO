/**
 * An exercise's tile that shows you how to do it when tapped: in a browser,
 * in 3D over where you are (HowToSheet); in the phone apps, on the
 * exercise's page. The one you're `on` in a workout is larger and does it in
 * 3D right there (solid/AthleteTile).
 */

import { useState } from 'react';
import { haptic } from '@/lib/haptics';
import { hasExerciseGlyph } from '@/lib/exerciseGlyphs';
import { exerciseById, exerciseName } from '@/lib/workout';
import { ExerciseTile } from './ExerciseGlyph';
import { HowToSheet } from './HowToSheet';
import { Pressable } from './motion';
import { AthleteTile } from './solid/AthleteTile';
import { STANDS } from './solid/Athlete3D';

/** How large the one you're on is. */
const ON = 76;

export function HowToTile({
  exerciseId,
  size,
  on = false,
  done = false,
  moving = false,
  delay,
  reps,
  again = 0,
  plan,
  onPage,
}: {
  exerciseId: string;
  size: number;
  on?: boolean;
  done?: boolean;
  moving?: boolean;
  delay?: number;
  reps: number;
  /** Does its reps again when this changes. */
  again?: number;
  /** What your plan says for it, under its name. */
  plan?: string;
  /** Opens its page. */
  onPage: () => void;
}) {
  const [open, setOpen] = useState(false);
  const exercise = exerciseById(exerciseId);
  const solid = STANDS && !!exercise && hasExerciseGlyph(exerciseId);
  return (
    <>
      <Pressable
        onPress={() => {
          if (!solid) return onPage();
          haptic.select();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`How to do ${exerciseName(exerciseId)}`}
        hitSlop={4}
        style={({ pressed }) => pressed && { opacity: 0.7 }}
      >
        {solid && on && !done ? (
          <AthleteTile exerciseId={exerciseId} primary={exercise.primary} secondary={exercise.secondary} size={ON} reps={reps} again={again} />
        ) : (
          <ExerciseTile key={again} exerciseId={exerciseId} size={size} done={done} moving={moving || on} delay={delay} reps={reps} />
        )}
      </Pressable>
      {open && exercise && <HowToSheet exercise={exercise} plan={plan} onPage={onPage} onClose={() => setOpen(false)} />}
    </>
  );
}
