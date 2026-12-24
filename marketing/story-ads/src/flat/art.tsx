/**
 * The flat explainer kit: the mascot (Kip, a kettlebell), the palette, the
 * paper, and the small drawn things the scenes are made of. Everything is SVG
 * on a 1080 x 1920 canvas.
 */

import { AbsoluteFill } from 'remotion';
import type { Ctx } from '../Story';

export const INK = '#15131C';
export const PAPER = '#FBFAF6';
export const NIGHT = '#121118';
export const INDIGO = '#5856D6';
export const LIME = '#C8F031';
export const CORAL = '#F2555A';
export const GREY = '#CFCDD8';
export const GOLD = '#F5B82E';

/** The line weight everything is drawn with. */
export const stroke = { stroke: INK, strokeWidth: 8, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export const Canvas: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill>
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ overflow: 'visible', fontFamily: 'Inter', fontWeight: 900 }}>
      {children}
    </svg>
  </AbsoluteFill>
);

/** Something that springs in at frame `at`, about the point (x, y). */
export const Pop: React.FC<{ c: Ctx; at: number; x: number; y: number; rot?: number; children: React.ReactNode }> = ({ c, at, x, y, rot = 0, children }) => {
  const p = c.pop(at, 11);
  if (c.t < at) return null;
  return <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${p})`}>{children}</g>;
};

export const Label: React.FC<{ x?: number; y?: number; size?: number; color?: string; weight?: number; children: React.ReactNode }> = ({ x = 0, y = 0, size = 48, color = INK, weight = 900, children }) => (
  <text x={x} y={y} fontSize={size} fontWeight={weight} fill={color} textAnchor="middle" dominantBaseline="central">
    {children}
  </text>
);

export type Face = 'happy' | 'wow' | 'sad' | 'wink';

/** Kip: a kettlebell with eyes and feet. (0, 0) is between its feet; about 190 wide. */
export const Kip: React.FC<{ x: number; y: number; s?: number; face?: Face; squash?: number; tilt?: number; t: number; dark?: boolean }> = ({ x, y, s = 1, face = 'happy', squash = 0, tilt = 0, t, dark }) => {
  const blink = t % 70 < 4;
  const eye = (ex: number) =>
    blink || (face === 'wink' && ex > 0) ? (
      <path d={`M ${ex - 16} -88 q 16 14 32 0`} fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" />
    ) : (
      <g>
        <ellipse cx={ex} cy={-90} rx={18} ry={face === 'wow' ? 25 : 21} fill="#fff" />
        <circle cx={ex + 3} cy={face === 'sad' ? -83 : -88} r={9} fill={INK} />
      </g>
    );
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s * (1 + squash * 0.18)} ${s * (1 - squash * 0.18)})`}>
      <path d="M -52 -170 C -62 -262 62 -262 52 -170" fill="none" stroke={INK} strokeWidth={34} strokeLinecap="round" />
      <path d="M -52 -170 C -62 -262 62 -262 52 -170" fill="none" stroke={INDIGO} strokeWidth={16} strokeLinecap="round" />
      <path d="M -40 -185 C -110 -160 -118 -50 -70 -20 L 70 -20 C 118 -50 110 -160 40 -185 Z" fill={INDIGO} {...stroke} />
      <rect x={-58} y={-22} width={40} height={24} rx={10} fill={dark ? '#8D8B9C' : INK} />
      <rect x={18} y={-22} width={40} height={24} rx={10} fill={dark ? '#8D8B9C' : INK} />
      {eye(-30)}
      {eye(30)}
      {face === 'sad' ? (
        <path d="M -20 -40 q 20 -18 40 0" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" />
      ) : face === 'wow' ? (
        <ellipse cx={0} cy={-46} rx={13} ry={16} fill={INK} />
      ) : (
        <path d="M -22 -52 q 22 24 44 0" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" />
      )}
      <rect x={-78} y={-128} width={14} height={46} rx={7} fill={LIME} opacity={0.95} />
    </g>
  );
};

export const Person: React.FC<{ x: number; y: number; s?: number; color?: string }> = ({ x, y, s = 1, color = INK }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={color} stroke="#fff" strokeWidth={5}>
    <path d="M -50 90 v -40 c 0 -68 100 -68 100 0 v 40 Z" />
    <circle cx={0} cy={-40} r={36} />
  </g>
);

export const Pin: React.FC<{ s?: number; color?: string }> = ({ s = 1, color = INDIGO }) => (
  <g transform={`scale(${s})`}>
    <path d="M 0 0 C -20 -34 -54 -56 -54 -100 a 54 54 0 1 1 108 0 C 54 -56 20 -34 0 0 Z" fill={color} {...stroke} />
    <circle cx={0} cy={-100} r={20} fill="#fff" />
  </g>
);

