/**
 * "How much is it?": no gym will say what it costs, until GymGO. Each scene
 * is a shot in stories/HowMuch.json, in order. Every gym in it is made up.
 */

import timeline from '../timelines/HowMuch.json';
import { Chair, FrontDesk, Helicopter, Lights, LivingRoom, Moon, Phone3D, Sauna, SmoothieBar, Street, TinyRoom, VibesRoom, WindowWall } from '../three/world';
import { Block, Character, flex, gesture, hips, idle, Look, phoneCall, Pose, Rod, shock, Sign, walk } from '../three/kit';
import { Cam, inOut, mix, mix3, Scene, StoryProps, Timeline, V3 } from '../Story';
import { Counters, EndCard, Logo, Phone, Stamp } from '../overlays';
import { facing, YOU } from './shared';

const RECEP: Look = { skin: '#F7D7C4', shirt: '#FF5FA2', pants: '#2B2B36', hair: 'ponytail', hairColor: '#F2C14E', shortSleeves: true };
const MANAGER: Look = { skin: '#C68642', shirt: '#FFFFFF', coat: '#3B3355', tie: '#FF5FA2', pants: '#3B3355', hair: 'slick', hairColor: '#1B120C' };
const REGIONAL: Look = { skin: '#F1C27D', shirt: '#16112E', coat: '#F2F2F7', tie: '#16112E', pants: '#F2F2F7', hair: 'slick', hairColor: '#D9D9DE', shoes: '#16112E' };
const BOUNCER: Look = { skin: '#5C3A21', shirt: '#16112E', pants: '#16112E', hair: 'bald', bulk: 1.3, shortSleeves: true };
const RECEP2: Look = { skin: '#E0AC69', shirt: '#7FD6C2', pants: '#2B2B36', hair: 'bun', hairColor: '#2B1B12', shortSleeves: true };

const SKY = 'linear-gradient(180deg, #6FB7FF 0%, #BFE2FF 70%, #EAF6FF 100%)';
const NIGHT = 'linear-gradient(180deg, #0B0B2A 0%, #23205A 70%, #3A2F6B 100%)';
const INSIDE = '#1B1840';

const cam = (pos: V3, look: V3, fov = 42): Cam => ({ pos, look, fov });

/** Sitting on a seat whose top is at `seat`: where the feet origin goes, and the legs. */
const seated = (seat: number, legs = -1.0): { y: number; pose: Pose } => ({ y: seat + 0.5 - 2, pose: { legL: legs, legR: legs, splay: 0.12 } });

/** A cardboard box, held in front with both hands. */
const MovingBox: React.FC = () => (
  <group position={[0.75, -0.2, 0.35]}>
    <Block size={[2.4, 1.7, 1.6]} color="#C9925A" radius={0.06} />
    <Block size={[2.42, 0.2, 0.3]} color="#E7C38F" position={[0, 0.86, 0]} radius={0.02} />
  </group>
);

