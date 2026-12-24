/** What the three reels share: the closing comment-and-link scene, a phone beside its art, and word lookups. */

import { Img, staticFile } from 'remotion';
import type { Ctx } from '../Story';
import { Burst, Canvas, INDIGO, INK, Label, LIME, Pop, stroke } from './art';
import type { FlatScene } from './engine';

/** The frame (in the shot) when line 0's first word starting with `w` is said. */
export const word = (c: Ctx, w: string, fallback = 0) => {
  const found = c.lines[0]?.words.find((x) => x.w.toLowerCase().replace(/[^a-z0-9']/g, '').startsWith(w));
  return found ? Math.round(found.s) : fallback;
};

export const cta: FlatScene = {
  kip: (c) => ({ x: 540, y: 820, s: 1.05, face: c.t > word(c, 'link', 40) ? 'wink' : 'happy' }),
  Art: ({ c }) => {
    const typed = 'GYM'.slice(0, Math.max(0, Math.floor((c.t - word(c, 'gym', 8)) / 4) + 1));
    const sent = word(c, 'link', 40);
    return (
      <>
        <Canvas>
          <Pop c={c} at={4} x={540} y={910}>
            <rect x={-360} y={-80} width={720} height={160} rx={80} fill="#fff" {...stroke} />
            <circle cx={-270} r={50} fill="#D8D6E2" />
            <circle cx={-270} cy={-14} r={18} fill="#8A879A" />
            <path d="M -298 30 c 6 -34 50 -34 56 0 Z" fill="#8A879A" />
            <Label x={-70} size={76} color={INDIGO}>
              {c.t >= word(c, 'gym', 8) ? typed : ''}
            </Label>
            <g transform={`translate(270 0) scale(${c.t >= sent ? 1 + 0.25 * Math.max(0, 1 - (c.t - sent) / 6) : 1})`}>
              <circle r={52} fill={c.t >= sent ? INDIGO : '#C9C7D4'} />
              <path d="M 0 22 V -20 M -20 -2 L 0 -22 L 20 -2" fill="none" stroke="#fff" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </Pop>
          <Burst c={c} at={sent} x={810} y={910} />
          <Pop c={c} at={14} x={540} y={1290}>
            <rect x={-380} y={-72} width={760} height={144} rx={72} fill={INK} />
            <Label size={64} color={LIME}>
              app.gymgo.site
            </Label>
          </Pop>
          <Pop c={c} at={20} x={540} y={1430}>
            <Label size={34} weight={700} color="#6C697D">
              Free for gyms in your country · any browser
            </Label>
          </Pop>
        </Canvas>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1035, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 28, fontFamily: 'Inter', fontWeight: 900, fontSize: 104, color: INK, transform: `scale(${c.pop(10)})` }}>
          <Img src={staticFile('icon.png')} style={{ width: 130, height: 130, borderRadius: 30 }} />
          GymGO
        </div>
      </>
    );
  },
  sounds: (c) => [
    { at: word(c, 'gym', 8), src: 'tap.wav' },
    { at: word(c, 'link', 40), src: 'sparkle.wav', volume: 0.35 },
  ],
};
