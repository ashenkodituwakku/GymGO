/**
 * The 2D effects and graphics over the 3D: a sports broadcast's package
 * (score bug, lower thirds, the video referee's replay frame), anime speed
 * lines and impact frames, a burst of confetti, a napkin, a group chat and a
 * hotel's listing. All drawn here (none of it is a real app or brand).
 */

import { AbsoluteFill, interpolate, spring, useVideoConfig } from 'remotion';
import { seeded } from './three/kit';
import { clamp, Ctx, ease, mix, SAFE, W } from './Story';

const FONT = 'Inter, "Noto Color Emoji", system-ui, sans-serif';
const MARKER = '"Permanent Marker", Inter, sans-serif';
export const PINK = '#FF3B5C';

// --- Hits: impact frames, shakes, speed lines -------------------------------------------------

/** An anime impact frame: two frames inverted, two hot, at each of `ats`. */
export function impact(c: Ctx, ats: number[]): string | undefined {
  for (const at of ats) {
    const d = c.t - at;
    if (d >= 0 && d < 2) return 'invert(1) hue-rotate(180deg) contrast(1.6) saturate(1.4)';
    if (d >= 2 && d < 5) return 'contrast(1.35) saturate(1.5) brightness(1.15)';
  }
  return undefined;
}

/** A shake that kicks at each of `ats` and dies away over `frames`. */
export const jolt = (c: Ctx, ats: number[], strength = 1, frames = 14) =>
  ats.reduce((most, at) => {
    const d = c.t - at;
    return d < 0 || d > frames ? most : Math.max(most, strength * (1 - d / frames) ** 2);
  }, 0);

/** Black-and-white rays from the centre, turning (anime speed lines). */
export const SpeedLines: React.FC<{ c: Ctx; from: number; until?: number; color?: string; opacity?: number; cx?: number; cy?: number }> = ({ c, from, until, color = '#FFFFFF', opacity = 0.75, cx = 540, cy = 860 }) => {
  if (c.t < from || (until !== undefined && c.t >= until)) return null;
  const inn = c.ramp(from, 5);
  const out = until === undefined ? 1 : interpolate(c.t, [until - 5, until], [1, 0], clamp);
  const step = Math.floor(c.t / 2);
  const rays = Array.from({ length: 64 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2 + seeded(i + step * 0.37) * 0.08;
    const width = 0.012 + seeded(i * 3 + step) * 0.022;
    const inner = 380 + seeded(i * 7 + step) * 260;
    const p = (r: number, da: number) => `${cx + Math.cos(a + da) * r},${cy + Math.sin(a + da) * r}`;
    return `M${p(inner, 0)} L${p(2200, -width)} L${p(2200, width)} Z`;
  });
  return (
    <svg width={W} height={1920} style={{ position: 'absolute', inset: 0, opacity: opacity * inn * out }}>
      <path d={rays.join(' ')} fill={color} />
    </svg>
  );
};

// --- Confetti in 2D --------------------------------------------------------------------------------

const COLORS = ['#FF3B5C', '#FFD23F', '#3BE8B0', '#5856D6', '#38B6FF', '#FF8A3D', '#D9FF43', '#FFFFFF'];

/** Confetti bursting out of the two bottom corners at `at`, then fluttering down over everything. */
export const ConfettiBurst: React.FC<{ c: Ctx; at: number; count?: number }> = ({ c, at, count = 120 }) => {
  const age = c.t - at;
  if (age < 0 || age > 110) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: number) => seeded(i * 17.3 + k);
        const side = i % 2 ? 1 : -1;
        const s = age / 30;
        const vx = -side * (420 + r(1) * 700);
        const vy = -(1500 + r(2) * 1300);
        const drag = (1 - Math.exp(-s * 2.4)) / 2.4;
        const x = (side > 0 ? W + 20 : -20) + vx * drag + Math.sin(age * 0.15 + i) * 30 * s;
        const y = 1700 + vy * drag + 260 * s * s;
        const spin = age * (8 + r(3) * 14) + i * 40;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: 18 + r(4) * 14,
              height: 10 + r(5) * 8,
              background: COLORS[i % COLORS.length],
              transform: `rotate(${spin}deg) rotateX(${spin * 1.3}deg)`,
              borderRadius: i % 5 === 0 ? '50%' : 3,
              opacity: interpolate(age, [80, 110], [1, 0], clamp),
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

