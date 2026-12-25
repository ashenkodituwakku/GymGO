/**
 * The pages that move: Daylight's sky, Aurora's lights, Retro's grid and
 * Liquid's pools, drawn with a small WebGL shader each.
 *
 * There's one picture for the whole app, moved into whichever page is in
 * front (the others show the same page as a still gradient, which is what's
 * under it), so however many pages are open, one thing is drawn. It's drawn
 * small (they're soft shapes, so nothing is lost when it's stretched) and at
 * 24 pictures a second, and not at all while GymGO is out of sight. With
 * Reduce Motion it's drawn once and stands still.
 *
 * Every colour comes from the look (lib/looks.ts), and nothing is drawn
 * brighter (or, on a light page, darker) than the tones its words are
 * checked against.
 */

import { AURORA, hexToOklch, oklchToHex, RETRO, RETRO_HORIZON } from '@/lib/looks';
import { skyAt, skyHour } from '@/lib/sky';

type Scheme = 'light' | 'dark';
export type GroundKind = 'sky' | 'aurora' | 'retro' | 'liquid';
export interface GroundLook {
  kind: GroundKind;
  scheme: Scheme;
  brand: string;
}

const FPS = 24;
/** How big each is drawn, as a share of the page in CSS pixels: the grid's lines and the stars want more than soft light does. */
const SHARE: Record<GroundKind, number> = { sky: 0.7, aurora: 0.34, retro: 1, liquid: 0.22 };
const LONGEST = 1100;

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
const COMMON = `precision highp float;
uniform vec2 size; uniform float t; uniform vec3 a, b, c, d, e, f; uniform vec4 k;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float cloud(vec2 p) { float v = 0.0, s = 0.5; for (int i = 0; i < 4; i++) { v += s * noise(p); p = p * 2.03 + 17.0; s *= 0.5; } return v; }
vec3 grain(vec3 q, vec2 at) { return q + (hash(at) - 0.5) / 160.0; }
`;

