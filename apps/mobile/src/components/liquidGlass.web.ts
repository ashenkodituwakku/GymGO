/**
 * Liquid Glass in the browser, as close as CSS gets.
 *
 * Apple's glass does three things a plain blur doesn't: it bends what's
 * behind it near its edges (refraction), it catches light along its rim
 * (specular highlights), and it lifts and brightens where you touch it. The
 * browser can do all three:
 *  - refraction with an SVG displacement filter used as a `backdrop-filter`
 *    (Chrome and Edge only; Safari and Firefox get the blur without the bend),
 *    bent by the lens model of ybouane/liquidglass (lib/glassOptics.ts): a
 *    half-circle bevel at the rim, light through a biconvex pane of glass,
 *    colour fringes where it bends most and Fresnel light on the rim. Only
 *    a band along the rim bends (`RIM_LENS`, the panes' `paneLens`); the
 *    middle shows what's behind as it is;
 *  - highlights with a bright edge round every glass (`EDGE_CSS`, brightest
 *    at the top left and bottom right) and a little sheen;
 *  - the lift with a brighter layer and a spring, driven by the tab bar, and
 *    a brighter glass under a finger (`:active`).
 *
 * It is clear, as Apple's is: a thin wash (theme.ts) and a blur of 1.5 to 2
 * points on the tab bar and buttons (a blur's radius is its spread: more,
 * and a pin under a button is a blob). Glass with words on it blurs more.
 *
 * Views opt in with `glassMark(kind)`, which becomes a data attribute:
 *  - `bar` the tab bar, `control` a button (Glass.tsx's WebGlassControl);
 *  - `sheet` a sheet, a panel or a card of words (Glass.tsx's WebGlassSheet),
 *    blurred by `--gg-glass-blur` and bent along its rim once it's still;
 *  - `panel` the sidebar's pane, bent along its rim (`panelRefraction`);
 *  - `strip` a frosted strip behind a pinned header or the tab bar (Glass's
 *    `bar` kind), which with `data-fade` melts away at one end: iOS 26's
 *    scroll edge.
 *
 * How solid it is follows your Liquid Glass level (theme.ts): the washes,
 * the frost (scaled by `--gg-glass-k`) and a sheet's blur, set on the page
 * by `setGlassLevel`. Over a dark map in light mode (`data-gg-map-dark`, set
 * by GymMap.web) the washes keep more of their white, for the words on them.
 */

// Relative, not '@/', so the tests (lib/browserGlass.test.ts) can load it.
import { lightOf, lensMap, type LensOptions } from '../lib/glassOptics';

const FILTER_ID = 'gymgo-refract';
let installed = false;

/**
 * A lens's images, as PNGs (glassOptics.ts): the bend, for the filter, and,
 * for a control (`withLight`), the light on the rim on its own, laid over
 * it by CSS (see `lightRule`). Kept per shape, so a control that appears
 * again, or another the same size, costs nothing.
 */
type LensImage = { href: string; scale: number; light: string };
const images = new Map<string, LensImage>();
function lensImage(width: number, height: number, radius: number, options: LensOptions, withLight = false): LensImage | null {
  const key = `${width}x${height}r${radius}b${options.bevel ?? ''}${options.centre === false ? 'f' : ''}l${options.limit ?? ''}`;
  const known = images.get(key);
  if (known && (known.light || !withLight)) return known;
  const map = lensMap({ width, height, radius }, options);
  const href = png(map);
  const light = withLight ? png(lightOf(map)) : '';
  return href && light !== null ? keep(key, { href, scale: map.scale, light }) : null;
}

function png(image: { width: number; height: number; data: Uint8ClampedArray }): string | null {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.putImageData(new ImageData(image.data as Uint8ClampedArray<ArrayBuffer>, image.width, image.height), 0, 0);
  return canvas.toDataURL('image/png');
}

function keep(key: string, made: LensImage): LensImage {
  images.set(key, made);
  // A window being resized makes a size after size; keep the last few dozen.
  if (images.size > 64) images.delete(images.keys().next().value!);
  return made;
}

