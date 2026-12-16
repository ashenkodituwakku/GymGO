/**
 * The 2D layer over the 3D: GymGO on a phone (real screenshots of the app,
 * taken from a local copy with a test account by ../launch-ads/capture.cjs),
 * a news banner, an incoming call, a stamp, counters, the GymGO logo and the
 * end card. The jokes are made up; what the phone shows is the real app.
 */

import { AbsoluteFill, Img, interpolate, spring, staticFile, useVideoConfig } from 'remotion';
import { clamp, Ctx, ease, mix, SAFE, W } from './Story';

export const INK = '#16112E';
export const INDIGO = '#5856D6';
export const LIME = '#D9FF43';
export const GOLD = '#FFD25A';
const FONT = 'Inter, "Noto Color Emoji", system-ui, sans-serif';

// --- The phone ---------------------------------------------------------------------------------

/** The app's screen is 390 by 844 points; screenshots are at 3x. */
const PT = { w: 390, h: 844 };
export type Box = { x: number; y: number; w: number; h: number };

export type PhoneProps = {
  c: Ctx;
  /** Screenshots (public/shots/<src>.png), each from its frame on. */
  shots: Array<{ src: string; at: number }>;
  /** Zoom into the screen: scale, and the point (in points) to keep centred. */
  zoom?: (c: Ctx) => { s: number; x?: number; y: number };
  taps?: Array<{ x: number; y: number; at: number }>;
  /** Boxes drawn on the screen around what matters. */
  rings?: Array<Box & { at: number; until?: number; color?: string; radius?: number }>;
  /** Stickers over the screen (in points), to cover what the ad shouldn't show, like a real gym's name. */
  covers?: Array<Box & { text: string; at?: number; until?: number; bg?: string; color?: string; size?: number; radius?: number }>;
  /** A part of the screen lifted out of the phone, bigger. */
  callouts?: Array<{ box: Box; at: number; until?: number; top: number; width: number; src?: string; radius?: number }>;
  /** The phone's width and top, in px. */
  width?: number;
  top?: number;
  /** The frame it slides in on (none: already there). */
  enter?: number;
};

