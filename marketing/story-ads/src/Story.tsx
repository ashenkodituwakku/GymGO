/**
 * A storytime ad: one voice track, cut into shots. Each shot is a scene: a
 * blocky 3D world with its camera, maybe a 2D layer over it (a phone, a news
 * banner, a stamp), and the sounds that land on its words. Over every shot:
 * word-by-word captions, a name tag on whoever is talking, and the hook at
 * the top for the first seconds.
 *
 * One WebGL canvas for the whole ad; the shot only changes what is in it.
 */

import { useThree } from '@react-three/fiber';
import { ThreeCanvas } from '@remotion/three';
import { AbsoluteFill, Audio, Easing, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useFonts } from './fonts';
import { mouthOpen } from './three/kit';

export const W = 1080;
export const H = 1920;
/** TikTok's own buttons and text sit outside this box. */
export const SAFE = { top: 190, bottom: 1520, left: 90, right: 950 };

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export type V3 = [number, number, number];
export type Word = { w: string; s: number; e: number };
export type Line = { shot: string; who: string; text: string; start: number; end: number; words: Word[] };
export type Timeline = { id: string; fps: number; frames: number; shots: Array<{ id: string; start: number; end: number }>; lines: Line[] };

/** Where a shot's camera is and what it looks at. */
export type Cam = { pos: V3; look: V3; fov?: number; /** How far to back away (default DOLLY). */ dolly?: number };

/** What a scene knows at a frame: where it is in its shot, and when its words fall. */
export type Ctx = {
  /** Frame within the shot. */
  t: number;
  len: number;
  /** Frame within the ad. */
  f: number;
  fps: number;
  /** This shot's lines, their frames counted from the shot's start. */
  lines: Line[];
  /** Frame (in the shot) when line i starts, or its word j. */
  at: (i: number, j?: number) => number;
  /** Frame when line i's last word ends. */
  end: (i: number) => number;
  /** Is `who` mid-word right now (for the mouth). */
  says: (who: string) => boolean;
  /** 0 to 1 from frame `from` over `frames`, eased. */
  ramp: (from: number, frames?: number, curve?: (x: number) => number) => number;
  /** 0 to 1 springing in from frame `from`. */
  pop: (from: number, damping?: number) => number;
};

export type Sound = { at: number; src: string; volume?: number; trim?: number; frames?: number };
export type Pop = { at: number; until?: number; text: string; x: number; y: number; size?: number; rot?: number; color?: string; bg?: string; emoji?: boolean };

export type Scene = {
  /** CSS behind the canvas (the sky, or a wall colour where the room is open). */
  sky?: string | ((c: Ctx) => string);
  cam: (c: Ctx) => Cam;
  World: React.FC<{ c: Ctx }>;
  Overlay?: React.FC<{ c: Ctx }>;
  /** A CSS filter over the 3D (to freeze, blur or darken it). */
  filter?: (c: Ctx) => string | undefined;
  sounds?: (c: Ctx) => Sound[];
  pops?: (c: Ctx) => Pop[];
  /** Captions' centre line (y, in px). */
  captionY?: number | ((c: Ctx) => number);
  /** No punch-in on the cut. */
  still?: boolean;
  /** No captions (the end card says it all itself), or none from some frame on. */
  captions?: false | ((c: Ctx) => boolean);
  /** How hard the camera shakes this frame (0 none, 1 a lot). */
  shake?: (c: Ctx) => number;
  /** How the shot comes in: a whip pan (default for stories with `whips`), a white flash, or a plain cut. */
  enter?: 'whip' | 'flash' | 'cut';
};

export type Cue = { src: string; from: number; to: number; volume: number; fadeIn?: number; fadeOut?: number; trim?: number };

export type StoryProps = {
  timeline: Timeline;
  scenes: Record<string, Scene>;
  /** Who's who, for the name tags (the narrator has none). */
  cast: Record<string, { name: string; color: string }>;
  hook: string[];
  /** Music, by frame. */
  music: (shotStart: (id: string) => number) => Cue[];
  /** Glossy look: a studio environment reflected in everything, at this strength. */
  env?: number;
  /** Cuts whip in (each shot's `enter` can say otherwise). */
  whips?: boolean;
  /** Anything over the whole ad, above the shot's overlay (a broadcast's score bug). */
  Chrome?: React.FC<{ frame: number; shot: string; c: Ctx }>;
};

const audio = (name: string) => staticFile(`audio/${name}`);