/**
 * The CSS that thins a glass's wash along its rim: to 15% at the edge, all
 * of it `band` points in, from the four sides at once. Gradients, not an
 * image of the rounded rim: a browser counts a mask image as page content,
 * and the tab bar's became the page's Largest Contentful Paint (820 ms,
 * after the page's own 48 ms). Crossed straight fades follow a rounded rim
 * closely enough over a few points.
 */
const rimRule = (glass: string, band: number) => {
  const fade = (to: string) =>
    `linear-gradient(to ${to}, rgba(0,0,0,0.15) 0, rgba(0,0,0,0.55) ${band / 2}px, #000 ${band}px, #000 calc(100% - ${band}px), rgba(0,0,0,0.55) calc(100% - ${band / 2}px), rgba(0,0,0,0.15) 100%)`;
  return `html[data-glass-refract] ${glass} > [data-glass="wash"] {
  -webkit-mask-image: ${fade('bottom')}, ${fade('right')};
  mask-image: ${fade('bottom')}, ${fade('right')};
  -webkit-mask-composite: source-in;
  mask-composite: intersect;
}`;
};

/**
 * The CSS that lays a lens's light over a control, under the wash (where
 * the wash is thin, at the rim, it shows): white, shaped by the light as a
 * mask, at none of a filter step's cost. A browser counts that image as
 * page content, so only on glass smaller than the page's first picture,
 * which it can't outgrow as the largest paint: the tab bar's light, made a
 * background, moved Largest Contentful Paint from 36 ms to 836 ms, so the
 * bar has its light in its filter, and the sidebar's pane (whose light
 * barely showed under its blur and sheen) none.
 */
const lightRule = (glass: string, href: string) => `html[data-glass-refract] ${glass}::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: #fff;
  -webkit-mask: url("${href}") 0 0 / 100% 100% no-repeat;
  mask: url("${href}") 0 0 / 100% 100% no-repeat;
}`;

/**
 * The filter's steps: the image, then what's behind bent three times, red a
 * little less than green and blue a little more (the colour fringe), put
 * back together. `fringe: false` bends once, for a pane so large and
 * blurred that a fringe wouldn't show, at a third of the work. `light` lays
 * the rim's light over it in the filter too: for the tab bar only (see
 * `lightRule`), as it costs as much again as the bend.
 */
function lensSteps(width: number, height: number, image: LensImage, fringe: boolean, light: boolean): string {
  const map = `<feImage href="${image.href}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" result="map"/>`;
  const bend = (scale: number, result: string) =>
    `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale.toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="${result}"/>`;
  const lit = light
    ? `<feColorMatrix in="map" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 1 0 0" result="light"/><feComposite in="light" in2="glass" operator="over"/>`
    : '';
  if (!fringe) return `${map}${bend(image.scale, 'glass')}${lit}`;
  const only = (row: number) => ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0'][row] + '  0 0 0 1 0';
  return [
    map,
    bend(image.scale * (1 - FRINGE), 'bentRed'),
    bend(image.scale, 'bentGreen'),
    bend(image.scale * (1 + FRINGE), 'bentBlue'),
    `<feColorMatrix in="bentRed" type="matrix" values="${only(0)}" result="red"/>`,
    `<feColorMatrix in="bentGreen" type="matrix" values="${only(1)}" result="green"/>`,
    `<feColorMatrix in="bentBlue" type="matrix" values="${only(2)}" result="blue"/>`,
    `<feBlend in="red" in2="green" mode="screen" result="redGreen"/>`,
    `<feBlend in="redGreen" in2="blue" mode="screen" result="glass"/>`,
    lit,
  ].join('');
}

/**
 * How far the colours part at the rim, as a share of the bend: nearly twice
 * the library's (LENS.dispersion), so the rainbow edge Apple's glass shows
 * reads at a glance rather than only up close.
 */
const FRINGE = 0.14;

/** Every lens's filter lives in one hidden SVG. */
let defs: SVGSVGElement | null = null;
function filterHome(): SVGSVGElement {
  if (defs) return defs;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  document.body.appendChild(svg);
  defs = svg;
  return svg;
}