const scenes: Record<string, Scene> = {
  arrive: {
    sky: SKY,
    cam: (c) => {
      const x = mix(-7, 1, c.ramp(0, c.len, (v) => v));
      return cam([x + 3, 4.5, 13], [x, 3.4, 1], 40);
    },
    World: ({ c }) => {
      const x = mix(-7, 1, c.ramp(0, c.len, (v) => v));
      return (
        <>
          <Lights mode="day" />
          <Street>
            <Character
              look={YOU}
              pose={{ ...walk(c.t), armL: [-1.25, -0.05], armR: [-1.25, -0.05], reachL: 0.7, reachR: 0.7 }}
              expr="smile"
              position={[x, 0.4, 1.5]}
              rotation={[0, Math.PI / 2, 0]}
              holdR={<group rotation={[1.25, 0, 0]}><MovingBox /></group>}
            />
          </Street>
        </>
      );
    },
    pops: (c) => [
      { at: c.at(0, 5), text: '📦', x: 820, y: 700, size: 130 },
      { at: c.at(0, 11), text: '🏋️', x: 820, y: 560, size: 140 },
    ],
  },
  reception: {
    sky: INSIDE,
    cam: (c) =>
      c.t >= c.at(1) - 2
        ? { ...cam(mix3([-1.2, 5.4, 5], [-1, 5.3, 4], c.ramp(c.at(1), 40)), [0, 4.4, -6.2], 38), dolly: 1.25 }
        : { ...cam([4.5, 5.6, 6.5], [1.2, 4, -3.2], 42), dolly: 1.5 },
    World: ({ c }) => (
      <>
        <Lights mode="day" />
        <FrontDesk name="SWOLE MATES">
          <Character look={RECEP} pose={c.says('recep') || (c.t >= c.at(1) && c.t < c.end(1)) ? gesture(c.t, 1) : idle(c.t)} expr="grin" open={c.says('recep')} position={[0, 0, -6.4]} />
          <Character look={YOU} pose={c.t < c.end(0) ? gesture(c.t) : idle(c.t)} expr={c.t >= c.at(1) ? 'neutral' : 'smile'} open={c.says('you')} position={[2.6, 0, -0.6]} rotation={[0, facing(-2.6, -5), 0]} />
        </FrontDesk>
      </>
    ),
    pops: (c) => [
      { at: c.at(0, 2), until: c.at(1), text: '💸?', x: 800, y: 520, size: 130 },
      { at: c.at(1, 7), text: '✨', x: 300, y: 520, size: 140 },
    ],
  },
  tour: {
    sky: INSIDE,
    cam: (c) => (c.t >= c.at(0, 5) - 1 ? cam(mix3([5, 5.6, 9], [4, 5.3, 7.5], c.ramp(c.at(0, 5), 30)), [0, 3.8, -4], 42) : cam(mix3([-4, 5.8, 9], [-3, 5.4, 7.5], c.ramp(0, 30)), [0, 3.6, -4], 42)),
    World: ({ c }) => {
      if (c.t >= c.at(0, 5) - 1)
        return (
          <>
            <Lights mode="day" />
            <SmoothieBar />
            <Character look={RECEP} pose={{ armL: [-0.3, 1.4], reachL: 1, armR: [0, 0.1] }} expr="grin" position={[-2.6, 0, -1.5]} rotation={[0, 0.5, 0]} />
            <Character look={YOU} pose={{ ...idle(c.t), armR: [-1.6, 0.2], reachR: 0.6 }} expr="smile" position={[2.4, 0, -1]} rotation={[0, -0.5, 0]} holdR={<Block size={[0.5, 0.9, 0.5]} color="#B57BFF" position={[0, 0.1, 0.4]} radius={0.2} />} />
          </>
        );
      return (
        <>
          <Lights mode="warm" />
          <Sauna t={c.t} />
          <Character look={{ ...YOU, shirt: '#FFFFFF' }} pose={idle(c.t)} expr="tired" position={[1.6, 1.45, -7.5]} />
          <Character look={RECEP} pose={gesture(c.t)} expr="grin" position={[-2, 0, -2.5]} rotation={[0, 0.4, 0]} />
        </>
      );
    },
    pops: (c) => [
      { at: c.at(0, 4), until: c.at(0, 5), text: '🧖', x: 800, y: 520, size: 140 },
      { at: c.at(0, 7), text: '🥤', x: 280, y: 520, size: 140 },
    ],
  },
  vibes: {
    sky: INSIDE,
    cam: (c) => cam(mix3([0, 6.2, 12], [0, 5.6, 9.5], c.ramp(0, c.len)), [0, 4.2, -3], 42),
    World: ({ c }) => {
      const beat = Math.floor(c.t / 8) % 2 === 0;
      return (
        <>
          <Lights mode="vibes" flicker={beat ? 1 : 0.6} />
          <VibesRoom t={c.t} />
          <Character look={RECEP} pose={beat ? flex : { armL: [-2.8, 0.3], armR: [0, 0.2], reachL: 0.9 }} expr="grin" position={[-2.4, Math.abs(Math.sin(c.t * 0.4)) * 0.4, -3]} rotation={[0, 0.4, 0]} />
          <Character look={YOU} pose={idle(c.t)} expr={c.t >= c.at(1) ? 'angry' : 'neutral'} position={[2.6, 0, -2]} rotation={[0, -0.4, 0]} />
        </>
      );
    },
    sounds: (c) => [{ at: c.at(1, 0), src: 'buzz.wav', volume: 0.5 }],
    pops: (c) => [{ at: c.at(0, 6), text: '🪩', x: 820, y: 480, size: 150 }],
    Overlay: ({ c }) => <Stamp c={c} at={c.at(1, 0)} text="NO PRICE" top={560} />,
  },
  manager: {
    sky: INSIDE,
    cam: (c) => {
      if (c.t >= c.at(2) - 2) return { ...cam(mix3([-3, 5.4, 6.5], [-2.6, 5.3, 5], c.ramp(c.at(2), 40)), [-3.2, 4.2, -5.8], 40), dolly: 1.3 };
      return { ...cam([4.5, 5.6, 6.5], [1.2, 4, -3.2], 42), dolly: 1.5 };
    },
    World: ({ c }) => {
      const manager = c.t >= c.at(2) - 2;
      return (
        <>
          <Lights mode="day" />
          <FrontDesk name="SWOLE MATES">
            <Character look={RECEP} pose={manager ? idle(c.t) : c.says('recep') ? gesture(c.t, 1) : idle(c.t)} expr="grin" open={c.says('recep')} position={[0, 0, -6.4]} />
            {manager && <Character look={MANAGER} pose={phoneCall} expr="smug" position={[-3.2, 0, -6.4]} rotation={[0, 0.2, 0]} holdR={<Phone3D />} />}
            <Character look={YOU} pose={c.t < c.end(0) ? gesture(c.t) : hips} expr={c.t >= c.at(2) ? 'tired' : 'determined'} open={c.says('you')} position={[2.6, 0, -0.6]} rotation={[0, facing(-2.6, -5), 0]} />
          </FrontDesk>
        </>
      );
    },
    pops: (c) => [{ at: c.at(2, 4), text: '☎️', x: 820, y: 520, size: 140 }],
  },
  helicopter: {
    sky: SKY,
    cam: (c) => cam(mix3([10, 2.2, 15], [8, 2.6, 13], c.ramp(0, c.len)), [0, 5, 0], 46),
    World: ({ c }) => {
      const land = c.ramp(0, 60, inOut);
      const out = c.ramp(c.at(0, 5), 14);
      return (
        <>
          <Lights mode="day" />
          <Street signs={['GYM', 'CAFÉ', 'FLORIST']}>
            <Helicopter position={[-1, mix(16, 0.4, land), 4]} rotation={[0, 0.5, mix(0.15, 0, land)]} rotor={c.t * 1.3} />
            {out > 0 && <Character look={REGIONAL} pose={flex} expr="cool" position={[mix(1.5, 4, out), 0.4, 6.5]} rotation={[0, 0.6, 0]} />}
          </Street>
        </>
      );
    },
    sounds: () => [{ at: 0, src: 'chop.wav', volume: 0.45, frames: 97 }],
    pops: (c) => [{ at: c.at(0, 5), text: '🚁', x: 820, y: 520, size: 140 }],
  },
  'tiny-room': {
    sky: INSIDE,
    cam: (c) => {
      if (c.t >= c.at(1)) return { ...cam(mix3([-1, 5.4, 6.5], [-0.8, 5.2, 5.5], c.ramp(c.at(1), 60)), [1.8, 4.3, -1.2], 40), dolly: 1.55 };
      return { ...cam(mix3([-1.5, 6.8, 8], [-1.2, 6.4, 7], c.ramp(0, c.at(1))), [-0.4, 3.4, -1.3], 44), dolly: 1.5 };
    },
    World: ({ c }) => {
      const sit = seated(1.4, -0.75);
      return (
        <>
          <hemisphereLight args={['#33407A', '#0E0D1C', 0.5]} />
          <TinyRoom t={c.t} />
          <Chair position={[-3, 0, -1.2]} rotation={[0, Math.PI / 2 - 0.4, 0]} />
          <Character
            look={YOU}
            pose={{ ...sit.pose, armL: [-1.0, 0.2], armR: [-1.0, 0.2], reachL: 0.7, reachR: 0.7 }}
            expr={c.t >= c.at(1, 8) ? 'shock' : c.t >= c.at(0, 7) ? 'neutral' : 'tired'}
            position={[-3, sit.y, -1.2]}
            rotation={[0, Math.PI / 2 - 0.4, 0]}
          />
          <Character
            look={REGIONAL}
            pose={{ ...(c.says('manager') ? gesture(c.t) : { armL: [-0.9, 0.1], armR: [-0.9, 0.1] }), lean: 0.3 }}
            expr="cool"
            open={c.says('manager')}
            position={[3.1, 0, -1.2]}
            rotation={[0, -Math.PI / 2 + 0.45, 0]}
          />
        </>
      );
    },
    sounds: (c) => [{ at: c.at(0, 10), src: 'clunk.wav', volume: 0.35 }],
    pops: (c) => [
      { at: c.at(0, 8), until: c.at(1), text: '🪑', x: 260, y: 520, size: 120 },
      { at: c.at(0, 10), until: c.at(1), text: '💡', x: 820, y: 520, size: 120 },
      { at: c.at(1, 8), text: '🙃', x: 820, y: 500, size: 150 },
    ],
  },
  window: {
    sky: SKY,
    cam: () => ({ ...cam([7, 4.5, 12], [1.5, 5.2, -2], 44), dolly: 1.4 }),
    World: ({ c }) => {
      const p = c.ramp(c.at(0, 2), 26, (v) => v);
      const x = mix(0, 5, p);
      const y = mix(8, 0.2, p) + Math.sin(p * Math.PI) * 4;
      const z = mix(-5.6, 3, p);
      return (
        <>
          <Lights mode="day" />
          <WindowWall>
            {c.t >= c.at(0, 2) && <Character look={YOU} pose={shock} expr="shock" position={[x, y, z]} rotation={[p * 5, 0.6, p * 1.5]} />}
            {c.t >= c.at(0, 2) &&
              Array.from({ length: 9 }, (_, i) => {
                const a = (i / 9) * Math.PI * 2;
                const q = c.ramp(c.at(0, 2), 20, (v) => v);
                return <Block key={i} size={[0.4, 0.4, 0.06]} color="#BFE3FF" position={[Math.cos(a) * 4 * q, 9.2 + Math.sin(a) * 3 * q - q * q * 7, -5 + q * 5]} rotation={[q * 8 + i, q * 5, i]} radius={0.02} />;
              })}
          </WindowWall>
        </>
      );
    },
    sounds: (c) => [{ at: c.at(0, 2), src: 'smash.wav', volume: 0.6 }],
    pops: (c) => [{ at: c.at(0, 4), text: '💨', x: 820, y: 560, size: 140 }],
  },
  members: {
    sky: NIGHT,
    cam: (c) => (c.t >= c.at(1) - 2 ? { ...cam(mix3([1.6, 5.4, 5], [1.3, 5.3, 4], c.ramp(c.at(1), 20)), [0, 4.6, -6], 38), dolly: 1.3 } : { ...cam([-4, 5, 9], [0.6, 4, -4.5], 42), dolly: 1.5 }),
    World: ({ c }) => (
      <>
        <Lights mode="night" target={[0, 1, -5]} spot={[0, 12, 0]} />
        <Street night signs={['THE IRON VAULT', 'KEBABS', 'BAR']}>
          <Block size={[3.4, 6, 0.4]} color="#111018" position={[0, 3.4, -7.8]} radius={0.05} />
          <Sign text="MEMBERS ONLY" width={4.6} height={0.9} color="#E8263C" ink="#FFFFFF" position={[0, 7.1, -7.55]} glow />
          {[-2.4, 2.4].map((x) => (
            <group key={x}>
              <Rod radius={0.12} length={2.4} color="#FFD25A" position={[x, 1.6, -4.8]} metal={0.7} rough={0.3} />
              <Rod radius={0.25} length={0.25} color="#FFD25A" position={[x, 2.9, -4.8]} metal={0.7} rough={0.3} />
            </group>
          ))}
          <Rod radius={0.1} length={4.8} color="#B3122E" position={[0, 2.5, -4.8]} rotation={[0, 0, Math.PI / 2]} />
          <Character look={BOUNCER} pose={hips} expr={c.says('bouncer') ? 'angry' : 'cool'} open={c.says('bouncer')} position={[0, 0.4, -6]} />
          <Character look={YOU} pose={c.t < c.end(0) ? gesture(c.t) : idle(c.t)} expr={c.t >= c.at(1) ? 'sad' : 'smile'} open={c.says('you')} position={[3.2, 0.4, -1.2]} rotation={[0, facing(-3.2, -4.8), 0]} />
        </Street>
      </>
    ),
    pops: (c) => [{ at: c.at(1, 1), text: '🚫', x: 820, y: 520, size: 150 }],
  },
  moon: {
    sky: INSIDE,
    cam: (c) => (c.t >= c.at(0, 7) - 2 ? { ...cam(mix3([-3.6, 7, 2], [-4, 7.1, 0.5], c.ramp(c.at(0, 7), 20)), [-4.5, 6.6, -10.4], 40), dolly: 1.2 } : { ...cam([1.5, 5.6, 9], [-1.5, 5.4, -7], 44), dolly: 1.6 }),
    World: ({ c }) => {
      const glow = c.ramp(c.at(0, 7), 12);
      return (
        <>
          <Lights mode="day" />
          <FrontDesk name="MOONLIFT" night accent="#7FD6C2" signAt={[3.6, 8.8, -10.75]} signWidth={7}>
            <Block size={[5.6, 5, 0.3]} color="#0B0B2A" position={[-4.5, 7.4, -10.7]} radius={0.1} />
            <Moon position={[-4.5, 7.4, -10.2]} size={mix(1.6, 2.0, glow)} />
            <Sign text={'GUESTS: TUESDAYS\nAFTER 9 · FULL MOON ONLY'} width={5.8} height={1.5} color="#FFFFFF" ink="#16112E" position={[-4.5, 11.1, -10.75]} size={0.42} />
            <Character look={RECEP2} pose={c.says('recep2') ? gesture(c.t) : idle(c.t)} expr="grin" open={c.says('recep2')} position={[0.6, 0, -6.4]} />
          </FrontDesk>
        </>
      );
    },
    pops: (c) => [{ at: c.at(0, 9), text: '🌕', x: 820, y: 480, size: 150 }, { at: c.at(0, 2), until: c.at(0, 7), text: '🗓️', x: 820, y: 520, size: 130 }],
  },
  steps: {
    sky: NIGHT,
    cam: (c) => {
      const x = mix(-6, 2, c.ramp(0, c.at(1), (v) => v));
      if (c.t >= c.at(1)) return cam(mix3([x + 3, 5, 12], [x + 2.2, 4.6, 10], c.ramp(c.at(1), 30)), [x, 3.4, 1.5], 40);
      return cam([x + 3, 5, 12], [x, 3.6, 1.5], 42);
    },
    World: ({ c }) => {
      const x = mix(-6, 2, c.ramp(0, c.at(1), (v) => v));
      const done = c.t >= c.at(1, 2);
      return (
        <>
          <Lights mode="night" target={[x, 1, 1.5]} spot={[x + 2, 12, 6]} />
          <Street night signs={['GYM', 'GYM', 'GYM 24/7']}>
            <Character look={YOU} pose={done ? flex : c.t >= c.at(1) ? idle(c.t) : walk(c.t, 0.7)} expr={done ? 'grin' : 'tired'} position={[x, 0.4, 1.5]} rotation={[0, c.t >= c.at(1) ? 0.4 : Math.PI / 2, 0]} />
          </Street>
        </>
      );
    },
    Overlay: ({ c }) =>
      c.t >= c.at(1) ? null : (
      <Counters
        c={c}
        top={300}
        rows={[
          { label: 'Gyms tried', value: 14, at: c.at(0, 4) },
          { label: 'Reps', value: 0, at: c.at(0, 6), color: '#FF6B7D' },
          { label: 'Steps', value: 30000, at: c.at(0, 8), frames: 24 },
        ]}
      />
    ),
    sounds: (c) => [
      { at: c.at(0, 4), src: 'pop.wav', volume: 0.5 },
      { at: c.at(0, 6), src: 'pop.wav', volume: 0.5 },
      { at: c.at(0, 8), src: 'pop.wav', volume: 0.5 },
      { at: c.at(1, 2), src: 'ding.wav', volume: 0.4 },
    ],
    pops: (c) => [{ at: c.at(1, 2), text: '🏃', x: 820, y: 900, size: 150 }],
  },
  'app-map': {
    sky: NIGHT,
    cam: () => cam([5, 5, 12], [2, 3.6, 1.5], 42),
    World: () => (
      <>
        <Lights mode="night" target={[2, 1, 1.5]} spot={[4, 12, 6]} />
        <Street night signs={['GYM', 'GYM', 'GYM 24/7']} />
      </>
    ),
    filter: () => 'blur(16px) brightness(0.6) saturate(1.2)',
    sounds: (c) => [
      { at: c.at(0, 0) - 2, src: 'whoosh.wav', volume: 0.45 },
      { at: c.at(0, 3), src: 'boom.wav', volume: 0.35 },
      { at: c.at(0, 10), src: 'pop.wav', volume: 0.4 },
      { at: c.at(0, 13), src: 'pop.wav', volume: 0.4 },
    ],
    Overlay: ({ c }) => (
      <>
        <Logo c={c} at={c.at(0, 3) - 2} top={196} size={96} />
        <Phone
          c={c}
          enter={c.at(0, 0) - 4}
          shots={[{ src: 'map', at: 0 }]}
          zoom={() => ({ s: 1.35, y: 300 })}
          rings={[
            { x: 16, y: 8, w: 80, h: 32, at: c.at(0, 4), until: c.at(0, 7), radius: 16 },
            { x: 168, y: 478, w: 84, h: 33, at: c.at(0, 10), color: '#D9FF43', radius: 16 },
            { x: 260, y: 478, w: 118, h: 33, at: c.at(0, 13), color: '#D9FF43', radius: 16 },
          ]}
        />
      </>
    ),
    captionY: 1460,
  },
  'app-prices': {
    sky: NIGHT,
    cam: () => cam([5, 5, 12], [2, 3.6, 1.5], 42),
    World: () => (
      <>
        <Lights mode="night" target={[2, 1, 1.5]} spot={[4, 12, 6]} />
        <Street night signs={['GYM', 'GYM', 'GYM 24/7']} />
      </>
    ),
    filter: () => 'blur(16px) brightness(0.6) saturate(1.2)',
    sounds: (c) => [
      { at: 0, src: 'whoosh.wav', volume: 0.35 },
      { at: c.at(0, 1), src: 'ding.wav', volume: 0.35 },
    ],
    Overlay: ({ c }) => (
      <>
        <Logo c={c} at={-30} top={196} size={96} />
        <Phone
          c={c}
          shots={[{ src: 'prices', at: 0 }]}
          zoom={() => ({ s: 1.2, x: 200, y: 482 })}
          rings={[
            { x: 14, y: 208, w: 356, h: 46, at: c.at(0, 0), radius: 10 },
            { x: 14, y: 262, w: 330, h: 40, at: c.at(0, 2), color: '#FFD25A', radius: 10 },
          ]}
        />
      </>
    ),
    captionY: 1460,
  },
  'app-ask': {
    sky: NIGHT,
    cam: () => cam([5, 5, 12], [2, 3.6, 1.5], 42),
    World: () => (
      <>
        <Lights mode="night" target={[2, 1, 1.5]} spot={[4, 12, 6]} />
        <Street night signs={['GYM', 'GYM', 'GYM 24/7']} />
      </>
    ),
    filter: () => 'blur(16px) brightness(0.6) saturate(1.2)',
    sounds: (c) => [
      { at: 0, src: 'whoosh.wav', volume: 0.35 },
      { at: c.at(0, 9), src: 'pop.wav', volume: 0.4 },
    ],
    Overlay: ({ c }) => (
      <>
        <Logo c={c} at={-30} top={196} size={96} />
        <Phone
          c={c}
          shots={[{ src: 'call', at: 0 }]}
          zoom={(c) => ({ s: 1.2, y: mix(360, 470, c.ramp(c.at(0, 8), 16)) })}
          rings={[
            { x: 16, y: 120, w: 358, h: 216, at: c.at(0, 0), until: c.at(0, 8), radius: 20, color: '#FFD25A' },
            { x: 16, y: 350, w: 358, h: 255, at: c.at(0, 9), radius: 20 },
          ]}
        />
      </>
    ),
    captionY: 1460,
  },
  monday: {
    sky: INSIDE,
    cam: (c) => {
      const zoom = c.ramp(c.at(2) - 3, 8, inOut);
      return cam(mix3(mix3([4.5, 5.6, 9], [2.6, 4.8, 5.5], c.ramp(0, c.at(2))), [4.5, 7, 0.5], zoom), mix3([0, 3.2, -6.5], [7.5, 7, -9.75], zoom), mix(42, 30, zoom));
    },
    World: ({ c }) => {
      const sit = seated(2.2, -1.25);
      return (
        <>
          <Lights mode="warm" />
          <LivingRoom calendar={'TODAY\nTHURSDAY'} />
          <Character
            look={YOU}
            pose={{ ...sit.pose, armR: [-1.4, -0.1], reachR: 0.65, armL: [-0.3, 0.5], head: [0.25, 0] }}
            expr={c.t >= c.at(2) ? 'shock' : c.t >= c.at(1) ? 'smug' : 'smile'}
            open={c.says('you')}
            position={[0, sit.y, -6.2]}
            holdR={<Phone3D />}
          />
        </>
      );
    },
    sounds: (c) => [
      { at: c.at(0, 2), src: 'pop.wav', volume: 0.4 },
      { at: c.at(0, 5), src: 'pop.wav', volume: 0.4 },
      { at: c.at(2) - 3, src: 'whoosh.wav', volume: 0.5 },
      { at: c.at(2, 2), src: 'wahwah.wav', volume: 0.55 },
    ],
    pops: (c) => [
      { at: c.at(0, 2), until: c.at(1), text: '📍 5 min away', x: 540, y: 420, size: 64, emoji: false, color: '#16112E', bg: '#FFFFFF', rot: -4 },
      { at: c.at(0, 5), until: c.at(1), text: '🟢 Open now', x: 540, y: 560, size: 64, emoji: false, color: '#16112E', bg: '#D9FF43', rot: 3 },
      { at: c.at(2, 2), text: '💀', x: 300, y: 560, size: 160 },
    ],
  },
  end: {
    sky: '#5856D6',
    still: true,
    captions: false,
    cam: () => cam([0, 5, 20], [0, 2, 0]),
    World: () => null,
    Overlay: ({ c }) => <EndCard c={c} tagline={['Find the gym. See the price.', 'Then actually go.']} />,
    sounds: () => [{ at: 0, src: 'end.wav', volume: 0.55, frames: 179 }],
  },
};

export const howMuch: StoryProps = {
  timeline: timeline as Timeline,
  scenes,
  hook: ['POV: you asked a gym', '"how much is it?"'],
  cast: {
    you: { name: 'YOU', color: '#FFE14D' },
    recep: { name: 'FRONT DESK', color: '#FF8FC4' },
    manager: { name: 'REGIONAL MANAGER', color: '#E9E9EF' },
    bouncer: { name: 'BOUNCER', color: '#FF6B7D' },
    recep2: { name: 'ANOTHER GYM', color: '#7FD6C2' },
  },
  music: (at) => [
    { src: 'story.wav', from: 0, to: at('app-map') + 2, volume: 0.2, fadeOut: 8 },
    { src: 'app.wav', from: at('app-map') + 4, to: at('monday') + 196, volume: 0.17, fadeIn: 6, fadeOut: 3 },
  ],
};