// --- Broadcast package ----------------------------------------------------------------------------

/** The score bug, top left: LIVE, the event, the score, a match clock. */
export const ScoreBug: React.FC<{ frame: number; score: [number, number]; flash?: number; label?: string; home?: string; away?: string }> = ({
  frame,
  score,
  flash = -100,
  label = 'CHEST DAY · FINAL',
  home = 'BRAD',
  away = 'GRAVITY',
}) => {
  const { fps } = useVideoConfig();
  const seconds = 89 * 60 + 12 + Math.floor(frame / fps);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const pulse = spring({ frame: frame - flash, fps, config: { damping: 8, stiffness: 200 } });
  const hot = frame >= flash && frame < flash + 30;
  return (
    <div style={{ position: 'absolute', left: SAFE.left - 30, top: SAFE.top + 10, display: 'flex', alignItems: 'stretch', fontFamily: FONT, fontWeight: 900, boxShadow: '0 10px 30px rgba(0,0,0,0.45)', borderRadius: 14, overflow: 'hidden' }}>
      <div style={{ background: PINK, color: '#FFFFFF', fontSize: 30, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 16, height: 16, borderRadius: 8, background: '#FFFFFF', opacity: Math.floor(frame / 15) % 2 ? 0.35 : 1 }} />
        LIVE
      </div>
      <div style={{ background: '#16112E', color: '#FFFFFF', padding: '6px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ fontSize: 20, color: '#B9B4FF', letterSpacing: 1.5 }}>{label}</div>
        <div style={{ fontSize: 34, display: 'flex', gap: 14, alignItems: 'center' }}>
          <span>{home}</span>
          <span style={{ background: hot ? '#D9FF43' : '#FFFFFF', color: '#16112E', padding: '0 12px', borderRadius: 8, transform: `scale(${hot ? mix(1.5, 1, pulse) : 1})`, display: 'inline-block' }}>
            {score[0]}–{score[1]}
          </span>
          <span>{away}</span>
        </div>
      </div>
      <div style={{ background: '#2A2450', color: '#D9FF43', fontSize: 30, padding: '12px 16px', display: 'flex', alignItems: 'center', fontVariantNumeric: 'tabular-nums' }}>{clock}</div>
    </div>
  );
};

/** A name strap sliding in low on the frame. */
export const LowerThird: React.FC<{ c: Ctx; at: number; until?: number; title: string; sub: string; color?: string; top?: number }> = ({ c, at, until, title, sub, color = PINK, top = 1385 }) => {
  if (c.t < at || (until !== undefined && c.t >= until)) return null;
  const p = c.ramp(at, 10);
  const q = c.ramp(at + 4, 10);
  const out = until === undefined ? 1 : interpolate(c.t, [until - 6, until], [1, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: SAFE.left - 20, top, fontFamily: FONT, opacity: out }}>
      <div style={{ display: 'inline-block', background: color, color: '#FFFFFF', fontWeight: 900, fontSize: 48, padding: '8px 26px', transform: `translateX(${(1 - p) * -900}px) skewX(-8deg)`, letterSpacing: -0.5 }}>{title}</div>
      <div style={{ background: '#FFFFFF', color: '#16112E', fontWeight: 800, fontSize: 32, padding: '10px 26px', marginTop: 4, transform: `translateX(${(1 - q) * -900}px) skewX(-8deg)`, boxShadow: '0 12px 30px rgba(0,0,0,0.35)', maxWidth: 820 }}>
        {sub}
      </div>
    </div>
  );
};

/** A big word card that slams in at the centre (GOAL-style): two lines, outlined. */
export const Slam: React.FC<{ c: Ctx; at: number; until?: number; text: string; color?: string; top?: number; size?: number; rot?: number }> = ({ c, at, until, text, color = '#D9FF43', top = 560, size = 150, rot = -6 }) => {
  if (c.t < at || (until !== undefined && c.t >= until)) return null;
  const p = c.pop(at, 7);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: size,
          lineHeight: 0.95,
          color,
          textAlign: 'center',
          whiteSpace: 'pre',
          WebkitTextStroke: '16px #16112E',
          paintOrder: 'stroke fill',
          letterSpacing: -4,
          transform: `scale(${mix(3, 1, Math.min(1, p))}) rotate(${rot}deg)`,
          opacity: Math.min(1, p * 2),
          textShadow: '0 14px 0 rgba(22,17,46,0.6)',
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** The video referee's replay: a monitor frame, scan lines, a REC light, timecode and labels. */
export const ReplayFrame: React.FC<{ c: Ctx; at: number; label: string; verdict?: { at: number; text: string } }> = ({ c, at, label, verdict }) => {
  if (c.t < at) return null;
  const p = c.ramp(at, 8);
  const tc = `00:${String(14 + Math.floor((c.t - at) / 30)).padStart(2, '0')}:${String((c.t - at) % 30).padStart(2, '0')}`;
  return (
    <AbsoluteFill style={{ opacity: p, pointerEvents: 'none' }}>
      <AbsoluteFill style={{ background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 2px, transparent 2px, transparent 6px)' }} />
      <AbsoluteFill style={{ border: '18px solid #16112E', boxShadow: 'inset 0 0 0 6px #FF3B5C, inset 0 0 160px rgba(0,0,0,0.6)' }} />
      <div style={{ position: 'absolute', left: SAFE.left - 20, top: SAFE.top + 10, display: 'flex', gap: 12, fontFamily: FONT, fontWeight: 900 }}>
        <div style={{ background: '#FF3B5C', color: '#FFFFFF', fontSize: 40, padding: '10px 20px', borderRadius: 10 }}>VAR</div>
        <div style={{ background: '#16112E', color: '#FFFFFF', fontSize: 40, padding: '10px 20px', borderRadius: 10 }}>{label}</div>
      </div>
      <div style={{ position: 'absolute', right: W - SAFE.right - 10, top: SAFE.top + 22, display: 'flex', gap: 12, alignItems: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 30, color: '#FFFFFF' }}>
        <div style={{ width: 20, height: 20, borderRadius: 10, background: '#FF3B5C', opacity: Math.floor(c.t / 12) % 2 ? 0.3 : 1 }} />
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{tc}</span>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1000, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 34, color: '#FFFFFF', letterSpacing: 6, opacity: 0.85 }}>◀◀ 0.25× SLOW MOTION</div>
      {verdict && c.t >= verdict.at && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 380, display: 'flex', justifyContent: 'center' }}>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 120, color: '#FFFFFF', background: '#FF3B5C', padding: '10px 44px 16px', borderRadius: 18, transform: `scale(${mix(2.4, 1, Math.min(1, c.pop(verdict.at, 9)))}) rotate(-4deg)`, boxShadow: '0 20px 60px rgba(0,0,0,0.5)', letterSpacing: -3 }}>
            {verdict.text}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

