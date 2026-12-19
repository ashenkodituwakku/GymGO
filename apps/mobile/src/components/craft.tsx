/**
 * Small finishing touches for things that change in place, so a change reads
 * as one soft movement rather than a jump:
 *
 * - `useBlurSwap`: words that change (Save to Saved, Send to Sending…) cross
 *   over softly: the old ones blur away as the new ones come into focus.
 * - `usePopDigits`: a number that changes brings its new digits in one after
 *   another, each rising into place; the digits that stayed the same hold still.
 * - `shimmer`: words for something under way (Sending…, Making the picture…)
 *   have a soft light passing through them until it's done.
 * - `DrawnCheck`: a tick that draws itself in, as a pen would.
 * - `useShake`: a head shake for something that didn't take, smaller each time.
 * - `dissolveText`: typed words dissolving away when a search is cleared,
 *   each word lifting and blurring a moment after the one before it.
 * - `useLineReveal`: lines arriving one after another, the second trailing
 *   the first (Home's greeting).
 * - `useBlurIn`: content coming into focus as it arrives (where a skeleton
 *   stood, which fades away over it).
 *
 * In a browser (gymgo.site) these run on the browser's own animations, off
 * React: nothing redraws while they play, and the words on the page (what a
 * screen reader reads) are always the real ones, never the moving copies.
 * On a phone most simply change at once, as they did before; the shake and
 * the line reveal move there too. With Reduce Motion (yours in Appearance,
 * or the system's) every one of them just changes.
 */