function writeFilter(id: string, width: number, height: number, image: LensImage, fringe: boolean, light = false): void {
  const markup = `<filter id="${id}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}" color-interpolation-filters="sRGB">${lensSteps(width, height, image, fringe, light)}</filter>`;
  const old = document.getElementById(id);
  if (old) old.outerHTML = markup;
  else filterHome().insertAdjacentHTML('beforeend', markup);
}

/** Work that can wait until the page is idle (a new lens), so a screen draws first and bends a moment later. */
function whenIdle(work: () => void): void {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(work, { timeout: 250 });
  else setTimeout(work, 16);
}

/**
 * The frost each kind of glass lays over its blur, in light and dark,
 * scaled by your Liquid Glass level (`--gg-glass-k`): a breath of it, a
 * little more at the top, where the light falls. It was most of the glass:
 * with the wash under it, a button over the map was nine-tenths white, and
 * nothing showed through it to bend.
 */
const frost = (top: string, bottom: string, a: number, b: number) =>
  `linear-gradient(180deg, rgba(${top},calc(${a} * var(--gg-glass-k, 1))) 0%, rgba(${bottom},calc(${b} * var(--gg-glass-k, 1))) 100%)`;
const WASHES = {
  bar: { light: frost('255,255,255', '255,255,255', 0.16, 0.04), dark: frost('58,58,62', '36,36,40', 0.3, 0.2) },
  control: { light: frost('255,255,255', '255,255,255', 0.14, 0.02), dark: frost('62,62,66', '40,40,44', 0.3, 0.2) },
  panel: { light: frost('255,255,255', '255,255,255', 0.32, 0.24), dark: frost('58,58,62', '36,36,40', 0.34, 0.24) },
};

/**
 * Where it bends, the glass is clear. On a bending browser each kind's
 * frost moves from the glass itself onto its wash (marked `wash`), the two
 * then thinned together along the rim (see `rimRule`),
 * so you see the bend at the edge while the middle, where the labels are,
 * stays as frosted as you set it.
 */
const RIM_CSS = (['bar', 'control', 'panel'] as const)
  .map((kind) => {
    const glass = kind === 'bar' ? `[data-glass="bar"]` : `[data-glass="${kind}"][data-refract]`;
    return `html[data-glass-refract] ${glass} { background: none; }
html[data-glass-refract] ${glass} > [data-glass="wash"] { background-image: ${WASHES[kind].light}; }
html[data-gg-scheme="dark"][data-glass-refract] ${glass} > [data-glass="wash"] { background-image: ${WASHES[kind].dark}; }`;
  })
  .concat(rimRule('[data-glass="bar"]', 16))
  .join('\n');

/**
 * The edge Apple's glass is known by: a bright line round the rim where it
 * catches the light, brightest at the top left, where the light comes from,
 * and again at the bottom right, where it leaves, and nearly gone along the
 * sides between. A ring of gradient (cut to the rim by a mask of plain
 * gradients, not an image, see rimRule), over everything inside, as the
 * glass's own edge is.
 */
const EDGE = (strong: number, faint: number, out: number) =>
  `linear-gradient(135deg, rgba(255,255,255,${strong}) 0%, rgba(255,255,255,${(strong * 0.4).toFixed(2)}) 20%, rgba(255,255,255,${faint}) 42%, rgba(255,255,255,${faint}) 62%, rgba(255,255,255,${(out * 0.5).toFixed(2)}) 82%, rgba(255,255,255,${out}) 100%)`;
const EDGE_GLASS = ['bar', 'control', 'panel', 'sheet'].map((kind) => `[data-glass="${kind}"]::after`).join(',\n');
const EDGE_CSS = `${EDGE_GLASS} {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1.5px;
  background: ${EDGE(1, 0.22, 0.9)};
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
}
${EDGE_GLASS.replaceAll('[data-glass', 'html[data-gg-scheme="dark"] [data-glass')} {
  background: ${EDGE(0.62, 0.1, 0.42)};
}`;

