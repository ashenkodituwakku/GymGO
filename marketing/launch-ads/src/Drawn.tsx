/**
 * The few things in the Notes ad that aren't the app, drawn here rather than
 * shot, and plain enough that nobody takes them for a real app's screen:
 *
 * - the hook's note: a gym log kept in a notes app, as many people keep one
 *   (no real notes app's design, name or colours);
 * - a phone browser's address bar, over pages of the app shot that much
 *   shorter (capture.cjs, BROWSER_BAR), so it reads as a website;
 * - a phone's Home Screen of blank tiles where GymGO's icon lands, as it does
 *   when a member adds the site to theirs;
 * - a laptop, around a real screenshot of the same account in a desktop browser.
 *
 * Sizes inside the phone are in the app's points (390 x 844), times POINT.
 */

import { Easing, Img, interpolate, spring, staticFile } from 'remotion';
import { POINT, color } from './theme';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const pt = (n: number) => n * POINT;

/** Points of the screen the address bar takes (capture.cjs shoots pages under it this much shorter). */
export const BROWSER_BAR = 56;

// --- The hook's note --------------------------------------------------------------------

type NoteLine = { text: string; dim?: boolean; struck?: string };
/** A month of guesses: what was lifted, maybe, and what to lift next, nobody knows. */
const NOTE: NoteLine[] = [
  { text: 'mon', dim: true },
  { text: 'bench 60x8?? or 62.5 idk', struck: '62.5' },
  { text: 'incline 50 x 8 8 7' },
  { text: 'tues legs?? skipped', dim: true },
  { text: 'squat 80 5x5 (felt heavy)' },
  { text: 'wed', dim: true },
  { text: 'bench again 60x8 same as last wk??' },
  { text: 'rest 90s? 2 min?' },
  { text: 'lat raise 9kg x12 x12 x?' },
  { text: 'thurs pull — forgot to write it' },
  { text: 'fri what did i do last time' },
];

