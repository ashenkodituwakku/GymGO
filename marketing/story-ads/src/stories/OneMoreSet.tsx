/**
 * "One more set": a storytime that never ends, until GymGO counts the sets.
 * Each scene is a shot in stories/OneMoreSet.json, in order.
 */

import { interpolate } from 'remotion';
import timeline from '../timelines/OneMoreSet.json';
import { Clipboard, Clock, Gym, Kitchen, Lights, NewsDesk, Phone3D, Street, Mop, Bucket, Briefcase } from '../three/world';
import { Character, Expr, gesture, hips, idle, Look, phoneCall, shock, walk, Block } from '../three/kit';
import { clamp, Ctx, ease, inOut, mix, mix3, Scene, StoryProps, Timeline, V3 } from '../Story';
import { EndCard, IncomingCall, Logo, NewsBanner, Phone, Stamp } from '../overlays';
import { BenchRig, blend, facing, pressing, YOU } from './shared';

const WAITER: Look = { skin: '#8D5A3B', shirt: '#2EC4B6', pants: '#3A3A48', shoes: '#FFFFFF', hair: 'short', hairColor: '#2B1B12', shortSleeves: true };
const CLEANER: Look = { skin: '#E0AC69', shirt: '#4D7CFE', pants: '#3559C7', hair: 'cap', hatColor: '#FFC93C', shoes: '#FFC93C' };
const OWNER: Look = { skin: '#C68642', shirt: '#8EC5FF', pants: '#8EC5FF', stripes: '#FFFFFF', hair: 'nightcap', hatColor: '#3B6FD8', beard: 0.25, beardColor: '#3A2A20', shoes: '#B7795A', bulk: 1.12 };
const ANCHOR: Look = { skin: '#F1C27D', shirt: '#FFFFFF', coat: '#1F2A5A', tie: '#E8263C', pants: '#1F2A5A', hair: 'slick', hairColor: '#2A1C12' };
const MUM: Look = { skin: '#F2C38B', shirt: '#FF8FB1', pants: '#6B5B95', hair: 'bun', hairColor: '#6B4A2E' };
const LAWYER: Look = { skin: '#D8A47F', shirt: '#FFFFFF', coat: '#2B2B36', tie: '#FFD25A', pants: '#2B2B36', hair: 'slick', hairColor: '#111111', glasses: true };
const SCIENTISTS: Look[] = [
  { skin: '#F1C27D', shirt: '#9AD0FF', coat: '#FFFFFF', pants: '#3A3A48', hair: 'spiky', hairColor: '#DADADA', glasses: true },
  { skin: '#8D5A3B', shirt: '#FFB3C7', coat: '#FFFFFF', pants: '#3A3A48', hair: 'ponytail', hairColor: '#1B120C', glasses: true },
  { skin: '#E0AC69', shirt: '#C8F7A1', coat: '#FFFFFF', pants: '#3A3A48', hair: 'bald', glasses: true },
];

const INSIDE = '#1B1840';

/** The guy waiting for the bench, and how much beard he has grown by a point in the story. */
const Waiter: React.FC<{ c: Ctx; beard: number; grey: number; position: V3; expr?: Expr; rot?: number; open?: boolean }> = ({ c, beard, grey, position, expr = 'tired', rot = -0.9, open }) => {
  const hair = blend('#2B1B12', '#D9D9DE', grey);
  return (
    <Character
      look={{ ...WAITER, beard, hairColor: hair, beardColor: hair }}
      pose={{ ...hips, legL: Math.max(0, Math.sin(c.t * 0.5)) * -0.25, head: [0.05 * Math.sin(c.t * 0.1), 0] }}
      expr={expr}
      open={open}
      position={position}
      rotation={[0, rot, 0]}
    />
  );
};

const gymCam = (pos: V3, look: V3, fov = 42) => ({ pos, look, fov });

