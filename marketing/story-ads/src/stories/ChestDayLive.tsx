/**
 * "Chest Day LIVE": one man's bench press called like a cup final, with a
 * video referee and a stats team that wrote it on a napkin, until GymGO
 * says what he did last time. Each scene is a shot in stories/ChestDayLive.json,
 * in order. Everyone in it is made up; the stadium too.
 */

import timeline from '../timelines/ChestDayLive.json';
import { ArenaLights, Gantry, InterviewBoard, Mic, Stadium, Stage, Tunnel, VarRoom } from '../three/arena';
import { Confetti, Fireworks, Flame, Halo } from '../three/fx';
import { Character, Expr, gesture, idle, Look, Pose, shock, walk } from '../three/kit';
import { Phone3D, Steam } from '../three/world';
import { Cam, Ctx, inOut, mix, mix3, Scene, StoryProps, Timeline, V3 } from '../Story';
import { EndCard, Logo, Phone, Stamp } from '../overlays';
import { ConfettiBurst, GroupChat, impact, jolt, LowerThird, Napkin, Protractor, ReplayFrame, ScoreBug, SpeedLines } from '../fx2d';
import { BenchRig } from './shared';

const MAX: Look = { skin: '#F1C27D', shirt: '#FFFFFF', coat: '#2A2450', tie: '#FFD23F', pants: '#2A2450', hair: 'spiky', hairColor: '#E3B04B', headset: '#FFD23F', headScale: 1.22, blush: true };
const NIGEL: Look = { skin: '#F7D7C4', shirt: '#FFFFFF', coat: '#6B2A3A', tie: '#16112E', pants: '#3B3355', hair: 'slick', hairColor: '#C9C9D2', glasses: true, moustache: '#C9C9D2', headset: '#7FD1FF', headScale: 1.22, blush: true };
const REF: Look = { skin: '#E0AC69', shirt: '#16112E', pants: '#16112E', hair: 'short', hairColor: '#2B1B12', headset: '#FF3B5C', headScale: 1.22, shortSleeves: true, blush: true };
const TESS: Look = { skin: '#8D5524', shirt: '#FFFFFF', coat: '#FF3B5C', pants: '#16112E', hair: 'ponytail', hairColor: '#1B120C', headScale: 1.22, blush: true };
const BRAD: Look = { skin: '#F2C38B', shirt: '#5856D6', pants: '#23232E', shoes: '#F4F4F8', hair: 'headband', hairColor: '#3B2618', hatColor: '#FF3B5C', shortSleeves: true, bulk: 1.5, legWidth: 0.3, armWidth: 1.1, headScale: 1.15, blush: true };

const NIGHT = 'linear-gradient(180deg, #070720 0%, #17124A 55%, #3B1E6E 100%)';
const ENV = 0.55;
const BLUR = 'blur(16px) brightness(0.55) saturate(1.2)';

/** The commentary desk, in the stadium. */
const BOOTH: V3 = [0, 10, 24];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cam = (pos: V3, look: V3, fov = 40, dolly?: number): Cam => ({ pos, look, fov, dolly });
/** A camera in the booth's own space. */
const boothCam = (pos: V3, look: V3, fov = 40, dolly?: number) => cam(add(BOOTH, pos), add(BOOTH, look), fov, dolly);
const MAX_AT: V3 = [-1.9, 0, 0.6];
const NIGEL_AT: V3 = [1.9, 0, 0.6];

/** Talking at a desk: hands moving over it. */
const desk = (t: number, seed = 0, loud = false): Pose => {
  const s = Math.sin(t * (loud ? 0.4 : 0.2) + seed);
  return loud ? { armL: [-1.6 - 0.9 * Math.max(0, s), 0.5], armR: [-1.6 - 0.9 * Math.max(0, -s), 0.5], reachL: 0.8, reachR: 0.8 } : { armL: [-1.2 - 0.2 * s, 0.2], armR: [-1.1 + 0.2 * s, 0.2], reachL: 0.75, reachR: 0.75 };
};

const Booth: React.FC<{ c: Ctx; max?: { expr?: Expr; pose?: Pose; head?: [number, number] }; nigel?: { expr?: Expr; pose?: Pose; head?: [number, number] }; hype?: number; screen?: string }> = ({ c, max = {}, nigel = {}, hype = 0.4, screen }) => (
  <>
    <ArenaLights />
    <Stadium t={c.t} hype={hype} screen={screen}>
      <Stage t={c.t}>
        <BenchRig look={BRAD} barRacked reach={1} expr="smile" />
      </Stage>
      <Gantry position={BOOTH}>
        <Character look={MAX} position={MAX_AT} pose={{ ...(max.pose ?? (c.says('max') ? desk(c.t, 0, true) : desk(c.t, 0))), head: max.head }} expr={max.expr ?? (c.says('max') ? 'hype' : 'grin')} open={c.says('max')} />
        <Character look={NIGEL} position={NIGEL_AT} pose={{ ...(nigel.pose ?? desk(c.t, 2)), head: nigel.head }} expr={nigel.expr ?? 'neutral'} open={c.says('nigel')} />
        <group position={[-1.2, 3.1, 2.0]} rotation={[0.35, 0, 0]} scale={0.62}>
          <Mic />
        </group>
        <group position={[2.6, 3.1, 2.0]} rotation={[0.35, 0, 0]} scale={0.62}>
          <Mic flag="#FF3B5C" />
        </group>
        <pointLight position={[0, 7, 8]} intensity={260} color="#FFF1E0" distance={24} decay={1.6} />
        <Halo position={[-6, 6.5, -2]} size={5} color="#FF3FD2" opacity={0.5} />
        <Halo position={[6, 6.5, -2]} size={5} color="#38D9FF" opacity={0.5} />
      </Gantry>
    </Stadium>
  </>
);

