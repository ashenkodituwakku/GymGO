/** "Your memory is the problem": build the workout, log it, beat last time. */

import timeline from '../timelines/LastTime.json';
import type { Timeline } from '../Story';
import { Phone } from '../overlays';
import { Barbell, Burst, Canvas, CORAL, Dumbbell, GOLD, GREY, INDIGO, INK, Label, LIME, Pop, Stairs, stroke } from './art';
import type { FlatProps, FlatScene } from './engine';
import { cta, word } from './shared';

const side = () => ({ x: 130, y: 1470, s: 0.75, face: 'happy' as const });

const Trophy: React.FC = () => (
  <g>
    <path d="M -50 -60 H 50 V -20 C 50 20 25 40 0 40 C -25 40 -50 20 -50 -20 Z" fill={GOLD} {...stroke} />
    <path d="M -50 -45 C -95 -45 -85 5 -45 5 M 50 -45 C 95 -45 85 5 45 5" fill="none" {...stroke} />
    <path d="M 0 40 V 70 M -36 74 H 36" {...stroke} />
  </g>
);

const Clock: React.FC<{ turn: number }> = ({ turn }) => (
  <g>
    <circle r={62} fill="#fff" {...stroke} />
    <path d="M 0 0 V -40" {...stroke} transform={`rotate(${turn})`} />
    <path d="M 0 -62 V -82 M -18 -84 H 18" {...stroke} />
  </g>
);