export function context(timeline: Timeline, shotIndex: number, frame: number, fps: number): Ctx {
  const shot = timeline.shots[shotIndex]!;
  const lines = timeline.lines
    .filter((line) => line.shot === shot.id)
    .map((line) => ({ ...line, start: line.start - shot.start, end: line.end - shot.start, words: line.words.map((w) => ({ ...w, s: w.s - shot.start, e: w.e - shot.start })) }));
  const t = frame - shot.start;
  return {
    t,
    len: shot.end - shot.start,
    f: frame,
    fps,
    lines,
    at: (i, j) => {
      const line = lines[i];
      if (!line) return 0;
      return Math.round(j === undefined ? line.start : (line.words[Math.min(j, line.words.length - 1)]?.s ?? line.start));
    },
    end: (i) => Math.round(lines[i]?.end ?? 0),
    says: (who) => mouthOpen(t, lines.filter((l) => l.who === who).flatMap((l) => l.words)),
    ramp: (from, frames = 12, curve = ease) => curve(Math.min(1, Math.max(0, (t - from) / frames))),
    pop: (from, damping = 11) => (t < from ? 0 : spring({ frame: t - from, fps, config: { damping, stiffness: 180, mass: 0.6 } })),
  };
}

/**
 * Scenes place cameras as if for a landscape frame; a 9:16 frame is narrow, so
 * every camera backs away from what it looks at by this much (same angle).
 */
const DOLLY = 1.75;

/** Puts the camera where the shot wants it (set during render; the canvas draws after). */
const Rig: React.FC<{ cam: Cam; punch: number; shake: number; frame: number }> = ({ cam, punch, shake, frame }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.toneMappingExposure = 1.0;
  const d = cam.dolly ?? DOLLY;
  // A shake: the look point jitters (smooth noise from the frame, the same every render).
  const n = (k: number) => Math.sin(frame * 1.9 + k) * 0.6 + Math.sin(frame * 3.7 + k * 2.3) * 0.4;
  const jolt: V3 = [n(0) * shake * 0.35, n(5) * shake * 0.35, 0];
  const look: V3 = [cam.look[0] + jolt[0], cam.look[1] + jolt[1], cam.look[2]];
  camera.position.set(...([0, 1, 2].map((i) => cam.look[i]! + (cam.pos[i]! - cam.look[i]!) * d + jolt[i]! * 0.5) as V3));
  camera.fov = (cam.fov ?? 38) * punch;
  camera.near = 0.1;
  camera.far = 400;
  camera.updateProjectionMatrix();
  camera.lookAt(...look);
  return null;
};

const environments = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/** A soft studio reflected in every surface (made once per renderer), so plastic shines and metal reads as metal. */
const Environment: React.FC<{ intensity: number }> = ({ intensity }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  let texture = environments.get(gl);
  if (!texture) {
    const pmrem = new THREE.PMREMGenerator(gl);
    texture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    environments.set(gl, texture);
  }
  scene.environment = texture;
  scene.environmentIntensity = intensity;
  return null;
};