export const NotesScreen: React.FC<{ frame: number }> = ({ frame }) => {
  // A thumb scrolling through it, slowly, looking for last week's bench.
  const scroll = interpolate(frame, [0, 90], [0, pt(70)], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const caret = Math.floor(frame / 8) % 2 === 0;
  return (
    <div style={{ position: 'absolute', inset: 0, background: '#0E0E10', color: '#EDEDF0', fontFamily: 'Inter, "Noto Color Emoji", sans-serif' }}>
      <div style={{ position: 'absolute', left: pt(22), right: pt(18), top: pt(70) - scroll }}>
        <div style={{ fontSize: pt(13), color: '#8E8E96', marginBottom: pt(6) }}>Edited 11:52 pm</div>
        <div style={{ fontSize: pt(30), fontWeight: 800, letterSpacing: -0.5, marginBottom: pt(14) }}>gym log 💪 (new)</div>
        {NOTE.map((line, i) => {
          const [before, after] = line.struck ? line.text.split(line.struck) : [line.text, ''];
          const last = i === NOTE.length - 1;
          return (
            <div key={i} style={{ fontSize: pt(20), lineHeight: 1.5, fontWeight: 500, color: line.dim ? '#8E8E96' : undefined, whiteSpace: 'nowrap' }}>
              {before}
              {line.struck && <span style={{ textDecoration: 'line-through', textDecorationThickness: pt(2), color: '#8E8E96' }}>{line.struck}</span>}
              {after}
              {last && <span style={{ display: 'inline-block', width: pt(2), height: pt(22), marginLeft: pt(2), verticalAlign: 'middle', background: '#F5C542', opacity: caret ? 1 : 0 }} />}
            </div>
          );
        })}
      </div>
      {/* The bar the note scrolls under. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: pt(54), background: '#0E0E10', borderBottom: `${pt(0.5)}px solid #24242A`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: `0 ${pt(18)}px`, fontSize: pt(17), color: '#8E8E96' }}>
        <span>‹ All notes</span>
        <span>•••</span>
      </div>
    </div>
  );
};

// --- The phone's browser ------------------------------------------------------------------

export type Browser = {
  url: string;
  /** Frame of the shot the address starts being typed on, and how many frames it takes; left out, it's already there. */
  typeAt?: number;
  typeFrames?: number;
  /** The page is loading as the shot starts: a progress line under the address. */
  loading?: boolean;
};

/** An address bar, dark like the app in dark mode, with the address being typed or the page loading. */
export const BrowserBar: React.FC<{ browser: Browser; age: number }> = ({ browser, age }) => {
  const typing = browser.typeAt !== undefined;
  const chars = typing ? Math.floor(interpolate(age, [browser.typeAt!, browser.typeAt! + (browser.typeFrames ?? 20)], [0, browser.url.length], clamp)) : browser.url.length;
  const editing = typing && chars < browser.url.length + 1 && age < browser.typeAt! + (browser.typeFrames ?? 20) + 6;
  const caret = Math.floor(age / 7) % 2 === 0;
  const progress = browser.loading ? interpolate(age, [0, 12], [0.15, 1], { ...clamp, easing: ease }) : 0;
  const progressShown = browser.loading ? interpolate(age, [12, 16], [1, 0], clamp) : 0;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: pt(BROWSER_BAR), background: '#1B1B1F', borderBottom: `${pt(0.5)}px solid #2E2E34` }}>
      <div
        style={{
          position: 'absolute',
          left: pt(12),
          right: pt(12),
          top: pt(9),
          height: pt(38),
          borderRadius: pt(12),
          background: '#2C2C31',
          display: 'flex',
          alignItems: 'center',
          justifyContent: editing ? 'flex-start' : 'center',
          gap: pt(6),
          padding: `0 ${pt(14)}px`,
          fontSize: pt(17),
          fontWeight: 500,
          color: '#F2F2F5',
          boxShadow: editing ? `0 0 0 ${pt(2)}px ${color.top}` : undefined,
        }}
      >
        {!editing && (
          <svg width={pt(12)} height={pt(14)} viewBox="0 0 12 14">
            <rect x="1" y="6" width="10" height="7.5" rx="1.6" fill="#A0A0A8" />
            <path d="M3.2 6.2 V4.4 a2.8 2.8 0 0 1 5.6 0 V6.2" stroke="#A0A0A8" strokeWidth="1.6" fill="none" />
          </svg>
        )}
        <span>{browser.url.slice(0, chars)}</span>
        {editing && <span style={{ width: pt(2), height: pt(20), background: color.top, opacity: caret ? 1 : 0, marginLeft: -pt(4) }} />}
      </div>
      {progressShown > 0 && <div style={{ position: 'absolute', left: 0, bottom: 0, height: pt(2.5), width: `${progress * 100}%`, background: color.top, opacity: progressShown }} />}
    </div>
  );
};

// --- A phone's Home Screen ----------------------------------------------------------------

const ICON = 62;
const COLUMN = (390 - 4 * ICON) / 5;
const slot = (col: number, row: number) => ({ x: COLUMN + col * (ICON + COLUMN), y: 86 + row * 104 });
/** Where GymGO's icon lands (the middle of it, in points): the third slot of the third row. */
const GYMGO_SLOT = slot(2, 2);
export const HOME_ICON = { x: Math.round(GYMGO_SLOT.x + ICON / 2), y: Math.round(GYMGO_SLOT.y + ICON / 2) };