const CSS = `
${EDGE_CSS}
[data-glass="bar"] {
  background: ${WASHES.bar.light};
  -webkit-backdrop-filter: blur(2px) saturate(180%) brightness(1.08);
  backdrop-filter: blur(2px) saturate(180%) brightness(1.08);
  box-shadow:
    inset 0 0 10px rgba(255,255,255,0.14),
    inset 0 -6px 12px -8px rgba(0,0,0,0.1),
    0 14px 34px rgba(0,0,0,0.14),
    0 2px 8px rgba(0,0,0,0.08);
  outline: 0.5px solid rgba(0,0,0,0.06);
}
/* Blurred only a little (a blur's radius is its spread: 4 points already
   made a pin a blob), then bent, so the map shows through, bent sharply at
   the rim, with its colour fringes. */
html[data-glass-refract] [data-glass="bar"] {
  -webkit-backdrop-filter: blur(1.5px) url(#${FILTER_ID}) saturate(180%) brightness(1.08);
  backdrop-filter: blur(1.5px) url(#${FILTER_ID}) saturate(180%) brightness(1.08);
}
/* Clear, as Apple's buttons are: blurred just enough that a pin under a button reads as under it, not on it. */
[data-glass="control"] {
  background: ${WASHES.control.light};
  -webkit-backdrop-filter: blur(2px) saturate(190%) brightness(1.08);
  backdrop-filter: blur(2px) saturate(190%) brightness(1.08);
  box-shadow:
    inset 0 0 8px rgba(255,255,255,0.16),
    inset 0 -5px 10px -7px rgba(0,0,0,0.1),
    0 8px 24px rgba(0,0,0,0.14),
    0 1px 4px rgba(0,0,0,0.08);
  outline: 0.5px solid rgba(0,0,0,0.06);
}
/* A frosted strip (Glass's \`bar\`): rows of words scroll under it, so a
   sheet's blur and more. With \`fade\`, a scroll edge: it melts away at the
   bottom (its top stays frosted: rows scroll up under it). The mask is on
   the blurring view itself: on a view round it, it would cut the blur off
   from what's behind. Only while it's shown (ios.tsx): a blur costs its
   work on every frame of scrolling, seen or not. */
[data-glass="strip"] {
  -webkit-backdrop-filter: blur(14px) saturate(180%);
  backdrop-filter: blur(14px) saturate(180%);
}
[data-glass="strip"][data-fade] {
  -webkit-mask-image: linear-gradient(180deg, #000 calc(100% - 16px), transparent 100%);
  mask-image: linear-gradient(180deg, #000 calc(100% - 16px), transparent 100%);
}
/* A dark map under light glass (Deep blue in light mode, set by GymMap.web
   while it's shown): the glass over it keeps enough of its light wash for
   its dark words and the accent's icons. At Deep blue's colours a button's
   clear wash left them at 1.5 to 2.5:1. */
html[data-gg-map-dark]:not([data-gg-scheme="dark"]) [data-glass="control"] > [data-glass="wash"] { background-color: rgba(248,248,251,0.82) !important; }
html[data-gg-map-dark]:not([data-gg-scheme="dark"]) [data-glass="bar"] > [data-glass="wash"] { background-color: rgba(248,248,251,0.86) !important; }
html[data-gg-map-dark]:not([data-gg-scheme="dark"]) [data-glass="sheet"] > [data-glass="wash"],
html[data-gg-map-dark]:not([data-gg-scheme="dark"]) [data-glass="panel"] > [data-glass="wash"] { background-color: rgba(248,248,251,0.9) !important; }
/* On a touch screen, a sheet's blur rests while the map under it or the
   sheet itself moves (GymMap.web marks the page while the map moves; a
   sheet being dragged marks itself), and the page's colour takes its place:
   a blur over a moving map is drawn again on every frame, and on an iPhone
   it was half of all the drawing while panning (measured). Your eye is on
   the map then; once it stops, the glass is clear again. */
[data-glass="hold"] { opacity: 0; transition: opacity 180ms ease-out; }
@media (hover: none), (pointer: coarse) {
  html[data-gg-map-moving] [data-glass="sheet"],
  [data-glass="sheet"][data-moving] { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }
  html[data-gg-map-moving] [data-glass="sheet"] > [data-glass="hold"],
  [data-glass="sheet"][data-moving] > [data-glass="hold"] { opacity: 0.88; transition-duration: 60ms; }
}
/* Under a finger or a pressed mouse, the glass catches more light, as
   Apple's does (and lets go of it more slowly). */
[data-glass="control"] { transition: filter 260ms ease-out; }
[data-glass="control"]:active { filter: brightness(1.1) saturate(1.15); transition-duration: 90ms; }
html[data-gg-calm] [data-glass="control"] { transition: none; }
@media (prefers-reduced-motion: reduce) { [data-glass="control"] { transition: none; } }
/* A sheet over the map: blurred more than a button (words sit on it), your
   level setting how much (--gg-glass-blur), bent along its rim, and lifted
   off the map by a shadow (a pane that clips its glass keeps its own). */
[data-glass="sheet"] {
  -webkit-backdrop-filter: blur(var(--gg-glass-blur, 11px)) saturate(180%) brightness(1.05);
  backdrop-filter: blur(var(--gg-glass-blur, 11px)) saturate(180%) brightness(1.05);
  box-shadow:
    inset 0 0 18px rgba(255,255,255,0.12),
    inset 0 -8px 16px -12px rgba(0,0,0,0.05),
    0 8px 24px rgba(0,0,0,0.14),
    0 1px 4px rgba(0,0,0,0.08);
}
/* The sidebar: the bar's glass as a tall pane, blurred more (it sits over
   whole cards and pages, not a strip of the map, and what's behind should
   read as colour, not as a second, smudged page), its shadow spread wider. */
[data-glass="panel"] {
  background: ${WASHES.panel.light};
  -webkit-backdrop-filter: blur(20px) saturate(180%) brightness(1.06);
  backdrop-filter: blur(20px) saturate(180%) brightness(1.06);
  box-shadow:
    inset 0 0 26px rgba(255,255,255,0.22),
    0 18px 44px rgba(0,0,0,0.12),
    0 2px 10px rgba(0,0,0,0.06);
  outline: 0.5px solid rgba(0,0,0,0.06);
}
/* Light along the pane's top, fading within its first rows, and a glint in the far corner. */
[data-glass="panel-shine"] {
  background:
    linear-gradient(180deg, rgba(255,255,255,0.55) 0px, rgba(255,255,255,0.12) 56px, rgba(255,255,255,0) 140px),
    radial-gradient(120px 90px at 100% 100%, rgba(255,255,255,0.35), rgba(255,255,255,0));
  pointer-events: none;
}
/* The place you're on: a pill of the accent, lit along its top like the glass it sits in. */
[data-glass="pill"] {
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.7), inset 0 -1px 0 rgba(255,255,255,0.25), 0 1px 3px rgba(0,0,0,0.06);
}
[data-glass="shine"] {
  background:
    radial-gradient(140% 100% at 12% -30%, rgba(255,255,255,0.45), rgba(255,255,255,0) 50%),
    radial-gradient(90% 90% at 96% 130%, rgba(255,255,255,0.28), rgba(255,255,255,0) 56%);
  pointer-events: none;
}
[data-glass="lens"] {
  background: rgba(118,118,128,0.15);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -1px 1px rgba(0,0,0,0.04);
}
/* No backdrop filter: the lift is there, see-through, all the time, and a
   filter on it cost the phone its work on every frame whether you saw it or not. */
[data-glass="lift"] {
  background: radial-gradient(120% 120% at 30% 0%, rgba(255,255,255,0.85), rgba(255,255,255,0.45) 60%);
  box-shadow: inset 0 1px 1px #fff, inset 0 0 14px rgba(255,255,255,0.7), 0 8px 22px rgba(0,0,0,0.16);
}

/* Dark mode (html[data-gg-scheme="dark"], set by app/_layout.tsx): smoked glass, fainter rims. */
html[data-gg-scheme="dark"] [data-glass="bar"] {
  background: ${WASHES.bar.dark};
  box-shadow:
    inset 0 0 22px rgba(255,255,255,0.06),
    0 14px 34px rgba(0,0,0,0.5),
    0 2px 8px rgba(0,0,0,0.3);
  outline: 0.5px solid rgba(255,255,255,0.08);
}
html[data-gg-scheme="dark"] [data-glass="control"] {
  background: ${WASHES.control.dark};
  box-shadow:
    inset 0 0 14px rgba(255,255,255,0.06),
    0 8px 24px rgba(0,0,0,0.45),
    0 1px 4px rgba(0,0,0,0.3);
  outline: 0.5px solid rgba(255,255,255,0.08);
}
html[data-gg-scheme="dark"] [data-glass="panel"] {
  background: ${WASHES.panel.dark};
  box-shadow:
    inset 0 0 30px rgba(255,255,255,0.05),
    0 18px 44px rgba(0,0,0,0.5),
    0 2px 10px rgba(0,0,0,0.3);
  outline: 0.5px solid rgba(255,255,255,0.08);
}
html[data-gg-scheme="dark"] [data-glass="panel-shine"] {
  background:
    linear-gradient(180deg, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.03) 56px, rgba(255,255,255,0) 140px),
    radial-gradient(120px 90px at 100% 100%, rgba(255,255,255,0.06), rgba(255,255,255,0));
}
html[data-gg-scheme="dark"] [data-glass="pill"] {
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -1px 0 rgba(255,255,255,0.04), 0 1px 3px rgba(0,0,0,0.3);
}
html[data-gg-scheme="dark"] [data-glass="sheet"] {
  box-shadow: inset 0 0 18px rgba(255,255,255,0.05), 0 8px 24px rgba(0,0,0,0.45), 0 1px 4px rgba(0,0,0,0.3);
}
html[data-gg-scheme="dark"] [data-glass="shine"] {
  background:
    radial-gradient(140% 100% at 12% -30%, rgba(255,255,255,0.14), rgba(255,255,255,0) 52%),
    radial-gradient(90% 90% at 96% 130%, rgba(255,255,255,0.06), rgba(255,255,255,0) 58%);
}
html[data-gg-scheme="dark"] [data-glass="lens"] {
  background: rgba(118,118,128,0.3);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -1px 1px rgba(0,0,0,0.2);
}
/* The map's credit: small and quiet, lined up with the sheets' 16 px edge. */
.maplibregl-ctrl-bottom-left .maplibregl-ctrl { margin: 0 0 0 16px; }
.maplibregl-ctrl-attrib {
  font-size: 10px;
  line-height: 14px;
  color: rgba(60, 60, 67, 0.75);
  background: rgba(255, 255, 255, 0.72) !important;
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
}
.maplibregl-ctrl-attrib a { color: rgba(60, 60, 67, 0.9); }
.maplibregl-ctrl-attrib.maplibregl-compact { min-height: 20px; }
html[data-gg-scheme="dark"] .maplibregl-ctrl-attrib {
  background: rgba(28,28,30,0.82) !important;
  color: #AEAEB2;
}
html[data-gg-scheme="dark"] .maplibregl-ctrl-attrib a { color: #E5E5EA; }
html[data-gg-scheme="dark"] .maplibregl-ctrl-attrib-button { filter: invert(1); }
html[data-gg-scheme="dark"] [data-glass="lift"] {
  background: radial-gradient(120% 120% at 30% 0%, rgba(120,120,128,0.7), rgba(80,80,86,0.5) 60%);
  box-shadow: inset 0 1px 1px rgba(255,255,255,0.3), inset 0 0 14px rgba(255,255,255,0.08), 0 8px 22px rgba(0,0,0,0.5);
}
${RIM_CSS}
`;

