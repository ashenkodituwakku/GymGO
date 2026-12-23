/**
 * The athlete, its kit and its lights for one exercise, on a canvas: loaded
 * only when a page shows it (Athlete3D.web.tsx).
 */

import { exerciseTempo } from '@/lib/exerciseGlyphs';
import { LIT } from '@/lib/solid/athlete';
import { ATHLETE_BODY } from '@/lib/solid/athleteBody';
import { unpack } from '@/lib/solid/athleteFile';
import { pieceMesh } from '@/lib/solid/kit';
import type { Vec3 } from '@/lib/solid/matrix';
import { linear } from '@/lib/solid/mesh';
import { framing, moveOf } from '@/lib/solid/moves';
import { momentAt } from '@/lib/solid/rep';
import type { Muscle } from '@/lib/workout';
import { AthleteView, type AthletePaint } from './athleteView';
import { SolidView } from './view';

export const PAINT: Record<'light' | 'dark', AthletePaint> = {
  light: { skin: linear('#D6D7E4'), cloth: linear('#33344A'), shoe: linear('#FFFFFF'), sole: linear('#5856D6'), hot: linear('#5B4DFF'), rim: [0.12, 0.12, 0.2] },
  dark: { skin: linear('#8C8DA8'), cloth: linear('#2A2B3A'), shoe: linear('#E8E8F2'), sole: linear('#6C63FF'), hot: linear('#7D74FF'), rim: [0.22, 0.2, 0.5] },
};

let body: ReturnType<typeof unpack> | null = null;
export const bodyOf = () => (body ??= unpack(Uint8Array.from(atob(ATHLETE_BODY), (letter) => letter.charCodeAt(0))));

export function athleteStage(
  canvas: HTMLCanvasElement,
  { exerciseId, primary, secondary, pitch, calm, dark }: { exerciseId: string; primary: readonly Muscle[]; secondary: readonly Muscle[]; pitch: number; calm: () => boolean; dark: boolean },
) {
  const move = moveOf(exerciseId);
  if (!move) throw new Error(`${exerciseId} isn't drawn`);
  const tempo = exerciseTempo(exerciseId);
  const { target, fit, yaw } = framing(move, primary);
  const reach = Math.max(1.15, ...fit.map((p) => Math.hypot(p[0] - target[0], p[1] - target[1], p[2] - target[2]) + 0.25));
  const view = new SolidView(canvas, { target, fit, yaw, pitch, fov: 0.42, pitchMin: -0.02, pitchMax: 1.2 }, { middle: target, reach, ground: 0 }, calm);
  const athlete = new AthleteView(view.context(), bodyOf(), PAINT.light);
  view.guest = athlete;
  let ms = 0;
  let effort = 0.8;

  const show = (now: number, seconds: number) => {
    ms = now;
    const moment = momentAt(tempo, now);
    // The glow swells and settles rather than jumping with each half of the rep.
    effort += (moment.effort - effort) * (Number.isFinite(seconds) ? 1 - Math.exp(-seconds * 7) : 1);
    const { bones, kit } = move.at(moment.t);
    athlete.turn = bones.turn;
    athlete.shift = bones.shift;
    athlete.flex = bones.bends;
    athlete.glow.fill(0);
    for (const muscle of secondary) athlete.glow[LIT.indexOf(muscle) + 1] = 0.12 + 0.24 * effort;
    for (const muscle of primary) athlete.glow[LIT.indexOf(muscle) + 1] = 0.36 + 0.58 * effort;
    athlete.glow[0] = 0;
    view.setParts(kit.map((piece) => ({ key: piece.key, mesh: pieceMesh(piece, dark), offset: [0, 0, 0] as Vec3, own: piece.own })));
  };

  /** In this theme's colours. */
  const paint = (now: boolean) => {
    dark = now;
    athlete.paint = PAINT[dark ? 'dark' : 'light'];
    view.setLook(
      dark
        ? { sky: [0.6, 0.6, 0.72], bounce: [0.3, 0.3, 0.38], shadow: 0.6, key: 1, beside: 0.7 }
        : { sky: [0.6, 0.6, 0.7], bounce: [0.3, 0.3, 0.36], shadow: 0.2, key: 1, beside: 0.7 },
    );
    show(ms, 0);
  };
  paint(dark);
  view.turnTo(yaw, pitch, { yaw: yaw - 0.7, pitch: pitch + 0.1 });

  let round = false;
  return {
    show,
    run: (next: (seconds: number) => boolean) => view.animate(next),
    paint,
    turnRound: () => {
      round = !round;
      // To the same slant on its other side.
      view.face(yaw + (round ? Math.PI : 0), pitch);
    },
    destroy: () => view.destroy(),
  };
}

export type AthleteStage = ReturnType<typeof athleteStage>;