/** A protractor drawn over a point, its needle swinging to `angle` degrees. */
export const Protractor: React.FC<{ c: Ctx; at: number; x: number; y: number; angle: number; size?: number; label?: string }> = ({ c, at, x, y, angle, size = 420, label }) => {
  if (c.t < at) return null;
  const p = c.pop(at, 12);
  const swing = mix(0, angle, c.ramp(at + 6, 20));
  const r = size / 2;
  return (
    <svg width={size + 40} height={r + 80} style={{ position: 'absolute', left: x - r - 20, top: y - r - 20, transform: `scale(${p})`, transformOrigin: `${r + 20}px ${r + 20}px`, overflow: 'visible' }}>
      <path d={`M20,${r + 20} A${r},${r} 0 0 1 ${size + 20},${r + 20} Z`} fill="rgba(217,255,67,0.18)" stroke="#D9FF43" strokeWidth={6} />
      {Array.from({ length: 19 }, (_, i) => {
        const a = Math.PI - (i / 18) * Math.PI;
        const long = i % 3 === 0;
        return <line key={i} x1={r + 20 + Math.cos(a) * r} y1={r + 20 - Math.sin(a) * r} x2={r + 20 + Math.cos(a) * (r - (long ? 34 : 18))} y2={r + 20 - Math.sin(a) * (r - (long ? 34 : 18))} stroke="#D9FF43" strokeWidth={long ? 5 : 3} />;
      })}
      <line x1={r + 20} y1={r + 20} x2={r + 20 + Math.cos(Math.PI - (swing * Math.PI) / 180) * (r - 10)} y2={r + 20 - Math.sin(Math.PI - (swing * Math.PI) / 180) * (r - 10)} stroke="#FF3B5C" strokeWidth={9} strokeLinecap="round" />
      <circle cx={r + 20} cy={r + 20} r={12} fill="#FF3B5C" />
      {label && (
        <text x={r + 20} y={r + 74} textAnchor="middle" fontFamily="Inter" fontWeight={900} fontSize={44} fill="#FFFFFF" stroke="#16112E" strokeWidth={10} paintOrder="stroke">
          {label}
        </text>
      )}
    </svg>
  );
};

