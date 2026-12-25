/**
 * A sideways row (filter chips, a rail of cards) fades out at its ends in
 * a browser, so a chip cut off at the edge reads as "more this way" rather
 * than as cut off. An end fades only while there's more past it: the first
 * chip shows whole until you scroll, and so does the last once you get there
 * (the browser follows the scroll itself, in CSS). One that can't, such as
 * Firefox, fades the far end only.
 *
 * A CSS mask, set once for every row marked with `edgeFade()`. Only with a
 * mouse or trackpad: on a phone you swipe the row, a card cut off at the
 * edge already says there's more, and a mask on a row that scrolls cost
 * the phone its drawing as the page scrolled (Home's two rails of cards,
 * on an iPhone, which lagged; Safari draws a masked scroller the slow way).
 */

let installed = false;

function install(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const mask = 'linear-gradient(to right, transparent 0, #000 var(--edge-start), #000 calc(100% - var(--edge-end)), transparent 100%)';
  const style = document.createElement('style');
  style.textContent = `
@property --edge-start { syntax: '<length>'; inherits: false; initial-value: 0px; }
@property --edge-end { syntax: '<length>'; inherits: false; initial-value: 0px; }
@keyframes edge-start { from { --edge-start: 0px; } to { --edge-start: 24px; } }
@keyframes edge-end { from { --edge-end: 32px; } to { --edge-end: 0px; } }
@media (hover: hover) and (pointer: fine) {
  [data-edge-fade] { -webkit-mask-image: ${mask}; mask-image: ${mask}; }
  @supports (animation-timeline: scroll()) {
    [data-edge-fade] { animation: edge-start linear both, edge-end linear both; animation-timeline: scroll(self inline), scroll(self inline); animation-range: 0px 32px, calc(100% - 32px) 100%; }
  }
  @supports not (animation-timeline: scroll()) { [data-edge-fade] { --edge-end: 32px; } }
}`;
  document.head.appendChild(style);
}

/** Spread onto a horizontal ScrollView. */
export function edgeFade(): object {
  install();
  return { dataSet: { edgeFade: 'on' } };
}