const scenes: Record<string, Scene> = {
  bench: {
    sky: INSIDE,
    cam: (c) => gymCam(mix3([5.5, 5.8, 9], [4.2, 5, 7.2], c.ramp(0, c.len, inOut)), [0, 2.2, -1.2]),
    World: ({ c }) => (
      <>
        <Lights mode="day" />
        <Gym>
          <BenchRig reach={pressing(c.t)} expr="determined" />
        </Gym>
      </>
    ),
  },
  rack: {
    sky: INSIDE,
    cam: (c) => gymCam(mix3([6.5, 5, 6.5], [5.2, 4.6, 5.6], c.ramp(0, c.len, inOut)), [0, 2.6, -1]),
    World: ({ c }) => {
      const rack = c.ramp(c.at(0, 1), 10);
      const sit = c.ramp(c.at(0, 5), 12);
      const talk = c.says('you');
      return (
        <>
          <Lights mode="day" />
          <Gym>
            <BenchRig reach={pressing(c.t) * (1 - rack) + rack} rack={rack} sit={sit} barRacked={rack >= 1} expr={c.t >= c.at(1) - 6 ? 'smug' : sit > 0 ? 'tired' : 'determined'} open={talk} />
          </Gym>
        </>
      );
    },
    pops: (c) => [{ at: c.at(1, 2), text: '🙂', x: 780, y: 560, size: 140 }],
  },
  mirror: {
    sky: INSIDE,
    cam: (c) => ({ ...gymCam(mix3([3.4, 5.2, 6.5], [2.8, 5, 5], c.ramp(0, c.len, inOut)), [-0.6, 4, -6], 40), dolly: 1.5 }),
    World: ({ c }) => {
      const flexing = c.ramp(c.at(0, 2), 8);
      const pose = { armL: [0, mix(0.1, 2.3, flexing)] as [number, number], armR: [0, mix(0.1, 2.3, flexing)] as [number, number], reachL: mix(1, 0.8, flexing), reachR: mix(1, 0.8, flexing) };
      return (
        <>
          <Lights mode="day" />
          <MirrorGym>
            <Character look={YOU} pose={pose} expr={c.t > c.at(1) - 4 ? 'smug' : 'smile'} open={c.says('you')} position={[-1.4, 0, -2.2]} rotation={[0, Math.PI + 0.25, 0]} />
            {/* The reflection (the room flipped about the glass), and it is having a better day. */}
            <group position={[0, 0, -6]} scale={[1, 1, -1]}>
              <Character look={YOU} pose={pose} expr={c.t > c.at(0, 5) ? 'cool' : 'smile'} position={[-1.4, 0, 3.8]} rotation={[0, Math.PI + 0.25, 0]} />
            </group>
          </MirrorGym>
        </>
      );
    },
    pops: (c) => [{ at: c.at(0, 6), text: '✨', x: 300, y: 520, size: 130 }, { at: c.at(1, 0), text: '🤨', x: 800, y: 470, size: 150 }],
  },
  waiting: {
    sky: INSIDE,
    cam: (c) => ({ ...gymCam(mix3([4.2, 5.4, 8.5], [3.6, 5.2, 7.2], c.ramp(0, c.len)), [2.2, 3.6, -2.4], 40), dolly: 1.45 }),
    World: ({ c }) => {
      const beard = c.ramp(c.at(0, 6), 26);
      const grey = c.ramp(c.at(1, 3), 14);
      return (
        <>
          <Lights mode="day" />
          <Gym>
            <BenchRig reach={pressing(c.t, 0.8)} expr="determined" />
            <Waiter c={c} beard={beard} grey={grey} position={[3.6, 0, -3.6]} rot={-0.35} expr={grey > 0.5 ? 'cry' : 'tired'} />
            <Clock position={[7, 8.5, -12.7]} hours={c.t * 0.18} />
          </Gym>
        </>
      );
    },
    sounds: (c) => [{ at: c.at(0, 2), src: 'tick.wav', volume: 0.35, frames: 80 }],
    pops: (c) => [
      { at: c.at(0, 8), text: '⏳', x: 250, y: 560, size: 130 },
      { at: c.at(1, 4), text: '👴', x: 820, y: 600, size: 150 },
    ],
  },
  cleaner: {
    sky: INSIDE,
    cam: () => gymCam([9, 13, 11], [0, 1, -0.6], 40),
    World: ({ c }) => {
      const angle = c.t * 0.11 + 0.6;
      const x = Math.cos(angle) * 4.2;
      const z = Math.sin(angle) * 4.2 - 0.8;
      return (
        <>
          <Lights mode="day" />
          <Gym>
            <BenchRig reach={pressing(c.t, 0.8)} expr="determined" />
            <Character look={CLEANER} pose={{ ...walk(c.t, 0.8), armR: [-0.6, 0.1], reachR: 0.85 }} expr="neutral" position={[x, 0, z]} rotation={[0, facing(-Math.sin(angle), Math.cos(angle)), 0]} holdR={<group rotation={[0.7, 0, 0]}><Mop /></group>} />
            <Bucket position={[-4.6, 0, 2.6]} />
            <Waiter c={c} beard={0.9} grey={1} position={[7.5, 0, -4]} rot={-0.9} />
          </Gym>
        </>
      );
    },
    pops: (c) => [{ at: c.at(0, 5), text: 'x2', x: 540, y: 560, size: 210, emoji: false, color: '#D9FF43', rot: -8 }],
  },
  midnight: {
    sky: INSIDE,
    cam: (c) => gymCam(mix3([6.5, 6.5, 9], [4.4, 5.2, 6.4], c.ramp(0, c.len, inOut)), [0, 2.4, -1.2]),
    World: ({ c }) => {
      const off = c.t >= c.at(0, 6);
      return (
        <>
          <Lights mode={off ? 'spot' : 'day'} target={[0, 1.5, -1]} spot={[2, 14, 2]} flicker={off ? 1 : 1} />
          <Gym dark={off}>
            <BenchRig reach={pressing(c.t, 0.8)} expr={c.t >= c.at(1) - 4 ? 'determined' : 'tired'} open={c.says('you')} />
            <Clock position={[7, 8.5, -12.7]} hours={12 + interpolate(c.t, [0, 12], [-0.6, 0], clamp)} />
          </Gym>
        </>
      );
    },
    sounds: (c) => [{ at: c.at(0, 6), src: 'clunk.wav', volume: 0.75 }],
    pops: (c) => [{ at: c.at(0, 0), until: c.at(0, 6), text: '🕛', x: 790, y: 520, size: 150 }],
    Overlay: ({ c }) => <Stamp c={c} at={c.at(0, 0)} until={c.at(0, 4)} text="12:00 AM" color="#5856D6" top={560} rot={-6} size={110} />,
  },
  owner: {
    sky: INSIDE,
    cam: (c) => {
      if (c.t >= c.at(3)) return gymCam(mix3([4, 5.5, 6], [2.6, 4.6, 4], c.ramp(c.at(3), 30)), [0, 2.6, -1.2], 40);
      return { ...gymCam([5, 5.6, 9.5], [-1.2, 2.8, 0], 42), dolly: 1.5 };
    },
    World: ({ c }) => {
      const walkIn = c.ramp(0, 40, (x) => x);
      const x = mix(-12, -3.8, walkIn);
      const walking = walkIn < 1;
      return (
        <>
          <Lights mode="spot" target={[-1.2, 1.5, 0.4]} spot={[0, 14, 6]} />
          <Gym dark>
            <BenchRig reach={c.t >= c.at(3) ? pressing(c.t, 1.3) : 0.6} expr={c.t >= c.at(2) ? 'grin' : 'determined'} open={c.says('you')} />
            <Character
              look={OWNER}
              pose={walking ? walk(c.t) : c.t >= c.at(1) && c.t < c.end(1) ? gesture(c.t, 1) : idle(c.t)}
              expr={c.t >= c.at(3) ? 'angry' : 'tired'}
              open={c.says('owner')}
              position={[x, 0, 1.4]}
              rotation={[0, walking ? Math.PI / 2 : 0.9, 0]}
            />
          </Gym>
        </>
      );
    },
    pops: (c) => [
      { at: c.at(0, 6), until: c.at(1), text: '💤', x: 800, y: 520, size: 140 },
      { at: c.at(3, 2), text: '💀', x: 780, y: 540, size: 160 },
    ],
  },
  news: {
    sky: '#0F1C4D',
    cam: (c) => ({ ...gymCam(mix3([0, 5.4, 10], [0, 5.2, 8.6], c.ramp(0, c.len)), [0, 4.4, -2.5], 38), dolly: 1.15 }),
    World: ({ c }) => (
      <>
        <Lights mode="studio" />
        <NewsDesk headline={'LIVE\nDAY 3'} />
        <Character look={ANCHOR} pose={c.t >= c.at(1) ? gesture(c.t, 2) : idle(c.t)} expr={c.t >= c.at(1, 7) ? 'shock' : 'smile'} open={c.says('anchor')} position={[0, 0, -3.5]} />
      </>
    ),
    sounds: () => [{ at: 0, src: 'news.wav', volume: 0.5 }],
    Overlay: ({ c }) => (
      <NewsBanner
        c={c}
        at={c.at(1, 2)}
        headline="Local man still on bench"
        ticker="PLATES FILE COMPLAINT  ·  OWNER STILL IN PYJAMAS  ·  MAN SAYS 'LAST SET' FOR 300TH TIME  ·  BENCH 'TIRED'  ·  "
      />
    ),
    captionY: 1450,
  },
  mum: {
    sky: (c) => (c.t >= c.at(2) - 2 ? INSIDE : '#FFE9C9'),
    cam: (c) => {
      if (c.t >= c.at(2) - 2) return { ...gymCam(mix3([3.6, 5, 7], [1.6, 4.6, 4.2], c.ramp(c.at(2) - 2, 20, ease)), [0, 3.9, 0.2], mix(44, 38, c.ramp(c.at(2) - 2, 30))), dolly: 2.2 };
      return { ...gymCam(mix3([3, 5.5, 10], [2, 5.3, 8], c.ramp(0, c.at(2))), [0, 4.2, -4.5], 40), dolly: 1.3 };
    },
    World: ({ c }) => {
      if (c.t >= c.at(2) - 2)
        return (
          <>
            <Lights mode="day" />
            <Gym>
              <BenchRig sit={1} expr="shock" arms={shock} />
            </Gym>
          </>
        );
      return (
        <>
          <Lights mode="warm" />
          <Kitchen />
          <Character look={MUM} pose={{ ...phoneCall, armL: [0.2, 0.7], reachL: 0.75, head: [0, 0.15 * Math.sin(c.t * 0.1)] }} expr={c.t >= c.at(1, 3) ? 'sad' : 'smile'} open={c.says('mum')} position={[0, 0, -4.5]} holdR={<Phone3D screen="#34C759" />} />
        </>
      );
    },
    sounds: (c) => [
      { at: c.at(0, 0), src: 'ring.wav', volume: 0.45, frames: 40 },
      { at: c.at(2) - 2, src: 'boom.wav', volume: 0.55 },
    ],
    Overlay: ({ c }) => <IncomingCall c={c} at={0} until={c.at(1) - 2} name="Mum" face="👩" />,
    pops: (c) => [{ at: c.at(2, 4), text: '😤', x: 790, y: 520, size: 160 }, { at: c.at(2, 6), text: '💔', x: 290, y: 600, size: 140 }],
  },
  bend: {
    sky: INSIDE,
    cam: (c) => {
      if (c.t >= c.at(1)) return gymCam([7, 5.6, 9], [1.5, 2.6, -1], 42);
      if (c.t >= c.at(0, 5)) return gymCam(mix3([6.4, 3.6, -1.2], [5.6, 3.6, -1.2], c.ramp(c.at(0, 5), 30)), [2.2, 3.0, -1.25], 34);
      return gymCam([6.5, 4.4, 6], [0, 1.6, -1], 40);
    },
    World: ({ c }) => {
      const bend = 0.16 * c.ramp(c.at(0, 2), 30) + 0.03 * Math.sin(c.t * 0.7) * c.ramp(c.at(0, 2), 8);
      const lawyerIn = c.ramp(c.at(1, 1), 24, (x) => x);
      return (
        <>
          <Lights mode="day" />
          <Gym>
            <BenchRig reach={c.t >= c.at(0, 5) && c.t < c.at(1) ? 0.95 : pressing(c.t, 0.6)} bend={bend} faces={c.t >= c.at(0, 5)} expr="determined" />
            {c.t >= c.at(1, 1) && (
              <Character
                look={LAWYER}
                pose={lawyerIn < 1 ? walk(c.t) : { armR: [-0.2, 0.05], armL: [-1.1, 0.4], reachL: 0.7 }}
                expr="smug"
                position={[mix(10, 3.6, lawyerIn), 0, 2]}
                rotation={[0, lawyerIn < 1 ? -Math.PI / 2 : -0.9, 0]}
                holdR={<group position={[0, -0.1, 0]}><Briefcase /></group>}
              />
            )}
          </Gym>
        </>
      );
    },
    sounds: (c) => [
      { at: c.at(0, 2), src: 'creak.wav', volume: 0.7 },
      { at: c.at(0, 5), src: 'boom.wav', volume: 0.3 },
      { at: c.at(1, 4), src: 'pop.wav', volume: 0.5 },
    ],
    pops: (c) => [
      { at: c.at(0, 7), until: c.at(1), text: '📝', x: 260, y: 560, size: 140 },
      { at: c.at(1, 4), text: '⚖️', x: 790, y: 520, size: 160 },
    ],
  },
  scientists: {
    sky: INSIDE,
    cam: (c) => {
      if (c.t >= c.at(2)) return { ...gymCam(mix3([1.2, 4.8, 7], [0.9, 4.6, 6], c.ramp(c.at(2), 40)), [0, 3.6, -0.6], 40), dolly: 1.3 };
      if (c.t >= c.at(1)) return gymCam([-5.5, 5.4, 7], [-1.6, 3.8, 0.2], 40);
      return gymCam([7, 7, 11], [0, 2.6, -0.5], 44);
    },
    World: ({ c }) => {
      const walkIn = c.ramp(0, 30, (x) => x);
      const spots: Array<[V3, number]> = [
        [[-3.6, 0, 1.2], 1.9],
        [[3.8, 0, 0.6], -1.9],
        [[-2.8, 0, -2.6], 1.1],
      ];
      return (
        <>
          <Lights mode="day" />
          <Gym>
            <BenchRig sit={1} look={{ ...YOU, beard: 0.55, beardColor: '#3B2618' }} expr={c.t >= c.at(2) ? 'sad' : 'tired'} open={c.says('you')} arms={c.t >= c.at(2) ? { armL: [-1.2, 0.5], armR: [-1.2, 0.5], reachL: 0.7, reachR: 0.7 } : undefined} />
            {SCIENTISTS.map((look, i) => {
              const [p, rot] = spots[i]!;
              const from: V3 = [p[0] * 3, 0, p[2] + 6];
              const at = mix3(from, p, walkIn);
              const talking = i === 0 && c.says('scientist');
              return (
                <Character
                  key={i}
                  look={look}
                  pose={walkIn < 1 ? walk(c.t + i * 7) : i === 0 && c.t >= c.at(1) && c.t < c.end(1) ? gesture(c.t) : { armL: [-1.0, 0.1], reachL: 0.7, ...idle(c.t, i) }}
                  expr={c.t >= c.at(2, 5) ? 'shock' : 'determined'}
                  open={talking}
                  position={at}
                  rotation={[0, walkIn < 1 ? facing(p[0] - from[0], p[2] - from[2]) : rot, 0]}
                  holdL={<Clipboard />}
                />
              );
            })}
          </Gym>
        </>
      );
    },
    pops: (c) => [
      { at: c.at(0, 2), until: c.at(1), text: '🧪', x: 800, y: 520, size: 140 },
      { at: c.at(2, 5), text: '🤯', x: 780, y: 500, size: 160 },
    ],
  },
  problem: {
    sky: INSIDE,
    still: true,
    cam: () => ({ ...gymCam([0.9, 4.6, 6], [0, 3.6, -0.6], 40), dolly: 1.3 }),
    World: () => {
      const frozen = scenes.scientists!;
      const c = frozenCtx('scientists');
      return <frozen.World c={c} />;
    },
    filter: (c) => `grayscale(${c.ramp(0, 4)}) contrast(1.15) brightness(${mix(1, 0.55, c.ramp(c.at(0, 5), 10))})`,
    sounds: () => [{ at: 0, src: 'scratch.wav', volume: 0.8 }],
    Overlay: ({ c }) => (
      <>
        <Stamp c={c} at={c.at(0, 3)} text={'THE REAL\nPROBLEM'} color="#FF3B5C" top={420} rot={-7} size={120} />
        <Stamp c={c} at={c.at(0, 8)} text={'HOW MANY\nSETS? 🤷'} color="#5856D6" top={760} rot={4} size={110} />
      </>
    ),
    captionY: 1350,
  },
  'app-build': {
    sky: INSIDE,
    cam: (c) => gymCam(mix3([6, 6, 9], [5, 5.6, 8], c.ramp(0, c.len)), [0, 2.4, -1]),
    World: ({ c }) => (
      <>
        <Lights mode="day" />
        <Gym>
          <BenchRig sit={1} look={{ ...YOU, beard: 0.55 }} expr="smile" />
        </Gym>
      </>
    ),
    filter: () => 'blur(16px) brightness(0.55) saturate(1.2)',
    sounds: (c) => [
      { at: c.at(0, 1), src: 'boom.wav', volume: 0.35 },
      { at: c.at(0, 2) - 6, src: 'whoosh.wav', volume: 0.4 },
      { at: c.at(0, 4), src: 'tap.wav', volume: 0.6 },
      { at: c.at(0, 6), src: 'tap.wav', volume: 0.6 },
      { at: c.at(0, 9), src: 'pop.wav', volume: 0.4 },
    ],
    Overlay: ({ c }) => (
      <>
        <Logo c={c} at={c.at(0, 1) - 2} top={196} size={96} />
        <Phone
          c={c}
          enter={c.at(0, 2) - 8}
          shots={[
            { src: 'n-build-picker', at: 0 },
            { src: 'n-build-chest', at: c.at(0, 4) },
            { src: 'n-build-triceps', at: c.at(0, 6) },
            { src: 'n-build-plan', at: c.at(0, 9) },
          ]}
          taps={[
            { x: 104, y: 396, at: c.at(0, 4) },
            { x: 247, y: 414, at: c.at(0, 6) },
          ]}
          rings={[
            { x: 16, y: 160, w: 358, h: 218, at: c.at(0, 10), until: c.at(0, 12), radius: 20 },
            { x: 32, y: 733, w: 326, h: 58, at: c.at(0, 12), radius: 12 },
          ]}
          zoom={(c) => (c.t >= c.at(0, 12) ? { s: mix(1, 1.35, c.ramp(c.at(0, 12), 14)), y: mix(422, 700, c.ramp(c.at(0, 12), 14)) } : { s: 1, y: 422 })}
        />
      </>
    ),
    captionY: 1460,
  },
  'app-log': {
    sky: INSIDE,
    cam: () => gymCam([5, 5.6, 8], [0, 2.4, -1]),
    World: () => (
      <>
        <Lights mode="day" />
        <Gym>
          <BenchRig sit={1} look={{ ...YOU, beard: 0.55 }} expr="smile" />
        </Gym>
      </>
    ),
    filter: () => 'blur(16px) brightness(0.55) saturate(1.2)',
    sounds: (c) => [
      { at: c.at(0, 0), src: 'tap.wav', volume: 0.6 },
      { at: c.at(0, 5), src: 'ding.wav', volume: 0.35 },
    ],
    Overlay: ({ c }) => (
      <>
        <Logo c={c} at={-30} top={196} size={96} />
        <Phone
          c={c}
          shots={[
            { src: 'n-log-typed', at: 0 },
            { src: 'n-log-rest', at: c.at(0, 0) + 2 },
          ]}
          taps={[{ x: 343, y: 443, at: c.at(0, 0) + 2 }]}
          rings={[{ x: 16, y: 768, w: 358, h: 62, at: c.at(0, 5), radius: 31 }]}
          callouts={[{ box: { x: 16, y: 768, w: 358, h: 62 }, at: c.at(0, 6), top: 980, width: 860, radius: 31 }]}
        />
      </>
    ),
    captionY: 1460,
  },
  'app-done': {
    sky: (c) => (c.t >= c.at(0, 3) ? '#8EC9FF' : INSIDE),
    cam: (c) => {
      if (c.t < c.at(0, 3)) return gymCam([5, 5.6, 8], [0, 2.4, -1]);
      const x = mix(-6, 2, c.ramp(c.at(0, 3), 50, (v) => v));
      return { ...gymCam([x + 3.5, 4.6, 10], [x, 3.4, 2], 40), dolly: 1.4 };
    },
    World: ({ c }) => {
      if (c.t >= c.at(0, 3)) {
        const x = mix(-6, 2, c.ramp(c.at(0, 3), 50, (v) => v));
        return (
          <>
            <Lights mode="day" />
            <Street>
              <Character look={YOU} pose={{ ...walk(c.t), ...phoneCall }} expr="grin" position={[x, 0.4, 2]} rotation={[0, Math.PI / 2 - 0.3, 0]} holdR={<Phone3D screen="#34C759" />} />
            </Street>
          </>
        );
      }
      return (
        <>
          <Lights mode="day" />
          <Gym>
            <BenchRig sit={1} look={{ ...YOU, beard: 0.55 }} expr="smile" />
          </Gym>
        </>
      );
    },
    filter: (c) => (c.t >= c.at(0, 3) ? undefined : 'blur(16px) brightness(0.55) saturate(1.2)'),
    sounds: (c) => [
      { at: c.at(0, 0), src: 'sparkle.wav', volume: 0.4 },
      { at: c.at(0, 3), src: 'whoosh.wav', volume: 0.4 },
    ],
    Overlay: ({ c }) =>
      c.t < c.at(0, 3) ? (
        <>
          <Logo c={c} at={-30} top={196} size={96} />
          <Phone c={c} shots={[{ src: 'n-done', at: 0 }]} rings={[{ x: 0, y: 272, w: 390, h: 68, at: c.at(0, 0), radius: 16 }]} />
        </>
      ) : null,
    pops: (c) => [{ at: c.at(0, 7), text: '❤️', x: 780, y: 520, size: 150 }],
    captionY: (c) => (c.t >= c.at(0, 3) ? 1230 : 1460),
  },
  gold: {
    sky: INSIDE,
    cam: () => gymCam([5, 5.6, 8], [0, 2.4, -1]),
    World: () => (
      <>
        <Lights mode="day" />
        <Gym>
          <BenchRig reach={0.9} expr="determined" />
        </Gym>
      </>
    ),
    filter: () => 'blur(16px) brightness(0.55) saturate(1.2)',
    sounds: (c) => [
      { at: c.at(0, 4), src: 'pop.wav', volume: 0.5 },
      { at: c.at(0, 9), src: 'tap.wav', volume: 0.6 },
      { at: c.at(0, 13), src: 'ding.wav', volume: 0.55 },
      { at: c.at(0, 13), src: 'sparkle.wav', volume: 0.45 },
    ],
    Overlay: ({ c }) => (
      <>
        <Logo c={c} at={-30} top={196} size={96} />
        <Phone
          c={c}
          enter={-4}
          shots={[
            { src: 'n-log-start', at: 0 },
            { src: 'n-log-typed', at: c.at(0, 9) },
            { src: 'n-log-gold', at: c.at(0, 13) - 2 },
          ]}
          rings={[
            { x: 32, y: 389, w: 326, h: 18, at: c.at(0, 4), until: c.at(0, 9), radius: 6 },
            { x: 24, y: 419, w: 342, h: 48, at: c.at(0, 13), color: '#FFD25A', radius: 12 },
          ]}
          callouts={[
            { box: { x: 24, y: 381, w: 342, h: 34 }, at: c.at(0, 4), until: c.at(0, 9), top: 1000, width: 900, radius: 8 },
            { box: { x: 24, y: 419, w: 342, h: 48 }, at: c.at(0, 13), top: 1000, width: 900, radius: 12 },
          ]}
        />
      </>
    ),
    pops: (c) => [{ at: c.at(0, 13), text: '🏆', x: 860, y: 420, size: 150 }],
    captionY: 1460,
  },
  again: {
    sky: INSIDE,
    cam: (c) => {
      const whip = c.ramp(c.at(1) - 4, 7, inOut);
      return gymCam(mix3([4.6, 4.6, 6.4], [6.4, 5.3, 5.4], whip), mix3([0, 2.4, -1.2], [5.6, 4.6, -3.6], whip), mix(40, 26, whip));
    },
    World: ({ c }) => (
      <>
        <Lights mode="day" />
        <Gym>
          <BenchRig reach={pressing(c.t)} expr={c.t >= c.at(0) - 4 ? 'smug' : 'determined'} open={c.says('you')} />
          <Waiter c={c} beard={1} grey={1} position={[5.6, 0, -3.6]} rot={-0.4} expr={c.t >= c.at(1) - 3 ? 'cry' : 'tired'} />
        </Gym>
      </>
    ),
    sounds: (c) => [
      { at: c.at(1) - 4, src: 'whoosh.wav', volume: 0.5 },
      { at: c.at(1, 0), src: 'dun.wav', volume: 0.6 },
    ],
    pops: (c) => [{ at: c.at(1, 1), text: '😭', x: 820, y: 520, size: 160 }],
  },
  end: {
    sky: '#5856D6',
    still: true,
    captions: false,
    cam: () => gymCam([0, 5, 20], [0, 2, 0]),
    World: () => null,
    Overlay: ({ c }) => <EndCard c={c} tagline={['Know your sets.', 'Then go home.']} />,
    sounds: () => [{ at: 0, src: 'end.wav', volume: 0.55, frames: 178 }],
  },
};

