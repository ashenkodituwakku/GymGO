/**
 * Draws any moment of a workout film (lib/film.ts) on a 2D canvas: GymGO's
 * athlete in 3D doing each exercise, over a dark ground, with the words and
 * numbers laid over it. The same drawing plays as the preview and, at full
 * size, becomes the video, so what's shared is what was shown.
 *
 * What matters keeps clear of the top and bottom of the picture, where the
 * apps it's shared to put their own buttons.
 */

import { exerciseTempo } from '@/lib/exerciseGlyphs';
import { FILM, INTRO, LIFT, OUTRO, linesOf, partAt, type Film, type FilmLift } from '@/lib/film';
import { LIT } from '@/lib/solid/athlete';
import { pieceMesh } from '@/lib/solid/kit';
import { markOutline } from '@/lib/solid/mark';
import type { Vec3 } from '@/lib/solid/matrix';
import { framing, moveOf, type Framing, type Move } from '@/lib/solid/moves';
import { AT_EASE, blend, POSES } from '@/lib/solid/poses';
import { momentAt, repLength } from '@/lib/solid/rep';
import { stand } from '@/lib/solid/skeleton';
import type { Muscle } from '@/lib/workout';
import { bodyOf, PAINT } from './athleteStage';
import { AthleteView, type AthletePaint } from './athleteView';
import { SolidView } from './view';

const { width: W, height: H } = FILM;
/** Brighter than on a page: it has to be read at a glance, on a phone at arm's length. */
const FILMED: AthletePaint = { ...PAINT.dark, skin: [0.47, 0.47, 0.62], cloth: [0.035, 0.034, 0.075], shoe: [0.95, 0.95, 1], hot: [0.36, 0.2, 1], rim: [0.5, 0.42, 1.05] };
/** Where the athlete is: the full width, from here to here. */
const TOP = 330;
const FOOT = 1390;
const LEFT = 84;
const SOFT = 'rgba(255, 255, 255, 0.74)';
const GOLD = '#FFD46B';
const BODY_FIT: Vec3[] = [[-0.5, 1.2, 0], [0.5, 1.2, 0], [0, 1.86, 0], [0, -0.01, 0.1], [0, -0.01, -0.1]];
const MIDDLE: Vec3 = [0, 0.93, 0];

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** Quick, then settling. */
const out = (n: number) => 1 - (1 - clamp(n)) ** 3;
const font = (weight: 'Bold' | 'SemiBold' | 'Medium', size: number) => `${{ Bold: 700, SemiBold: 600, Medium: 500 }[weight]} ${size}px Inter_${{ Bold: 700, SemiBold: 600, Medium: 500 }[weight]}${weight}, Inter, -apple-system, system-ui, sans-serif`;

/** Its letters loaded before a picture is drawn with them. */
export const filmFonts = () => Promise.all((['Bold', 'SemiBold', 'Medium'] as const).map((weight) => document.fonts?.load(font(weight, 40)).catch(() => undefined)));