const FRAGMENT: Record<GroundKind, string> = {
  // a, b, c: the sky from top to foot; d: the sun's light. k: where the sun is, how strong, how many stars. e.x: a light page.
  sky: `void main() {
    vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
    vec3 q = uv.y < 0.52 ? mix(a, b, uv.y / 0.52) : mix(b, c, (uv.y - 0.52) / 0.48);
    vec2 away = (uv - k.xy) * vec2(size.x / size.y, 1.0);
    float r = length(away);
    q = mix(q, d, k.z * exp(-r * r * 9.0) * (0.96 + 0.04 * sin(t * 0.5)));
    // Clouds, drifting across, thicker lower down and lit from the sun's side.
    vec2 p = vec2(uv.x * 1.5 * size.x / size.y * 2.0 + t * 0.012, uv.y * 4.2);
    float m = cloud(p + cloud(p * 0.7 - t * 0.006) * 0.9);
    float veil = smoothstep(0.46, 0.82, m) * smoothstep(-0.1, 0.5, uv.y);
    vec3 lit = e.x > 0.5 ? mix(vec3(1.0), d, 0.25) : mix(b, d, 0.3);
    q = mix(q, lit, veil * (e.x > 0.5 ? 0.42 : 0.2));
    // Stars, each breathing on its own.
    vec2 cell = floor(gl_FragCoord.xy / 26.0);
    float seed = hash(cell);
    if (seed > 0.72 && k.w > 0.0) {
      vec2 at = (cell + 0.2 + 0.6 * vec2(hash(cell + 3.1), hash(cell + 7.7))) * 26.0;
      float far = length(gl_FragCoord.xy - at);
      float star = exp(-far * far / (0.7 + 1.0 * hash(cell + 1.3))) * (0.45 + 0.55 * sin(t * (0.5 + seed) + seed * 40.0) * 0.5 + 0.3);
      q = mix(q, vec3(1.0), star * k.w * (1.0 - uv.y * 0.75) * (1.0 - veil) * (e.x > 0.5 ? 0.8 : 0.75));
    }
    gl_FragColor = vec4(grain(q, gl_FragCoord.xy), 1.0);
  }`,
  // a, b, c: the sky; d, e, f: green, teal, violet. k: the most of them mixed in, and how readily.
  aurora: `float curtain(vec2 uv, float n, float y, out float up) {
    float x = uv.x * 1.25 + n * 3.7;
    float fold = noise(vec2(x * 1.6 + t * 0.045, t * 0.05 + n)) * 0.9 + 0.35 * noise(vec2(x * 4.2 - t * 0.07, n * 9.0));
    float foot = y + (fold - 0.6) * 0.34 + 0.05 * sin(x * 2.2 + t * 0.11);
    up = foot - uv.y;
    float rays = 0.5 + 0.5 * noise(vec2(x * 17.0 + fold * 6.0, t * 0.16 + n * 5.0));
    rays *= 0.7 + 0.3 * noise(vec2(x * 46.0 + fold * 12.0, t * 0.25));
    float body = up > 0.0 ? exp(-up * 4.6) * smoothstep(0.0, 0.06, up) : 0.0;
    float reach = smoothstep(-0.1, 0.35, noise(vec2(x * 0.9 - t * 0.03, n * 13.0 + t * 0.02)) - 0.15);
    return body * rays * reach;
  }
  void main() {
    vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
    vec3 q = uv.y < 0.52 ? mix(a, b, uv.y / 0.52) : mix(b, c, (uv.y - 0.52) / 0.48);
    vec3 light = vec3(0.0); float sum = 0.0; float up;
    float one = curtain(uv, 0.0, 0.34, up); light += one * mix(d, e, smoothstep(0.05, 0.3, up)); sum += one;
    float two = curtain(uv, 1.0, 0.52, up) * 0.85; light += two * mix(e, f, smoothstep(0.03, 0.34, up)); sum += two;
    float three = curtain(uv, 2.0, 0.78, up) * 0.5; light += three * mix(d, f, smoothstep(0.02, 0.3, up)); sum += three;
    // A mix towards the light, never past the most of it the page's words allow.
    q = sum > 0.0 ? mix(q, light / sum, min(k.x, sum * k.y)) : q;
    // And its glow on the air low down.
    q = mix(q, mix(d, e, uv.x), 0.05 * (1.0 - smoothstep(0.1, 0.9, uv.y)));
    gl_FragColor = vec4(grain(q, gl_FragCoord.xy * 1.7), 1.0);
  }`,
  // a, b: the sky; c: the floor; d: the horizon's glow; e: the grid; f: the line along the horizon. k: where it is, and whether it's night.
  retro: `void main() {
    vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
    float h = k.x; float wide = size.x / size.y;
    vec3 q = uv.y < h ? mix(a, b, uv.y / h) : c;
    float off = abs(uv.y - h);
    q = mix(q, d, 0.5 * exp(-off * off * (uv.y < h ? 46.0 : 160.0)) * exp(-pow((uv.x - 0.5) * wide * 1.6, 2.0)));
    if (uv.y > h) {
      float z = 0.16 / (uv.y - h + 0.0015);
      float px = 0.16 / ((uv.y - h) * (uv.y - h) + 0.00001) / size.y;
      float along = z * 2.1 + t * 0.6;
      float across = (uv.x - 0.5) * wide * z * 5.6;
      float wa = px * 2.1, wc = z * 5.6 / size.y;
      float line = 1.0 - smoothstep(0.0, max(wa * 1.6, 0.012), abs(fract(along) - 0.5) );
      line = max(line, 1.0 - smoothstep(0.0, max(wc * 1.4, 0.004), abs(fract(across) - 0.5)));
      float fade = smoothstep(0.0, 0.1, uv.y - h) * (1.0 - 0.45 * smoothstep(h, 1.0, uv.y));
      q = mix(q, e, clamp(line, 0.0, 1.0) * 0.58 * fade);
    } else {
      vec2 cell = floor(gl_FragCoord.xy / 34.0); float seed = hash(cell);
      if (seed > 0.8 && k.y > 0.5) { vec2 at = (cell + 0.2 + 0.6 * vec2(hash(cell + 3.1), hash(cell + 7.7))) * 34.0; float far = length(gl_FragCoord.xy - at);
        q = mix(q, vec3(1.0, 0.85, 1.0), exp(-far * far / 0.9) * 0.6 * (0.6 + 0.4 * sin(t * (0.6 + seed) + seed * 30.0)) * (1.0 - uv.y / h)); }
    }
    q = mix(q, k.y > 0.5 ? vec3(0.55, 0.84, 1.0) * 0.5 + d * 0.35 : f, exp(-off * size.y * 0.55) * 0.42 * exp(-pow((uv.x - 0.5) * 2.1, 2.0)));
    gl_FragColor = vec4(grain(q, gl_FragCoord.xy), 1.0);
  }`,
  // a, b, c: the page; d, e, f: the pools. k.x: how strong.
  liquid: `float pool(vec2 uv, vec2 at, float reach) { vec2 off = (uv - at) * vec2(size.x / size.y, 1.0); float r = length(off) / reach; return exp(-r * r * 2.6); }
  void main() {
    vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
    vec3 q = uv.y < 0.52 ? mix(a, b, uv.y / 0.52) : mix(b, c, (uv.y - 0.52) / 0.48);
    vec2 bend = vec2(noise(uv * 2.4 + t * 0.05), noise(uv * 2.4 + 9.0 - t * 0.045)) - 0.5;
    uv += bend * 0.16;
    float s = t * 0.09;
    q = mix(q, d, k.x * pool(uv, vec2(0.16 + 0.16 * sin(s), 0.08 + 0.08 * cos(s * 1.3)), 0.44));
    q = mix(q, e, k.x * pool(uv, vec2(0.92 + 0.12 * cos(s * 0.9 + 1.0), 0.42 + 0.14 * sin(s * 1.1)), 0.4) * 0.9);
    q = mix(q, f, k.x * pool(uv, vec2(0.3 + 0.2 * sin(s * 0.8 + 2.0), 0.96 + 0.06 * cos(s)), 0.44) * 0.9);
    gl_FragColor = vec4(grain(q, gl_FragCoord.xy * 2.3), 1.0);
  }`,
};