export const Tag: React.FC<{ s?: number; color?: string; text: string }> = ({ s = 1, color = LIME, text }) => (
  <g transform={`scale(${s})`}>
    <path d="M -110 -60 H 70 L 130 0 L 70 60 H -110 Z" fill={color} {...stroke} />
    <circle cx={78} cy={0} r={12} fill={PAPER} {...stroke} />
    <Label x={-22} size={66}>
      {text}
    </Label>
  </g>
);

export const Bubble: React.FC<{ w: number; h: number; text: string; color?: string; ink?: string; size?: number; tail?: number }> = ({ w, h, text, color = '#fff', ink = INK, size = 46, tail = -1 }) => (
  <g>
    <path d={`M ${tail * w * 0.22} ${h / 2 - 4} l ${tail * 26} 44 l ${-tail * 62} -44 Z`} fill={color} {...stroke} />
    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={34} fill={color} {...stroke} />
    <rect x={tail * w * 0.22 - (tail > 0 ? -26 : 26) - 20} y={h / 2 - 12} width={40} height={9} fill={color} />
    <Label size={size} color={ink}>
      {text}
    </Label>
  </g>
);

export const Dumbbell: React.FC<{ s?: number; color?: string }> = ({ s = 1, color = INK }) => (
  <g transform={`scale(${s})`} fill={color}>
    <rect x={-70} y={-12} width={140} height={24} rx={8} />
    {[-1, 1].map((d) => (
      <g key={d}>
        <rect x={d * 72 - 17} y={-58} width={34} height={116} rx={12} />
        <rect x={d * 108 - 13} y={-40} width={26} height={80} rx={10} />
      </g>
    ))}
  </g>
);

export const Barbell: React.FC<{ w?: number }> = ({ w = 760 }) => (
  <g>
    <rect x={-w / 2} y={-11} width={w} height={22} rx={11} fill="#8F8D9C" {...stroke} />
    {[-1, 1].map((d) => (
      <g key={d}>
        <rect x={d * (w / 2 - 120) - 30} y={-140} width={60} height={280} rx={20} fill={CORAL} {...stroke} />
        <rect x={d * (w / 2 - 60) - 24} y={-105} width={48} height={210} rx={18} fill={INDIGO} {...stroke} />
      </g>
    ))}
  </g>
);

export const Check: React.FC<{ s?: number; color?: string }> = ({ s = 1, color = '#2FB865' }) => (
  <g transform={`scale(${s})`}>
    <circle r={60} fill={color} {...stroke} />
    <path d="M -28 2 L -8 24 L 30 -20" fill="none" stroke="#fff" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

export const Lock: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <g transform={`scale(${s})`}>
    <path d="M -36 -10 v -34 a 36 36 0 0 1 72 0 v 34" fill="none" stroke={GREY} strokeWidth={18} />
    <rect x={-58} y={-14} width={116} height={94} rx={18} fill={CORAL} {...stroke} />
    <circle cy={24} r={13} fill={INK} />
    <rect x={-6} y={28} width={12} height={28} fill={INK} />
  </g>
);

/** A staircase of three blocks with something on each, rising as the steps are named. */
export const Stairs: React.FC<{ c: Ctx; at: number; icons: React.ReactNode[] }> = ({ c, at, icons }) => (
  <g>
    {icons.map((icon, i) => {
      const p = c.pop(at + i * 6, 12);
      const h = 200 + i * 130;
      const x = 230 + i * 310;
      return (
        <g key={i}>
          <rect x={x - 135} y={1300 - h * p} width={270} height={h * p} rx={22} fill={i === 2 ? INDIGO : INK} />
          <g transform={`translate(${x} ${1300 - h * p - 110}) scale(${p})`}>{icon}</g>
          <Label x={x} y={1300 - h * p + 70} size={72} color="#fff">
            {p > 0.6 ? String(i + 1) : ''}
          </Label>
        </g>
      );
    })}
    <rect x={60} y={1300} width={900} height={10} rx={5} fill={INK} />
  </g>
);

export const Burst: React.FC<{ c: Ctx; at: number; x: number; y: number; n?: number }> = ({ c, at, x, y, n = 36 }) => {
  const age = c.t - at;
  if (age < 0 || age > 45) return null;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + i * 0.7;
        const v = 14 + ((i * 37) % 17);
        const dx = Math.cos(a) * v * age * 0.9;
        const dy = Math.sin(a) * v * age * 0.9 + 0.55 * age * age;
        return <rect key={i} x={x + dx - 10} y={y + dy - 6} width={22} height={13} rx={4} fill={[INDIGO, LIME, CORAL, GOLD][i % 4]} transform={`rotate(${age * 14 + i * 30} ${x + dx} ${y + dy})`} opacity={Math.min(1, (45 - age) / 14)} />;
      })}
    </g>
  );
};