export const Phone: React.FC<PhoneProps> = ({ c, shots, zoom, taps = [], rings = [], covers = [], callouts = [], width = 600, top = 330, enter }) => {
  const { fps } = useVideoConfig();
  const bezel = 16;
  const screenW = width - bezel * 2;
  const k = screenW / PT.w;
  const screenH = Math.round(PT.h * k);
  const z = zoom?.(c) ?? { s: 1, y: PT.h / 2 };
  const K = k * z.s;
  const ox = Math.min(0, Math.max(screenW - PT.w * K, screenW / 2 - (z.x ?? PT.w / 2) * K));
  const oy = Math.min(0, Math.max(screenH - PT.h * K, screenH / 2 - z.y * K));
  const inn = enter === undefined ? 1 : spring({ frame: c.t - enter, fps, config: { damping: 15, stiffness: 120, mass: 0.8 } });
  const float = Math.sin(c.f * 0.05) * 6;
  const tilt = Math.sin(c.f * 0.035) * 2.5;
  const current = [...shots].reverse().find((s) => c.t >= s.at) ?? shots[0]!;
  const previous = shots[shots.indexOf(current) - 1];
  const fade = interpolate(c.t - current.at, [0, 4], [0, 1], clamp);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: (W - width) / 2,
          top: top + float + (1 - inn) * 1400,
          width,
          height: screenH + bezel * 2,
          borderRadius: 74,
          background: '#0D0C14',
          boxShadow: '0 50px 120px rgba(8, 4, 40, 0.65), inset 0 0 0 3px #2B2A38',
          transform: `perspective(1800px) rotateY(${tilt}deg) rotateX(${(1 - inn) * 25}deg) rotateZ(${(1 - inn) * -8}deg)`,
        }}
      >
        <div style={{ position: 'absolute', left: bezel, top: bezel, width: screenW, height: screenH, borderRadius: 60, overflow: 'hidden', background: '#000' }}>
          <div style={{ position: 'absolute', left: ox, top: oy, width: PT.w * K, height: PT.h * K }}>
            {previous && fade < 1 && <Img src={staticFile(`shots/${previous.src}.png`)} style={{ position: 'absolute', width: '100%', height: '100%' }} />}
            <Img src={staticFile(`shots/${current.src}.png`)} style={{ position: 'absolute', width: '100%', height: '100%', opacity: previous ? fade : 1 }} />
            {covers.map((cover, i) => {
              if (c.t < (cover.at ?? -1e9) || (cover.until !== undefined && c.t >= cover.until)) return null;
              return (
                <div
                  key={`cover${i}`}
                  style={{
                    position: 'absolute',
                    left: cover.x * K,
                    top: cover.y * K,
                    width: cover.w * K,
                    height: cover.h * K,
                    borderRadius: (cover.radius ?? 8) * K,
                    background: cover.bg ?? LIME,
                    color: cover.color ?? INK,
                    fontFamily: FONT,
                    fontWeight: 900,
                    fontSize: (cover.size ?? 16) * K,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: 'rotate(-1.5deg)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
                  }}
                >
                  {cover.text}
                </div>
              );
            })}
            {rings.map((ring, i) => {
              if (c.t < ring.at || (ring.until !== undefined && c.t >= ring.until)) return null;
              const p = c.pop(ring.at, 12);
              const pad = 4;
              return (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: (ring.x - pad) * K,
                    top: (ring.y - pad) * K,
                    width: (ring.w + pad * 2) * K,
                    height: (ring.h + pad * 2) * K,
                    borderRadius: (ring.radius ?? 12) * K,
                    border: `${5}px solid ${ring.color ?? LIME}`,
                    boxShadow: `0 0 30px ${ring.color ?? LIME}`,
                    transform: `scale(${mix(1.25, 1, p)})`,
                    opacity: Math.min(1, p * 1.5),
                  }}
                />
              );
            })}
            {taps.map((tap, i) => {
              const age = c.t - tap.at;
              if (age < -4 || age > 18) return null;
              const press = age < 0 ? 1 - (age + 4) / 4 : 0;
              const ring = interpolate(age, [0, 16], [0, 1], { ...clamp, easing: ease });
              return (
                <div key={i}>
                  <div
                    style={{
                      position: 'absolute',
                      left: tap.x * K - 40,
                      top: tap.y * K - 40,
                      width: 80,
                      height: 80,
                      borderRadius: '50%',
                      background: 'rgba(255,255,255,0.55)',
                      border: '4px solid rgba(255,255,255,0.9)',
                      transform: `scale(${age < 0 ? 1.2 - press * 0.3 : 0.9})`,
                      opacity: age < 0 ? 1 : interpolate(age, [0, 8], [1, 0], clamp),
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: tap.x * K - 60,
                      top: tap.y * K - 60,
                      width: 120,
                      height: 120,
                      borderRadius: '50%',
                      border: `6px solid ${LIME}`,
                      transform: `scale(${0.4 + ring * 1.1})`,
                      opacity: age < 0 ? 0 : 1 - ring,
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ position: 'absolute', left: width / 2 - 62, top: bezel + 14, width: 124, height: 34, borderRadius: 20, background: '#000' }} />
      </div>
      {callouts.map((callout, i) => {
        if (c.t < callout.at || (callout.until !== undefined && c.t >= callout.until)) return null;
        const p = c.pop(callout.at, 12);
        const scale = callout.width / callout.box.w;
        const src = callout.src ?? current.src;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: (W - callout.width) / 2,
              top: callout.top,
              width: callout.width,
              height: callout.box.h * scale,
              borderRadius: (callout.radius ?? 16) * scale,
              overflow: 'hidden',
              border: `6px solid ${LIME}`,
              boxShadow: '0 40px 90px rgba(8,4,40,0.6)',
              transform: `scale(${mix(0.5, 1, p)}) rotate(${mix(-6, -1.5, p)}deg)`,
              opacity: Math.min(1, p * 2),
            }}
          >
            <Img
              src={staticFile(`shots/${src}.png`)}
              style={{ position: 'absolute', left: -callout.box.x * scale, top: -callout.box.y * scale, width: PT.w * scale, height: PT.h * scale }}
            />
          </div>
        );
      })}
    </>
  );
};

/** The GymGO icon and name, popping in. */
export const Logo: React.FC<{ c: Ctx; at: number; top?: number; size?: number }> = ({ c, at, top = 260, size = 150 }) => {
  if (c.t < at) return null;
  const p = c.pop(at, 9);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 26, transform: `scale(${p}) rotate(${(1 - p) * -10}deg)` }}>
      <Img src={staticFile('icon.png')} style={{ width: size, height: size, borderRadius: size * 0.23, boxShadow: '0 20px 50px rgba(10,4,50,0.5)' }} />
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: size * 0.82, color: '#FFFFFF', letterSpacing: -4, WebkitTextStroke: '10px #16112E', paintOrder: 'stroke fill', textShadow: '0 10px 0 rgba(14,11,31,0.45)' }}>
        GymGO
      </div>
    </div>
  );
};

