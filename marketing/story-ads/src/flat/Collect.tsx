/** "Your gym visits should be collectible": check in, get a card, come back and roll again. */

import timeline from '../timelines/Collect.json';
import type { Timeline } from '../Story';
import { Phone } from '../overlays';
import { Barbell, Burst, Canvas, Check, CORAL, Dumbbell, GOLD, GREY, INDIGO, INK, Label, LIME, Pin, Pop, Stairs, stroke } from './art';
import type { FlatProps, FlatScene } from './engine';
import { cta, word } from './shared';

const side = () => ({ x: 130, y: 1470, s: 0.75, face: 'happy' as const });
const TIERS = [
  ['COMMON', '#B9B7C6'],
  ['UNCOMMON', '#3BB56B'],
  ['RARE', '#3F86F0'],
  ['EPIC', '#9A55E0'],
  ['LEGENDARY', GOLD],
] as const;

/** A collectible card of our own drawing, 330 x 460, centred. */
const Card: React.FC<{ tier: number; shine?: number; blank?: boolean }> = ({ tier, shine = -1, blank }) => {
  const [name, color] = TIERS[tier]!;
  return (
    <g>
      <rect x={-165} y={-230} width={330} height={460} rx={34} fill={color} {...stroke} />
      <rect x={-135} y={-200} width={270} height={300} rx={20} fill="#fff" {...stroke} />
      <g transform="translate(0 -50)">{blank ? <Label size={120} color={GREY}>?</Label> : <Dumbbell s={0.9} color={INDIGO} />}</g>
      <Label y={160} size={name.length > 8 ? 40 : 48}>
        {name}
      </Label>
      {shine >= 0 && shine <= 1 && <path d={`M ${-165 + shine * 420 - 90} -226 h 60 L ${-165 + shine * 420 - 130} 226 h -60 Z`} fill="#fff" opacity={0.55} />}
    </g>
  );
};

const Cup: React.FC<{ on: boolean }> = ({ on }) => (
  <g>
    <circle r={58} fill={on ? '#C98A4B' : '#fff'} {...stroke} strokeDasharray={on ? undefined : '16 16'} />
    {on && <path d="M -24 -14 h 40 v 24 a 20 20 0 0 1 -40 0 Z M 16 -8 a 14 14 0 0 1 0 28" fill="#fff" stroke="#fff" strokeWidth={4} />}
  </g>
);