/** Refraction needs Chromium's support for SVG filters in backdrop-filter. */
function canRefract(): boolean {
  const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  return /(Chrome|Chromium)\//.test(agent) && !/Mobile Safari\/.*Version\//.test(agent);
}

export function installLiquidGlass(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const style = document.createElement('style');
  style.setAttribute('data-gymgo', 'liquid-glass');
  style.textContent = CSS;
  document.head.appendChild(style);

  // Safari and Firefox can't bend a backdrop, so they never make a lens.
  // Elsewhere the tab bar's is made once the page is idle, and only then is
  // bending turned on, so no glass ever points at a filter that isn't there.
  if (canRefract()) {
    whenIdle(() => {
      drawBar();
      document.documentElement.setAttribute('data-glass-refract', '');
    });
  }

  // Each tab is a link, and pressing a mouse on a link and moving starts the
  // browser's own drag-the-link, which cancels the lens drag. Touch doesn't.
  document.addEventListener('dragstart', (event) => {
    if (event.target instanceof Element && event.target.closest('[role="tablist"]')) event.preventDefault();
  });
}

/**
 * The lens of the bar and the controls: bent only in a band along the rim,
 * a little over a third of the short side deep (6 to 20 points), moving
 * what's behind at most that far, and true in the middle, as Apple's glass is. It was a dome as deep as half the short side,
 * with a pull towards the middle: a magnifying lens over the whole button,
 * which swelled a pin under the tab bar into a blob and smeared the map
 * under every button into white.
 */