/** Brad pressing on the stage: `reach` is the bar's height (0.55 chest, 1 locked out), `rack` 1 is on the hooks. */
const Pressing: React.FC<{ c: Ctx; reach: number; rack?: number; expr: Expr; hype: number; boo?: number; screen?: string; children?: React.ReactNode }> = ({ c, reach, rack = 0, expr, hype, boo = 0, screen, children }) => (
  <>
    <ArenaLights />
    <Stadium t={c.t} hype={hype} boo={boo} screen={screen}>
      <Stage t={c.t}>
        <BenchRig look={BRAD} reach={reach} rack={rack} barRacked={rack >= 1} expr={expr} />
        <Halo position={[0, 3.2, -1]} size={9} color="#FFF4DD" opacity={0.25} />
      </Stage>
      {children}
    </Stadium>
  </>
);

const FLAMES: V3[] = [
  [-6.4, 0, 3.4],
  [6.4, 0, 3.4],
  [-6.4, 0, -3.4],
  [6.4, 0, -3.4],
];
const flames = (c: Ctx, ats: number[], height = 7) => ats.flatMap((at, i) => FLAMES.map((p, j) => <Flame key={`${i}-${j}`} t={c.t} at={at + j * 2} frames={20} position={p} height={height} />));
const bursts = (ats: number[]): Array<[number, number, number, number, string]> =>
  ats.map((at, i) => [(i % 2 ? 1 : -1) * (14 + (i * 7) % 18), 34 + (i * 11) % 14, -40 - (i * 5) % 12, at, ['#FFD23F', '#FF3B5C', '#38D9FF', '#D9FF43', '#FF8A3D'][i % 5]!]);

