/**
 * The optics of a pane of Liquid Glass, worked out once per shape.
 *
 * This is the lens model of ybouane/liquidglass (by @ybouane, MIT licence),
 * which draws glass with a WebGL shader every frame. GymGO keeps the
 * browser's own glass instead (an SVG displacement filter used as a
 * `backdrop-filter`, see liquidGlass.web.ts), which costs no script per
 * frame and never has to copy the page, and feeds that filter the
 * library's optics as an image made once for each size and corner:
 *  - the surface: a rounded rectangle whose rim rises in a half-circle
 *    bevel, `sqrt(d · (2z − d))` at `d` points in from the edge, then lies
 *    flat (its shader's `bevelHeight`);
 *  - the bend: light passes in through the top and out through the bottom
 *    of a biconvex pane of glass with a refractive index of 1.5, so each
 *    point shows what's behind it moved along the slope of the surface,
 *    plus a slight pull towards the middle (its `refrPx`);
 *  - the light: Fresnel, glass catching the light where its surface turns
 *    away from you, and a hairline highlight just inside the edge, brighter
 *    at the top (its `fres`, `innerStroke`, `rim` and `innerGlow`).
 *
 * The image holds the bend in red (sideways) and green (up and down), 128
 * meaning "stay put", as feDisplacementMap reads them, and the light in
 * blue (laid over the glass as an image of its own, `lightOf`). Its colour
 * fringes (the library's chromatic aberration) are made by the filter,
 * which bends red a little less than green and blue a little more, as real
 * glass does.
 *
 * Two changes from the library, both for small controls: the bevel is no
 * deeper than half the short side (deeper, a thin pill would have a crease
 * along its middle), and the longest move is held to a share of the short
 * side, so a button's edge shows what's under the button, not beyond it.
 */

/** The library's defaults (its defaults.ts), named for what they do. */
export const LENS = {
  /** How far in from the edge the bevel rises, in points (its zRadius). */
  bevel: 40,
  /** How strongly it bends (its refraction). */
  refraction: 0.69,
  /** The refractive index of glass. */
  ior: 1.5,
  /** Fresnel, light caught at grazing angles (its fresnel). */
  fresnel: 1,
  /** The highlight inside the edge (its edgeHighlight). */
  edgeHighlight: 0.05,
  /** The colour fringe at the rim, as a share of the bend (its chromAberration, 0.05, as a split of about 2 points). */
  dispersion: 0.08,
};

export type LensShape = {
  width: number;
  height: number;
  /** The corner radius, in points; more than half the short side makes a pill. */
  radius: number;
};

export type LensOptions = {
  /** How far in from the edge the bevel rises, in points. */
  bevel?: number;
  /** The slight pull towards the middle. Off for a tall pane, where it would magnify the whole page. */
  centre?: boolean;
  /** The longest any point moves, in points (a third of the short side unless set). */
  limit?: number;
  /** The most map pixels to work out; a larger shape is worked out coarser and stretched. */
  maxPixels?: number;
};

export type LensMap = {
  /** The image's size in pixels (smaller than the shape when it's large). */
  width: number;
  height: number;
  /** RGBA, row by row: red and green the bend, blue the light, alpha opaque. */
  data: Uint8ClampedArray;
  /** feDisplacementMap's `scale` for green (red takes a little less, blue a little more). */
  scale: number;
  /** The longest move, in points. */
  reach: number;
};

/** A rounded rectangle's signed distance: negative inside (the shader's `rrSDF`). */
export function roundedRectDistance(x: number, y: number, halfWidth: number, halfHeight: number, radius: number): number {
  const qx = Math.abs(x) - halfWidth + radius;
  const qy = Math.abs(y) - halfHeight + radius;
  const ox = qx > 0 ? qx : 0;
  const oy = qy > 0 ? qy : 0;
  const outside = Math.sqrt(ox * ox + oy * oy); // not Math.hypot, which is several times slower
  return Math.min(Math.max(qx, qy), 0) + outside - radius;
}