// --- Props in 2D ---------------------------------------------------------------------------------

/** A paper napkin, scribbled on in marker, with a coffee ring. */
export const Napkin: React.FC<{ c: Ctx; at: number; lines: Array<{ text: string; at: number; strike?: boolean; color?: string; size?: number }>; top?: number }> = ({ c, at, lines, top = 360 }) => {
  if (c.t < at) return null;
  const p = c.pop(at, 12);
  return (
    <div
      style={{
        position: 'absolute',
        left: 150,
        width: 780,
        top,
        height: 700,
        background: 'linear-gradient(135deg, #FFFFFF 0%, #F4F1EA 100%)',
        borderRadius: 10,
        boxShadow: '0 40px 90px rgba(0,0,0,0.5)',
        transform: `translateY(${(1 - p) * 900}px) rotate(${mix(14, -4, p)}deg)`,
        overflow: 'hidden',
      }}
    >
      <AbsoluteFill style={{ background: 'repeating-linear-gradient(90deg, rgba(0,0,0,0.025) 0 2px, transparent 2px 26px), repeating-linear-gradient(0deg, rgba(0,0,0,0.02) 0 2px, transparent 2px 26px)' }} />
      <div style={{ position: 'absolute', right: 40, bottom: 40, width: 230, height: 230, borderRadius: '50%', border: '16px solid rgba(150, 95, 40, 0.28)', transform: 'scaleX(1.08) rotate(-12deg)' }} />
      <div style={{ position: 'absolute', left: 40, top: 30, fontFamily: FONT, fontWeight: 800, fontSize: 26, color: '#9A93B8', letterSpacing: 4 }}>OFFICIAL STATS DEPT.</div>
      {lines.map((line, i) => {
        if (c.t < line.at) return null;
        const q = c.ramp(line.at, 8);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 60 + (i % 2) * 40,
              top: 110 + i * 150,
              fontFamily: MARKER,
              fontSize: line.size ?? 96,
              color: line.color ?? '#1F3FB5',
              transform: `rotate(${(seeded(i) - 0.5) * 10}deg)`,
              clipPath: `inset(0 ${(1 - q) * 100}% 0 0)`,
              whiteSpace: 'nowrap',
            }}
          >
            {line.text}
            {line.strike && <div style={{ position: 'absolute', left: -10, right: -10, top: '52%', height: 10, background: '#E8263C', transform: 'rotate(-4deg)', borderRadius: 5 }} />}
          </div>
        );
      })}
    </div>
  );
};

