/**
 * Pages sliding over one another on a phone's browser, as an app's do: the
 * new page comes in over the one you were on, which moves back a little and
 * dims; Back slides it away again and the page under it comes forward. A
 * sheet's page (Pro, Compare) rises over the page instead, which steps back.
 *
 * The browser's stack only ever shows one page: the rest are `display: none`
 * from the moment another opens. So the page underneath is put back on show
 * for as long as the slide takes. All of it is transforms and opacity, run by
 * the browser off the page's own work (the Web Animations API).
 *
 * Not on a wide window, where a page is a column in the middle, nor with
 * Reduce Motion: there slideOver says no, and slideAway goes straight back.
 */

import { motionReducedHere } from '@/lib/themePrefs';

/** iOS's own push: quick off the mark, a long soft landing. */
const PUSH = 'cubic-bezier(0.32, 0.72, 0, 1)';
export const SLIDE_MS = 460;
const AWAY_MS = 340;
const EDGE = '0 0 0 0.5px rgba(0, 0, 0, 0.08), -12px 0 40px rgba(10, 10, 40, 0.16)';

export const slides = (): boolean =>
  typeof window !== 'undefined' && window.innerWidth < 600 && typeof Element.prototype.animate === 'function' && !motionReducedHere() && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The stack's own box for the page something is on: the one it shows and hides. */
function boxOf(inside: unknown): HTMLElement | null {
  let at = inside as HTMLElement | null;
  while (at && at !== document.body) {
    if ((at.style?.display === 'flex' || at.style?.display === 'none') && getComputedStyle(at).position === 'absolute') return at;
    at = at.parentElement;
  }
  return null;
}

/** On show for the slide, though the stack has hidden it. */
function show(box: HTMLElement): () => void {
  if (box.style.display !== 'none') return () => undefined;
  box.style.setProperty('display', 'flex', 'important');
  // Not to be reached or read while it's only being seen.
  box.inert = true;
  return () => {
    box.inert = false;
    // Unless the stack has shown it itself meanwhile (you went back halfway): then it's its own again.
    if (box.style.getPropertyPriority('display') === 'important') box.style.setProperty('display', 'none');
  };
}

/** A shade over the page underneath, between it and the one sliding: darker the further back it is. */
function shadeOver(under: HTMLElement, from: number, to: number, timing: KeyframeAnimationOptions): () => void {
  const shade = document.createElement('div');
  shade.setAttribute('aria-hidden', 'true');
  shade.style.cssText = `position:absolute;inset:0;pointer-events:none;background:#000;opacity:${to}`;
  under.after(shade);
  // Twice as deep in dark, where a little black on black shows nothing.
  const deep = document.documentElement.style.colorScheme === 'dark' || getComputedStyle(document.documentElement).colorScheme === 'dark' ? 2 : 1;
  shade.animate([{ opacity: from * deep }, { opacity: to * deep }], { ...timing, fill: 'both' });
  return () => shade.remove();
}

/** A box that takes focus on a page still off the screen makes the browser scroll everything round it to reach it: held where it is. */
function holdStill(box: HTMLElement): () => void {
  const hold = () => {
    for (let at: HTMLElement | null = box; at; at = at.parentElement) {
      if (at.scrollTop) at.scrollTop = 0;
      if (at.scrollLeft) at.scrollLeft = 0;
    }
  };
  document.addEventListener('scroll', hold, true);
  return () => {
    document.removeEventListener('scroll', hold, true);
    hold();
  };
}

/** A sheet's corners, and those of the page it rises over, cut what's in them while they move. */
function cut(boxes: HTMLElement[], sheet: boolean): () => void {
  if (!sheet) return () => undefined;
  for (const box of boxes) box.style.overflow = 'hidden';
  return () => {
    for (const box of boxes) box.style.overflow = '';
  };
}

const settled = (animations: Animation[]) => Promise.allSettled(animations.map((each) => each.finished));

const places = (sheet: boolean) => {
  const { innerWidth: w, innerHeight: h } = window;
  return sheet
    ? { off: `translate3d(0, ${h}px, 0)`, back: 'translate3d(0, 10px, 0) scale(0.93)', shade: 0.3, round: '26px' }
    : { off: `translate3d(${w}px, 0, 0)`, back: `translate3d(${Math.round(w * -0.3)}px, 0, 0)`, shade: 0.12, round: '0px' };
};

/** A page just opened: in over the one before it. False when there's none (opened from a link), or it shouldn't move. */
export function slideOver(page: unknown, sheet: boolean): boolean {
  if (!slides()) return false;
  const box = boxOf(page);
  const under = box?.previousElementSibling as HTMLElement | null;
  if (!box || !under || under.style.display !== 'none') return false;
  box.dataset.ggOver = sheet ? 'sheet' : 'page';
  const { off, back, shade, round } = places(sheet);
  const hide = show(under);
  const timing = { duration: SLIDE_MS, easing: PUSH };
  const clear = shadeOver(under, 0, shade, timing);
  const free = holdStill(box);
  const uncut = cut([box, under], sheet);
  void settled([
    box.animate([{ transform: off, boxShadow: EDGE, borderRadius: round }, { transform: 'none', boxShadow: EDGE, borderRadius: '0px' }], timing),
    under.animate([{ transform: 'none', borderRadius: '0px' }, { transform: back, borderRadius: round }], { ...timing, fill: 'forwards' }),
  ]).then(() => {
    hide();
    clear();
    free();
    uncut();
    for (const each of under.getAnimations()) each.cancel();
  });
  return true;
}

/** Whether the browser has just drawn a move of its own (Safari's swipe from the edge): one on top of it would play it twice. */
let swiped = -Infinity;
if (typeof window !== 'undefined')
  window.addEventListener('popstate', (event) => (event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition && (swiped = performance.now()), true);
export const swipedBack = (): boolean => performance.now() - swiped < 700;

let leaving = false;
/** Back: the page something's on slides away, the one under it comes forward, and `then` goes back for real. */
export function slideAway(from: unknown, then: () => void): void {
  const box = slides() ? boxOf(from) : null;
  const under = box?.previousElementSibling as HTMLElement | null;
  if (leaving) return;
  if (!box || !under || under.style.display !== 'none') return then();
  leaving = true;
  const sheet = box.dataset.ggOver === 'sheet';
  const { off, back, shade, round } = places(sheet);
  const uncut = cut([box, under], sheet);
  // It waited dimmed, for a return without a slide (Redrawn.tsx).
  for (const each of under.querySelectorAll('[data-gg-waiting]')) each.removeAttribute('data-gg-waiting');
  const hide = show(under);
  const timing = { duration: AWAY_MS, easing: PUSH, fill: 'forwards' as const };
  const clear = shadeOver(under, shade, 0, timing);
  const moving = [
    box.animate([{ transform: 'none', boxShadow: EDGE, borderRadius: '0px' }, { transform: off, boxShadow: EDGE, borderRadius: round }], timing),
    under.animate([{ transform: back, borderRadius: round }, { transform: 'none', borderRadius: '0px' }], timing),
  ];
  void settled(moving).then(() => {
    leaving = false;
    under.inert = false;
    clear();
    uncut();
    then();
    // Off once the stack has taken the page away, and shown this one itself.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        moving[1]!.cancel();
        // It couldn't go back after all: the page comes back where it was.
        if (box.isConnected) moving[0]!.cancel();
        if (box.isConnected && box.style.display === 'flex') hide();
      }),
    );
  });
}
