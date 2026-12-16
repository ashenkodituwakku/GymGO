/**
 * "The Hotel Gym": the hotel promised a state-of-the-art fitness centre. It
 * is one pink dumbbell on floor minus seven, and Gary. Then a sun lounger, a
 * crab who coaches, a seagull who steals, and GymGO, which finds a real gym
 * near the hotel. Each scene is a shot in stories/HotelGym.json, in order.
 * Everyone in it is made up: the hotel, the gym, the people, the crab.
 */

import timeline from '../timelines/HotelGym.json';
import { Confetti, Halo, Sparkles } from '../three/fx';
import { Basement, Beach, BrochureGym, Cobweb, Crab, HOTEL, LifeguardChair, LiftCar, LiftDoors, Lobby, Lounger, PinkDumbbell, PoolDeck, ProteinBar, RealGym, Seagull } from '../three/hotel';
import { Character, flex, gesture, idle, Look, Pose, shock, walk } from '../three/kit';
import { Barbell, Bench, Lights, Phone3D, Treadmill } from '../three/world';
import { Cam, Ctx, inOut, mix, mix3, Scene, StoryProps, Timeline, V3 } from '../Story';
import { EndCard, INDIGO, Logo, Phone, Stamp } from '../overlays';
import { ConfettiBurst, FloorDisplay, impact, jolt, Listing, Slam, SpeedLines } from '../fx2d';
import { facing, pressing } from './shared';

const JESS: Look = { skin: '#C68642', shirt: '#FF8FC4', pants: '#2E2A4F', shoes: '#FFFFFF', hair: 'ponytail', hairColor: '#2B1B12', shortSleeves: true, headScale: 1.22, blush: true };
const PIERRE: Look = { skin: '#F2D3B8', shirt: '#FFFFFF', coat: '#7A1F2E', tie: '#E8C25A', buttons: '#E8C25A', pants: '#2A1B24', hair: 'slick', hairColor: '#3B2618', moustache: '#3B2618', headScale: 1.22, blush: true };
const GARY: Look = { skin: '#EFEBDD', shirt: '#EFEBDD', pants: '#EFEBDD', shoes: '#FFFFFF', hair: 'headband', hairColor: '#EFEBDD', hatColor: '#FF8FC4', ribs: true, legWidth: 0.42, armWidth: 0.42, headScale: 1.15, shortSleeves: true };
const LIFEGUARD: Look = { skin: '#F7D7C4', shirt: '#FF3B30', pants: '#FFD23F', hair: 'bun', hairColor: '#D9A441', glasses: true, shortSleeves: true, headScale: 1.22, blush: true };

const SUNNY = 'linear-gradient(180deg, #3FB4FF 0%, #8FD8FF 55%, #FFF1D6 100%)';
const DARK = '#0B0A14';
const ENV = 0.5;
const BLUR = 'blur(16px) brightness(0.6) saturate(1.2)';

const cam = (pos: V3, look: V3, fov = 40, dolly = 1): Cam => ({ pos, look, fov, dolly });
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** The frame (in the shot) of the first word of line i that starts with `w`. */
const word = (c: Ctx, i: number, w: string) => {
  const k = c.lines[i]!.words.findIndex((x) => x.w.toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(w));
  return c.at(i, Math.max(0, k));
};

/** Sitting on something whose top is at y 0 (the hips settle half a unit above it). */
const SIT = -1.5;
const sitting = (pose: Pose = {}): Pose => ({ legL: -1.25, legR: -1.25, splay: 0.22, ...pose });

// --- Pieces of the places ------------------------------------------------------------------------

/** The concierge behind the desk (standing on a step, to be seen over it). */
const PIERRE_AT: V3 = [0, 0.5, -6.3];
const JESS_LOBBY: V3 = [3.2, 0, -0.4];

/** Floor minus seven: where Gary sits, in the corner. */
const GARY_BENCH: V3 = [-6.2, 0, -6.4];
const GARY_TURN = 0.62;
const GARY_HEAD: V3 = add(GARY_BENCH, [Math.sin(GARY_TURN) * 0.6, 4.25, Math.cos(GARY_TURN) * 0.6]);
const JESS_BASEMENT: V3 = [2.4, 0, 3.2];

