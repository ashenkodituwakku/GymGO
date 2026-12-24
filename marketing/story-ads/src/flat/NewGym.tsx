/** "Somewhere new?": find a gym, see what a visit costs, know what to ask. */

import timeline from '../timelines/NewGym.json';
import type { Timeline } from '../Story';
import { Phone } from '../overlays';
import { Bubble, Burst, Canvas, Check, CORAL, GREY, INDIGO, INK, Label, LIME, Lock, Person, Pin, Pop, Stairs, stroke, Tag } from './art';
import type { FlatProps, FlatScene } from './engine';
import { cta, word } from './shared';

const side = () => ({ x: 130, y: 1470, s: 0.75, face: 'happy' as const });

const Door: React.FC<{ x: number; open?: number }> = ({ x, open = 0 }) => (
  <g transform={`translate(${x} 1340)`}>
    <rect x={-125} y={-520} width={250} height={520} rx={18} fill="#2A2933" stroke="#6B697A" strokeWidth={8} />
    <rect x={-105} y={-500} width={210 * (1 - open * 0.8)} height={500} rx={10} fill={INDIGO} {...stroke} />
    <circle cx={105 * (1 - open * 1.6) - 26} cy={-250} r={14} fill={LIME} />
  </g>
);

const scenes: Record<string, FlatScene> = {
  hook: {
    kip: (c) => ({ x: 540, y: 1440, face: c.t < word(c, "nobody's", 70) ? 'happy' : 'wow' }),
    Art: ({ c }) => {
      const nobody = word(c, "nobody's", 70);
      const away = c.ramp(nobody, 14);
      return (
        <Canvas>
          <g transform={`translate(0 ${-away * 60}) scale(1)`} opacity={1 - away * 0.85}>
            {[
              [260, 640, 'PUSH PULL LEGS', 430, 2, -5],
              [760, 790, 'UPPER LOWER', 380, 12, 4],
              [320, 940, 'BRO SPLIT', 320, word(c, 'workout', 30), -3],
              [760, 1080, 'FULL BODY', 320, word(c, 'splits', 40), 5],
            ].map(([x, y, text, w, at, rot], i) => (
              <Pop key={i} c={c} at={at as number} x={(x as number) + Math.sin(c.t / 4 + i) * 6} y={y as number} rot={rot as number}>
                <Bubble w={w as number} h={120} text={text as string} color={i % 2 ? INDIGO : '#fff'} ink={i % 2 ? '#fff' : INK} tail={i % 2 ? 1 : -1} />
              </Pop>
            ))}
            {[170, 330, 750, 910].map((x, i) => (
              <Person key={x} x={x} y={1330 + Math.sin(c.t / 3 + i * 2) * 8} />
            ))}
          </g>
          {c.t >= nobody && (
            <g transform={`translate(540 ${-200 + 1220 * Math.min(1, c.pop(nobody, 13))})`}>
              <Pin s={3} color={CORAL} />
              <Label y={-300} size={130} color={CORAL}>
                ?
              </Label>
            </g>
          )}
        </Canvas>
      );
    },
    sounds: (c) => [
      { at: 2, src: 'pop.wav' },
      { at: 12, src: 'pop.wav' },
      { at: word(c, 'workout', 30), src: 'pop.wav' },
      { at: word(c, "nobody's", 70), src: 'scratch.wav', volume: 0.3 },
    ],
  },
  pain: {
    dark: true,
    kip: () => ({ x: 540, y: 1480, face: 'sad', s: 0.85 }),
    Art: ({ c }) => {
      const lock = word(c, 'let', 30);
      const cost = word(c, 'cost', 70);
      return (
        <Canvas>
          {[220, 540, 860].map((x, i) => (
            <g key={x}>
              <Pop c={c} at={2 + i * 4} x={0} y={0}>
                <Door x={x} />
              </Pop>
              <Pop c={c} at={lock + i * 3} x={x} y={1060}>
                <Lock />
              </Pop>
              <Pop c={c} at={word(c, 'gym', 20) + i * 3} x={x} y={740}>
                <Label size={120} color="#8D8B9C">
                  ?
                </Label>
              </Pop>
            </g>
          ))}
          <Pop c={c} at={cost} x={540} y={900} rot={Math.sin((c.t - cost) / 5) * 9 * Math.max(0, 1 - (c.t - cost) / 40)}>
            <Tag s={1.6} text="$ ?" />
          </Pop>
        </Canvas>
      );
    },
    sounds: (c) => [
      { at: word(c, 'let', 30), src: 'clunk.wav', volume: 0.4 },
      { at: word(c, 'cost', 70), src: 'dun.wav', volume: 0.3 },
    ],
  },
  three: {
    kip: (c) => {
      const i = Math.min(2, Math.max(0, Math.floor((c.t - 18) / 10)));
      const hop = c.t > 18 && c.t < 48 ? Math.sin((((c.t - 18) % 10) / 10) * Math.PI) * 60 : 0;
      return { x: 230 + i * 310, y: 1300 - (200 + i * 130) - hop, s: 0.62, face: 'wow' };
    },
    Art: ({ c }) => (
      <Canvas>
        <Stairs c={c} at={4} icons={[<Pin s={0.9} />, <Tag s={0.7} text="$" />, <Bubble w={150} h={110} text="?" size={70} />].map((icon, i) => <g key={i} transform={i === 0 ? 'translate(0 -130)' : 'translate(0 -150)'}>{icon}</g>)} />
      </Canvas>
    ),
    sounds: () => [4, 10, 16].map((at) => ({ at, src: 'pop.wav' })),
  },
  find: {
    step: 0,
    kip: side,
    Art: ({ c }) => (
      <>
        <Canvas>
          {[
            [160, 700, 0],
            [910, 640, 4],
            [140, 1080, 8],
            [930, 980, 12],
          ].map(([x, y, d], i) => (
            <Pop key={i} c={c} at={word(c, 'gyms', 20) + d!} x={x!} y={y! + Math.sin(c.t / 6 + i) * 8}>
              <Pin s={1.1} color={i % 2 ? CORAL : INDIGO} />
            </Pop>
          ))}
        </Canvas>
        <Phone c={c} enter={2} width={510} top={500} shots={[{ src: 'map', at: 0 }]} zoom={() => ({ s: 1.35, y: 300 })} rings={[{ x: 178, y: 194, w: 34, h: 34, at: word(c, 'near', 30), radius: 17, color: INDIGO }]} />
      </>
    ),
    sounds: (c) => [0, 4, 8, 12].map((d) => ({ at: word(c, 'gyms', 20) + d, src: 'pop.wav', volume: 0.35 })),
  },
  price: {
    step: 1,
    kip: side,
    Art: ({ c }) => {
      const where = word(c, 'where', 80);
      return (
        <>
          <Phone
            c={c}
            width={510}
            top={500}
            shots={[{ src: 'prices', at: 0 }]}
            zoom={() => ({ s: 1.2, x: 200, y: 482 })}
            covers={[{ x: 12, y: 262, w: 300, h: 34, text: "Gym's own website ✓", bg: '#EEEDFB', color: INDIGO, size: 14 }]}
            rings={[
              { x: 14, y: 208, w: 356, h: 46, at: word(c, 'cost', 20), radius: 10, color: INDIGO },
              { x: 14, y: 262, w: 302, h: 34, at: where, radius: 10, color: CORAL },
            ]}
          />
          <Canvas>
            <Pop c={c} at={word(c, 'cost', 20)} x={880} y={720} rot={10 + Math.sin(c.t / 7) * 6}>
              <Tag s={0.85} text="$" />
            </Pop>
            <Pop c={c} at={where + 8} x={900} y={1230} rot={-8}>
              <Check s={1.1} />
            </Pop>
          </Canvas>
        </>
      );
    },
    sounds: (c) => [
      { at: word(c, 'cost', 20), src: 'ding.wav', volume: 0.3 },
      { at: word(c, 'where', 80), src: 'pop.wav' },
    ],
  },
  ask: {
    step: 2,
    kip: side,
    Art: ({ c }) => (
      <>
        <Phone c={c} width={510} top={500} shots={[{ src: 'collect-ready', at: 0 }]} zoom={() => ({ s: 1.2, y: 330 })} rings={[{ x: 16, y: 214, w: 358, h: 172, at: word(c, 'exact', 20), radius: 18, color: INDIGO }]} />
        <Canvas>
          {[
            [165, 660, -1, 0],
            [915, 800, 1, 8],
            [160, 1020, -1, 16],
          ].map(([x, y, tail, d], i) => (
            <Pop key={i} c={c} at={word(c, 'questions', 30) + d!} x={x!} y={y!}>
              <Bubble w={150} h={120} text="?" size={76} color={i === 1 ? LIME : '#fff'} tail={tail!} />
            </Pop>
          ))}
        </Canvas>
      </>
    ),
    sounds: (c) => [0, 8, 16].map((d) => ({ at: word(c, 'questions', 30) + d, src: 'pop.wav', volume: 0.35 })),
  },
  payoff: {
    kip: (c) => ({ x: 540 + c.ramp(16, 30) * 0, y: 1340 - Math.max(0, Math.sin((c.t - 20) / 6)) * 50 * (c.t > 20 ? 1 : 0), s: 1.1, face: 'wink' }),
    Art: ({ c }) => (
      <Canvas>
        <g transform="translate(540 1340) scale(1.45)">
          <rect x={-150} y={-540} width={300} height={540} rx={22} fill={INK} />
          <rect x={-125} y={-515} width={250} height={515} rx={10} fill="#FFF3C9" />
          <path d={`M -125 -515 L ${-125 - 130 * c.ramp(4, 16)} ${-485} V 30 L -125 0 Z`} fill={INDIGO} {...stroke} />
        </g>
        <rect x={60} y={1340} width={960} height={10} rx={5} fill={INK} />
        <Pop c={c} at={word(c, 'knowing', 30)} x={850} y={700} rot={8}>
          <Check s={1.8} />
        </Pop>
        <Burst c={c} at={word(c, 'knowing', 30)} x={850} y={700} />
        <Pop c={c} at={word(c, 'guessing', 45)} x={220} y={760} rot={-10}>
          <Label size={170} color={GREY}>
            ?
          </Label>
          <path d="M -80 70 L 80 -70" stroke={CORAL} strokeWidth={20} strokeLinecap="round" />
        </Pop>
      </Canvas>
    ),
    sounds: (c) => [{ at: word(c, 'knowing', 30), src: 'sparkle.wav', volume: 0.35 }],
  },
  cta,
};

export const newGym: FlatProps = {
  timeline: timeline as Timeline,
  scenes,
  steps: ['FIND', 'PRICE', 'ASK'],
  keywords: ['gymgo', 'three', 'find', 'price', 'ask', 'gym', 'cost', 'knowing', 'train', 'map'],
};

