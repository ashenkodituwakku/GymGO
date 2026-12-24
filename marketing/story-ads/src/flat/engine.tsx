/**
 * A flat explainer reel: one narrator, one idea per shot, drawn on paper.
 * Shots push across into each other (no hard cuts), Kip hops from where the
 * last one left it to where the next one wants it, the words build up at the
 * top as they are said, and a row of pills shows which step we're on.
 */

import { AbsoluteFill, Audio, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { useFonts } from '../fonts';
import { context, Ctx, inOut, Line, mix, Sound, Timeline, Word } from '../Story';
import { Face, GREY, INDIGO, INK, Kip, NIGHT, PAPER } from './art';

export type Spot = { x: number; y: number; s?: number; face?: Face; tilt?: number };

export type FlatScene = {
  dark?: boolean;
  /** Which numbered step this is (0 to 2), shown in the pills. */
  step?: number;
  /** Where Kip stands (feet), and how it looks. None: off screen. */
  kip?: (c: Ctx) => Spot | null;
  Art: React.FC<{ c: Ctx }>;
  sounds?: (c: Ctx) => Sound[];
};

export type FlatProps = {
  timeline: Timeline;
  scenes: Record<string, FlatScene>;
  steps: [string, string, string];
  /** Words (lower case, letters only) shown in the accent colour. */
  keywords: string[];
};

const PUSH = 12;

export const Flat: React.FC<FlatProps> = ({ timeline, scenes, steps, keywords }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ok = useFonts();
  if (!ok) return null;
  const index = Math.max(0, timeline.shots.findIndex((shot) => frame >= shot.start && frame < shot.end));
  const shot = timeline.shots[index]!;
  const scene = scenes[shot.id];
  if (!scene) throw new Error(`No scene for shot "${shot.id}"`);
  const c = context(timeline, index, frame, fps);
  const prevShot = index > 0 ? timeline.shots[index - 1]! : null;
  const prev = prevShot ? scenes[prevShot.id]! : null;
  const pc = prevShot ? context(timeline, index - 1, frame, fps) : null;
  const push = prev && c.t < PUSH ? inOut(c.t / PUSH) : 1;
  const bg = (dark?: boolean) => (dark ? NIGHT : PAPER);

  // Kip hops from its old spot to its new one over the push.
  const want = scene.kip?.(c) ?? null;
  const was = prev && pc ? (prev.kip?.(pc) ?? null) : null;
  let kip = want;
  let squash = 0;
  if (c.t < PUSH + 2 && prev) {
    const from = was ?? (want ? { ...want, x: -200 } : null);
    const to = want ?? (was ? { ...was, x: -200 } : null);
    if (from && to) {
      const k = Math.min(1, c.t / PUSH);
      const e = inOut(k);
      kip = { x: mix(from.x, to.x, e), y: mix(from.y, to.y, e) - Math.sin(k * Math.PI) * 230, s: mix(from.s ?? 1, to.s ?? 1, e), face: k < 1 ? 'wow' : to.face, tilt: Math.sin(k * Math.PI) * (to.x > from.x ? 14 : -14) };
      squash = k >= 1 ? 0.8 - (c.t - PUSH) * 0.4 : 0;
    }
  }
  const idle = Math.sin(frame / 6) * 0.12;

  const layer = (s: FlatScene, ctx: Ctx, x: number, key: string) => (
    <AbsoluteFill key={key} style={{ transform: `translateX(${x}px)`, background: bg(s.dark) }}>
      <Paper dark={s.dark} />
      <s.Art c={ctx} />
    </AbsoluteFill>
  );

  return (
    <AbsoluteFill style={{ background: bg(scene.dark), overflow: 'hidden' }}>
      {push < 1 && prev && pc && layer(prev, pc, -1080 * push, prevShot!.id)}
      {layer(scene, c, 1080 * (1 - push), shot.id)}
      {kip && (
        <svg width={1080} height={1920} style={{ position: 'absolute', overflow: 'visible' }}>
          <Kip x={kip.x} y={kip.y} s={kip.s ?? 1} face={kip.face} tilt={kip.tilt} squash={squash + idle * 0.3} t={frame} dark={scene.dark} />
        </svg>
      )}
      {scene.step !== undefined && <Pills steps={steps} on={scene.step} c={c} dark={scene.dark} />}
      <Captions timeline={timeline} frame={frame} keywords={keywords} dark={push < 0.5 ? prev?.dark : scene.dark} />
      <Sounds timeline={timeline} scenes={scenes} fps={fps} />
      <Audio src={staticFile(`audio/${timeline.id}/voice.wav`)} />
      <Audio src={staticFile('audio/flat.wav')} volume={0.13} />
    </AbsoluteFill>
  );
};

/** Faint graph paper. */
const Paper: React.FC<{ dark?: boolean }> = ({ dark }) => {
  const line = dark ? 'rgba(255,255,255,0.05)' : 'rgba(21,19,28,0.045)';
  return <AbsoluteFill style={{ backgroundImage: `linear-gradient(${line} 2px, transparent 2px), linear-gradient(90deg, ${line} 2px, transparent 2px)`, backgroundSize: '72px 72px' }} />;
};

const Sounds: React.FC<{ timeline: Timeline; scenes: Record<string, FlatScene>; fps: number }> = ({ timeline, scenes, fps }) => (
  <>
    {timeline.shots.flatMap((shot, index) => {
      const own: Sound[] = scenes[shot.id]?.sounds?.(context(timeline, index, shot.start, fps)) ?? [];
      const all = index > 0 ? [{ at: 0, src: 'whoosh.wav', volume: 0.22 }, ...own] : own;
      return all.map((sound, i) => (
        <Sequence key={`${shot.id}-${i}`} from={Math.max(0, shot.start + sound.at)} durationInFrames={sound.frames ?? 120} layout="none">
          <Audio src={staticFile(`audio/${sound.src}`)} volume={sound.volume ?? 0.5} />
        </Sequence>
      ));
    })}
  </>
);

const Pills: React.FC<{ steps: string[]; on: number; c: Ctx; dark?: boolean }> = ({ steps, on, c, dark }) => (
  <div style={{ position: 'absolute', top: 205, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 14, fontFamily: 'Inter', fontWeight: 800, fontSize: 30, letterSpacing: 2 }}>
    {steps.map((name, i) => (
      <div
        key={name}
        style={{
          padding: '10px 22px',
          borderRadius: 999,
          background: i === on ? (dark ? '#fff' : INK) : 'transparent',
          color: i === on ? (dark ? INK : '#fff') : '#9A98A8',
          border: `3px solid ${i === on ? 'transparent' : GREY}`,
          transform: i === on ? `scale(${mix(0.6, 1, c.pop(2))})` : undefined,
        }}
      >
        {`0${i + 1}`}
        {i === on ? ` · ${name}` : ''}
      </div>
    ))}
  </div>
);

/** A line in phrases of a few words, broken after punctuation. */
function phrases(line: Line): Word[][] {
  const out: Word[][] = [];
  let now: Word[] = [];
  line.words.forEach((word, i) => {
    now.push(word);
    const long = now.map((w) => w.w).join(' ').length;
    const left = line.words.length - i - 1;
    if (/[.,!?:]$/.test(word.w) || (long > 22 && left > 1) || long > 30) {
      out.push(now);
      now = [];
    }
  });
  if (now.length) out.push(now);
  return out;
}

const Captions: React.FC<{ timeline: Timeline; frame: number; keywords: string[]; dark?: boolean }> = ({ timeline, frame, keywords, dark }) => {
  const { fps } = useVideoConfig();
  const line = [...timeline.lines].reverse().find((l) => frame >= l.start - 2);
  if (!line) return null;
  const all = phrases(line);
  const phrase = [...all].reverse().find((p) => frame >= p[0]!.s - 2) ?? all[0]!;
  return (
    <div style={{ position: 'absolute', top: 300, left: 110, right: 110, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'flex-start', columnGap: 20, fontFamily: 'Inter', fontSize: 74, lineHeight: 1.16, letterSpacing: -1.5 }}>
      {phrase.map((word, i) => {
        const said = frame >= word.s - 2;
        const current = said && frame < (phrase[i + 1]?.s ?? Infinity) - 2;
        const key = keywords.includes(word.w.toLowerCase().replace(/[^a-z0-9']/g, ''));
        const p = spring({ frame: frame - (word.s - 2), fps, config: { damping: 14, stiffness: 240, mass: 0.5 } });
        const color = key ? (dark ? '#9C9AFF' : INDIGO) : current ? (dark ? '#fff' : INK) : dark ? '#8D8B9C' : '#77748A';
        return (
          <span key={i} style={{ fontWeight: current || key ? 900 : 600, color, opacity: said ? 1 : 0, transform: `translateY(${(1 - p) * 26}px)`, display: 'inline-block' }}>
            {word.w}
          </span>
        );
      })}
    </div>
  );
};