export const Story: React.FC<StoryProps> = ({ timeline, scenes, cast, hook, music, env, whips, Chrome }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ok = useFonts();
  const shotIndex = Math.max(0, timeline.shots.findIndex((shot) => frame >= shot.start && frame < shot.end));
  const shot = timeline.shots[shotIndex]!;
  const scene = scenes[shot.id];
  if (!ok) return null;
  if (!scene) throw new Error(`No scene for shot "${shot.id}"`);
  const c = context(timeline, shotIndex, frame, fps);
  const sky = typeof scene.sky === 'function' ? scene.sky(c) : (scene.sky ?? '#9CC8FF');
  const punch = scene.still ? 1 : mix(0.9, 1, ease(Math.min(1, c.t / 9)));
  const enter = scene.enter ?? (whips && shotIndex > 0 ? 'whip' : 'cut');
  // A whip pan in: the frame slides in from the right, smeared, over its first frames.
  const whip = enter === 'whip' ? 1 - ease(Math.min(1, c.t / 7)) : 0;
  const flash = enter === 'flash' ? interpolate(c.t, [0, 7], [1, 0], clamp) : 0;
  const captionsOn = scene.captions === undefined ? true : scene.captions === false ? false : scene.captions(c);
  const World = scene.World;
  const Overlay = scene.Overlay;
  const shotStart = (id: string) => {
    const found = timeline.shots.find((s) => s.id === id);
    if (!found) throw new Error(`No shot "${id}"`);
    return found.start;
  };
  return (
    <AbsoluteFill style={{ background: sky, overflow: 'hidden' }}>
      <AbsoluteFill style={{ filter: [scene.filter?.(c), whip > 0.02 ? `blur(${(whip * 22).toFixed(1)}px)` : ''].filter(Boolean).join(' ') || undefined, transform: whip > 0 ? `translateX(${whip * 420}px) scaleX(${1 + whip * 0.25})` : undefined }}>
        <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true }} camera={{ fov: 38, position: [0, 5, 20] }}>
          {env ? <Environment intensity={env} /> : null}
          <Rig cam={scene.cam(c)} punch={punch} shake={scene.shake?.(c) ?? 0} frame={frame} />
          <World key={shot.id} c={c} />
        </ThreeCanvas>
      </AbsoluteFill>
      <Vignette />
      {Overlay && <Overlay c={c} />}
      {Chrome && <Chrome frame={frame} shot={shot.id} c={c} />}
      <Pops scene={scene} c={c} />
      {flash > 0 && <AbsoluteFill style={{ background: '#FFFFFF', opacity: flash }} />}
      {captionsOn && <Captions timeline={timeline} frame={frame} cast={cast} y={typeof scene.captionY === 'function' ? scene.captionY(c) : (scene.captionY ?? 1230)} />}
      <Hook lines={hook} frame={frame} until={timeline.shots[0]!.end + 40} />
      <Sounds timeline={timeline} scenes={scenes} fps={fps} />
      <Audio src={audio(`${timeline.id}/voice.wav`)} />
      {music(shotStart).map((cue, i) => (
        <Sequence key={i} from={cue.from} durationInFrames={cue.to - cue.from} layout="none">
          <Audio
            src={audio(cue.src)}
            trimBefore={cue.trim}
            volume={(f) =>
              cue.volume *
              interpolate(f, [0, cue.fadeIn ?? 1, cue.to - cue.from - (cue.fadeOut ?? 1), cue.to - cue.from], [cue.fadeIn ? 0 : 1, 1, 1, cue.fadeOut ? 0 : 1], clamp)
            }
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

/** Every shot's sounds, placed once on the ad's timeline. */
const Sounds: React.FC<{ timeline: Timeline; scenes: Record<string, Scene>; fps: number }> = ({ timeline, scenes, fps }) => (
  <>
    {timeline.shots.flatMap((shot, index) => {
      const scene = scenes[shot.id];
      if (!scene?.sounds) return [];
      const c = context(timeline, index, shot.start, fps);
      return scene.sounds(c).map((sound, i) => (
        <Sequence key={`${shot.id}-${i}`} from={Math.max(0, shot.start + sound.at)} durationInFrames={sound.frames ?? 150} layout="none">
          <Audio src={audio(sound.src)} volume={sound.volume ?? 0.7} trimBefore={sound.trim} />
        </Sequence>
      ));
    })}
  </>
);

const Vignette: React.FC = () => (
  <AbsoluteFill style={{ background: 'radial-gradient(ellipse 85% 70% at 50% 45%, rgba(0,0,0,0) 60%, rgba(10,6,30,0.38) 100%)', pointerEvents: 'none' }} />
);

// --- Captions --------------------------------------------------------------------------------

type Chunk = { words: Word[]; s: number; e: number };

/** A line in chunks of up to three words, broken after punctuation. */
function chunks(line: Line): Chunk[] {
  const out: Chunk[] = [];
  let current: Word[] = [];
  const flush = () => {
    if (current.length) out.push({ words: current, s: current[0]!.s, e: current[current.length - 1]!.e });
    current = [];
  };
  line.words.forEach((word, i) => {
    current.push(word);
    const next = line.words[i + 1];
    const long = current.map((w) => w.w).join(' ').length;
    if (/[.,!?…:;]$/.test(word.w) || current.length >= 3 || long > 15 || (next && long + next.w.length > 17)) flush();
  });
  flush();
  return out;
}

const Captions: React.FC<{ timeline: Timeline; frame: number; cast: StoryProps['cast']; y: number }> = ({ timeline, frame, cast, y }) => {
  const { fps } = useVideoConfig();
  // The line being said, or the one just said (held until the next starts, up to 10 frames).
  const index = timeline.lines.findIndex((line, i) => {
    const next = timeline.lines[i + 1];
    return frame >= line.start - 1 && frame < Math.min(next ? next.start - 1 : Infinity, line.end + 10);
  });
  if (index < 0) return null;
  const line = timeline.lines[index]!;
  const all = chunks(line);
  const chunk = [...all].reverse().find((ch) => frame >= ch.s - 1) ?? all[0]!;
  const into = frame - (chunk.s - 1);
  const grow = spring({ frame: into, fps, config: { damping: 12, stiffness: 260, mass: 0.5 } });
  const who = cast[line.who];
  const highlight = who?.color ?? '#FFE14D';
  const text = chunk.words.map((w) => w.w.replace(/^["“]|["”]$/g, ''));
  const size = Math.min(104, Math.floor(820 / Math.max(5, ...text.map((w) => w.length * 0.62)) / 1.0));
  const lineAge = frame - line.start;
  return (
    <div style={{ position: 'absolute', left: SAFE.left - 40, right: W - SAFE.right - 40, top: y, transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      {who && (
        <div
          style={{
            fontFamily: 'Inter',
            fontWeight: 900,
            fontSize: 34,
            letterSpacing: 2,
            color: '#16112E',
            background: who.color,
            padding: '8px 20px',
            borderRadius: 14,
            transform: `scale(${spring({ frame: lineAge, fps, config: { damping: 14, stiffness: 220 } })}) rotate(-3deg)`,
            boxShadow: '0 6px 0 rgba(0,0,0,0.35)',
          }}
        >
          {who.name}
        </div>
      )}
      <div
        style={{
          fontFamily: 'Inter',
          fontWeight: 900,
          fontSize: Math.min(size, 104),
          lineHeight: 1.08,
          textAlign: 'center',
          textTransform: 'uppercase',
          color: '#FFFFFF',
          WebkitTextStroke: '14px #0E0B1F',
          paintOrder: 'stroke fill',
          textShadow: '0 8px 0 rgba(14,11,31,0.55)',
          transform: `scale(${mix(0.72, 1, grow)})`,
          maxWidth: 940,
          letterSpacing: -1,
        }}
      >
        {chunk.words.map((word, i) => {
          const live = frame >= word.s - 1 && (frame < word.e + 2 || i === chunk.words.length - 1);
          return (
            <span key={i} style={{ color: live && frame >= word.s - 1 ? highlight : '#FFFFFF', display: 'inline-block', margin: '0 0.12em', transform: live ? 'scale(1.06)' : undefined }}>
              {text[i]}
            </span>
          );
        })}
      </div>
    </div>
  );
};

// --- Hook, pops ------------------------------------------------------------------------------

const Hook: React.FC<{ lines: string[]; frame: number; until: number }> = ({ lines, frame, until }) => {
  const { fps } = useVideoConfig();
  if (frame > until + 10) return null;
  const inn = spring({ frame, fps, config: { damping: 13, stiffness: 160 } });
  const out = interpolate(frame, [until, until + 10], [1, 0], clamp);
  return (
    <div style={{ position: 'absolute', top: 250, left: SAFE.left, right: W - SAFE.right, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, opacity: out, transform: `translateY(${(1 - inn) * -60}px) scale(${mix(0.8, 1, inn)})` }}>
      {lines.map((line, i) => (
        <div
          key={i}
          style={{
            fontFamily: 'Inter',
            fontWeight: 900,
            fontSize: 66,
            lineHeight: 1.1,
            color: '#16112E',
            background: '#FFFFFF',
            padding: '10px 24px',
            borderRadius: 18,
            textAlign: 'center',
            boxShadow: '0 8px 0 rgba(22,17,46,0.35)',
            transform: `rotate(${i % 2 ? 1.5 : -1.5}deg)`,
          }}
        >
          {line}
        </div>
      ))}
    </div>
  );
};

const Pops: React.FC<{ scene: Scene; c: Ctx }> = ({ scene, c }) => {
  if (!scene.pops) return null;
  return (
    <>
      {scene.pops(c).map((pop, i) => {
        if (c.t < pop.at || (pop.until !== undefined && c.t >= pop.until)) return null;
        const s = c.pop(pop.at, 9);
        const wobble = Math.sin((c.t - pop.at) * 0.25) * 3;
        const size = pop.size ?? 150;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: pop.x,
              top: pop.y,
              transform: `translate(-50%, -50%) scale(${s}) rotate(${(pop.rot ?? 0) + wobble * (pop.emoji === false ? 0.3 : 1)}deg)`,
              fontFamily: pop.emoji === false ? 'Inter' : '"Noto Color Emoji", Inter',
              fontWeight: 900,
              fontSize: size,
              lineHeight: 1,
              color: pop.color ?? '#FFFFFF',
              background: pop.bg,
              padding: pop.bg ? '14px 26px' : undefined,
              borderRadius: pop.bg ? 20 : undefined,
              whiteSpace: 'pre',
              textAlign: 'center',
              WebkitTextStroke: pop.bg || pop.emoji !== false ? undefined : '10px #0E0B1F',
              paintOrder: 'stroke fill',
              filter: 'drop-shadow(0 10px 0 rgba(14,11,31,0.4))',
            }}
          >
            {pop.text}
          </div>
        );
      })}
    </>
  );
};