const scenes: Record<string, Scene> = {
  open: {
    sky: NIGHT,
    cam: (c) => {
      if (c.t >= c.at(1) - 3 && c.t < c.at(2) - 2) return boothCam(mix3([1.4, 5.3, 6.2], [1.5, 5.2, 5.4], c.ramp(c.at(1) - 3, 30)), [1.9, 4.6, 0.6], 40, 1.75);
      if (c.t >= c.at(2) - 2) {
        const k = c.ramp(c.at(2) - 2, c.len - c.at(2), (v) => v);
        return cam(mix3([0, 3.5, 16], [0, 9, 14], k), [0, mix(14, 20, k), -40], 50, 1);
      }
      const k = c.ramp(0, c.at(1), inOut);
      return cam(mix3([-34, 44, 46], [12, 16, 30], k), mix3([0, 8, -10], [0, 3, 0], k), 46, 1);
    },
    World: ({ c }) => {
      if (c.t >= c.at(1) - 3 && c.t < c.at(2) - 2) return <Booth c={c} hype={0.15} nigel={{ expr: 'neutral' }} max={{ expr: 'hype', pose: desk(c.t, 0, true) }} />;
      const late = c.t >= c.at(2) - 2;
      return (
        <>
          <ArenaLights />
          <Stadium t={c.t} hype={late ? 1 : 0.75} screen={late ? 'INTERNATIONAL\nCHEST DAY' : 'CHEST DAY\nLIVE'}>
            <Stage t={c.t}>
              <BenchRig look={BRAD} barRacked reach={1} expr="smile" />
            </Stage>
            {late ? flames(c, [c.at(2, 0), c.at(2, 1), c.at(2, 2)], 9) : flames(c, [8], 8)}
            <Fireworks t={c.t} bursts={late ? bursts([c.at(2, 0), c.at(2, 0) + 4, c.at(2, 1), c.at(2, 1) + 5, c.at(2, 2), c.at(2, 2) + 3]) : bursts([2, 14, 26, 44, 60])} size={9} />
            {late && <Confetti t={c.t} from={c.at(2, 2)} origin={[0, 1, 2]} spread={30} count={320} />}
            <Steam t={c.t} count={10} spread={16} position={[0, 0, 0]} />
          </Stadium>
        </>
      );
    },
    shake: (c) => jolt(c, [c.at(2, 0), c.at(2, 1), c.at(2, 2)], 1.2),
    filter: (c) => impact(c, [c.at(2, 2)]),
    sounds: (c) => [
      { at: 0, src: 'crowd.wav', volume: 0.35 },
      { at: 3, src: 'firework.wav', volume: 0.35 },
      { at: 26, src: 'firework.wav', volume: 0.3 },
      { at: c.at(1) - 3, src: 'whoosh.wav', volume: 0.35 },
      { at: c.at(2) - 2, src: 'whoosh.wav', volume: 0.4 },
      { at: c.at(2, 0), src: 'boom.wav', volume: 0.45 },
      { at: c.at(2, 1), src: 'boom.wav', volume: 0.45 },
      { at: c.at(2, 2), src: 'airhorn.wav', volume: 0.06 },
      { at: c.at(2, 2), src: 'crowd.wav', volume: 0.4 },
      { at: c.at(2, 2), src: 'firework.wav', volume: 0.35 },
    ],
    pops: (c) => [{ at: c.at(1, 2), until: c.at(2) - 2, text: '🗓️', x: 830, y: 520, size: 140 }],
  },
  walkout: {
    sky: NIGHT,
    cam: (c) => {
      const z = mix(-23, -13, c.ramp(0, 200, (v) => v));
      if (c.t >= c.at(1) && c.t < c.at(1, 4) - 2) return cam([2.4, 1.6, z + 12], [0, 3.4, z], mix(50, 40, c.ramp(c.at(1), 10)), 1);
      if (c.t >= c.at(1, 4) - 2) return cam([3.5, 4.2, z + 11], [0, 3.6, z], 40, 1.25);
      return cam([2.4, 3.4, z + 8], [0, 4.2, z], 42, 1.3);
    },
    World: ({ c }) => {
      const z = mix(-23, -13, c.ramp(0, 200, (v) => v));
      const walking = c.t < 200;
      return (
        <>
          <ArenaLights target={[0, 2, -18]} spot={[6, 26, -4]} />
          <Stadium t={c.t} hype={0.85}>
            <Stage t={c.t} />
            <Tunnel />
            <Steam t={c.t + 40} count={16} spread={10} position={[0, 0, -22]} />
            <Flame t={c.t} at={4} frames={30} position={[-5.6, 0, -21.5]} height={7} />
            <Flame t={c.t} at={8} frames={30} position={[5.6, 0, -21.5]} height={7} />
            <Character
              look={BRAD}
              pose={walking ? { ...walk(c.t, 0.8), armL: [Math.sin(c.t * 0.26) * 0.4, 0.55], armR: [-Math.sin(c.t * 0.26) * 0.4, 0.55] } : { armL: [0, 2.3], armR: [0, 2.3], reachL: 0.8, reachR: 0.8 }}
              expr={c.t >= c.at(1) ? 'smug' : 'hype'}
              position={[0, 0, z]}
            />
          </Stadium>
        </>
      );
    },
    shake: (c) => jolt(c, [c.at(1)], 0.5),
    sounds: (c) => [
      { at: 2, src: 'boom.wav', volume: 0.4 },
      { at: 4, src: 'crowd.wav', volume: 0.32 },
      { at: c.at(0, 3), src: 'crowd.wav', volume: 0.25 },
      { at: c.at(1), src: 'scratch.wav', volume: 0.35 },
      { at: c.at(1) + 2, src: 'whoosh.wav', volume: 0.35 },
      { at: c.at(1, 4), src: 'pop.wav', volume: 0.4 },
      { at: c.at(1, 9), src: 'pop.wav', volume: 0.4 },
    ],
    Overlay: ({ c }) => (
      <>
        <LowerThird c={c} at={c.at(0, 3)} until={c.at(1)} title={`BRAD "THE TORSO"`} sub="200 chest days in a row · 0 leg days" />
        <SpeedLines c={c} from={c.at(1)} until={c.at(1, 4) - 2} opacity={0.5} />
      </>
    ),
    pops: (c) => [
      { at: c.at(1, 4), text: '🥤', x: 820, y: 600, size: 150 },
      { at: c.at(1, 9), text: '🥢', x: 300, y: 1000, size: 140, rot: -20 },
      { at: c.at(1, 9) + 4, text: '🥢', x: 780, y: 1000, size: 140, rot: 20 },
    ],
  },
  lift: {
    sky: NIGHT,
    cam: (c) => {
      if (c.t >= c.at(2) - 2) {
        const k = c.ramp(c.at(2) - 2, 60);
        return cam(mix3([0, 3.6, 9], [5, 4.2, 10], k), [0, 4.4, -1], 50, mix(1.6, 2.1, k));
      }
      if (c.t >= c.at(1) - 4) return cam(mix3([3.2, 9.6, 5.6], [2.6, 8.8, 4.6], c.ramp(c.at(1) - 4, 50)), [0, 4.3, -0.6], 36, 1.15);
      return cam(mix3([6.5, 7.5, 7], [5, 6.6, 5.5], c.ramp(0, c.at(1), inOut)), [0, 3.8, -1], 40, 1.6);
    },
    World: ({ c }) => {
      const unrack = 1 - c.ramp(4, 24, inOut);
      const down = mix(1, 0.66, c.ramp(c.at(0, 2), c.at(0, 5) - c.at(0, 2) + 6, (v) => v));
      const touch = mix(0.66, 0.55, c.ramp(c.at(1, 1), 18, inOut));
      const up = c.t >= c.at(2, 0) ? mix(0.55, 1, Math.min(1, c.pop(c.at(2, 0), 9))) : null;
      const reach = up ?? (c.t >= c.at(1) ? touch : down);
      const hype = c.t >= c.at(2, 0) ? 1 : c.t >= c.at(1) - 6 ? 0 : 0.15;
      const expr: Expr = c.t >= c.at(2, 1) ? 'hype' : c.t >= c.at(2) - 6 ? 'scream' : c.t >= c.at(0, 3) ? 'determined' : 'smile';
      return (
        <Pressing c={c} reach={reach} rack={unrack} expr={expr} hype={hype}>
          {flames(c, [c.at(2, 0), c.at(2, 3), c.at(2, 5)], 9)}
          <Fireworks t={c.t} bursts={bursts([c.at(2, 0), c.at(2, 0) + 6, c.at(2, 3), c.at(2, 4), c.at(2, 5), c.at(2, 5) + 5])} size={9} />
          <Confetti t={c.t} from={c.at(2, 0)} origin={[0, 1, 0]} spread={26} count={320} />
        </Pressing>
      );
    },
    shake: (c) => jolt(c, [c.at(2, 0), c.at(2, 3), c.at(2, 4), c.at(2, 5)], 1.1),
    filter: (c) => impact(c, [c.at(2, 1)]),
    sounds: (c) => [
      { at: 4, src: 'clunk.wav', volume: 0.4 },
      { at: c.at(0, 3), src: 'ooh.wav', volume: 0.3 },
      { at: c.at(1) - 4, src: 'tick.wav', volume: 0.25, frames: 50 },
      { at: c.at(2, 0) - 1, src: 'boom.wav', volume: 0.5 },
      { at: c.at(2, 0), src: 'crowd.wav', volume: 0.45 },
      { at: c.at(2, 1), src: 'airhorn.wav', volume: 0.06 },
      { at: c.at(2, 3), src: 'firework.wav', volume: 0.35 },
      { at: c.at(2, 5), src: 'crowd.wav', volume: 0.35 },
    ],
    Overlay: ({ c }) => <SpeedLines c={c} from={c.at(2, 0)} until={c.at(2, 0) + 34} />,
  },
  var: {
    sky: (c) => (c.t >= c.at(1) - 2 && c.t < c.at(2) - 4 ? '#0B0A1C' : NIGHT),
    cam: (c) => {
      if (c.t >= c.at(3) - 4) {
        const k = c.ramp(c.at(3) - 4, 70, inOut);
        return cam(mix3([0, 6, 6], [0, 30, 14], k), [0, 2.5, 0.5], 44, 1);
      }
      if (c.t >= c.at(2) - 4) return cam(mix3([4.2, 11.8, 3.6], [3.6, 10.8, 2.8], c.ramp(c.at(2) - 4, 120)), [0, 4.2, -0.6], 34, 1.05);
      if (c.t >= c.at(1) - 2) return cam(mix3([0, 5.8, 7], [0, 5.6, 5], c.ramp(c.at(1) - 2, 60)), [0, 4.9, -4.3], 38, 1.75);
      return cam([0, 4, 12], [0, 26, -44], 46, 1);
    },
    World: ({ c }) => {
      if (c.t >= c.at(3) - 4)
        return (
          <>
            <ArenaLights />
            <Stadium t={c.t} hype={0} boo={1} screen={'NO REP'}>
              <Stage t={c.t} rim="#FF3B5C">
                <BenchRig look={BRAD} barRacked nobody />
                <Character look={BRAD} pose={shock} expr="scream" position={[2.6, 0, 1.6]} rotation={[0, -0.3, 0]} />
              </Stage>
            </Stadium>
          </>
        );
      if (c.t >= c.at(2) - 4) {
        // The replay, slowed: down, onto the chest, and off it like a trampoline.
        const loop = (c.t - (c.at(2) - 4)) % 70;
        const reach = loop < 30 ? mix(0.85, 0.55, loop / 30) : mix(0.55, 0.92, Math.min(1, ((loop - 30) / 10) ** 0.5)) - Math.sin(((loop - 30) / 40) * Math.PI * 3) * 0.06 * Math.max(0, 1 - (loop - 30) / 40);
        return <Pressing c={{ ...c, t: c.t * 0.25 }} reach={reach} expr={loop > 30 && loop < 44 ? 'scream' : 'determined'} hype={0.1} />;
      }
      if (c.t >= c.at(1) - 2)
        return (
          <VarRoom t={c.t}>
            <Character look={REF} pose={c.says('ref') ? desk(c.t, 1) : { armL: [-1.3, 0.2], armR: [-2.2, -0.4], reachL: 0.75, reachR: 0.6 }} expr="determined" open={c.says('ref')} position={[0, 0, -4.3]} />
          </VarRoom>
        );
      return (
        <>
          <ArenaLights />
          <Stadium t={c.t} hype={0.1} screen={'VAR\nCHECK'}>
            <Stage t={c.t}>
              <BenchRig look={BRAD} barRacked reach={1} expr="neutral" />
            </Stage>
          </Stadium>
        </>
      );
    },
    filter: (c) => (c.t >= c.at(2) - 4 && c.t < c.at(3) - 4 ? 'saturate(0.55) hue-rotate(-10deg) contrast(1.15) brightness(0.95)' : undefined),
    shake: (c) => jolt(c, [c.at(3, 0)], 0.8, 30),
    captionY: (c) => (c.t >= c.at(2) - 4 && c.t < c.at(3) - 4 ? 1300 : 1230),
    sounds: (c) => [
      { at: 2, src: 'whistle.wav', volume: 0.08 },
      { at: 6, src: 'ooh.wav', volume: 0.3 },
      { at: c.at(1) - 2, src: 'whoosh.wav', volume: 0.35 },
      { at: c.at(2) - 4, src: 'scratch.wav', volume: 0.3 },
      { at: c.at(2, 8), src: 'boing.wav', volume: 0.45 },
      { at: c.at(2, 9), src: 'whistle.wav', volume: 0.08 },
      { at: c.at(2, 9), src: 'buzz.wav', volume: 0.4 },
      { at: c.at(3) - 4, src: 'boo.wav', volume: 0.45 },
      { at: c.at(3, 0), src: 'wahwah.wav', volume: 0.4 },
    ],
    Overlay: ({ c }) =>
      c.t >= c.at(2) - 4 && c.t < c.at(3) - 4 ? (
        <>
          <ReplayFrame c={c} at={c.at(2) - 4} label="CHECKING: BOUNCE" verdict={{ at: c.at(2, 9), text: 'NO REP' }} />
          <Protractor c={c} at={c.at(2, 5)} x={560} y={930} angle={168} label="BOUNCE: 97%" />
        </>
      ) : null,
    pops: (c) => [
      { at: c.at(2, 8), until: c.at(3) - 4, text: 'BOING!', x: 760, y: 720, size: 110, emoji: false, color: '#D9FF43', rot: 10 },
      { at: c.at(3, 0) + 4, text: '😭', x: 820, y: 560, size: 150 },
    ],
  },
  napkin: {
    sky: NIGHT,
    cam: (c) => {
      if (c.t >= c.at(2) - 2) return boothCam(mix3([-1.4, 5.2, 6.5], [-1.6, 5.0, 5], c.ramp(c.at(2) - 2, 6)), [-1.9, 4.7, 0.6], 40, 1.6);
      return boothCam([0, 5.4, 9.5], [0, 4.6, 0.6], 40);
    },
    World: ({ c }) => (
      <Booth
        c={c}
        hype={0.2}
        max={c.t >= c.at(2) - 2 ? { expr: 'scream', pose: shock } : { head: [0, 0.6], expr: c.says('max') ? 'shock' : 'neutral' }}
        nigel={{ head: c.t >= c.at(1) ? [0.4, 0] : [0, -0.4], pose: c.t >= c.at(1) ? { armL: [-1.4, 0.1], armR: [-1.4, -0.1], reachL: 0.7, reachR: 0.7 } : undefined }}
      />
    ),
    filter: (c) => (c.t >= c.at(1) && c.t < c.at(2) - 2 ? BLUR : impact(c, [c.at(2, 1)])),
    shake: (c) => jolt(c, [c.at(2, 1)], 1),
    sounds: (c) => [
      { at: c.at(1), src: 'whoosh.wav', volume: 0.35 },
      { at: c.at(1, 8), src: 'scratch.wav', volume: 0.2 },
      { at: c.at(1, 9), src: 'scratch.wav', volume: 0.2 },
      { at: c.at(1, 10), src: 'scratch.wav', volume: 0.2 },
      { at: c.at(2) - 2, src: 'boom.wav', volume: 0.5 },
      { at: c.at(2, 1), src: 'ooh.wav', volume: 0.3 },
    ],
    Overlay: ({ c }) =>
      c.t >= c.at(1) && c.t < c.at(2) - 2 ? (
        <Napkin
          c={c}
          at={c.at(1)}
          lines={[
            { text: '60 ??', at: c.at(1, 8) },
            { text: '65 ???', at: c.at(1, 9), color: '#E8263C' },
            { text: 'BIG PLATE', at: c.at(1, 10), size: 104 },
            { text: '+ small plate?', at: c.at(1, 11), size: 72, color: '#1F3FB5' },
          ]}
        />
      ) : (
        <SpeedLines c={c} from={c.at(2) - 2} />
      ),
    captionY: (c) => (c.t >= c.at(1) && c.t < c.at(2) - 2 ? 1300 : 1230),
  },
  'app-log': {
    sky: NIGHT,
    cam: (c) => cam(mix3([5.2, 6.6, 11.5], [3.8, 6.1, 9], c.ramp(0, 70)), [1.8, 5.0, 1.2], 40, 1.15),
    World: ({ c }) => (
      <>
        <ArenaLights />
        <Stadium t={c.t} hype={0.35}>
          <Stage t={c.t}>
            <BenchRig look={BRAD} barRacked nobody />
            <Character look={BRAD} pose={{ armR: [-1.35, -0.1], reachR: 0.7, armL: [-0.2, 0.3], head: [0.3, 0] }} expr={c.t >= c.at(0, 6) ? 'hype' : 'determined'} position={[1.8, 0, 1.2]} rotation={[0, -0.2, 0]} holdR={<Phone3D />} />
          </Stage>
        </Stadium>
      </>
    ),
    filter: (c) => (c.t >= c.at(0, 6) - 4 ? BLUR : undefined),
    sounds: (c) => [
      { at: c.at(0, 0), src: 'ooh.wav', volume: 0.25 },
      { at: c.at(0, 6) - 4, src: 'whoosh.wav', volume: 0.4 },
      { at: c.at(1, 1), src: 'ding.wav', volume: 0.3 },
    ],
    Overlay: ({ c }) =>
      c.t >= c.at(0, 6) - 4 ? (
        <>
          <Logo c={c} at={c.at(0, 6) - 4} top={196} size={96} />
          <Phone
            c={c}
            enter={c.at(0, 6) - 4}
            shots={[{ src: 'n-log-start', at: 0 }]}
            rings={[{ x: 32, y: 389, w: 326, h: 18, at: c.at(1, 0), radius: 6 }]}
            callouts={[{ box: { x: 24, y: 381, w: 342, h: 34 }, at: c.at(1, 1), top: 1000, width: 900, radius: 8 }]}
          />
        </>
      ) : null,
    captionY: (c) => (c.t >= c.at(0, 6) - 4 ? 1460 : 1230),
  },
  'app-gold': {
    sky: NIGHT,
    cam: () => cam([3.8, 6.1, 9], [1.8, 5.0, 1.2], 40, 1.15),
    World: ({ c }) => (
      <>
        <ArenaLights />
        <Stadium t={c.t} hype={c.t >= c.at(1, 1) ? 1 : 0.3}>
          <Stage t={c.t}>
            <BenchRig look={BRAD} barRacked nobody />
            <Character look={BRAD} pose={c.t >= c.at(1, 1) ? { armL: [0, 2.3], armR: [0, 2.3], reachL: 0.8, reachR: 0.8 } : { armR: [-1.35, -0.1], reachR: 0.7, head: [0.3, 0] }} expr="hype" position={[1.8, 0, 1.2]} rotation={[0, -0.2, 0]} />
          </Stage>
          {flames(c, [c.at(1, 1), c.at(1, 3)], 9)}
          <Fireworks t={c.t} bursts={bursts([c.at(1, 1), c.at(1, 2), c.at(1, 3), c.at(1, 4)])} size={9} />
        </Stadium>
      </>
    ),
    filter: () => BLUR,
    sounds: (c) => [
      { at: 8, src: 'tap.wav', volume: 0.6 },
      { at: c.at(0, 2), src: 'pop.wav', volume: 0.35 },
      { at: c.at(1, 1) - 1, src: 'sparkle.wav', volume: 0.5 },
      { at: c.at(1, 1), src: 'crowd.wav', volume: 0.45 },
      { at: c.at(1, 1), src: 'airhorn.wav', volume: 0.05 },
      { at: c.at(1, 3), src: 'firework.wav', volume: 0.35 },
    ],
    Overlay: ({ c }) => (
      <>
        <Logo c={c} at={-30} top={196} size={96} />
        <Phone
          c={c}
          shots={[
            { src: 'n-log-start', at: 0 },
            { src: 'n-log-typed', at: c.at(0, 2) },
            { src: 'n-log-gold', at: c.at(1, 1) - 2 },
            { src: 'n-done', at: c.at(1, 3) },
          ]}
          taps={[{ x: 111, y: 491, at: 8 }]}
          rings={[
            { x: 24, y: 419, w: 342, h: 48, at: c.at(0, 2), until: c.at(1, 1) - 2, radius: 12 },
            { x: 24, y: 419, w: 342, h: 48, at: c.at(1, 1), until: c.at(1, 3), color: '#FFD25A', radius: 12 },
          ]}
          callouts={[{ box: { x: 24, y: 419, w: 342, h: 48 }, at: c.at(1, 1), until: c.at(1, 3), top: 1000, width: 900, radius: 12 }]}
        />
        <ConfettiBurst c={c} at={c.at(1, 1)} />
        <ConfettiBurst c={c} at={c.at(1, 3)} count={90} />
      </>
    ),
    pops: (c) => [{ at: c.at(1, 3), text: '🏆', x: 860, y: 360, size: 150 }],
    captionY: 1460,
  },
  share: {
    sky: NIGHT,
    cam: () => boothCam([0, 5.4, 9.5], [0, 4.6, 0.6], 40),
    World: ({ c }) => <Booth c={c} hype={0.3} />,
    filter: () => BLUR,
    sounds: (c) => [
      { at: 6, src: 'tap.wav', volume: 0.6 },
      ...[38, 46, 54, 60, 70, 80].map((at) => ({ at, src: 'pop.wav', volume: 0.35 })),
      { at: c.at(0, 9), src: 'ding.wav', volume: 0.35 },
      { at: c.at(0, 11) + 6, src: 'scratch.wav', volume: 0.35 },
    ],
    Overlay: ({ c }) =>
      c.t < 32 ? (
        <Phone c={c} shots={[{ src: 'n-done-share', at: 0 }, { src: 'n-share', at: 12 }]} taps={[{ x: 195, y: 648, at: 6 }]} />
      ) : (
        <GroupChat
          c={c}
          at={32}
          title="THE BOYS 💪"
          messages={[
            { from: 'Brad', text: '62.5 kg × 8 🏆 NEW PR', at: 36, me: true },
            { from: 'Dave', text: '🔥🔥🔥', at: 46 },
            { from: 'Kel', text: '🔥🔥', at: 54, color: '#38B6FF' },
            { from: 'Big Steve', text: '🔥🔥🔥🔥', at: 60, color: '#FF8A3D' },
            { from: 'Jono', text: '🔥🔥🔥 legs next??', at: 70, color: '#3BE8B0' },
            { from: 'Tom', text: '🔥🔥', at: 80, color: '#B07AFF' },
            { from: 'Mum', text: 'who is this?', at: c.at(0, 9), color: '#FF3B5C' },
          ]}
        />
      ),
    captionY: 1300,
  },
  interview: {
    sky: NIGHT,
    cam: (c) => {
      if (c.t >= c.at(2) + 48) return cam([-1.2, 5.4, 18], [-1.4, 4.6, 10.6], 40, 1.4);
      if (c.t >= c.at(2) - 2) return cam(mix3([0, 5.4, 20], [0.2, 5.3, 18], c.ramp(c.at(2), 40)), [0, 4.5, 10.6], 40, 1.55);
      return cam([0, 5.6, 21], [0, 4.2, 10.6], 40, 1.9);
    },
    World: ({ c }) => {
      const run = c.ramp(c.at(2) + 48, 18, (v) => v * v);
      const bradX = mix(1.7, 26, run);
      return (
        <>
          <ArenaLights />
          <Stadium t={c.t} hype={c.t >= c.at(2) ? 0 : 0.4}>
            <Stage t={c.t} />
            <InterviewBoard position={[0, 0, 8]} />
            <Character
              look={TESS}
              pose={c.t >= c.at(1) - 4 && c.t < c.at(2) - 4 ? { armR: [-1.4, 0.45], reachR: 0.8, armL: idle(c.t).armL } : { armR: [-1.2, -0.05], reachR: 0.75, armL: c.says('tess') ? [-0.7, 0.3] : idle(c.t).armL }}
              expr={c.t >= c.at(2) + 50 ? 'neutral' : c.t >= c.at(2) ? 'smug' : 'hype'}
              open={c.says('tess')}
              position={[-1.8, 0, 10.6]}
              rotation={[0, c.t >= c.at(2) + 56 ? 0 : 0.45, 0]}
              holdR={<group rotation={[-1.2, 0, 0]}><Mic stand={false} flag="#FF3B5C" /></group>}
            />
            <Character
              look={BRAD}
              pose={run > 0 ? walk(c.t, 3.2) : c.says('brad') ? gesture(c.t, 1) : c.t >= c.at(2, 1) ? { ...shock, head: [0, 0.3 * Math.sin(c.t * 0.9)] } : { armL: [0, 2.3], armR: [0, 2.3], reachL: 0.8, reachR: 0.8 }}
              expr={c.t >= c.at(2, 1) ? 'shock' : 'hype'}
              open={c.says('brad')}
              position={[bradX, 0, 10.6]}
              rotation={[0, run > 0 ? Math.PI / 2 : -0.35, 0]}
            />
            {run > 0 && run < 1 && <Steam t={c.t * 3} count={8} spread={3} position={[bradX - 3, -0.5, 10.6]} />}
            <pointLight position={[0, 8, 16]} intensity={240} color="#FFF1E0" distance={26} decay={1.6} />
          </Stadium>
        </>
      );
    },
    sounds: (c) => [
      { at: c.at(0, 0), src: 'crowd.wav', volume: 0.2 },
      { at: c.at(2, 1) + 22, src: 'cricket.wav', volume: 0.18 },
      { at: c.at(2) + 46, src: 'whoosh.wav', volume: 0.5 },
    ],
    pops: (c) => [
      { at: c.at(2, 1) + 4, until: c.at(2) + 48, text: '🦵❓', x: 760, y: 520, size: 130 },
      { at: c.at(2) + 50, text: '💨', x: 860, y: 820, size: 150 },
    ],
  },
  end: {
    sky: NIGHT,
    captions: (c) => c.t < c.at(1) - 2,
    cam: (c) => boothCam(mix3([1.2, 5.3, 6.4], [1.4, 5.1, 5.6], c.ramp(0, 90)), [1.7, 4.6, 0.6], 40, 1.8),
    World: ({ c }) => (c.t >= c.at(1) - 2 ? null : <Booth c={c} hype={0.05} nigel={{ expr: 'tired', head: [0.15, 0] }} max={{ expr: 'sad', head: [0, 0.5] }} />),
    sounds: (c) => [
      { at: c.at(0, 2), src: 'wahwah.wav', volume: 0.3 },
      { at: c.at(1) - 2, src: 'end.wav', volume: 0.55, frames: 179 },
    ],
    Overlay: ({ c }) =>
      c.t >= c.at(1) - 2 ? (
        <EndCard c={{ ...c, t: c.t - (c.at(1) - 2) }} tagline={['Know what you lifted last time.', 'Beat it. Every time.']} />
      ) : (
        <Stamp c={c} at={c.at(0, 2)} text={'LEG DAY\nPOSTPONED'} top={520} rot={-8} size={110} />
      ),
  },
};