// --- News, a call, a stamp, counters ---------------------------------------------------------

export const NewsBanner: React.FC<{ c: Ctx; at: number; headline: string; ticker: string; tag?: string }> = ({ c, at, headline, ticker, tag = 'BREAKING NEWS' }) => {
  const p = c.ramp(at, 10);
  const q = c.ramp(at + 5, 10);
  const scroll = (c.t - at) * 7;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 1000, fontFamily: FONT }}>
      <div style={{ marginLeft: 60, display: 'inline-block', background: '#E8263C', color: '#FFFFFF', fontWeight: 900, fontSize: 40, padding: '10px 22px', letterSpacing: 1, transform: `translateX(${(1 - p) * -700}px) skewX(-8deg)` }}>
        {tag}
      </div>
      <div
        style={{
          margin: '0 60px',
          background: '#FFFFFF',
          color: INK,
          fontWeight: 900,
          fontSize: 50,
          lineHeight: 1.08,
          padding: '18px 26px',
          transform: `translateX(${(1 - q) * 1100}px)`,
          boxShadow: '0 16px 40px rgba(0,0,0,0.35)',
          textTransform: 'uppercase',
        }}
      >
        {headline}
      </div>
      <div style={{ margin: '0 60px', background: '#0F1C4D', color: '#FFFFFF', fontWeight: 700, fontSize: 30, padding: '10px 0', whiteSpace: 'nowrap', overflow: 'hidden', opacity: q }}>
        <div style={{ transform: `translateX(${900 - scroll}px)` }}>{ticker}</div>
      </div>
    </div>
  );
};

/** An incoming call, the phone's own kind of screen (drawn, not a real app). */
export const IncomingCall: React.FC<{ c: Ctx; at: number; until: number; name: string; face: string }> = ({ c, at, until, name, face }) => {
  if (c.t < at || c.t >= until) return null;
  const p = c.pop(at, 13);
  const out = interpolate(c.t, [until - 6, until], [1, 0], clamp);
  const pulse = 1 + 0.06 * Math.sin(c.t * 0.5);
  return (
    <div
      style={{
        position: 'absolute',
        left: 150,
        right: 150,
        top: 300,
        height: 560,
        borderRadius: 60,
        background: 'linear-gradient(180deg, #3A3F5C 0%, #1B1D2C 100%)',
        boxShadow: '0 40px 100px rgba(0,0,0,0.55)',
        fontFamily: FONT,
        color: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transform: `scale(${p}) rotate(${(1 - p) * 8}deg)`,
        opacity: out,
      }}
    >
      <div style={{ marginTop: 50, fontSize: 30, fontWeight: 600, opacity: 0.7 }}>incoming call</div>
      <div style={{ marginTop: 26, width: 150, height: 150, borderRadius: '50%', background: '#F7B2C4', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 92 }}>{face}</div>
      <div style={{ marginTop: 22, fontSize: 64, fontWeight: 800 }}>{name}</div>
      <div style={{ marginTop: 40, display: 'flex', gap: 120 }}>
        <div style={{ width: 110, height: 110, borderRadius: '50%', background: '#FF3B30', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 54 }}>✖️</div>
        <div style={{ width: 110, height: 110, borderRadius: '50%', background: '#34C759', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 54, transform: `scale(${pulse})` }}>📞</div>
      </div>
    </div>
  );
};