const rgb = (value: string): [number, number, number] => [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16) / 255) as [number, number, number];
type Colours = { colours: [number, number, number][]; k: [number, number, number, number] };

function coloursOf({ kind, scheme, brand }: GroundLook): Colours {
  const none: [number, number, number] = [0, 0, 0];
  if (kind === 'sky') {
    const { stops, sun, stars } = skyAt(skyHour(), scheme);
    return { colours: [...stops.map(rgb), rgb(sun.tint), [scheme === 'light' ? 1 : 0, 0, 0], none], k: [sun.x, sun.y, sun.strength, stars] };
  }
  if (kind === 'aurora') {
    const { ground, green, teal, violet, most } = AURORA[scheme];
    return { colours: [...ground.map(rgb), rgb(green), rgb(teal), rgb(violet)], k: [most, scheme === 'light' ? 2 : 0.9, 0, 0] };
  }
  if (kind === 'retro') {
    const { ground, glow, line, edge } = RETRO[scheme];
    return { colours: [...ground.map(rgb), rgb(glow), rgb(line), rgb(edge)], k: [RETRO_HORIZON, scheme === 'light' ? 0 : 1, 0, 0] };
  }
  // As liquidBackdrop makes them.
  const dark = scheme === 'dark';
  const [, chroma, hue] = hexToOklch(brand) ?? [0, 0, 265];
  const base = chroma < 0.04 ? 265 : hue;
  const ground = dark ? ['#11111A', '#0C0C13', '#08080D'] : ['#FAFAFD', '#F2F2F8', '#ECEDF5'];
  const [L, C, strength] = dark ? [0.5, 0.14, 0.5] : [0.8, 0.12, 0.55];
  return { colours: [...ground.map(rgb), ...[0, 60, 300].map((turn) => rgb(oklchToHex(L!, C!, (base + turn) % 360)))], k: [strength!, 0, 0, 0] };
}