// The score: 1–0 after the rep, back to 0–0 when VAR says no, 1–0 again for the PR.
const lineWord = (shot: string, line: number, word: number) => {
  const lines = timeline.lines.filter((l) => l.shot === shot);
  return Math.round(lines[line]!.words[word]!.s);
};
const GOALS = { rep: lineWord('lift', 2, 1), var: lineWord('var', 2, 9), pr: lineWord('app-gold', 1, 3) };
const BUG_SHOTS = ['walkout', 'lift', 'var', 'napkin', 'interview'];

const Chrome: React.FC<{ frame: number; shot: string; c: Ctx }> = ({ frame, shot, c }) => {
  if (!BUG_SHOTS.includes(shot) || frame < timeline.shots[0]!.end + 44) return null;
  if (shot === 'var' && c.t >= c.at(2) - 4 && c.t < c.at(3) - 4) return null;
  const score: [number, number] = frame >= GOALS.pr ? [1, 0] : frame >= GOALS.var ? [0, 0] : frame >= GOALS.rep ? [1, 0] : [0, 0];
  const flash = frame >= GOALS.pr ? GOALS.pr : frame >= GOALS.var ? GOALS.var : GOALS.rep;
  return <ScoreBug frame={frame} score={score} flash={flash} />;
};

export const chestDayLive: StoryProps = {
  timeline: timeline as Timeline,
  scenes,
  env: ENV,
  whips: true,
  Chrome,
  hook: ['When chest day gets', 'LIVE commentary 🎙️'],
  cast: {
    max: { name: 'MAX · PLAY-BY-PLAY', color: '#FFD23F' },
    nigel: { name: 'NIGEL · ANALYST', color: '#7FD1FF' },
    ref: { name: 'VIDEO REFEREE', color: '#FF7AA8' },
    tess: { name: 'TESS · PITCHSIDE', color: '#B6FF6B' },
    brad: { name: 'BRAD', color: '#C9B8FF' },
  },
  music: (at) => [
    { src: 'crowdbed.wav', from: 0, to: 700, volume: 0.13, fadeOut: 10 },
    { src: 'crowdbed.wav', from: 690, to: 1340, volume: 0.12, fadeIn: 10, fadeOut: 10, trim: 60 },
    { src: 'arena.wav', from: 0, to: at('lift') + 88, volume: 0.17, fadeOut: 14 },
    { src: 'arena.wav', from: at('lift') + 143, to: at('var'), volume: 0.2, fadeIn: 2, fadeOut: 8, trim: 32 * 30 },
    { src: 'spooky.wav', from: at('var') + 50, to: at('var') + 262, volume: 0.12, fadeIn: 8, fadeOut: 6 },
    { src: 'arena.wav', from: at('napkin'), to: at('app-log') + 60, volume: 0.1, fadeIn: 10, fadeOut: 10, trim: 50 * 30 },
    { src: 'app.wav', from: at('app-log') + 62, to: at('interview') + 4, volume: 0.17, fadeIn: 6, fadeOut: 6 },
    { src: 'crowdbed.wav', from: at('app-log'), to: at('interview') + 180, volume: 0.1, fadeIn: 10, fadeOut: 4 },
    { src: 'arena.wav', from: at('interview'), to: at('interview') + 176, volume: 0.1, fadeIn: 6, fadeOut: 4, trim: 8 * 30 },
  ],
};