export function filmStage(film: Film, { scale, gym }: { scale: number; gym: boolean }) {
  const canvas = document.createElement('canvas');
  const view = new SolidView(canvas, { target: MIDDLE, fit: BODY_FIT, yaw: 0, pitch: 0.1, fov: 0.4, pitchMin: -1, pitchMax: 1.4 }, { middle: MIDDLE, reach: 1.25, ground: 0 }, () => false);
  view.fixed = { w: Math.round(W * scale), h: Math.round((FOOT - TOP) * scale) };
  const athlete = new AthleteView(view.context(), bodyOf(), FILMED);
  view.guest = athlete;
  view.setLook({ sky: [0.62, 0.62, 0.76], bounce: [0.32, 0.32, 0.42], shadow: 0.62, key: 1.16, beside: 0.8 });
  const scenes = film.lifts.map((lift): { move: Move; frame: Framing } => {
    const move = moveOf(lift.exerciseId)!;
    return { move, frame: framing(move, lift.primary) };
  });
  const mark = new Path2D();
  markOutline().forEach(({ at: [x, y] }, k) => (k ? mark.lineTo(x, -y) : mark.moveTo(x, -y)));
  mark.closePath();
  let set: string | null = null;
  // Kit taller than the picture (a cable column) fades out at its edges rather than being cut.
  const soft = document.createElement('canvas');
  soft.width = canvas.width = view.fixed.w;
  soft.height = canvas.height = view.fixed.h;
  const edge = soft.getContext('2d')!;
  const fade = edge.createLinearGradient(0, 0, 0, soft.height);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(0.07, '#000');
  fade.addColorStop(0.965, '#000');
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');

  const light = (level: (muscle: Muscle) => number) => LIT.forEach((muscle, at) => (athlete.glow[at + 1] = level(muscle)));

  const body = (key: string, stance: Parameters<typeof stand>[0], glow: number, yaw: number, near: number) => {
    if (set !== key) {
      view.setScene({ target: MIDDLE, fit: BODY_FIT, yaw, pitch: 0.07, fov: 0.36, pitchMin: -1, pitchMax: 1.4 }, { middle: MIDDLE, reach: 1.25, ground: 0 });
      view.setParts([]);
      set = key;
    }
    const { turn, shift, bends } = stand(stance);
    athlete.turn = turn;
    athlete.shift = shift;
    athlete.flex = bends;
    light((muscle) => (film.muscles.get(muscle) ?? 0) * glow);
    view.pose({ yaw, pitch: 0.07, near });
  };

  const lifting = (lift: FilmLift, index: number, at: number) => {
    const { move, frame } = scenes[index]!;
    const along = at / LIFT;
    if (set !== `lift${index}`) {
      const reach = Math.max(1.15, ...frame.fit.map((p) => Math.hypot(p[0] - frame.target[0], p[1] - frame.target[1], p[2] - frame.target[2]) + 0.25));
      view.setScene({ target: frame.target, fit: frame.fit, yaw: frame.yaw, pitch: 0.13, fov: 0.42, pitchMin: -1, pitchMax: 1.4 }, { middle: frame.target, reach, ground: 0 });
      set = `lift${index}`;
    }
    const tempo = exerciseTempo(lift.exerciseId);
    // Whole reps, however long one takes, so none is cut off as the next exercise swings in.
    const reps = Math.max(1, Math.round((LIFT * 1000) / repLength(tempo)));
    const moment = momentAt(tempo, along * repLength(tempo) * reps * 0.999);
    const { bones, kit } = move.at(moment.t);
    athlete.turn = bones.turn;
    athlete.shift = bones.shift;
    athlete.flex = bones.bends;
    light((muscle) => (lift.primary.includes(muscle) ? 0.42 + 0.54 * moment.effort : lift.secondary.includes(muscle) ? 0.14 + 0.26 * moment.effort : 0));
    view.setParts(kit.map((piece) => ({ key: piece.key, mesh: pieceMesh(piece, true), offset: [0, 0, 0] as Vec3, own: piece.own })));
    // It swings in from the last exercise, drifts round, and swings out to the next.
    const arrive = (1 - out(at / 0.42)) * -1.9;
    const leave = clamp((at - (LIFT - 0.2)) / 0.2) ** 3 * 1.3;
    view.pose({ yaw: frame.yaw - 0.16 + 0.32 * along + arrive + leave, pitch: 0.13, near: 1 + 0.12 * (1 - out(at / 0.42)) });
  };

  return {
    /** The film as it is `t` seconds in, filling the canvas (as wide as `W * scale`). */
    draw: (ctx: CanvasRenderingContext2D, t: number) => {
      const part = partAt(film, t);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const ground = ctx.createLinearGradient(0, 0, W * 0.5, H);
      ground.addColorStop(0, '#241A5E');
      ground.addColorStop(0.55, '#110C2C');
      ground.addColorStop(1, '#08060F');
      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, W, H);
      const beat = part.kind === 'lift' ? 0.9 + 0.1 * Math.sin(part.along * Math.PI * 2) : 1;
      const halo = ctx.createRadialGradient(W / 2, 900, 40, W / 2, 900, 720 * beat);
      halo.addColorStop(0, 'rgba(108, 99, 255, 0.42)');
      halo.addColorStop(0.55, 'rgba(91, 77, 255, 0.13)');
      halo.addColorStop(1, 'rgba(91, 77, 255, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      // The athlete.
      if (part.kind === 'intro') body('intro', AT_EASE.stance, out((part.at - 0.35) / 0.9), 0.42 - 1.1 * (1 - out(part.at / 1.3)), 1);
      else if (part.kind === 'outro') body('outro', blend(AT_EASE.stance, POSES.biceps.stance, out((part.at - 0.1) / 0.6)), 1, -0.5 + 0.9 * out(part.at / OUTRO) - 1.6 * (1 - out(part.at / 0.5)), 1);
      else if (part.kind === 'lift') lifting(film.lifts[part.index]!, part.index, part.at);
      view.now();
      edge.globalCompositeOperation = 'copy';
      edge.drawImage(canvas, 0, 0);
      edge.globalCompositeOperation = 'destination-in';
      edge.fillStyle = fade;
      edge.fillRect(0, 0, soft.width, soft.height);
      ctx.drawImage(soft, 0, TOP, W, FOOT - TOP);

      // The logo, all through.
      ctx.save();
      ctx.translate(LEFT + 30, 262);
      ctx.scale(60, 60);
      ctx.fillStyle = '#8F88FF';
      ctx.fill(mark);
      ctx.restore();
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = font('Bold', 44);
      ctx.fillText('GymGO', LEFT + 76, 278);
      if (part.kind === 'lift') {
        ctx.textAlign = 'right';
        ctx.font = font('Medium', 34);
        ctx.fillStyle = SOFT;
        const [title] = linesOf(film.name, 520, (text) => ctx.measureText(text).width, 1);
        ctx.fillText(title ?? '', W - LEFT, 276);
        ctx.textAlign = 'left';
      }

      if (part.kind === 'lift') {
        const lift = film.lifts[part.index]!;
        const come = out((part.at - 0.08) / 0.4);
        const going = clamp((part.at - (LIFT - 0.18)) / 0.18);
        ctx.globalAlpha = come * (1 - going);
        const rise = 34 * (1 - come);
        ctx.font = font('Bold', 74);
        ctx.fillStyle = '#FFFFFF';
        const lines = linesOf(lift.name, W - LEFT * 2, (text) => ctx.measureText(text).width);
        lines.forEach((line, k) => ctx.fillText(line, LEFT, 1466 + rise + k * 84));
        const under = 1466 + (lines.length - 1) * 84 + 66 + rise;
        ctx.font = font('Medium', 42);
        ctx.fillStyle = SOFT;
        const [sets] = linesOf(lift.line, W - LEFT * 2 - (lift.record ? 270 : 0), (text) => ctx.measureText(text).width, 1);
        ctx.fillText(sets ?? '', LEFT, under);
        if (lift.record) {
          const pop = out((part.at - 0.5) / 0.3);
          const at = LEFT + ctx.measureText(sets ?? '').width + 26;
          ctx.globalAlpha *= pop;
          ctx.font = font('SemiBold', 34);
          const wide = ctx.measureText('New record').width + 44;
          ctx.fillStyle = GOLD;
          ctx.beginPath();
          ctx.roundRect(at, under - 43, wide, 58, 29);
          ctx.fill();
          ctx.fillStyle = '#2A1E00';
          ctx.fillText('New record', at + 22, under - 2);
        }
        ctx.globalAlpha = 1;
        // How far through the workout it is.
        const gap = 12;
        const wide = (W - LEFT * 2 - gap * (film.lifts.length - 1)) / film.lifts.length;
        film.lifts.forEach((_, k) => {
          const x = LEFT + k * (wide + gap);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.beginPath();
          ctx.roundRect(x, 1650, wide, 8, 4);
          ctx.fill();
          const done = k < part.index ? 1 : k === part.index ? part.along : 0;
          if (done > 0) {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.roundRect(x, 1650, Math.max(8, wide * done), 8, 4);
            ctx.fill();
          }
        });
        return;
      }

      ctx.textAlign = 'center';
      if (part.kind === 'intro') {
        // There from the first picture, which is the one apps show for the whole video.
        ctx.globalAlpha = 1 - clamp((part.at - (INTRO - 0.18)) / 0.18);
        ctx.font = font('Bold', 96);
        ctx.fillStyle = '#FFFFFF';
        const lines = linesOf(film.name, W - LEFT * 2, (text) => ctx.measureText(text).width);
        lines.forEach((line, k) => ctx.fillText(line, W / 2, 1484 + k * 104));
        ctx.font = font('Medium', 42);
        ctx.fillStyle = SOFT;
        const about = gym && film.gym ? `${film.day} · ${film.gym}` : film.day;
        linesOf(about, W - LEFT * 2, (text) => ctx.measureText(text).width).forEach((line, k) => ctx.fillText(line, W / 2, 1484 + (lines.length - 1) * 104 + 74 + k * 54));
      } else {
        const come = out((part.at - 0.15) / 0.45);
        ctx.globalAlpha = come;
        ctx.font = font('Bold', 84);
        ctx.fillStyle = film.records ? GOLD : '#FFFFFF';
        ctx.fillText(film.records ? `${film.records} new record${film.records === 1 ? '' : 's'}` : 'Workout done', W / 2, 1474 + 34 * (1 - come));
        const stats = [
          { value: film.time, label: 'time' },
          { value: String(film.sets), label: film.sets === 1 ? 'set' : 'sets' },
          ...(film.lifted ? [{ value: film.lifted, label: 'lifted' }] : []),
        ];
        stats.forEach((stat, k) => {
          const mine = out((part.at - 0.35 - k * 0.12) / 0.4);
          const x = W / 2 + (k - (stats.length - 1) / 2) * 318;
          ctx.globalAlpha = mine;
          let size = 58;
          ctx.font = font('Bold', size);
          while (size > 30 && ctx.measureText(stat.value).width > 296) ctx.font = font('Bold', (size -= 2));
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(stat.value, x, 1572 + 24 * (1 - mine));
          ctx.font = font('Medium', 34);
          ctx.fillStyle = SOFT;
          ctx.fillText(stat.label, x, 1618 + 24 * (1 - mine));
        });
        if (film.more > 0) {
          ctx.globalAlpha = out((part.at - 0.9) / 0.4);
          ctx.font = font('Medium', 32);
          ctx.fillStyle = SOFT;
          ctx.fillText(`and ${film.more} more ${film.more === 1 ? 'exercise' : 'exercises'}`, W / 2, 1674);
        }
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    },
    destroy: () => view.destroy(),
  };
}

export type FilmStage = ReturnType<typeof filmStage>;