/** A rubber stamp slammed onto the frame. */
export const Stamp: React.FC<{ c: Ctx; at: number; until?: number; text: string; color?: string; top?: number; rot?: number; size?: number }> = ({ c, at, until, text, color = '#FF3B5C', top = 620, rot = -10, size = 120 }) => {
  if (c.t < at || (until !== undefined && c.t >= until)) return null;
  const p = interpolate(c.t - at, [0, 5], [0, 1], { ...clamp, easing: ease });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 900,
          fontSize: size,
          color,
          border: `14px solid ${color}`,
          borderRadius: 26,
          padding: '6px 34px 10px',
          background: 'rgba(255,255,255,0.92)',
          transform: `rotate(${rot}deg) scale(${mix(2.4, 1, p)})`,
          opacity: p,
          letterSpacing: -2,
          lineHeight: 1.05,
          textAlign: 'center',
          whiteSpace: 'pre',
          boxShadow: '0 20px 50px rgba(0,0,0,0.35)',
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** Counters on a card: each counts up from its frame. */
export const Counters: React.FC<{ c: Ctx; rows: Array<{ label: string; value: number; at: number; frames?: number; color?: string }>; top?: number }> = ({ c, rows, top = 320 }) => (
  <div style={{ position: 'absolute', left: SAFE.left + 40, right: W - SAFE.right + 40, top, display: 'flex', flexDirection: 'column', gap: 18 }}>
    {rows.map((row, i) => {
      if (c.t < row.at) return null;
      const p = c.pop(row.at, 12);
      const n = Math.round(row.value * interpolate(c.t - row.at, [0, row.frames ?? 20], [0, 1], { ...clamp, easing: ease }));
      return (
        <div
          key={i}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            background: 'rgba(22,17,46,0.88)',
            borderRadius: 26,
            padding: '18px 34px',
            fontFamily: FONT,
            color: '#FFFFFF',
            transform: `translateX(${(1 - p) * -900}px) rotate(${i % 2 ? 1 : -1}deg)`,
            boxShadow: '0 14px 30px rgba(0,0,0,0.35)',
          }}
        >
          <span style={{ fontSize: 46, fontWeight: 800 }}>{row.label}</span>
          <span style={{ fontSize: 84, fontWeight: 900, color: row.color ?? LIME, fontVariantNumeric: 'tabular-nums' }}>{n.toLocaleString('en-AU')}</span>
        </div>
      );
    })}
  </div>
);

// --- The end -----------------------------------------------------------------------------------

/** The one call to action: GymGO, free, at app.gymgo.site. Holds still at the end, so a pause lands on it. */
export const EndCard: React.FC<{ c: Ctx; tagline: string[] }> = ({ c, tagline }) => {
  const { fps } = useVideoConfig();
  const t = c.t;
  const rise = (delay: number) => {
    const p = interpolate(t - delay, [0, 12], [0, 1], { ...clamp, easing: ease });
    return { opacity: p, transform: `translateY(${(1 - p) * 50}px)` };
  };
  const icon = spring({ frame: t, fps, config: { damping: 10, mass: 0.7 } });
  const url = spring({ frame: t - 14, fps, config: { damping: 12, mass: 0.6 } });
  const nudge = t > 36 ? 1 + 0.025 * Math.exp(-(t % 15) / 4) : 1;
  const rings = [0, 6].map((delay) => {
    const p = interpolate(t - delay, [0, 26], [0, 1], { ...clamp, easing: ease });
    return { scale: 0.3 + 2.2 * p, opacity: (1 - p) * 0.7 };
  });
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 30%, #7C86FF 0%, #5856D6 45%, #2A1AB0 100%)', alignItems: 'center', fontFamily: FONT, color: '#FFFFFF', textAlign: 'center' }}>
      {rings.map((ring, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: 540 - 260,
            top: 560 - 260,
            width: 520,
            height: 520,
            borderRadius: '50%',
            border: `${i ? 6 : 10}px solid ${i ? '#FFFFFF' : LIME}`,
            opacity: ring.opacity,
            transform: `scale(${ring.scale})`,
          }}
        />
      ))}
      <div style={{ position: 'absolute', top: 400, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Img
          src={staticFile('icon.png')}
          style={{ width: 300, height: 300, borderRadius: 68, transform: `scale(${icon}) rotate(${(1 - icon) * -14}deg)`, boxShadow: '0 30px 70px rgba(12, 6, 60, 0.5), 0 0 120px rgba(170, 180, 255, 0.45)' }}
        />
        <div style={{ ...rise(4), marginTop: 46, fontSize: 168, fontWeight: 900, letterSpacing: -6, lineHeight: 1 }}>GymGO</div>
        <div style={{ ...rise(9), marginTop: 34, fontSize: 52, fontWeight: 800, lineHeight: 1.2, maxWidth: 860 }}>
          {tagline.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
        <div
          style={{
            marginTop: 50,
            padding: '22px 48px 26px',
            borderRadius: 999,
            background: '#FFFFFF',
            color: INDIGO,
            fontSize: 76,
            fontWeight: 900,
            letterSpacing: -2.5,
            transform: `scale(${url * nudge})`,
            opacity: Math.min(1, url * 2),
            boxShadow: '0 22px 50px rgba(10, 4, 50, 0.45)',
          }}
        >
          app.gymgo.site
        </div>
        <div style={{ ...rise(22), marginTop: 28, fontSize: 38, fontWeight: 700, color: 'rgba(255,255,255,0.86)' }}>Free account · works in any browser</div>
      </div>
    </AbsoluteFill>
  );
};