/** The surface's height `inside` points in from the edge (the shader's `bevelHeight`). */
export function bevelHeight(inside: number, bevel: number): number {
  if (inside <= 0) return 0;
  if (inside >= bevel) return bevel;
  return Math.sqrt(inside * (2 * bevel - inside));
}

const NEUTRAL = 128;
const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * The map for one shape. Pure arithmetic, about a millisecond for a
 * control; a pane's middle, which doesn't bend, is skipped.
 */
export function lensMap(shape: LensShape, options: LensOptions = {}): LensMap {
  const width = Math.max(1, shape.width);
  const height = Math.max(1, shape.height);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const shortHalf = Math.min(halfWidth, halfHeight);
  const radius = Math.max(0, Math.min(shape.radius, shortHalf));
  const bevel = Math.max(1, Math.min(options.bevel ?? LENS.bevel, shortHalf));
  const centre = options.centre ?? true;
  const limit = options.limit ?? 0.32 * Math.min(width, height);

  const fit = Math.min(1, Math.sqrt((options.maxPixels ?? 160_000) / (width * height)));
  const mapWidth = Math.max(1, Math.round(width * fit));
  const mapHeight = Math.max(1, Math.round(height * fit));
  const stepX = width / mapWidth;
  const stepY = height / mapHeight;

  const step = 2; // the shader's finite difference, in points
  const bend = (1 - 1 / LENS.ior) * LENS.refraction * 30;
  const pull = LENS.refraction * 4;
  const moveX = new Float32Array(mapWidth * mapHeight);
  const moveY = new Float32Array(mapWidth * mapHeight);
  const light = new Float32Array(mapWidth * mapHeight);
  let longest = 0;

  // Without the pull, only a band along the rim moves: on rows down a pane's
  // straight sides, skip from its left band to its right one.
  const band = bevel + step + 1;
  const skipTo = Math.max(0, Math.floor((width - band) / stepX - 0.5));
  for (let row = 0; row < mapHeight; row++) {
    const y = (row + 0.5) * stepY - halfHeight;
    const straight = !centre && Math.abs(y) < halfHeight - Math.max(radius, band);
    for (let column = 0; column < mapWidth; column++) {
      const x = (column + 0.5) * stepX - halfWidth;
      if (straight && x > band - halfWidth && column < skipTo) {
        column = skipTo - 1;
        continue;
      }
      const at = row * mapWidth + column;
      const inside = -roundedRectDistance(x, y, halfWidth, halfHeight, radius);
      if (inside <= -1) continue; // past a rounded corner: clipped away anyway
      const flat = inside > bevel + step;
      if (flat && !centre) continue;

      let gradientX = 0;
      let gradientY = 0;
      if (!flat) {
        const right = bevelHeight(-roundedRectDistance(x + step, y, halfWidth, halfHeight, radius), bevel);
        const left = bevelHeight(-roundedRectDistance(x - step, y, halfWidth, halfHeight, radius), bevel);
        const below = bevelHeight(-roundedRectDistance(x, y + step, halfWidth, halfHeight, radius), bevel);
        const above = bevelHeight(-roundedRectDistance(x, y - step, halfWidth, halfHeight, radius), bevel);
        gradientX = (right - left) / (2 * step);
        gradientY = (below - above) / (2 * step);
      }
      // In through the top, out through the bottom, and a little on the way through.
      const thickness = bevelHeight(inside, bevel) / bevel;
      let dx = gradientX * bend * (2 + thickness * 0.5);
      let dy = gradientY * bend * (2 + thickness * 0.5);
      if (centre) {
        const depth = smoothstep(0, bevel, inside);
        dx -= (x / halfWidth) * pull * depth;
        dy -= (y / halfHeight) * pull * depth;
      }
      moveX[at] = dx;
      moveY[at] = dy;
      longest = Math.max(longest, Math.abs(dx), Math.abs(dy));

      // The light, as white laid over the glass.
      const normalZ = 1 / Math.sqrt(1 + gradientX * gradientX + gradientY * gradientY);
      const grazing = (1 - normalZ) * (1 - normalZ);
      const fresnel = grazing * grazing * LENS.fresnel * 0.2;
      const edge = smoothstep(shortHalf * 0.35, 0, inside);
      const top = 0.5 + 0.5 * (-y / halfHeight);
      const stroke = smoothstep(0, 1, inside) * (1 - smoothstep(1.5, 2.5, inside)) * (0.4 + 0.6 * top);
      const glow = smoothstep(5, 0, inside) * 0.15;
      const added = LENS.edgeHighlight * (edge * 0.22 + glow + stroke * 0.55);
      light[at] = 1 - (1 - Math.min(1, added)) * (1 - fresnel);
    }
  }

  // Held to the reach, then spread over the whole 0–255 range for precision.
  const shrink = longest > limit ? limit / longest : 1;
  const reach = Math.max(0.5, longest * shrink);
  const scale = reach * 2;
  const data = new Uint8ClampedArray(mapWidth * mapHeight * 4);
  for (let at = 0; at < moveX.length; at++) {
    const offset = at * 4;
    data[offset] = Math.round(NEUTRAL + (moveX[at]! * shrink * 255) / scale);
    data[offset + 1] = Math.round(NEUTRAL + (moveY[at]! * shrink * 255) / scale);
    data[offset + 2] = Math.round(light[at]! * 255);
    data[offset + 3] = 255;
  }
  return { width: mapWidth, height: mapHeight, data, scale, reach };
}