const scenes: Record<string, FlatScene> = {
  hook: {
    kip: (c) => ({ x: 830, y: 1440, face: c.t < word(c, 'memory', 50) ? 'happy' : 'wow' }),
    Art: ({ c }) => {
      const not = word(c, "isn't", 20);
      const memory = word(c, 'memory', 50);
      const shift = c.ramp(memory - 8, 14);
      return (
        <Canvas>
          <g transform={`translate(${540 - shift * 800} 950) rotate(${-4 - shift * 20})`}>
            <Pop c={c} at={0} x={0} y={0}>
              <rect x={-240} y={-330} width={480} height={660} rx={34} fill="#fff" {...stroke} />
              <rect x={-90} y={-366} width={180} height={70} rx={20} fill={INK} />
              <Label y={-220} size={54}>
                THE PROGRAM
              </Label>
              {[0, 1, 2, 3].map((i) => (
                <g key={i} transform={`translate(-150 ${-90 + i * 100})`}>
                  <circle r={28} fill={LIME} {...stroke} />
                  <rect x={60} y={-14} width={250} height={28} rx={14} fill={GREY} />
                </g>
              ))}
            </Pop>
            <Pop c={c} at={not + 6} x={0} y={0} rot={-14}>
              <rect x={-200} y={-62} width={400} height={124} rx={20} fill="none" stroke="#2FB865" strokeWidth={14} />
              <Label size={72} color="#2FB865">
                IT'S FINE
              </Label>
            </Pop>
          </g>
          {c.t >= memory - 8 && (
            <g transform={`translate(${1400 - shift * 860} 960)`}>
              <circle r={230} fill="#EDEBF6" {...stroke} />
              <path d="M -130 40 C -190 -40 -90 -150 -30 -100 C 0 -170 120 -130 100 -60 C 190 -50 160 80 80 70 C 60 130 -60 130 -70 70 C -100 90 -130 70 -130 40 Z" fill="#F7A8B8" {...stroke} />
              <Label size={110} color={INK}>
                ?
              </Label>
              {[0, 1, 2].map((i) => (
                <Label key={i} x={Math.cos(c.t / 9 + i * 2.1) * 300} y={Math.sin(c.t / 9 + i * 2.1) * 300} size={90} color={GREY}>
                  ?
                </Label>
              ))}
            </g>
          )}
        </Canvas>
      );
    },
    sounds: (c) => [
      { at: word(c, "isn't", 20) + 6, src: 'pop.wav' },
      { at: word(c, 'memory', 50), src: 'buzz.wav', volume: 0.25 },
    ],
  },
  pain: {
    dark: true,
    kip: (c) => ({ x: 540, y: 1515, face: 'sad', s: 0.7, tilt: Math.sin(c.t / 8) * 6 }),
    Art: ({ c }) => (
      <Canvas>
        <g transform="translate(540 1040)">
          <Barbell w={900} />
        </g>
        {[
          [260, 730, '60?', word(c, 'sixty', 30), -10, '#fff'],
          [800, 680, '65?', word(c, 'five', 55), 8, LIME],
          [540, 860, '62.5??', word(c, 'five', 55) + 10, -3, '#fff'],
          [540, 1245, 'DID I EVEN BENCH?', word(c, 'did', 75), 3, CORAL],
        ].map(([x, y, text, at, rot, color], i) => (
          <Pop key={i} c={c} at={at as number} x={x as number} y={(y as number) + Math.sin(c.t / 5 + i) * 10} rot={rot as number}>
            <Label size={(text as string).length > 8 ? 76 : 150} color={color as string}>
              {text as string}
            </Label>
          </Pop>
        ))}
      </Canvas>
    ),
    sounds: (c) => [word(c, 'sixty', 30), word(c, 'five', 55), word(c, 'did', 75)].map((at) => ({ at, src: 'pop.wav' })),
  },
  three: {
    kip: (c) => {
      const i = Math.min(2, Math.max(0, Math.floor((c.t - 18) / 10)));
      return { x: 230 + i * 310, y: 1300 - (200 + i * 130), s: 0.62, face: 'wow' };
    },
    Art: ({ c }) => (
      <Canvas>
        <Stairs c={c} at={4} icons={[<g transform="translate(0 -150)"><Dumbbell s={0.8} color={INDIGO} /></g>, <g transform="translate(0 -160)"><Clock turn={c.t * 9} /></g>, <g transform="translate(0 -160)"><Trophy /></g>]} />
      </Canvas>
    ),
    sounds: () => [4, 10, 16].map((at) => ({ at, src: 'pop.wav' })),
  },
  build: {
    step: 0,
    kip: side,
    Art: ({ c }) => {
      const tap = word(c, 'tap', 20);
      const made = word(c, "workout's", 55);
      return (
        <>
          <Phone
            c={c}
            enter={2}
            width={510}
            top={500}
            shots={[
              { src: 'n-build-picker', at: 0 },
              { src: 'n-build-chest', at: tap + 6 },
              { src: 'n-build-plan', at: made - 4 },
            ]}
            taps={[{ x: 108, y: 395, at: tap + 4 }]}
            rings={[{ x: 16, y: 160, w: 358, h: 218, at: made + 4, radius: 18, color: LIME }]}
          />
          <Canvas>
            <Burst c={c} at={made} x={540} y={900} />
          </Canvas>
        </>
      );
    },
    sounds: (c) => [
      { at: word(c, 'tap', 20) + 4, src: 'tap.wav' },
      { at: word(c, "workout's", 55) - 4, src: 'sparkle.wav', volume: 0.35 },
    ],
  },
  log: {
    step: 1,
    kip: side,
    Art: ({ c }) => {
      const tick = word(c, 'tick', 20);
      const timer = word(c, 'timer', 55);
      return (
        <>
          <Phone
            c={c}
            width={510}
            top={500}
            shots={[
              { src: 'n-log-typed', at: 0 },
              { src: 'n-log-rest', at: tick + 8 },
            ]}
            taps={[{ x: 335, y: 443, at: tick + 5 }]}
            rings={[{ x: 12, y: 772, w: 366, h: 58, at: timer, radius: 22, color: LIME }]}
          />
          <Canvas>
            <Pop c={c} at={timer} x={900} y={760}>
              <g transform="scale(1.5)">
                <Clock turn={(c.t - timer) * 12} />
              </g>
            </Pop>
          </Canvas>
        </>
      );
    },
    sounds: (c) => [
      { at: word(c, 'tick', 20) + 5, src: 'tap.wav' },
      { at: word(c, 'timer', 55), src: 'tick.wav', volume: 0.3, frames: 45 },
    ],
  },
  beat: {
    step: 2,
    kip: (c) => ({ ...side(), face: c.t >= word(c, 'gold', 110) - 4 ? 'wow' : 'happy' }),
    Art: ({ c }) => {
      const gold = word(c, 'gold', 110) - 6;
      return (
        <>
          <Phone
            c={c}
            width={510}
            top={500}
            shots={[
              { src: 'n-log-start', at: 0 },
              { src: 'n-log-gold', at: gold },
            ]}
            rings={[
              { x: 28, y: 386, w: 250, h: 24, at: word(c, 'last', 40), until: gold, radius: 6, color: INDIGO },
              { x: 16, y: 419, w: 358, h: 48, at: gold + 4, radius: 10, color: GOLD },
            ]}
          />
          <Canvas>
            <Pop c={c} at={word(c, 'heavier', 80)} x={900} y={720} rot={8}>
              <path d="M 0 -90 L 75 0 H 30 V 90 H -30 V 0 H -75 Z" fill={LIME} {...stroke} />
            </Pop>
            <Pop c={c} at={gold} x={900} y={1100}>
              <g transform="scale(1.5)">
                <Trophy />
              </g>
            </Pop>
            <Burst c={c} at={gold} x={540} y={900} n={60} />
          </Canvas>
        </>
      );
    },
    sounds: (c) => [
      { at: word(c, 'last', 40), src: 'pop.wav' },
      { at: word(c, 'gold', 110) - 6, src: 'ding.wav', volume: 0.45 },
      { at: word(c, 'gold', 110) - 4, src: 'sparkle.wav', volume: 0.35 },
    ],
  },
  payoff: {
    kip: (c) => {
      const i = Math.min(3, Math.max(0, Math.floor((c.t - 8) / 9)));
      return { x: 190 + i * 235, y: 1330 - (170 + i * 140), s: 0.8, face: i === 3 ? 'wink' : 'happy' };
    },
    Art: ({ c }) => (
      <Canvas>
        {[0, 1, 2, 3].map((i) => {
          const h = (170 + i * 140) * c.pop(i * 6, 12);
          return (
            <g key={i}>
              <rect x={90 + i * 235} y={1330 - h} width={200} height={h} rx={20} fill={i === 3 ? INDIGO : GREY} {...stroke} />
              <Label x={190 + i * 235} y={1385} size={40} color="#77748A">
                {`WK ${i + 1}`}
              </Label>
            </g>
          );
        })}
      </Canvas>
    ),
    sounds: () => [0, 6, 12, 18].map((at) => ({ at, src: 'pop.wav', volume: 0.35 })),
  },
  cta,
};

export const lastTime: FlatProps = {
  timeline: timeline as Timeline,
  scenes,
  steps: ['BUILD', 'LOG', 'BEAT'],
  keywords: ['memory', 'three', 'build', 'log', 'beat', 'gold', 'heavier', 'adding', 'gym', 'never'],
};