class Ground {
  readonly canvas = document.createElement('canvas');
  private gl: WebGLRenderingContext;
  private programs = new Map<GroundKind, WebGLProgram>();
  private look: GroundLook | null = null;
  private frame = 0;
  private last = 0;
  private clock = Math.random() * 400;
  private calm = false;
  private shown = false;
  private watch: ResizeObserver;

  constructor() {
    const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('No WebGL');
    this.gl = gl;
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', opacity: '0', transition: 'opacity 600ms ease-out' });
    this.canvas.setAttribute('aria-hidden', 'true');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.watch = new ResizeObserver(() => this.draw());
    this.watch.observe(this.canvas);
    document.addEventListener('visibilitychange', this.go);
    this.canvas.addEventListener('webglcontextlost', () => this.canvas.remove());
  }

  private program(kind: GroundKind): WebGLProgram {
    const known = this.programs.get(kind);
    if (known) return known;
    const { gl } = this;
    const made = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, COMMON + FRAGMENT[kind]],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader');
      gl.attachShader(made, shader);
    }
    gl.bindAttribLocation(made, 0, 'p');
    gl.linkProgram(made);
    this.programs.set(kind, made);
    return made;
  }

  /** Into this page, in this look. */
  show(home: HTMLElement, look: GroundLook, calm: boolean): void {
    this.look = look;
    this.calm = calm;
    if (this.canvas.parentElement !== home) home.appendChild(this.canvas);
    this.shown = true;
    this.draw();
    this.canvas.style.opacity = '1';
    this.go();
  }

  rest(): void {
    this.shown = false;
    this.canvas.remove();
    this.go();
  }

  private go = (): void => {
    cancelAnimationFrame(this.frame);
    if (!this.shown || this.calm || document.hidden) return;
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick);
      const passed = now - this.last;
      if (passed < 1000 / FPS - 3) return;
      this.last = now;
      this.clock += Math.min(0.1, passed / 1000);
      this.draw();
    };
    this.frame = requestAnimationFrame(tick);
  };

  private draw(): void {
    const { gl, canvas, look } = this;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!look || !w || !h || gl.isContextLost()) return;
    const share = Math.min(SHARE[look.kind], LONGEST / Math.max(w, h));
    const [pw, ph] = [Math.max(1, Math.round(w * share)), Math.max(1, Math.round(h * share))];
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const program = this.program(look.kind);
    gl.useProgram(program);
    gl.viewport(0, 0, pw, ph);
    const { colours, k } = coloursOf(look);
    ['a', 'b', 'c', 'd', 'e', 'f'].forEach((name, at) => gl.uniform3fv(gl.getUniformLocation(program, name), colours[at]!));
    gl.uniform4fv(gl.getUniformLocation(program, 'k'), k);
    gl.uniform2f(gl.getUniformLocation(program, 'size'), pw, ph);
    gl.uniform1f(gl.getUniformLocation(program, 't'), this.clock);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** Every page with a moving ground that's on screen now, the newest last: the last one has the picture. */
const pages: Array<{ home: HTMLElement; look: GroundLook; calm: boolean }> = [];
let ground: Ground | null = null;
let cannot = false;

function settle(): void {
  const front = pages[pages.length - 1];
  if (cannot) return;
  try {
    if (!front) return ground?.rest();
    ground ??= new Ground();
    ground.show(front.home, front.look, front.calm);
  } catch {
    // The still page under it stands.
    cannot = true;
    ground?.canvas.remove();
  }
}

/** This page is on screen, in this look. Returns what to call when it isn't. */
export function showGround(home: HTMLElement, look: GroundLook, calm: boolean): () => void {
  const page = { home, look, calm };
  pages.push(page);
  settle();
  return () => {
    const at = pages.indexOf(page);
    if (at >= 0) pages.splice(at, 1);
    // A moment later: a page giving way to another hands the picture straight over.
    setTimeout(settle, 0);
  };
}