import { useCallback, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native';
import { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { motionReducedHere } from '@/lib/themePrefs';
import { NO_TOUCH } from '@/lib/theme';
import { ARRIVE, useCalm } from './motion';
import { changedFromRight } from '@/lib/digits';


/** The curve things arrive on (motion.tsx's EASE_OUT), for the browser's animations. */
const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** The curve things leave on (EASE_IN). */
const AWAY = 'cubic-bezier(0.4, 0, 1, 1)';
/** A pop that goes a touch past and settles back. */
const OVER = 'cubic-bezier(0.34, 1.4, 0.64, 1)';

/** Reduce Motion, yours in Appearance or the system's, as it is at the moment. */
function stillNow(): boolean {
  return motionReducedHere() || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true);
}

/** The element behind a view, when it's a browser's and may move. */
function moving(ref: { current: unknown }): HTMLElement | null {
  if (Platform.OS !== 'web') return null;
  const element = ref.current as HTMLElement | null;
  if (!element || typeof element.animate !== 'function' || stillNow()) return null;
  return element;
}

/**
 * A copy of what an element shows, laid over it exactly (in the same place in
 * the same box), for a moment's animation. Hidden from screen readers and
 * from the pointer; `away` takes it off again.
 */
function overlay(source: HTMLElement, at: { left: number; top: number; width: number; height: number }, holder: Element): HTMLElement {
  const ghost = source.cloneNode(true) as HTMLElement;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.removeAttribute('id');
  ghost.removeAttribute('tabindex');
  for (const inner of ghost.querySelectorAll('[id], [tabindex]')) {
    inner.removeAttribute('id');
    inner.removeAttribute('tabindex');
  }
  Object.assign(ghost.style, {
    position: 'absolute',
    left: `${at.left}px`,
    top: `${at.top}px`,
    width: `${at.width}px`,
    height: `${at.height}px`,
    margin: '0',
    pointerEvents: 'none',
  });
  holder.appendChild(ghost);
  return ghost;
}

/**
 * Words that change, crossing over: the old ones blur away as the new ones
 * come into focus (Save to Saved, Send review to Sending…). Put the ref on a
 * view around what changes, and pass what it says as `key`. Only when the
 * key changes, not on first showing.
 */
export function useBlurSwap(key: string) {
  const ref = useRef<ViewInstance>(null);
  const shown = useRef(key);
  // What was showing, and where, kept for the next change to fade out.
  const before = useRef<{ copy: HTMLElement; holder: Element | null; left: number; top: number; width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = ref.current as unknown as HTMLElement | null;
    if (!element || typeof element.cloneNode !== 'function') return;
    const last = before.current;
    const changed = shown.current !== key;
    shown.current = key;
    before.current = {
      copy: element.cloneNode(true) as HTMLElement,
      holder: element.offsetParent,
      left: element.offsetLeft,
      top: element.offsetTop,
      // A point more than its size rounded down, so words that just fitted don't wrap in the copy.
      width: element.offsetWidth + 1,
      height: element.offsetHeight + 1,
    };
    if (!changed || !last || !moving(ref)) return;
    element.animate([{ opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0px)' }], { duration: 260, delay: 40, easing: OUT, fill: 'backwards' });
    // The old words over the new, blurring away: only when they'd land where they were.
    if (!last.holder || last.holder !== element.offsetParent) return;
    const ghost = overlay(last.copy, last, last.holder);
    const away = ghost.animate([{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(4px)' }], { duration: 170, easing: AWAY, fill: 'forwards' });
    away.onfinish = away.oncancel = () => ghost.remove();
  }, [key]);
  return ref;
}

/**
 * `useBlurSwap` as a view of its own, for words in a screen that has no
 * hook to spare for them: `<BlurSwap of={label}><Txt>{label}</Txt></BlurSwap>`.
 */
export function BlurSwap({ of, style, children }: { of: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const swap = useBlurSwap(of);
  return (
    <View ref={swap} style={style}>
      {children}
    </View>
  );
}

/**
 * A number that changes brings its new digits in one after another, each
 * rising into place with a little give; the digits that stayed the same
 * hold still (65.78 to 77.05: the 7s, the 0 and the 5 arrive; the point
 * stays). Put the ref on a view around the number's text, and pass the
 * number as `key`. The moving digits are a copy laid over the real ones for
 * the moment it takes, so what a screen reader finds is the number itself.
 */
export function usePopDigits(key: string) {
  const ref = useRef<ViewInstance>(null);
  const shown = useRef(key);
  const said = useRef<string | null>(null);
  useLayoutEffect(() => {
    const element = Platform.OS === 'web' ? (ref.current as unknown as HTMLElement | null) : null;
    const before = said.current;
    said.current = element?.textContent ?? null;
    if (shown.current === key) return;
    shown.current = key;
    const holder = element?.offsetParent;
    if (!element || !holder || before === null || !moving(ref)) return;
    // One line only: a number that wraps (a long sum on a narrow phone) just changes.
    const words = element.querySelector('div, span') ?? element;
    const line = parseFloat(window.getComputedStyle(words).lineHeight);
    if (Number.isFinite(line) && element.offsetHeight > line * 1.6) return;
    const ghost = overlay(element, { left: element.offsetLeft, top: element.offsetTop, width: element.offsetWidth + 1, height: element.offsetHeight + 1 }, holder);
    // On one line, as the number is: each character a piece of its own would otherwise let it break between any two.
    for (const part of [ghost, ...ghost.querySelectorAll<HTMLElement>('*')]) part.style.whiteSpace = 'nowrap';
    // Each character its own piece, so each can move; spaces stay as they are, to keep the line's spacing.
    const fresh = changedFromRight(before, ghost.textContent ?? '');
    const pieces: HTMLElement[] = [];
    let at = 0;
    const walker = document.createTreeWalker(ghost, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) texts.push(node as Text);
    for (const text of texts) {
      const parts = document.createDocumentFragment();
      for (const char of Array.from(text.data)) {
        if (char.trim() === '') parts.appendChild(document.createTextNode(char));
        else {
          const piece = document.createElement('span');
          piece.textContent = char;
          piece.style.display = 'inline-block';
          if (fresh[at]) pieces.push(piece);
          parts.appendChild(piece);
        }
        at += 1;
      }
      text.replaceWith(parts);
    }
    if (pieces.length === 0) {
      ghost.remove();
      return;
    }
    const step = Math.min(45, 220 / pieces.length);
    const length = 360 + step * (pieces.length - 1);
    // The real number waits underneath while the copy plays, and shows as the copy goes.
    const hide = element.animate([{ opacity: 0 }, { opacity: 0 }], { duration: length });
    hide.onfinish = hide.oncancel = () => ghost.remove();
    pieces.forEach((piece, order) => {
      piece.animate(
        [
          { opacity: 0, transform: 'translateY(0.42em) scale(0.92)', filter: 'blur(2px)' },
          { opacity: 1, transform: 'none', filter: 'blur(0px)' },
        ],
        { duration: 360, delay: order * step, easing: OVER, fill: 'backwards' },
      );
    });
    // Changed again before it's done: the next change starts from the real number.
    return () => hide.cancel();
  }, [key]);
  return ref;
}

const CRAFT_CSS = `
@keyframes gg-shimmer { from { -webkit-mask-position: 100% 0; mask-position: 100% 0; } to { -webkit-mask-position: 0 0; mask-position: 0 0; } }
[data-gg-shimmer] {
  -webkit-mask-image: linear-gradient(100deg, rgba(0, 0, 0, 0.55) 40%, #000 50%, rgba(0, 0, 0, 0.55) 60%);
  mask-image: linear-gradient(100deg, rgba(0, 0, 0, 0.55) 40%, #000 50%, rgba(0, 0, 0, 0.55) 60%);
  -webkit-mask-size: 300% 100%;
  mask-size: 300% 100%;
  animation: gg-shimmer 1.7s linear infinite;
}
html[data-gg-calm] [data-gg-shimmer] { animation: none; -webkit-mask-image: none; mask-image: none; }
@media (prefers-reduced-motion: reduce) { [data-gg-shimmer] { animation: none; -webkit-mask-image: none; mask-image: none; } }

/* A tick drawing itself in, from where a pen would start. */
@keyframes gg-draw { from { stroke-dashoffset: 21; } to { stroke-dashoffset: 0; } }
[data-gg-draw] path { stroke-dasharray: 21; animation: gg-draw 300ms cubic-bezier(0.65, 0, 0.35, 1) 40ms both; }
html[data-gg-calm] [data-gg-draw] path { animation: none; stroke-dasharray: none; }
@media (prefers-reduced-motion: reduce) { [data-gg-draw] path { animation: none; stroke-dasharray: none; } }

/* A pile of faces under the mouse: the face lifts, and its neighbours lift a little with it. */
@media (hover: hover) {
  [data-gg-pile] > * { transition: transform 260ms cubic-bezier(0.34, 1.4, 0.64, 1); }
  [data-gg-pile] > *:hover { transform: translateY(-4px) scale(1.08); }
  [data-gg-pile] > *:hover + * { transform: translateY(-2px); }
  /* Its own rule: a browser without :has() drops a whole rule it can't read, and the face after would lose its lift too. */
  [data-gg-pile] > *:has(+ *:hover) { transform: translateY(-2px); }
}
html[data-gg-calm] [data-gg-pile] > * { transition: none; transform: none !important; }
@media (prefers-reduced-motion: reduce) { [data-gg-pile] > * { transition: none; transform: none !important; } }

/* A small stack of cards fanning out under the mouse, with a little overshoot, and closing again. */
[data-gg-stack] > * { transition: transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1); transform-origin: 50% 90%; }
[data-gg-stack] > :nth-child(1) { transform: translateX(-3px) rotate(-7deg); }
[data-gg-stack] > :nth-child(2) { transform: translateX(3px) rotate(7deg); }
@media (hover: hover) {
  [role="button"]:hover [data-gg-stack] > :nth-child(1), [role="link"]:hover [data-gg-stack] > :nth-child(1) { transform: translateX(-7px) rotate(-16deg); }
  [role="button"]:hover [data-gg-stack] > :nth-child(2), [role="link"]:hover [data-gg-stack] > :nth-child(2) { transform: translateX(7px) rotate(16deg); }
  [role="button"]:hover [data-gg-stack] > :nth-child(3), [role="link"]:hover [data-gg-stack] > :nth-child(3) { transform: translateY(-2px); }
}
html[data-gg-calm] [data-gg-stack] > * { transition: none; }
html[data-gg-calm] [role="button"]:hover [data-gg-stack] > * { transform: none; }
@media (prefers-reduced-motion: reduce) {
  [data-gg-stack] > * { transition: none; }
  [role="button"]:hover [data-gg-stack] > * { transform: none; }
}

/* A soft glow of colour round something at work (GymPal thinking), slowly turning and breathing. */
@property --gg-turn { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
[data-gg-glow] { position: relative; isolation: isolate; }
[data-gg-glow]::before {
  content: '';
  position: absolute;
  top: -3px;
  right: -3px;
  bottom: -3px;
  left: -3px;
  border-radius: inherit;
  z-index: -1;
  pointer-events: none;
  background: conic-gradient(from var(--gg-turn), #7b6cff, #e879f9, #fdba74, #67e8f9, #7b6cff);
  filter: blur(8px);
  opacity: 0.5;
  animation: gg-glow-turn 4s linear infinite, gg-glow-breathe 2.4s ease-in-out infinite alternate;
}
@keyframes gg-glow-turn { to { --gg-turn: 360deg; } }
@keyframes gg-glow-breathe { from { opacity: 0.32; } to { opacity: 0.6; } }
html[data-gg-calm] [data-gg-glow]::before { display: none; }
@media (prefers-reduced-motion: reduce) { [data-gg-glow]::before { display: none; } }

/* A cleared field's placeholder waiting while the words it had dissolve, then coming back. */
@keyframes gg-placeholder-back { 0%, 55% { opacity: 0; } 100% { opacity: 1; } }
input[data-gg-clearing]::placeholder { animation: gg-placeholder-back 520ms ease-out both; }
`;

let styled = false;
function installCss(): void {
  if (styled || Platform.OS !== 'web' || typeof document === 'undefined') return;
  styled = true;
  const style = document.createElement('style');
  style.setAttribute('data-gymgo', 'craft');
  style.textContent = CRAFT_CSS;
  document.head.appendChild(style);
}

/**
 * A pile of faces (who liked a workout) that answers the mouse: the face
 * under it lifts, its neighbours a little with it. Spread onto the view
 * holding the faces. In a browser with a mouse; still with Reduce Motion.
 */
export function pileHover(): object {
  if (Platform.OS !== 'web') return {};
  installCss();
  return { dataSet: { ggPile: '' } };
}

/**
 * A small stack of cards that fans out when the mouse is over the button
 * it's in, with a little overshoot, and closes again: spread onto a view
 * holding up to three cards, the one in front last. In a browser; on a
 * phone they sit squared up.
 */
export function stackHover(): object {
  if (Platform.OS !== 'web') return {};
  installCss();
  return { dataSet: { ggStack: '' } };
}

/**
 * A soft glow of colour round something at work (GymPal thinking): it
 * slowly turns and breathes at the edge, behind what's inside. Spread onto
 * a view that wraps the thing, with the same corners. In a browser; none
 * on a phone or with Reduce Motion.
 */
export function glow(on: boolean): object {
  if (Platform.OS !== 'web' || !on) return {};
  installCss();
  return { dataSet: { ggGlow: '' } };
}

/**
 * A soft light passing through words while what they describe is under way
 * (Sending…, Making the picture…, Getting the forecast…). Spread onto a view
 * around the words, `<View {...shimmer(busy)}>`, or onto the words themselves
 * (Txt passes it on). In a browser; on a phone,
 * and with Reduce Motion, the words just stay as they are.
 */
export function shimmer(on: boolean): object {
  if (Platform.OS !== 'web' || !on) return {};
  installCss();
  return { dataSet: { ggShimmer: '' } };
}

/** What you last pressed or typed into, and when (in a browser): a tick drawn because of it draws itself in. */
let lastInput = -Infinity;
let lastTarget: EventTarget | null = null;
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const mark = (event: Event) => {
    lastInput = performance.now();
    lastTarget = event.target;
  };
  for (const kind of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(kind, mark, { capture: true, passive: true });
}

/** Things you can press or tick. */
const CONTROL = '[role="checkbox"], [role="button"], [role="switch"], [role="radio"], [role="menuitem"], [role="option"], a, button';

/**
 * Where the control you've just pressed (or pressed a key on) is, in the
 * window, for a menu to grow out of it (ChoiceSheet's `grow`). In a browser,
 * within a moment of pressing; null otherwise.
 */
export function pressedRect(): { x: number; y: number; width: number; height: number } | null {
  if (Platform.OS !== 'web' || performance.now() - lastInput > 800 || typeof Element === 'undefined' || !(lastTarget instanceof Element)) return null;
  const box = (lastTarget.closest(CONTROL) ?? lastTarget).getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return null;
  return { x: box.left, y: box.top, width: box.width, height: box.height };
}

/**
 * A tick that draws itself in when it appears, from the short stroke to the
 * long one (a checkbox ticked, Compare chosen): only when it appears in the
 * very control you've just pressed. One that's there as a page opens (even
 * a page you tapped your way to) is simply there, as it is on a phone and
 * with Reduce Motion.
 */
export function DrawnCheck({ size = 14, color: ink, weight = 2 }: { size?: number; color: string; /** Its stroke, in points. */ weight?: number }) {
  installCss();
  const box = useRef<ViewInstance>(null);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || performance.now() - lastInput > 800) return;
    const element = box.current as unknown as HTMLElement | null;
    const control = element?.closest?.(CONTROL);
    if (control && lastTarget instanceof Node && control.contains(lastTarget)) element?.setAttribute('data-gg-draw', '');
  }, []);
  return (
    <View ref={box} style={[NO_TOUCH, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 24 24" style={NO_TOUCH}>
        <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={ink} strokeWidth={(weight * 24) / size} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}

/**
 * A head shake for something that didn't take (a sign-in refused, a field
 * that can't be used as it is): side to side, smaller each time, 360 ms in
 * all, as a Mac's login window gives. Put `style` on what shakes and call
 * `shake()`. Still with Reduce Motion.
 */
export function useShake() {
  const offset = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));
  const shake = useCallback(() => {
    const to = (x: number, duration: number) => withTiming(x, { duration, reduceMotion: ReduceMotion.System });
    offset.value = withSequence(to(-8, 45), to(8, 60), to(-6, 60), to(5, 55), to(-3, 50), to(2, 45), to(0, 45));
  }, [offset]);
  return { style, shake };
}

/**
 * The words typed into a field dissolving away as it's cleared: each word a
 * moment after the one before, lifting a little and blurring out, with a
 * soft shadow left under it as it goes. Call it with the field just before
 * clearing it; the field empties at once (so typing again starts clean) and
 * the words are a copy laid over it. In a browser, and not with Reduce Motion.
 */
export function dissolveText(field: unknown): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const input = field as HTMLInputElement | null;
  if (!input || typeof input.getBoundingClientRect !== 'function' || !input.value || stillNow()) return;
  const holder = input.offsetParent as HTMLElement | null;
  if (!holder || typeof holder.animate !== 'function') return;
  const look = window.getComputedStyle(input);
  const box = input.getBoundingClientRect();
  const frame = holder.getBoundingClientRect();
  const words = document.createElement('div');
  words.setAttribute('aria-hidden', 'true');
  Object.assign(words.style, {
    position: 'absolute',
    left: `${box.left - frame.left - holder.clientLeft}px`,
    top: `${box.top - frame.top - holder.clientTop}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    display: 'flex',
    alignItems: 'center',
    overflow: 'hidden',
    whiteSpace: 'pre',
    pointerEvents: 'none',
    boxSizing: 'border-box',
    paddingLeft: look.paddingLeft,
    paddingRight: look.paddingRight,
    fontFamily: look.fontFamily,
    fontSize: look.fontSize,
    fontWeight: look.fontWeight,
    fontStyle: look.fontStyle,
    letterSpacing: look.letterSpacing,
    color: look.color,
  });
  // Lined up with the words as they sat in the field, scrolled along if they ran past its end.
  const line = document.createElement('div');
  line.style.transform = `translateX(${-input.scrollLeft}px)`;
  words.appendChild(line);
  const pieces = input.value.split(/(\s+)/);
  const count = pieces.filter((piece) => piece.trim() !== '').length;
  const step = Math.min(50, 250 / Math.max(1, count));
  let order = 0;
  let last: Animation | null = null;
  for (const piece of pieces) {
    if (piece === '') continue;
    if (piece.trim() === '') {
      line.appendChild(document.createTextNode(piece));
      continue;
    }
    const word = document.createElement('span');
    word.textContent = piece;
    word.style.display = 'inline-block';
    line.appendChild(word);
    last = word.animate(
      [
        { opacity: 1, transform: 'none', filter: 'blur(0px)', textShadow: '0 0 0 transparent' },
        { opacity: 0.6, transform: 'translateY(-2px)', filter: 'blur(1px)', textShadow: `0 4px 6px ${look.color}`, offset: 0.4 },
        { opacity: 0, transform: 'translateY(-6px) scale(1.04)', filter: 'blur(6px)', textShadow: `0 6px 10px transparent` },
      ],
      { duration: 380, delay: order * step, easing: AWAY, fill: 'both' },
    );
    order += 1;
  }
  installCss();
  holder.appendChild(words);
  input.setAttribute('data-gg-clearing', '');
  const gone = () => {
    words.remove();
    input.removeAttribute('data-gg-clearing');
  };
  if (last) last.onfinish = last.oncancel = gone;
  else gone();
}

/**
 * Lines arriving one after another, as a greeting does: each rises a little
 * out of a soft blur, and each line after the first trails the one before
 * by `trail` ms. Give each line its place (0 for the first). Once, when
 * first shown, and only when `on`; at once with Reduce Motion.
 */
export function useLineReveal(place: number, on = true, trail = 110) {
  const calm = useCalm();
  const play = on && !calm;
  const shown = useSharedValue(play ? 0 : 1);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: (1 - shown.value) * 8 }] }));
  const ref = useRef<ViewInstance>(null);
  useLayoutEffect(() => {
    if (!play) {
      shown.value = 1;
      return;
    }
    shown.value = withDelay(place * trail, withTiming(1, ARRIVE));
    // The blur, in a browser (a phone's views can't blur cheaply), on the same timing.
    moving(ref)?.animate([{ filter: 'blur(5px)' }, { filter: 'blur(0px)' }], { duration: 300, delay: place * trail, easing: OUT, fill: 'backwards' });
    // Once only, as it first shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { ref, style };
}

/**
 * Content coming into focus as it arrives, where a skeleton stood (which
 * fades away over it): from a soft blur to sharp. Put the ref on the view
 * that arrives; `ready` false while the skeleton stands, if the same view
 * waits for it. Once, the first time it's ready. In a browser; at once on
 * a phone and with Reduce Motion.
 */
export function useBlurIn(ready = true) {
  const ref = useRef<ViewInstance>(null);
  const done = useRef(false);
  useLayoutEffect(() => {
    if (!ready || done.current) return;
    const element = moving(ref);
    if (!element) return;
    done.current = true;
    // Much taller than the window (a long list), a blur across all of it costs a phone more than it's worth: it just fades in.
    const tall = element.offsetHeight > window.innerHeight * 1.5;
    element.animate(
      tall
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, filter: 'blur(8px)' },
            { opacity: 1, filter: 'blur(0px)' },
          ],
      { duration: 320, easing: OUT, fill: 'backwards' },
    );
  }, [ready]);
  return ref;
}

/**
 * A burst of specks from something just pressed: a Like's few red ones
 * scattering, or a little confetti from a button whose work is done (a
 * review sent). Laid over the page where the thing is, not inside it, so
 * they finish even if it goes. `count` specks in the given colours, flying
 * out about `reach` points. In a browser, and not with Reduce Motion.
 */
export function burst(target: unknown, colors: string[], { count = 8, reach = 22, confetti = false }: { count?: number; reach?: number; confetti?: boolean } = {}): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || colors.length === 0 || stillNow()) return;
  const element = target as HTMLElement | null;
  if (!element || typeof element.getBoundingClientRect !== 'function') return;
  const box = element.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return;
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, { position: 'fixed', left: `${box.left + box.width / 2}px`, top: `${box.top + box.height / 2}px`, width: '0', height: '0', pointerEvents: 'none', zIndex: '2147483000' });
  let longest = 0;
  let last: Animation | null = null;
  for (let index = 0; index < count; index += 1) {
    const speck = document.createElement('div');
    // Evenly round, each a little off its place and its distance, so it reads as scattered rather than a ring.
    const angle = (index / count) * Math.PI * 2 + (Math.random() - 0.5) * (Math.PI / count);
    const far = reach * (0.7 + Math.random() * 0.5) + (confetti ? box.width / 3 : 0);
    const size = confetti ? 5 + Math.random() * 3 : 3 + Math.random() * 2.5;
    const x = Math.cos(angle) * far;
    // Confetti falls a little as it goes; a Like's specks don't.
    const y = Math.sin(angle) * far * (confetti ? 0.7 : 1);
    const drop = confetti ? 14 + Math.random() * 10 : 0;
    const turn = confetti ? (Math.random() - 0.5) * 540 : 0;
    Object.assign(speck.style, {
      position: 'absolute',
      left: `${-size / 2}px`,
      top: `${-size / 2}px`,
      width: `${size}px`,
      height: `${confetti ? size * 0.55 : size}px`,
      borderRadius: confetti ? '1.5px' : '50%',
      background: colors[index % colors.length],
    });
    layer.appendChild(speck);
    const duration = confetti ? 720 + Math.random() * 200 : 480 + Math.random() * 120;
    const flight = speck.animate(
      [
        { transform: 'translate(0, 0) rotate(0deg) scale(0.4)', opacity: 1 },
        { transform: `translate(${x * 0.8}px, ${y * 0.8}px) rotate(${turn * 0.6}deg) scale(1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x}px, ${y + drop}px) rotate(${turn}deg) scale(${confetti ? 0.9 : 0.2})`, opacity: 0 },
      ],
      { duration, easing: OUT, fill: 'forwards' },
    );
    if (duration > longest) {
      longest = duration;
      last = flight;
    }
  }
  document.body.appendChild(layer);
  if (last) last.onfinish = last.oncancel = () => layer.remove();
}