const RIM_LENS = (short: number): LensOptions => {
  const bevel = Math.max(6, Math.min(20, Math.round(short * 0.36)));
  // Moving at most the band's depth: further, the rim smeared what it bent past recognising.
  return { bevel, centre: false, limit: bevel };
};

/** The tab bar's size; its lens follows it. */
const bar = { width: 400, height: 64, radius: 32, drawn: '', timer: 0 as ReturnType<typeof setTimeout> | 0 };
function drawBar(): void {
  const key = `${bar.width}x${bar.height}r${bar.radius}`;
  if (bar.drawn === key) return;
  const image = lensImage(bar.width, bar.height, bar.radius, RIM_LENS(bar.height));
  if (!image) return;
  // Its light in the filter: as an image over it, the bar would be the page's largest paint (see lightRule).
  writeFilter(FILTER_ID, bar.width, bar.height, image, true, true);
  bar.drawn = key;
}

/**
 * Fit the lens to the bar's size, so the bend lands on its edges. While a
 * window is being resized the last lens is stretched to fit, and the new
 * one is made once the size settles.
 */
export function sizeRefraction(width: number, height: number, radius = height / 2): void {
  // Before the window has a size the bar works out narrower than nothing
  // (0 less its margins), which a filter can't take; it's sized once it has one.
  if (typeof document === 'undefined' || width < 8 || height < 8) return;
  bar.width = Math.round(width);
  bar.height = Math.round(height);
  bar.radius = Math.round(Math.min(radius, height / 2));
  const filter = document.getElementById(FILTER_ID);
  if (!filter) return; // made when the page is idle, at this size
  for (const node of [filter, filter.querySelector('feImage')]) {
    node?.setAttribute('width', String(bar.width));
    node?.setAttribute('height', String(bar.height));
  }
  if (bar.timer) clearTimeout(bar.timer);
  bar.timer = setTimeout(() => {
    bar.timer = 0;
    whenIdle(drawBar);
  }, 120);
}