/**
 * Where the glass is clear: how much of its frost stays at each point, all
 * of it in the middle, thinning to `1 − clear` at the edge over the outer
 * `band` points, so the bend shows at the rim while text in the middle
 * keeps the contrast it was measured with. An alpha mask (black, with the
 * amount as alpha), worked out coarsely, as it's smooth and is stretched.
 */
export function rimMask(shape: LensShape, band: number, clear = 0.7, maxPixels = 24_000): { width: number; height: number; data: Uint8ClampedArray } {
  const width = Math.max(1, shape.width);
  const height = Math.max(1, shape.height);
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const radius = Math.max(0, Math.min(shape.radius, halfWidth, halfHeight));
  const fit = Math.min(1, Math.sqrt(maxPixels / (width * height)));
  const mapWidth = Math.max(1, Math.round(width * fit));
  const mapHeight = Math.max(1, Math.round(height * fit));
  const data = new Uint8ClampedArray(mapWidth * mapHeight * 4);
  for (let row = 0; row < mapHeight; row++) {
    const y = ((row + 0.5) * height) / mapHeight - halfHeight;
    for (let column = 0; column < mapWidth; column++) {
      const x = ((column + 0.5) * width) / mapWidth - halfWidth;
      const inside = -roundedRectDistance(x, y, halfWidth, halfHeight, radius);
      data[(row * mapWidth + column) * 4 + 3] = Math.round(255 * (1 - clear * (1 - smoothstep(0, Math.max(1, band), inside))));
    }
  }
  return { width: mapWidth, height: mapHeight, data };
}

/**
 * A lens's light on its own, as white whose alpha is the light (from the
 * map's blue), to lay over the glass as a plain image: the same as doing it
 * in the filter, at none of the cost.
 */
export function lightOf(map: Pick<LensMap, 'width' | 'height' | 'data'>): { width: number; height: number; data: Uint8ClampedArray } {
  const data = new Uint8ClampedArray(map.width * map.height * 4);
  for (let offset = 0; offset < data.length; offset += 4) {
    data[offset] = 255;
    data[offset + 1] = 255;
    data[offset + 2] = 255;
    data[offset + 3] = map.data[offset + 2]!;
  }
  return { width: map.width, height: map.height, data };
}