const Gary: React.FC<{ c: Ctx; head?: [number, number]; arms?: Pose; expr?: 'skull' }> = ({ c, head = [0, 0], arms }) => (
  <group position={GARY_BENCH} rotation={[0, GARY_TURN, 0]}>
    <group position={[0, 0, -0.6]}>
      <Bench rack={false} />
    </group>
    <Character look={GARY} expr="skull" open={c.says('gary')} position={[0, 1.21 + SIT, 0]} pose={sitting({ armL: [-0.55, 0.2], armR: [-0.55, 0.2], reachL: 0.8, reachR: 0.8, ...arms, head })} />
    <Cobweb position={[0.75, 5.3, 0.1]} rotation={[0, 0, -0.3]} size={1.4} />
  </group>
);

/** Jess on a sun lounger, pressing a pool noodle with an inflatable ring on each end. */
const NoodlePress: React.FC<{ c: Ctx; expr: 'determined' | 'tired' | 'hype'; position?: V3; rotation?: V3 }> = ({ c, expr, position, rotation }) => {
  const r = pressing(c.t, 1.1);
  const pivot: V3 = [0, 1.58, 1.2];
  return (
    <group position={position} rotation={rotation}>
      <Lounger back={0.12} color="#FFFFFF" />
      <group position={pivot} rotation={[-Math.PI / 2, 0, 0]}>
        <Character look={JESS} expr={expr} open={c.says('jess')} position={[0, -2, 0]} pose={{ armL: [-Math.PI / 2, 0.15], armR: [-Math.PI / 2, 0.15], reachL: r, reachR: r, legL: 0.25, legR: 0.25, splay: 0.1 }} />
      </group>
      <group position={[0, pivot[1] + 1.95 * r, pivot[2] - 1.85]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 5.2, 16]} />
          <meshStandardMaterial color="#FF5FB0" roughness={0.6} />
        </mesh>
        {[
          [-2.35, '#FF8FC4'],
          [2.35, '#FFD23F'],
        ].map(([x, color]) => (
          <mesh key={x as number} position={[x as number, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.95, 0.38, 16, 32]} />
            <meshStandardMaterial color={color as string} roughness={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/** Jess on the beach, side-stepping beside the crab; `speed` goes up when he shouts. */
const sideStep = (t: number, speed: number) => {
  const phase = t * 0.16 * speed;
  return { x: Math.sin(phase) * 0.8, pose: { splay: 0.18 + 0.22 * Math.abs(Math.sin(phase * 2)), armL: [0, 0.95] as [number, number], armR: [-1.0, 0.35] as [number, number], reachR: 0.8 } };
};

/** Where Jess is on the beach: stepping until the seagull, then rooted to the spot. */
const jessX = (c: Ctx) => {
  const snatch = c.at(1) - 6;
  const t = Math.min(c.t, snatch);
  return 1.9 + sideStep(t, t >= word(c, 0, 'faster') ? 2.6 : 1.2).x;
};

// --- Scenes ---------------------------------------------------------------------------------------

const scenes: Record<string, Scene> = {
  brochure: {
    sky: '#16122E',
    captionY: 900,
    cam: (c) => cam(mix3([0, 4.4, 20], [0, 4.2, 16.5], c.ramp(0, c.len, inOut)), [0, 1.9, -5], 42),
    World: ({ c }) => (
      <>
        <Lights mode="studio" />
        <BrochureGym t={c.t} />
      </>
    ),
    sounds: () => [
      { at: 0, src: 'sparkle.wav', volume: 0.35 },
      { at: 2, src: 'ding.wav', volume: 0.2 },
    ],
    Overlay: ({ c }) => <Listing c={c} name={HOTEL} stars={5} line="State-of-the-art fitness centre" price="from €249 / night" top={640} photoHeight={520} />,
  },

  lobby: {
    sky: '#F6EBDD',
    cam: (c) => {
      // Whispered: right up close.
      if (c.t >= c.at(2) - 6) return cam(mix3([1.2, 6.5, 4.8], [0.8, 6.3, 3.4], c.ramp(c.at(2) - 6, 40)), add(PIERRE_AT, [0, 5.0, 0.5]), 32);
      // Pierre, over Jess's shoulder.
      if (c.t >= c.at(1) - 4) return cam(mix3([-2.8, 6.4, 6], [-2.2, 6.1, 4.2], c.ramp(c.at(1) - 4, 80)), add(PIERRE_AT, [0, 4.6, 0]), 36);
      // Jess at the desk, from behind it.
      return cam(mix3([-5.8, 6.8, -9], [-5.2, 6.5, -8.6], c.ramp(0, c.at(1))), add(JESS_LOBBY, [0, 4.4, 0]), 40);
    },
    World: ({ c }) => {
      const whisper = c.ramp(c.at(2) - 6, 12, inOut);
      const shocked = c.t >= word(c, 1, 'minus');
      return (
        <>
          <Lights mode="warm" />
          <Lobby t={c.t}>
            <Character
              look={PIERRE}
              position={PIERRE_AT}
              pose={c.says('pierre') ? { ...gesture(c.t, 1), lean: 0.3 * whisper } : { ...idle(c.t), lean: 0.3 * whisper }}
              expr={c.t >= c.at(2) - 6 ? 'neutral' : 'smile'}
              open={c.says('pierre')}
            />
            <Character
              look={JESS}
              position={JESS_LOBBY}
              rotation={[0, facing(PIERRE_AT[0] - JESS_LOBBY[0], PIERRE_AT[2] - JESS_LOBBY[2]), 0]}
              pose={c.t < 8 ? { armR: [-1.4, -0.1], reachR: 0.75 } : shocked ? { ...shock, head: [-0.1, 0] } : gesture(c.t)}
              expr={shocked ? 'shock' : 'hype'}
              open={c.says('jess')}
            />
          </Lobby>
        </>
      );
    },
    filter: (c) => (c.t >= c.at(2) - 6 ? 'saturate(0.8) brightness(0.85) contrast(1.1)' : undefined),
    sounds: (c) => [
      { at: 3, src: 'ding.wav', volume: 0.35 },
      { at: word(c, 1, 'minus'), src: 'scratch.wav', volume: 0.3 },
      { at: c.at(2) - 6, src: 'dun.wav', volume: 0.3 },
    ],
    Overlay: ({ c }) => <Slam c={c} at={word(c, 1, 'seven')} until={c.at(2) - 6} text="FLOOR -7" color="#FF3B5C" top={470} size={150} rot={-6} />,
    pops: (c) => [{ at: word(c, 2, 'torch'), text: '🔦', x: 800, y: 560, size: 150, rot: 15 }],
  },

  lift: {
    sky: '#1B1530',
    enter: 'cut',
    cam: (c) => cam([0, 5.4, 9.5], [0, 4.9, 0], mix(40, 34, c.ramp(0, c.len))),
    shake: (c) => 0.08 + 0.25 * c.ramp(40, 70),
    World: ({ c }) => {
      const scared = c.t >= word(c, 0, 'seven');
      return (
        <LiftCar t={c.t} flicker={c.ramp(30, 60)}>
          <Character look={JESS} position={[0, 0, -0.6]} pose={scared ? { ...shock, head: [0, Math.sin(c.t * 0.3) * 0.2] } : { armL: [0.1, 0.35], armR: [0.1, 0.35], reachL: 0.75, reachR: 0.75 }} expr={scared ? 'shock' : 'smile'} open={c.says('jess')} />
        </LiftCar>
      );
    },
    sounds: (c) => [
      { at: 0, src: 'doors.wav', volume: 0.6 },
      { at: c.len - 14, src: 'liftding.wav', volume: 0.35 },
    ],
    Overlay: ({ c }) => {
      const floors = ['G', '-1', '-2', '-3', '-4', '-5', '-6', '-7'];
      const k = Math.min(floors.length - 1, Math.max(0, Math.floor((c.t - 8) / 13)));
      return <FloorDisplay c={c} floor={floors[k]!} top={300} danger={k >= 4} />;
    },
    pops: (c) => [{ at: word(c, 0, 'three'), text: '🏨', x: 820, y: 640, size: 130 }],
  },

  reveal: {
    sky: DARK,
    enter: 'cut',
    cam: (c) => cam(mix3([0, 5, 10.5], [0, 3.4, 5], c.ramp(14, c.len, inOut)), [0, 2.0, -3], 44),
    World: ({ c }) => (
      <Basement t={c.t}>
        <PinkDumbbell position={[0, 0.25, -1.2]} rotation={[0, 0.5, 0]} />
        <Halo position={[0, 0.3, -1.2]} size={2.8} color="#FF8FC4" opacity={0.35} />
        <Gary c={c} />
        <LiftDoors open={c.ramp(0, 16, inOut)} position={[0, 0, 8.6]} />
      </Basement>
    ),
    sounds: (c) => [
      { at: 0, src: 'doors.wav', volume: 0.6 },
      { at: 8, src: 'buzz.wav', volume: 0.14 },
      { at: c.end(0) - 4, src: 'cricket.wav', volume: 0.15 },
    ],
    pops: (c) => [{ at: c.at(0, 3), text: '✨', x: 600, y: 1080, size: 110 }],
  },

  gary: {
    sky: DARK,
    enter: 'cut',
    cam: (c) => {
      // Back on Gary, closer, sighing.
      if (c.t >= c.at(2) - 6) return cam(mix3(add(GARY_HEAD, [3.4, 1.0, 4.4]), add(GARY_HEAD, [2.6, 0.7, 3.3]), c.ramp(c.at(2) - 6, 110)), add(GARY_HEAD, [0, -0.3, 0]), 34);
      // Jess screams.
      if (c.t >= c.at(1) - 2) return cam(add(JESS_BASEMENT, [0.6, 5.0, 6.2]), add(JESS_BASEMENT, [0, 4.6, 0]), mix(46, 36, c.ramp(c.at(1) - 2, 8)));
      // The dumbbell, then a voice from the corner.
      return cam(mix3([2.5, 5.2, 6], add(GARY_HEAD, [5.6, 1.4, 7.6]), c.ramp(4, 26, inOut)), c.t < 4 ? [0, 0.5, -1.2] : add(GARY_HEAD, [0, -1.2, 0]), 40);
    },
    shake: (c) => jolt(c, [c.at(1)], 1.4, 18),
    filter: (c) => impact(c, [c.at(1)]),
    World: ({ c }) => {
      const turned = c.ramp(2, 16, inOut);
      return (
        <Basement t={c.t + 60}>
          <PinkDumbbell position={[0, 0.25, -1.2]} rotation={[0, 0.5, 0]} />
          <Gary c={c} head={[c.t >= c.at(2) ? 0.15 : 0, 0.35 * turned]} arms={c.t >= c.at(2) ? { armR: [-0.9, 0.25], reachR: 0.8 } : undefined} />
          <Character
            look={JESS}
            position={JESS_BASEMENT}
            rotation={[0, c.t >= c.at(1) - 2 && c.t < c.at(2) - 6 ? 0.1 : facing(GARY_BENCH[0] - JESS_BASEMENT[0], GARY_BENCH[2] - JESS_BASEMENT[2]), 0]}
            pose={c.t >= c.at(1) ? { ...shock, head: [-0.2, Math.sin(c.t * 0.9) * 0.15] } : idle(c.t)}
            expr={c.t >= c.at(1) ? 'scream' : 'neutral'}
            open={c.says('jess')}
          />
        </Basement>
      );
    },
    sounds: (c) => [
      { at: c.at(1) - 2, src: 'whoosh.wav', volume: 0.45 },
      { at: c.at(1), src: 'boom.wav', volume: 0.3 },
      { at: word(c, 2, '2009'), src: 'dun.wav', volume: 0.3 },
    ],
    Overlay: ({ c }) => (
      <>
        <SpeedLines c={c} from={c.at(1)} until={c.at(2) - 6} color="#FFFFFF" opacity={0.5} />
        <Stamp c={c} at={word(c, 2, '2009')} text={'WAITING SINCE\n2009'} color="#FF3B5C" top={250} rot={-7} size={96} />
      </>
    ),
    pops: (c) => [
      { at: c.at(1) + 2, until: c.at(2) - 6, text: '😱', x: 820, y: 560, size: 150 },
      { at: c.at(2, 2), text: '⏳', x: 250, y: 600, size: 120, rot: -12 },
    ],
  },

  pool: {
    sky: SUNNY,
    enter: 'flash',
    cam: (c) => {
      if (c.t >= c.at(2) - 4) return cam(mix3([5.2, 13, 12.5], [4.5, 12, 11], c.ramp(c.at(2) - 4, 70)), [2, 2.2, 1.2], 36);
      if (c.t >= c.at(1) - 4) return cam([-1.6, 6.6, 6.6], [-9, 8.0, -0.5], 38);
      return cam(mix3([9, 14, 21], [7.5, 12.5, 17.5], c.ramp(0, c.at(1))), [0, 2, -1], 44);
    },
    World: ({ c }) => (
      <>
        <Lights mode="day" />
        <PoolDeck t={c.t}>
          <NoodlePress c={c} expr={c.t >= c.at(2) ? 'tired' : 'determined'} position={[2, 0, 3]} rotation={[0, -0.25, 0]} />
          <LifeguardChair position={[-9, 0, -0.5]} rotation={[0, 0.9, 0]}>
            <Character look={LIFEGUARD} position={[0, SIT, 0]} pose={sitting(c.says('lifeguard') ? { armR: [-1.2, 0.3], reachR: 0.8, armL: [0.1, 0.3] } : { armL: [-0.4, 0.3], armR: [-0.4, 0.3], reachL: 0.8, reachR: 0.8 })} expr={c.t >= c.at(1) ? 'tired' : 'neutral'} open={c.says('lifeguard')} />
          </LifeguardChair>
        </PoolDeck>
      </>
    ),
    sounds: (c) => [
      { at: 2, src: 'waves.wav', volume: 0.12 },
      { at: c.at(0) + 30, src: 'boing.wav', volume: 0.25 },
      { at: c.at(1) - 4, src: 'whistle.wav', volume: 0.06 },
      { at: c.at(2) + 6, src: 'boing.wav', volume: 0.25 },
      { at: c.at(2) + 30, src: 'sparkle.wav', volume: 0.3 },
    ],
    Overlay: ({ c }) => <Stamp c={c} at={word(c, 1, 'lounger')} until={c.at(2) - 4} text={'NOT A\nBENCH'} color="#FF3B30" top={500} rot={-8} size={120} />,
    pops: (c) => [
      { at: word(c, 2, 'believe'), text: '✨', x: 260, y: 560, size: 120 },
      { at: word(c, 2, 'believe') + 4, text: '🌈', x: 800, y: 520, size: 140, rot: 10 },
    ],
  },

  beach: {
    sky: SUNNY,
    cam: (c) => {
      const snatch = c.at(1) - 6;
      const x = jessX(c);
      if (c.t >= snatch + 10) return cam(mix3([x + 1.2, 5.8, 10.5], [x + 1.0, 5.6, 9], c.ramp(snatch + 10, 60)), [x, 4.4, 0], 40);
      return cam(mix3([0, 5, 26], [0, 4.8, 23], c.ramp(0, snatch)), [0, 3.6, 0], 42);
    },
    shake: (c) => (c.t >= word(c, 0, 'faster') && c.t < c.at(1) - 6 ? 0.3 : 0),
    World: ({ c }) => {
      const faster = c.t >= word(c, 0, 'faster');
      const step = sideStep(c.t, faster ? 2.6 : 1.2);
      const snatch = c.at(1) - 6;
      const jessAt: V3 = [jessX(c), 0, 0];
      const hand: V3 = [jessAt[0] - 1.1, 3.4, 0.9];
      const into = c.ramp(snatch - 18, 18);
      const away = c.ramp(snatch, 50);
      const gull: V3 = c.t < snatch ? mix3([16, 10, 3], hand, into) : mix3(hand, [-18, 15, -10], away);
      const robbed = c.t >= snatch;
      return (
        <>
          <Lights mode="day" />
          <Beach t={c.t}>
            <Crab t={c.t} position={[-2.0 - (c.t < snatch ? step.x : 0) * 0.7, 0, 0.6]} rotation={[0, 0.25, 0]} scale={1.05} open={c.says('crab')} snap={c.says('crab') ? Math.abs(Math.sin(c.t * 0.6)) : 0} step={1} />
            <Character
              look={JESS}
              position={jessAt}
              rotation={[0, -0.2, 0]}
              pose={robbed ? { ...shock, head: [-0.1, 0.4] } : step.pose}
              expr={robbed ? 'shock' : faster ? 'tired' : 'determined'}
              open={c.says('jess')}
              holdR={robbed ? undefined : <ProteinBar position={[0, -0.15, 0.1]} rotation={[0, Math.PI / 2, 0]} />}
            />
            {c.t >= snatch - 18 && <Seagull t={c.t} position={gull} rotation={[0, Math.PI, robbed ? 0.25 : -0.2]} scale={1.3} carry={robbed ? <ProteinBar /> : undefined} />}
          </Beach>
        </>
      );
    },
    sounds: (c) => [
      { at: 0, src: 'whistle.wav', volume: 0.06 },
      { at: word(c, 0, 'faster'), src: 'whistle.wav', volume: 0.07 },
      { at: c.at(1) - 22, src: 'seagull.wav', volume: 0.4 },
      { at: c.at(1) - 6, src: 'whoosh.wav', volume: 0.45 },
      { at: c.at(1) + 20, src: 'seagull.wav', volume: 0.3 },
    ],
    Overlay: ({ c }) => <SpeedLines c={c} from={word(c, 0, 'faster')} until={c.at(1) - 6} opacity={0.45} />,
    pops: (c) => [
      { at: c.at(0, 1), until: c.at(1) - 6, text: '🦀', x: 230, y: 560, size: 120, rot: -10 },
      { at: c.at(1), text: 'PROTEIN BAR: GONE', x: 540, y: 520, size: 60, emoji: false, color: '#FFFFFF', bg: '#FF3B5C', rot: -5 },
    ],
  },

  'app-map': {
    sky: SUNNY,
    cam: () => cam([4, 5.4, 9], [1.4, 4.4, 0], 40),
    World: ({ c }) => (
      <>
        <Lights mode="day" />
        <Beach t={c.t + 200}>
          <Character look={JESS} position={[1.4, 0, 0]} rotation={[0, -0.3, 0]} pose={{ armR: [-1.35, -0.1], reachR: 0.7, armL: [-0.2, 0.3], head: [0.3, 0] }} expr="hype" open={c.says('jess')} holdR={<Phone3D />} />
        </Beach>
      </>
    ),
    filter: () => BLUR,
    sounds: (c) => [
      { at: 0, src: 'whoosh.wav', volume: 0.4 },
      { at: word(c, 0, 'gymgo'), src: 'sparkle.wav', volume: 0.3 },
      { at: word(c, 0, 'real'), src: 'pop.wav', volume: 0.35 },
    ],
    Overlay: ({ c }) => (
      <>
        <Logo c={c} at={word(c, 0, 'gymgo')} top={196} size={96} />
        <Phone
          c={c}
          enter={0}
          shots={[{ src: 'map', at: 0 }]}
          zoom={() => ({ s: 1.35, y: 300 })}
          rings={[
            { x: 178, y: 194, w: 34, h: 34, at: word(c, 0, 'hotel') - 6, color: '#D9FF43', radius: 17 },
            { x: 26, y: 552, w: 338, h: 60, at: word(c, 0, 'real'), radius: 12 },
          ]}
        />
      </>
    ),
    pops: (c) => [{ at: word(c, 0, 'hotel'), text: '🏨 you', x: 300, y: 820, size: 54, emoji: false, color: '#16112E', bg: '#FFFFFF', rot: -4 }],
    captionY: 1460,
  },

  'app-prices': {
    sky: SUNNY,
    cam: () => cam([4, 5.4, 9], [1.4, 4.4, 0], 40),
    World: ({ c }) => (
      <>
        <Lights mode="day" />
        <Beach t={c.t + 330}>
          <Character look={JESS} position={[1.4, 0, 0]} rotation={[0, -0.3, 0]} pose={{ armR: [-1.35, -0.1], reachR: 0.7, armL: [-0.2, 0.3], head: [0.3, 0] }} expr="smile" open={c.says('jess')} holdR={<Phone3D />} />
        </Beach>
      </>
    ),
    filter: () => BLUR,
    sounds: (c) => [
      { at: word(c, 0, 'cost'), src: 'pop.wav', volume: 0.35 },
      { at: word(c, 0, 'ask') - 4, src: 'whoosh.wav', volume: 0.35 },
    ],
    Overlay: ({ c }) => {
      const ask = word(c, 0, 'ask') - 4;
      return (
        <Phone
          c={c}
          shots={[
            { src: 'prices', at: 0 },
            { src: 'collect-ready', at: ask },
          ]}
          zoom={(c) => (c.t < ask ? { s: 1.2, x: 200, y: 482 } : { s: 1.2, y: 330 })}
          covers={[{ x: 12, y: 262, w: 300, h: 34, text: "Gym's own website ✓", bg: '#EEEDFB', color: INDIGO, size: 14, until: ask }]}
          rings={[
            { x: 14, y: 208, w: 356, h: 46, at: word(c, 0, 'cost'), until: ask, radius: 10 },
            { x: 16, y: 214, w: 358, h: 172, at: ask + 6, radius: 18, color: '#D9FF43' },
          ]}
        />
      );
    },
    captionY: 1460,
  },

  'app-collect': {
    sky: SUNNY,
    cam: () => cam([4, 5.4, 9], [1.4, 4.4, 0], 40),
    World: ({ c }) => (
      <>
        <Lights mode="day" />
        <Beach t={c.t + 450}>
          <Character look={JESS} position={[1.4, 0, 0]} rotation={[0, -0.3, 0]} pose={{ armR: [-1.35, -0.1], reachR: 0.7, armL: [-0.2, 0.3], head: [0.3, 0] }} expr="hype" open={c.says('jess')} holdR={<Phone3D />} />
        </Beach>
      </>
    ),
    filter: () => BLUR,
    sounds: (c) => [
      { at: 3, src: 'tap.wav', volume: 0.4 },
      { at: 8, src: 'sparkle.wav', volume: 0.3 },
      { at: word(c, 0, 'card') - 2, src: 'whoosh.wav', volume: 0.4 },
      { at: word(c, 0, 'card'), src: 'firework.wav', volume: 0.3 },
    ],
    Overlay: ({ c }) => {
      const card = word(c, 0, 'card') - 2;
      const name = { x: 56, y: 380, w: 262, h: 34, text: 'GAINS & CO. 🏋️', size: 18, bg: '#FFFFFF', color: '#16112E' };
      const here = { x: 22, y: 766, w: 230, h: 28, text: "You're checked in ✓", size: 14, bg: '#E8FBEF', color: '#1E8E4E' };
      return (
        <>
          <Phone
            c={c}
            shots={[
              { src: 'collect-ready', at: 0 },
              { src: 'collect-12', at: 7 },
              { src: 'card-legendary', at: card },
            ]}
            zoom={(c) => (c.t < card ? { s: 1.15, y: 560 } : { s: 1.1, y: 330 })}
            taps={[{ x: 195, y: 610, at: 3 }]}
            covers={[
              { ...here, at: 7, until: card },
              { ...name, at: card },
            ]}
            rings={[{ x: 50, y: 160, w: 290, h: 340, at: card + 8, color: '#FFD25A', radius: 22 }]}
          />
          <ConfettiBurst c={c} at={card + 2} />
        </>
      );
    },
    captionY: 1460,
  },

  ending: {
    sky: '#F4F1FF',
    cam: (c) => {
      const leg = word(c, 1, 'leg');
      if (c.t >= leg - 3) return cam(mix3([9.5, 6.4, 12.5], [8.8, 6, 11], c.ramp(leg - 3, 40)), [6, 3.4, -2], 40);
      return cam(mix3([-1.2, 6.8, 10.5], [-2.2, 6.5, 9], c.ramp(0, 70)), [-5.6, 4.6, -3], 40);
    },
    shake: (c) => jolt(c, [word(c, 1, 'leg')], 1, 16),
    filter: (c) => impact(c, [word(c, 1, 'leg')]),
    World: ({ c }) => {
      const leg = word(c, 1, 'leg');
      const squat = c.t >= leg - 6 ? 0.5 + 0.5 * Math.sin(c.t * 0.35) : 0;
      return (
        <>
          <Lights mode="studio" />
          <RealGym>
            <group position={[-6, 0, -3]} rotation={[0, 0.35, 0]}>
              <Treadmill rotation={[0, Math.PI, 0]} />
              <Character look={GARY} expr="skull" open={c.says('gary')} position={[0, 0.55, 0]} pose={{ ...walk(c.t, 1.8), head: [-0.1, 0] }} />
              <Halo position={[0, 3, 0]} size={7} color="#FFE7B0" opacity={0.25} />
            </group>
            <Character look={JESS} position={[0.6, 0, -1]} rotation={[0, -0.2, 0]} pose={flex} expr="hype" />
            <group position={[6, 0, -2]} rotation={[0, -0.25, 0]}>
              <Crab t={c.t} scale={1.25} open={c.says('crab')} squat={squat} snap={c.says('crab') ? 1 : 0} />
              <group scale={0.4} position={[0, 4.1 * 1.25 - squat * 0.75, 0.6]}>
                <Barbell length={6} />
              </group>
            </group>
            <Confetti t={c.t} from={leg} origin={[6, 9, -2]} count={160} />
            <Sparkles t={c.t} count={20} position={[-6, 5, -3]} box={[4, 5, 3]} />
          </RealGym>
        </>
      );
    },
    sounds: (c) => [
      { at: 0, src: 'sparkle.wav', volume: 0.3 },
      { at: word(c, 1, 'leg') - 3, src: 'whoosh.wav', volume: 0.45 },
      { at: word(c, 1, 'leg'), src: 'airhorn.wav', volume: 0.06 },
      { at: word(c, 1, 'leg'), src: 'boom.wav', volume: 0.35 },
    ],
    Overlay: ({ c }) => <Slam c={c} at={word(c, 1, 'leg')} text="LEG DAY!" color="#FF5A3C" top={470} size={170} rot={-6} />,
    pops: (c) => [{ at: c.at(0, 2), until: c.at(1), text: '🦴💪', x: 300, y: 560, size: 130 }],
  },

  end: {
    sky: '#5856D6',
    still: true,
    captions: false,
    cam: () => cam([0, 5, 20], [0, 2, 0]),
    World: () => null,
    Overlay: ({ c }) => <EndCard c={c} tagline={['Find a real gym. Anywhere.', 'Know the price before you go.']} />,
    sounds: () => [{ at: 0, src: 'end.wav', volume: 0.55, frames: 179 }],
  },
};

export const hotelGym: StoryProps = {
  timeline: timeline as Timeline,
  scenes,
  env: ENV,
  whips: true,
  hook: ['When the hotel says', '"state-of-the-art gym"'],
  cast: {
    jess: { name: 'JESS · ON HOLIDAY', color: '#FF8FC4' },
    pierre: { name: 'PIERRE · CONCIERGE', color: '#E8C25A' },
    gary: { name: 'GARY · SINCE 2009', color: '#EFEBDD' },
    lifeguard: { name: 'LIFEGUARD', color: '#FF6B5C' },
    crab: { name: 'COACH CRAB', color: '#FF8A3D' },
  },
  music: (at) => [
    { src: 'holiday.wav', from: 0, to: at('lift') + 2, volume: 0.16, fadeOut: 4 },
    { src: 'muzak.wav', from: at('lift'), to: at('reveal'), volume: 0.15 },
    { src: 'spooky.wav', from: at('reveal') + 14, to: at('pool'), volume: 0.13, fadeIn: 10, fadeOut: 4 },
    { src: 'holiday.wav', from: at('pool'), to: at('app-map') + 4, volume: 0.15, fadeIn: 2, fadeOut: 6, trim: 8 * 30 },
    { src: 'waves.wav', from: at('beach'), to: at('ending'), volume: 0.16, fadeIn: 10, fadeOut: 10 },
    { src: 'app.wav', from: at('app-map'), to: at('ending') + 2, volume: 0.17, fadeIn: 6, fadeOut: 4 },
    { src: 'holiday.wav', from: at('ending'), to: at('end') + 2, volume: 0.19, fadeIn: 2, fadeOut: 4, trim: 30 * 30 },
  ],
};