const scenes: Record<string, FlatScene> = {
  hook: {
    kip: (c) => ({ x: 540, y: 1480, s: 0.85, face: c.t < word(c, 'nothing', 110) ? 'happy' : 'sad' }),
    Art: ({ c }) => {
      const flight = word(c, 'flight', 55);
      const visits = word(c, 'visits', 100);
      return (
        <Canvas>
          <Pop c={c} at={0} x={310} y={720} rot={-5}>
            <rect x={-220} y={-160} width={510} height={320} rx={30} fill="#F3E3CF" {...stroke} />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <g key={i} transform={`translate(${-130 + (i % 3) * 130} ${-60 + Math.floor(i / 3) * 125})`}>
                <Cup on={c.t > word(c, 'coffee', 12) + i * 4} />
              </g>
            ))}
          </Pop>
          <Pop c={c} at={flight - 4} x={760} y={830} rot={6}>
            <rect x={-220} y={-130} width={510} height={260} rx={30} fill={INDIGO} {...stroke} />
            <path d="M -110 10 L 90 -60 L 40 70 L 5 25 Z" fill="#fff" {...stroke} />
            <Label y={95} size={56} color="#fff">
              {`${Math.min(2400, Math.max(0, (c.t - flight) * 90))} PTS`}
            </Label>
          </Pop>
          <Pop c={c} at={visits - 12} x={540} y={1110} rot={-2}>
            <rect x={-300} y={-150} width={600} height={280} rx={30} fill="#fff" {...stroke} strokeDasharray="28 22" />
            <g transform="translate(-160 -10)">
              <Dumbbell s={0.8} color={GREY} />
            </g>
            <Label x={110} y={-20} size={150} color={CORAL}>
              0
            </Label>
          </Pop>
        </Canvas>
      );
    },
    sounds: (c) => [
      ...[0, 4, 8, 12, 16, 20].map((d) => ({ at: word(c, 'coffee', 12) + d, src: 'tap.wav', volume: 0.3 })),
      { at: word(c, 'flight', 55) - 4, src: 'ding.wav', volume: 0.3 },
      { at: word(c, 'nothing', 120), src: 'wahwah.wav', volume: 0.35 },
    ],
  },
  pain: {
    dark: true,
    kip: (c) => ({ x: 120 + ((c.t * 9) % 840), y: 1505, s: 0.75, face: 'sad' }),
    Art: ({ c }) => (
      <Canvas>
        {[0, 1, 2].map((i) => (
          <Pop key={i} c={c} at={i * 18} x={220 + i * 320} y={900}>
            <rect x={-130} y={-230} width={260} height={460} rx={24} fill="#22212B" stroke="#6B697A" strokeWidth={8} />
            <Label y={-160} size={44} color="#8D8B9C">
              {['MON', 'WED', 'FRI'][i]!}
            </Label>
            <rect x={-70} y={-90} width={140} height={240} rx={10} fill="#34323F" stroke="#8D8B9C" strokeWidth={7} />
            <circle cx={42} cy={40} r={10} fill="#8D8B9C" />
          </Pop>
        ))}
        <rect x={60} y={1505} width={960} height={8} fill="#6B697A" />
        <Pop c={c} at={word(c, 'nothing', 60)} x={540} y={1215}>
          <Label size={84} color={CORAL}>
            NOTHING TO SHOW
          </Label>
        </Pop>
      </Canvas>
    ),
    sounds: () => [0, 18, 36].map((at) => ({ at, src: 'clunk.wav', volume: 0.3 })),
  },
  three: {
    kip: (c) => {
      const i = Math.min(2, Math.max(0, Math.floor((c.t - 18) / 10)));
      return { x: 230 + i * 310, y: 1300 - (200 + i * 130), s: 0.62, face: 'wow' };
    },
    Art: ({ c }) => (
      <Canvas>
        <Stairs
          c={c}
          at={4}
          icons={[
            <g transform="translate(0 -40)">
              <Pin s={0.9} />
            </g>,
            <g transform="translate(0 -150) scale(0.42) rotate(-6)">
              <Card tier={2} />
            </g>,
            <g transform="translate(0 -150) scale(0.42) rotate(8)">
              <Card tier={4} />
            </g>,
          ]}
        />
      </Canvas>
    ),
    sounds: () => [4, 10, 16].map((at) => ({ at, src: 'pop.wav' })),
  },
  check: {
    step: 0,
    kip: side,
    Art: ({ c }) => {
      const tap = word(c, 'tap', 20);
      const there = word(c, 'checks', 55);
      return (
        <>
          <Phone
            c={c}
            enter={2}
            width={510}
            top={500}
            shots={[
              { src: 'collect-ready', at: 0 },
              { src: 'collect-12', at: there },
            ]}
            zoom={() => ({ s: 1.15, y: 560 })}
            taps={[{ x: 195, y: 610, at: tap + 8 }]}
            covers={[{ x: 22, y: 766, w: 230, h: 28, text: "You're checked in ✓", size: 14, bg: '#E8FBEF', color: '#1E8E4E', at: there }]}
          />
          <Canvas>
            <Pop c={c} at={there + 8} x={900} y={760} rot={8}>
              <Check s={1.4} />
            </Pop>
            <Pop c={c} at={tap} x={910} y={1100}>
              <Pin s={1.2} color={CORAL} />
            </Pop>
          </Canvas>
        </>
      );
    },
    sounds: (c) => [
      { at: word(c, 'tap', 20) + 8, src: 'tap.wav' },
      { at: word(c, 'checks', 55) + 8, src: 'ding.wav', volume: 0.35 },
    ],
  },
  card: {
    step: 1,
    kip: (c) => ({ x: 540, y: 1480, s: 0.75, face: c.t > 20 ? 'wow' : 'happy' }),
    Art: ({ c }) => {
      const every = word(c, 'every', 45);
      const flip = (at: number) => Math.abs(Math.cos(Math.min(1, Math.max(0, (c.t - at) / 10)) * Math.PI));
      return (
        <Canvas>
          {[
            [260, 790, 0, every, -10],
            [820, 790, 1, every + 8, 10],
          ].map(([x, y, tier, at, rot], i) => (
            <Pop key={i} c={c} at={at!} x={x!} y={y!} rot={rot!}>
              <g transform="scale(0.72)">
                <Card tier={tier!} />
              </g>
            </Pop>
          ))}
          <Pop c={c} at={word(c, 'get', 8)} x={540} y={980}>
            <g transform={`scale(${Math.max(0.04, flip(word(c, 'card', 20))) * 1.25} 1.25)`}>
              <Card tier={2} blank={c.t < word(c, 'card', 20) + 5} shine={(c.t - word(c, 'card', 20) - 8) / 14} />
            </g>
          </Pop>
          <Burst c={c} at={word(c, 'card', 20) + 6} x={540} y={980} />
        </Canvas>
      );
    },
    sounds: (c) => [
      { at: word(c, 'card', 20), src: 'whoosh.wav', volume: 0.4 },
      { at: word(c, 'card', 20) + 6, src: 'sparkle.wav', volume: 0.35 },
      { at: word(c, 'every', 45), src: 'pop.wav' },
      { at: word(c, 'every', 45) + 8, src: 'pop.wav' },
    ],
  },
  roll: {
    step: 2,
    kip: (c) => ({ x: 170, y: 1505, s: 0.8, face: c.t > word(c, 'best', 120) ? 'wink' : 'wow' }),
    Art: ({ c }) => {
      const from = word(c, 'rolls', 70) - 8;
      const to = word(c, 'best', 130);
      // Spins up through the rarities and settles on the best.
      const k = Math.min(1, Math.max(0, (c.t - from) / Math.max(1, to - from)));
      const tier = c.t < from ? 0 : k >= 1 ? 3 : Math.floor((1 - (1 - k) ** 2) * 18) % 5;
      return (
        <Canvas>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i} transform={`translate(${160 + i * 190} 1225)`} opacity={tier === i ? 1 : 0.3}>
              <rect x={-78} y={-34} width={156} height={68} rx={34} fill={TIERS[i]![1]} {...stroke} />
              <Label size={i === 4 ? 21 : i === 1 ? 23 : 28}>{TIERS[i]![0]}</Label>
            </g>
          ))}
          <g transform={`translate(540 870) rotate(${k > 0 && k < 1 ? Math.sin(c.t * 1.6) * 5 : 0}) scale(${1.3 + (k >= 1 ? 0.15 * Math.max(0, 1 - (c.t - to) / 10) : 0)})`}>
            <Card tier={tier} shine={(c.t - to - 4) / 14} />
          </g>
          <Burst c={c} at={to} x={540} y={870} n={50} />
          <Pop c={c} at={word(c, 'day', 40)} x={900} y={650} rot={10}>
            <rect x={-80} y={-80} width={160} height={160} rx={28} fill="#fff" {...stroke} />
            <rect x={-80} y={-80} width={160} height={50} rx={20} fill={CORAL} {...stroke} />
            <Label y={24} size={52}>
              DAILY
            </Label>
          </Pop>
        </Canvas>
      );
    },
    sounds: (c) => [
      { at: word(c, 'rolls', 70) - 8, src: 'tick.wav', volume: 0.35, frames: Math.max(15, word(c, 'best', 130) - word(c, 'rolls', 70) + 8) },
      { at: word(c, 'best', 130), src: 'ding.wav', volume: 0.4 },
    ],
  },
  payoff: {
    kip: (c) => ({ x: 540, y: 1470, s: 0.85, face: c.t > word(c, 'lovely', 110) ? 'wink' : 'happy' }),
    Art: ({ c }) => {
      const gold = word(c, 'gold', 75);
      const leg = word(c, 'leg', 95);
      return (
        <Canvas>
          <Pop c={c} at={2} x={540} y={850}>
            <g transform="scale(1.3)">
              <Card tier={c.t >= gold ? 4 : 1} shine={(c.t - gold) / 16} />
            </g>
          </Pop>
          <Burst c={c} at={gold} x={540} y={850} n={60} />
          <Pop c={c} at={leg} x={540} y={1200}>
            <g transform="scale(0.55)">
              <Barbell w={900} />
            </g>
          </Pop>
        </Canvas>
      );
    },
    sounds: (c) => [{ at: word(c, 'gold', 75), src: 'sparkle.wav', volume: 0.4 }],
  },
  cta,
};

export const collect: FlatProps = {
  timeline: timeline as Timeline,
  scenes,
  steps: ['CHECK IN', 'GET A CARD', 'ROLL'],
  keywords: ['gymgo', 'three', 'nothing', 'card', 'gym', 'gold', 'best', 'rolls', 'luck', 'here'],
};