/** A frozen copy of a shot at its last frame (the freeze-frame "problem"). */
function frozenCtx(id: string): Ctx {
  const shot = timeline.shots.find((s) => s.id === id)!;
  const lines = timeline.lines
    .filter((l) => l.shot === id)
    .map((l) => ({ ...l, start: l.start - shot.start, end: l.end - shot.start, words: l.words.map((w) => ({ ...w, s: w.s - shot.start, e: w.e - shot.start })) }));
  const t = shot.end - shot.start - 1;
  return {
    t,
    len: t + 1,
    f: shot.end - 1,
    fps: 30,
    lines,
    at: (i, j) => Math.round(j === undefined ? (lines[i]?.start ?? 0) : (lines[i]?.words[j]?.s ?? 0)),
    end: (i) => Math.round(lines[i]?.end ?? 0),
    says: () => false,
    ramp: (from, frames = 12, curve = ease) => curve(Math.min(1, Math.max(0, (t - from) / frames))),
    pop: () => 1,
  };
}

/** The gym's mirror wall: a hole in the wall, and the room seen in it (built mirrored, behind it). */
const MirrorGym: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const wallZ = -6;
  const hole = { w: 6, h: 8, y: 0.6 };
  const wall = '#3A36A8';
  return (
    <group>
      <Gym>
        {/* Wall pieces around the mirror. */}
        <Block size={[(34 - hole.w) / 2, 14, 0.4]} color={wall} position={[-(hole.w / 2 + (34 - hole.w) / 4), 7, wallZ]} radius={0} />
        <Block size={[(34 - hole.w) / 2, 14, 0.4]} color={wall} position={[hole.w / 2 + (34 - hole.w) / 4, 7, wallZ]} radius={0} />
        <Block size={[hole.w, 14 - hole.y - hole.h, 0.4]} color={wall} position={[0, hole.y + hole.h + (14 - hole.y - hole.h) / 2, wallZ]} radius={0} />
        <Block size={[hole.w, hole.y, 0.4]} color={wall} position={[0, hole.y / 2, wallZ]} radius={0} />
        {/* The frame. */}
        {[
          [0, hole.y + hole.h, hole.w + 0.6, 0.3],
          [0, hole.y, hole.w + 0.6, 0.3],
        ].map(([x, y, w, h], i) => (
          <Block key={i} size={[w!, h!, 0.6]} color="#FFD25A" position={[x!, y!, wallZ + 0.2]} metal={0.6} rough={0.3} />
        ))}
        {[-1, 1].map((side) => (
          <Block key={side} size={[0.3, hole.h + 0.3, 0.6]} color="#FFD25A" position={[side * (hole.w / 2 + 0.15), hole.y + hole.h / 2, wallZ + 0.2]} metal={0.6} rough={0.3} />
        ))}
        {/* A sheen on the glass. */}
        <mesh position={[0, hole.y + hole.h / 2, wallZ + 0.05]}>
          <planeGeometry args={[hole.w, hole.h]} />
          <meshBasicMaterial color="#CFE6FF" transparent opacity={0.12} depthWrite={false} />
        </mesh>
        {[-1.4, 0.6].map((x, i) => (
          <mesh key={i} position={[x, hole.y + hole.h / 2, wallZ + 0.06]} rotation={[0, 0, -0.6]}>
            <planeGeometry args={[0.35 + i * 0.3, hole.h * 1.3]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.13} depthWrite={false} />
          </mesh>
        ))}
        {children}
      </Gym>
    </group>
  );
};

export const oneMoreSet: StoryProps = {
  timeline: timeline as Timeline,
  scenes,
  hook: ['POV: you said', '"last set"'],
  cast: {
    you: { name: 'YOU', color: '#FFE14D' },
    owner: { name: 'GYM OWNER', color: '#8EC5FF' },
    anchor: { name: 'NEWS 24', color: '#FF6B7D' },
    mum: { name: 'MUM', color: '#FF8FB1' },
    scientist: { name: 'SCIENTIST', color: '#B6F27A' },
  },
  music: (at) => [
    { src: 'story.wav', from: 0, to: at('problem') + 1, volume: 0.2 },
    { src: 'app.wav', from: at('app-build') + 6, to: at('again') + 6, volume: 0.17, fadeIn: 6, fadeOut: 6 },
  ],
};