/** A group chat (drawn, not any real app): messages popping in, one after another. */
export const GroupChat: React.FC<{ c: Ctx; at: number; title: string; messages: Array<{ from: string; text: string; at: number; me?: boolean; color?: string }> }> = ({ c, at, title, messages }) => {
  if (c.t < at) return null;
  const p = c.pop(at, 13);
  const shown = messages.filter((m) => c.t >= m.at);
  return (
    <div
      style={{
        position: 'absolute',
        left: 150,
        width: 780,
        top: 300,
        height: 820,
        borderRadius: 54,
        background: '#F3F2F8',
        boxShadow: '0 40px 100px rgba(0,0,0,0.5)',
        overflow: 'hidden',
        fontFamily: FONT,
        transform: `scale(${p}) rotate(${(1 - p) * -8}deg)`,
      }}
    >
      <div style={{ height: 120, background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, borderBottom: '2px solid #E2E0EC' }}>
        <div style={{ width: 64, height: 64, borderRadius: 32, background: '#5856D6', color: '#FFFFFF', fontWeight: 900, fontSize: 30, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>💪</div>
        <div style={{ fontWeight: 800, fontSize: 36, color: '#16112E' }}>{title}</div>
      </div>
      <div style={{ position: 'absolute', left: 30, right: 30, bottom: 30, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {shown.slice(-7).map((m, i) => {
          const q = c.pop(m.at, 12);
          return (
            <div key={`${m.at}-${i}`} style={{ alignSelf: m.me ? 'flex-end' : 'flex-start', maxWidth: '82%', transform: `scale(${q})`, transformOrigin: m.me ? 'right bottom' : 'left bottom' }}>
              {!m.me && <div style={{ fontSize: 22, fontWeight: 800, color: m.color ?? '#8A84A8', marginLeft: 18, marginBottom: 4 }}>{m.from}</div>}
              <div style={{ background: m.me ? '#5856D6' : '#FFFFFF', color: m.me ? '#FFFFFF' : '#16112E', fontSize: 40, fontWeight: 700, padding: '16px 26px', borderRadius: 32, boxShadow: '0 4px 10px rgba(0,0,0,0.08)' }}>{m.text}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** A made-up hotel's listing card, its photo window open onto the 3D behind it. */
export const Listing: React.FC<{ c: Ctx; name: string; stars: number; line: string; price: string; at?: number; top?: number; photoHeight?: number }> = ({ c, name, stars, line, price, at = 0, top = 300, photoHeight = 760 }) => {
  const p = c.pop(at, 14);
  const photoTop = top;
  const photoH = photoHeight;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', transform: `scale(${mix(1.08, 1, p)})`, opacity: Math.min(1, p * 2) }}>
      {/* Card around a window onto the 3D. */}
      <div style={{ position: 'absolute', left: 110, right: 110, top: photoTop - 140, height: photoH + 520, borderRadius: 48, boxShadow: '0 0 0 2000px rgba(16, 12, 40, 0.55), 0 40px 90px rgba(0,0,0,0.5)' }} />
      <div style={{ position: 'absolute', left: 110, right: 110, top: photoTop - 140, height: 140, background: '#FFFFFF', borderRadius: '48px 48px 0 0', display: 'flex', alignItems: 'center', padding: '0 40px', fontFamily: FONT, gap: 20 }}>
        <div style={{ fontSize: 44, fontWeight: 900, color: '#16112E', flex: 1 }}>{name}</div>
        <div style={{ fontSize: 40, color: '#FFB800', letterSpacing: 2 }}>{'★'.repeat(stars)}</div>
      </div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: photoTop, height: photoH, border: '0 solid #FFFFFF', boxShadow: 'inset 0 0 0 4px rgba(255,255,255,0.9)' }} />
      <div style={{ position: 'absolute', left: 110, right: 110, top: photoTop + photoH, height: 380, background: '#FFFFFF', borderRadius: '0 0 48px 48px', padding: '30px 40px', fontFamily: FONT, color: '#16112E' }}>
        <div style={{ fontSize: 46, fontWeight: 900, lineHeight: 1.1 }}>✨ {line}</div>
        <div style={{ marginTop: 18, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {['Pool', 'Spa', 'Fitness centre', 'Sea view'].map((tag) => (
            <div key={tag} style={{ fontSize: 28, fontWeight: 800, background: '#EEEDFB', color: '#5856D6', padding: '8px 18px', borderRadius: 999 }}>
              {tag}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 26, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 34, fontWeight: 700, color: '#6B6588' }}>{price}</div>
          <div style={{ fontSize: 36, fontWeight: 900, color: '#FFFFFF', background: '#16112E', padding: '14px 34px', borderRadius: 999 }}>Book now</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** A floor display, big digital numbers (the lift's). */
export const FloorDisplay: React.FC<{ c: Ctx; floor: string; top?: number; danger?: boolean }> = ({ c, floor, top = 330, danger = false }) => (
  <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center' }}>
    <div
      style={{
        background: '#120A0A',
        border: '10px solid #3A3442',
        borderRadius: 26,
        padding: '6px 46px 14px',
        fontFamily: FONT,
        fontWeight: 900,
        fontSize: 170,
        color: danger ? '#FF3B3B' : '#FFB23F',
        textShadow: `0 0 30px ${danger ? '#FF3B3B' : '#FFB23F'}`,
        letterSpacing: 4,
        fontVariantNumeric: 'tabular-nums',
        boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
        transform: `rotate(${Math.sin(c.t * 0.8) * (danger ? 1.5 : 0)}deg)`,
      }}
    >
      {floor}
    </div>
  </div>
);