export function glassMark(kind: 'bar' | 'shine' | 'lens' | 'lift' | 'panel-shine' | 'pill' | 'wash' | 'sheet' | 'hold'): object {
  return { dataSet: { glass: kind } };
}

/**
 * Lenses for controls and panes: one filter and one CSS rule per shape,
 * made when the page is next idle. Until then the glass is the plain blur
 * (its `data-glass` rule), and it bends once its rule arrives; nothing has
 * to be drawn again for it.
 */
/** Each lens made, by shape, with its CSS rule (null until it's made). */
const lenses = new Map<string, HTMLStyleElement | null>();
/** More lenses than any screen shows; past this, those no longer on screen go (a window resized through many sizes). */
const MOST_LENSES = 24;
function lens(key: string, width: number, height: number, radius: number, options: LensOptions, fringe: boolean, band: number, lit: boolean, after: string): void {
  if (lenses.has(key)) return;
  lenses.set(key, null);
  whenIdle(() => {
    const image = lensImage(width, height, radius, options, lit);
    if (!image) return;
    const id = `${FILTER_ID}-${key}`;
    writeFilter(id, width, height, image, fringe);
    const style = document.createElement('style');
    style.textContent = `html[data-glass-refract] [data-refract="${key}"] {
  -webkit-backdrop-filter: ${after.replace('BEND', `url(#${id})`)};
  backdrop-filter: ${after.replace('BEND', `url(#${id})`)};
}
${rimRule(`[data-refract="${key}"]`, band)}
${lit ? lightRule(`[data-glass][data-refract="${key}"]`, image.light) : ''}`;
    document.head.appendChild(style);
    lenses.set(key, style);
    if (lenses.size > MOST_LENSES) dropUnused();
  });
}

/** Lenses nothing on screen uses: their filter and rule go, and they're made again if that shape comes back. */
function dropUnused(): void {
  for (const [key, style] of lenses) {
    if (!style || document.querySelector(`[data-refract="${key}"]`)) continue;
    style.remove();
    document.getElementById(`${FILTER_ID}-${key}`)?.remove();
    lenses.delete(key);
  }
}

/** The same lens for any glass control, sized to it and its corners. */
export function refractionFor(width: number, height: number, radius = Math.min(width, height) / 2): object {
  const plain = { dataSet: { glass: 'control' } };
  if (typeof document === 'undefined' || width < 8 || height < 8 || !canRefract()) return plain;
  const w = Math.round(width);
  const h = Math.round(height);
  const r = Math.round(Math.min(radius, w / 2, h / 2));
  const key = `${w}x${h}r${r}`;
  // Its light as an image only while it's small (see lightRule): a big glass card could be the page's largest paint.
  const rim = RIM_LENS(Math.min(w, h));
  lens(key, w, h, r, rim, true, rim.bevel!, w * h < 10_000, 'blur(1.5px) BEND saturate(190%) brightness(1.08)');
  return { dataSet: { glass: 'control', refract: key } };
}

/**
 * The sidebar's glass pane: bent only in a band along the rim (an 18-point
 * bevel, moving at most 24 points), as thick glass bends what's behind its
 * edge and leaves the middle true, with no pull towards the middle, which on
 * a pane as tall as the window would magnify the whole map. Sized in steps
 * of 8 points, so a window being resized doesn't make a lens for every pixel.
 */
export function panelRefraction(width: number, height: number, radius = 28): object {
  return paneLens('panel', width, height, radius, 'blur(20px) BEND saturate(180%) brightness(1.06)');
}

/**
 * A sheet's glass over the map (Glass.tsx, in a browser): the pane's bend
 * along its rim, a little deeper, under a sheet's blur. Only once the sheet
 * has stopped moving (Glass.tsx): a lens is made for one size, and on a
 * sheet being dragged it would be the wrong one.
 */
export function sheetRefraction(width: number, height: number, radius: number): object {
  return paneLens('sheet', width, height, radius, 'blur(var(--gg-glass-blur, 11px)) BEND saturate(180%) brightness(1.05)');
}

function paneLens(kind: 'panel' | 'sheet', width: number, height: number, radius: number, after: string): object {
  const plain = { dataSet: { glass: kind } };
  if (typeof document === 'undefined' || width < 40 || height < 40 || !canRefract()) return plain;
  const w = Math.round(width / 8) * 8;
  const h = Math.round(height / 8) * 8;
  const r = Math.round(radius);
  const key = `${kind}-${w}x${h}r${r}`;
  lens(key, w, h, r, kind === 'sheet' ? { bevel: 30, centre: false, limit: 34 } : { bevel: 20, centre: false, limit: 26 }, false, kind === 'sheet' ? 22 : 14, false, after);
  return { dataSet: { glass: kind, refract: key } };
}

/**
 * Scale the bar's and controls' washes to your Liquid Glass level: as they
 * were at the balance (50%), down to 40% of that at the clearest. At 0% they
 * aren't glass at all (Glass.tsx), so the low end only needs to be solid.
 */
export function setGlassLevel(level: number): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--gg-glass-k', glassK(level).toFixed(3));
  document.documentElement.style.setProperty('--gg-glass-blur', `${sheetBlur(level)}px`);
}

/** How much a sheet blurs what's behind at a level: more the clearer its wash (8 points at 0%, 11 at the balance, 14 at the clearest), so its words stay readable. */
export function sheetBlur(level: number): number {
  return Math.round(8 + Math.min(100, Math.max(0, level)) * 0.06);
}

/** How much of the browser glass's frost a level keeps: 1 at the balance (50%), 1.5 at 0%, 0.4 at the clearest. */
export function glassK(level: number): number {
  return level <= 50 ? 1 + ((50 - level) / 50) * 0.5 : 1 - ((level - 50) / 50) * 0.6;
}
