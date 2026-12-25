/**
 * The finish on things in a browser, in CSS the browser runs by itself, so
 * nothing in the app draws again for it:
 *
 *   rises()   a page's cards come up to size and full strength as they scroll
 *             in from the bottom, following your finger (a scroll timeline).
 *   wave()    a calendar's squares fill in, a column after the last.
 *   lit()     a soft light drifting across a card filled with the accent,
 *             for a while, then still.
 *   The phone's GymPal button steps aside while you scroll down a page, and
 *   comes back as you scroll up (or when the keyboard reaches it).
 *
 * All still with Reduce Motion, the system's or GymGO's. A browser that can't
 * follow a scroll shows the cards as they are.
 */

const STILL = 'html:not([data-gg-calm])';
const CSS = `
@keyframes gg-rise { from { opacity: 0.6; scale: 0.95; } }
@keyframes gg-cell { from { opacity: 0; scale: 0.4; } }
@keyframes gg-drift { from { transform: translate3d(-14%, -10%, 0); } to { transform: translate3d(16%, 12%, 0) scale(1.15); } }
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    ${STILL} [data-rises] > div > * { animation: gg-rise linear backwards; animation-timeline: view(block); animation-range: entry 0px entry 120px; transform-origin: 50% 0; }
    /* Two deep: the part after a page's wrapper keeps its own pace. */
    ${STILL} [data-rises] [data-rises] > div > * { animation: none; }
  }
  ${STILL} [data-wave] > * { animation: gg-cell 460ms cubic-bezier(0.22, 1, 0.36, 1) backwards; }
  ${Array.from({ length: 16 }, (_, at) => `${STILL} [data-wave] > *:nth-child(${at + 1}) { animation-delay: ${60 + at * 26}ms; }`).join('\n  ')}
  ${STILL} [data-lit] { animation: gg-drift 9s ease-in-out 4 alternate both; }
}
[data-gg-waiting] { opacity: 0.4; }
[data-steps-aside] { transition: opacity 260ms cubic-bezier(0.2, 0, 0, 1), scale 320ms cubic-bezier(0.2, 0, 0, 1), translate 320ms cubic-bezier(0.2, 0, 0, 1); }
html[data-gg-away] [data-steps-aside]:not(:focus-within) { opacity: 0; scale: 0.7; translate: 0 18px; pointer-events: none; }
html[data-gg-calm] [data-steps-aside] { transition: none; }
@media (prefers-reduced-motion: reduce) { [data-steps-aside] { transition: none; } }
`;

let installed = false;

function install(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  // Which way the page is going, from the one that's scrolling: down past the top hides, a little way up shows.
  const root = document.documentElement;
  const places = new WeakMap<Element, { y: number; down: boolean; turn: number }>();
  document.addEventListener(
    'scroll',
    (event) => {
      const page = event.target;
      if (!(page instanceof Element) || page.clientHeight < window.innerHeight * 0.6 || page.scrollHeight - page.clientHeight < 160) return;
      const y = page.scrollTop;
      const was = places.get(page) ?? { y: 0, down: false, turn: 0 };
      if (y === was.y) return;
      const down = y > was.y;
      // Where it last turned round.
      const turn = down === was.down ? was.turn : was.y;
      places.set(page, { y, down, turn });
      if (y < 48 || (!down && turn - y > 12)) root.removeAttribute('data-gg-away');
      else if (down && y - turn > 28) root.setAttribute('data-gg-away', '');
    },
    { capture: true, passive: true },
  );
}

const marked = (name: string) => (): object => {
  install();
  return { dataSet: { [name]: '' } };
};

/** On a page's scroll view: its cards come up as they scroll in. */
export const rises = marked('rises');
/** On a row of columns (or squares), with whatever else marks it: they fill in one after the last. */
export function wave(other: { dataSet?: object } = {}): object {
  install();
  return { ...other, dataSet: { ...other.dataSet, wave: '' } };
}
/** On a light inside a filled card. */
export const lit = marked('lit');
/** On something floating over a page's corner. */
export const stepsAside = marked('stepsAside');

/** A new page starts with everything in its place. */
export function backInPlace(): void {
  if (typeof document !== 'undefined') document.documentElement.removeAttribute('data-gg-away');
}