/** Blank tiles for the other apps (nobody's in particular), and GymGO's icon landing among them `landAt` frames in. */
export const HomeScreenDrawn: React.FC<{ age: number; fps: number; landAt: number }> = ({ age, fps, landAt }) => {
  const land = spring({ frame: age - landAt, fps, config: { damping: 9, mass: 0.55 } });
  const tiles: Array<{ col: number; row: number }> = [];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) if (!(row === 2 && col >= 2)) tiles.push({ col, row });
  const ring = interpolate(age - landAt, [2, 20], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: `radial-gradient(120% 80% at 20% 0%, #3B2E9E 0%, #17124A 45%, #07060F 100%)` }}>
      {tiles.map(({ col, row }) => {
        const at = slot(col, row);
        return (
          <div key={`${col}-${row}`} style={{ position: 'absolute', left: pt(at.x), top: pt(at.y) }}>
            <div style={{ width: pt(ICON), height: pt(ICON), borderRadius: pt(15), background: 'rgba(255, 255, 255, 0.13)' }} />
            <div style={{ width: pt(36), height: pt(5), borderRadius: pt(3), margin: `${pt(8)}px auto 0`, background: 'rgba(255, 255, 255, 0.18)' }} />
          </div>
        );
      })}
      {/* A soft ring where it lands, then the icon, popping in. */}
      {age >= landAt && ring < 1 && (
        <div
          style={{
            position: 'absolute',
            left: pt(HOME_ICON.x - 50),
            top: pt(HOME_ICON.y - 50),
            width: pt(100),
            height: pt(100),
            borderRadius: '50%',
            border: `${pt(3)}px solid ${color.lime}`,
            opacity: 1 - ring,
            transform: `scale(${0.6 + ring * 1.2})`,
          }}
        />
      )}
      <div style={{ position: 'absolute', left: pt(GYMGO_SLOT.x), top: pt(GYMGO_SLOT.y), width: pt(ICON), textAlign: 'center', transform: `scale(${land})`, transformOrigin: '50% 40%' }}>
        <Img src={staticFile('icon.png')} style={{ width: pt(ICON), height: pt(ICON), borderRadius: pt(15), boxShadow: `0 ${pt(6)}px ${pt(18)}px rgba(0, 0, 0, 0.45)` }} />
        <div style={{ marginTop: pt(5), fontSize: pt(12), fontWeight: 600, color: '#FFFFFF', whiteSpace: 'nowrap', marginLeft: -pt(10), marginRight: -pt(10) }}>GymGO</div>
      </div>
      {/* The dock: four more blank tiles. */}
      <div style={{ position: 'absolute', left: pt(12), right: pt(12), top: pt(844 - 112), height: pt(92), borderRadius: pt(34), background: 'rgba(255, 255, 255, 0.10)', display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ width: pt(ICON), height: pt(ICON), borderRadius: pt(15), background: 'rgba(255, 255, 255, 0.14)' }} />
        ))}
      </div>
    </div>
  );
};

// --- A laptop -----------------------------------------------------------------------------

const LID = { width: 900, top: 590, bezel: 20, radius: 30 };
const SCREEN = { width: LID.width - LID.bezel * 2, height: Math.round(((LID.width - LID.bezel * 2) * 10) / 16) };
/** How far into the desktop screenshot the laptop's screen looks (the app is a column in the middle of it). */
const ZOOM = 1.9;

/** A laptop rising behind the phone, its screen a real screenshot of the same account in a desktop browser. */
export const Laptop: React.FC<{ src: string; shown: number }> = ({ src, shown }) => {
  const shotWidth = SCREEN.width * ZOOM;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, opacity: Math.min(1, shown * 1.6), transform: `translateY(${(1 - shown) * 260}px) scale(${0.92 + 0.08 * shown})`, transformOrigin: '50% 60%' }}>
      <div
        style={{
          position: 'absolute',
          left: (1080 - LID.width) / 2,
          top: LID.top,
          width: LID.width,
          height: SCREEN.height + LID.bezel * 2,
          borderRadius: `${LID.radius}px ${LID.radius}px 10px 10px`,
          background: color.bezel,
          padding: LID.bezel,
          boxShadow: '0 40px 90px rgba(12, 6, 60, 0.5), 0 0 0 3px rgba(255,255,255,0.10) inset',
        }}
      >
        <div style={{ position: 'relative', width: SCREEN.width, height: SCREEN.height, overflow: 'hidden', borderRadius: 8, background: '#000' }}>
          <Img src={staticFile(`shots/${src}.png`)} style={{ position: 'absolute', left: -(shotWidth - SCREEN.width) / 2, top: 0, width: shotWidth, height: (shotWidth * 900) / 1440, maxWidth: 'none' }} />
        </div>
      </div>
      {/* The base, a little wider than the lid. */}
      <div
        style={{
          position: 'absolute',
          left: (1080 - LID.width - 120) / 2,
          top: LID.top + SCREEN.height + LID.bezel * 2,
          width: LID.width + 120,
          height: 30,
          borderRadius: '4px 4px 26px 26px',
          background: 'linear-gradient(180deg, #3A3A44 0%, #1A1A22 100%)',
          boxShadow: '0 24px 50px rgba(12, 6, 60, 0.5)',
        }}
      >
        <div style={{ width: 170, height: 10, margin: '0 auto', borderRadius: '0 0 10px 10px', background: '#101016' }} />
      </div>
    </div>
  );
};
