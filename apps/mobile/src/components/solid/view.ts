/**
 * GymGO's own small 3D view, in a browser (WebGL 2) or a phone app (GLBox.tsx): lit shapes with real
 * shadows on a see-through ground, turned by dragging. Used for the loaded
 * bar on Plates and the training skyline. A library (three.js is ten times
 * the size of all of this) would do far more than these need.
 *
 * It draws only when something changes: a drag, a tower rising, a plate
 * sliding on. At rest it costs nothing. Sideways drags turn it; up and down
 * ones are left to the page's scrolling on a touch screen, and tilt it with a
 * mouse. Reduce Motion: no arrival, no glide after a drag.
 */

import { distanceFor, lookAt, multiply, orbit, orthographic, perspective, project, rayThrough, type Mat4, type Vec3 } from '@/lib/solid/matrix';
import { STRIDE } from '@/lib/solid/mesh';

export interface Camera {
  target: Vec3;
  /** What has to be in the picture, seen from `yaw` and `pitch`: how far back it stands is worked out from this and the canvas's shape. */
  fit: readonly Vec3[];
  /** Round the target and above it, in radians. */
  yaw: number;
  pitch: number;
  /** Top to bottom, in radians. */
  fov: number;
  pitchMin: number;
  pitchMax: number;
  /** How far it may be turned either way from `yaw`; all the way round when left out. */
  turn?: number;
}

/** A shape and where it stands. Its shape is sent to the graphics chip once; moving it is cheap. */
export interface Part {
  key: string;
  mesh: Float32Array;
  offset: Vec3;
  /** 1 when left out. */
  size?: number;
  /** Turned, moved and stretched by this first. */
  own?: Mat4;
}

/** Words painted flat on something: their middle, and the two directions they run in. */
export interface Sign {
  text: string;
  middle: Vec3;
  /** Half the words' width and height, as directions; `width` is how many times as wide as tall they are. */
  across: (width: number) => Vec3;
  up: Vec3 | ((width: number) => Vec3);
  colour: string;
  weight?: number;
  /** Middle as given, or starting there. */
  align?: 'centre' | 'start';
  /** The part it's painted on, by key: it moves with it. */
  on?: string;
}

export interface Look {
  /** Light from above and from the ground, 0 to 1. */
  sky: Vec3;
  bounce: Vec3;
  /** How dark the ground's shadow is, 0 to 1. */
  shadow: number;
  /** How bright the main light is. */
  key: number;
  /** Extra light all round for metal to catch: for something that is nearly all metal, and faces you. */
  shine?: number;
  /** How near the studio's lights are, 0 being far off: near, they sweep across a flat face as it turns. */
  studio?: number;
  /** The mark's: what its colour is multiplied by, deep in its ribbon's folds. */
  fold?: Vec3;
  /** Which way the main light is, when it isn't over your left shoulder (the sun, on the globe). */
  towards?: Vec3;
  /** Or a light that comes round with you as you turn it: how far to your right it stands, in radians. */
  beside?: number;
}

const LIGHT: Vec3 = [0.42, 0.78, 0.46];

const SHAPE_VS = `#version 300 es
layout(location=0) in vec3 place; layout(location=1) in vec3 facing; layout(location=2) in vec3 paint; layout(location=3) in vec2 more;
uniform mat4 seen, lit, own; uniform vec3 offset; uniform float rise, size;
out vec3 vPlace, vFacing, vPaint; out vec4 vLit; out float vMetal; out vec2 vOwn;
void main() {
  float t = clamp(rise * 1.7 - more.y, 0.0, 0.7) / 0.7;
  float grown = more.y > 0.0 ? 1.0 - pow(1.0 - t, 3.0) : 1.0;
  vec3 p = (own * vec4(vec3(place.x, place.y * grown, place.z) * size, 1.0)).xyz + offset;
  vOwn = place.xy; vPlace = p; vFacing = mat3(own) * facing; vPaint = paint; vMetal = more.x;
  vLit = lit * vec4(p, 1.0);
  gl_Position = seen * vec4(p, 1.0);
}`;

export const SHADE = `
uniform highp sampler2DShadow shadows; uniform float soft;
float lightAt(vec4 at, float slope) {
  vec3 s = at.xyz / at.w * 0.5 + 0.5;
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  float bias = 0.0012 + 0.004 * slope, sum = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 12.0) * soft;
    sum += texture(shadows, vec3(s.xy + vec2(cos(a), sin(a)) * r, s.z - bias));
  }
  return sum / 12.0;
}`;

const SHAPE_FS = `#version 300 es
precision highp float;
in vec3 vPlace, vFacing, vPaint; in vec4 vLit; in float vMetal; in vec2 vOwn;
uniform vec3 eye, sun, sky, bounce, fold; uniform float key, shine, near;
out vec4 result;
${SHADE}
float studio(vec3 r) {
  float base = mix(0.16, 0.78, smoothstep(-0.35, 0.85, r.y)) + shine * (0.65 + 0.35 * r.y);
  float box = smoothstep(0.62, 0.9, dot(r, normalize(vec3(0.35, 0.75, 0.55))));
  float strip = smoothstep(0.86, 0.97, dot(r, normalize(vec3(-0.75, 0.35, 0.45))));
  return base + box * 0.85 + strip * 0.5;
}
// How deep in shadow the mark's ribbon is where it goes under itself: down the left of the G, and under the arrow.
float folded(vec2 p) {
  float a = 0.459 - distance(p, vec2(0.0054, -0.2055));
  float left = smoothstep(-0.002, 0.004, a) * exp(-max(a, 0.0) / 0.075) * smoothstep(-0.2, 0.2, p.y) * smoothstep(-0.05, -0.15, p.x);
  vec2 q = p - vec2(0.17, -0.225);
  float b = 0.1 - length(q);
  float right = smoothstep(-0.002, 0.004, b) * exp(-max(b, 0.0) / 0.06) * smoothstep(-0.5, 0.9, dot(normalize(q + 1e-4), vec2(0.6, 0.8))) * step(p.y, -0.12);
  return max(left, right);
}
void main() {
  vec3 n = normalize(vFacing), v = normalize(eye - vPlace);
  float slope = 1.0 - max(dot(n, sun), 0.0);
  float shade = lightAt(vLit, slope), direct = max(dot(n, sun), 0.0) * shade;
  vec3 around = mix(bounce, sky, n.y * 0.5 + 0.5);
  vec3 matte = vPaint * (around + key * direct);
  vec3 h = normalize(sun + v);
  float edge = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  matte += (pow(max(dot(n, h), 0.0), 48.0) * 0.22 * shade + edge * 0.1) * sky;
  vec3 r = normalize(reflect(-v, n) + vPlace * near);
  float panel = dot(r, normalize(vec3(0.72, 0.5, 0.0)));
  float sweep = near > 0.0 ? smoothstep(-0.12, 0.02, panel) * (1.0 - smoothstep(0.16, 0.34, panel)) * 0.62 + smoothstep(0.42, 0.46, panel) * (1.0 - smoothstep(0.5, 0.56, panel)) * 0.3 : 0.0;
  vec3 shiny = vPaint * (studio(r) + sweep) * mix(0.72, 1.0, shade) + pow(max(dot(n, h), 0.0), 140.0) * 0.9 * shade;
  vec3 light = mix(matte, shiny, min(vMetal, 1.0));
  // Lit from within: a city on the globe, day or night.
  if (vMetal > 1.5 && vMetal < 2.5) light = vPaint * (0.92 + 0.08 * max(dot(n, v), 0.0));
  // The mark: satin, in one big soft light. Its darks are the ribbon's own violet, never grey.
  if (vMetal > 2.5) {
    float front = smoothstep(0.25, 0.9, n.z);
    vec3 paint = mix(vPaint, vPaint * fold, folded(vOwn) * front);
    float lamp = smoothstep(-0.75, 0.95, dot(r, normalize(vec3(-0.35, 0.8, 0.45))));
    float glint = smoothstep(0.86, 0.99, dot(r, normalize(vec3(-0.35, 0.8, 0.45))));
    light = paint * mix(mix(vec3(0.34, 0.3, 0.62), vec3(0.74, 0.74, 0.96), front), vec3(1.06), lamp) + glint * mix(0.5, 0.16, front) * paint.b + edge * vec3(0.1, 0.1, 0.24);
  }
  light = light / (1.0 + max(light - 0.8, 0.0) * 0.6);
  result = vec4(pow(clamp(light, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

const DEPTH_FS = `#version 300 es
precision mediump float; out vec4 result; void main() { result = vec4(1.0); }`;

const GROUND_VS = `#version 300 es
layout(location=0) in vec2 corner; uniform mat4 seen, lit; uniform vec3 middle; uniform float size;
out vec4 vLit; out vec2 vAt;
void main() { vec3 p = middle + vec3(corner.x, 0.0, corner.y) * size; vAt = corner; vLit = lit * vec4(p, 1.0); gl_Position = seen * vec4(p, 1.0); }`;

const GROUND_FS = `#version 300 es
precision highp float; in vec4 vLit; in vec2 vAt; uniform float dark; out vec4 result;
${SHADE}
void main() { float fade = 1.0 - smoothstep(0.55, 1.0, length(vAt)); result = vec4(0.0, 0.0, 0.0, (1.0 - lightAt(vLit, 0.0)) * dark * fade); }`;

const SIGN_VS = `#version 300 es
layout(location=0) in vec3 place; layout(location=1) in vec2 uv; uniform mat4 seen; uniform vec3 offset; uniform float size; out vec2 vUv;
void main() { vUv = uv; vec4 p = seen * vec4(place * size + offset, 1.0); p.z -= 0.0002 * p.w; gl_Position = p; }`;

const SIGN_FS = `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D words; out vec4 result; void main() { result = texture(words, vUv); }`;

export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const made = gl.createProgram()!;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS) && !gl.isContextLost()) {
    const why = [...(gl.getAttachedShaders(made) ?? [])].map((shader) => gl.getShaderInfoLog(shader)).join('\n');
    throw new Error(`3D view: ${why || gl.getProgramInfoLog(made)}`);
  }
  return made;
}

/** Something drawn with a shader of its own (athleteView.ts): once for the light, once for the picture. Shadows are texture 0. */
export interface Guest {
  shadow(lit: Mat4): void;
  draw(from: { seen: Mat4; lit: Mat4; eye: Vec3; sun: Vec3; look: Look }): void;
}

const AS_IT_IS = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const SHADOW_SIZE = 1536;

interface Kept {
  mesh: Float32Array;
  buffer: WebGLBuffer;
  array: WebGLVertexArrayObject;
  corners: number;
}

export class SolidView {
  private gl: WebGL2RenderingContext;
  private shape: WebGLProgram;
  private depth: WebGLProgram;
  private ground: WebGLProgram;
  private sign: WebGLProgram;
  private where = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private floor: WebGLVertexArrayObject;
  private shadowMap: WebGLTexture;
  private shadowTarget: WebGLFramebuffer;
  private kept = new Map<string, Kept>();
  private parts: Part[] = [];
  private words: { texture: WebGLTexture; array: WebGLVertexArrayObject; buffer: WebGLBuffer; on: Array<string | undefined> } | null = null;
  private frame = 0;
  private busy = false;
  private last = 0;
  private spin = 0;
  private wanted: { yaw: number; pitch: number } | null = null;
  private yaw: number;
  private pitch: number;
  private fitted = { aspect: 0, distance: 1 };
  /** What it looks at now, and how near (1: all of `fit` in view); each moving towards where it's been sent. */
  private target: Vec3;
  private near = 1;
  private sent: { target: Vec3; near: number };
  private tick: ((seconds: number) => boolean) | null = null;
  private look: Look = { sky: [0.62, 0.66, 0.74], bounce: [0.34, 0.33, 0.36], shadow: 0.3, key: 0.95 };
  private stop: Array<() => void> = [];
  rise = 1;
  /** A tap: the line into the scene under it, and where on the canvas. */
  onTap: ((from: Vec3, direction: Vec3, at: { x: number; y: number }) => void) | null = null;
  /** Where what it looks at sits in the picture: across and up from its middle, as shares of half its width and height. */
  shift: readonly [number, number] = [0, 0];
  /** Something with a shader of its own, drawn in the scene and its shadows (athleteView.ts). */
  guest: Guest | null = null;
  /** The canvas's own context, for a guest. */
  context(): WebGL2RenderingContext {
    return this.gl;
  }
  /** Not on a page but in a film (filmStage.ts): this many pixels, and drawn only when `now` asks. */
  fixed: { w: number; h: number } | null = null;
  /** After each picture drawn: for what's laid over it (a day's label following its tower). */
  onDrawn: (() => void) | null = null;

  /** Throws when the browser can't (no WebGL 2, or Lockdown Mode): the caller draws it flat instead. */
  constructor(
    private canvas: HTMLCanvasElement,
    private camera: Camera,
    private scene: { middle: Vec3; reach: number; ground: number },
    private calm: () => boolean,
  ) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('3D view: no WebGL 2');
    this.gl = gl;
    this.yaw = camera.yaw;
    this.pitch = camera.pitch;
    this.target = camera.target;
    this.sent = { target: camera.target, near: 1 };
    this.shape = program(gl, SHAPE_VS, SHAPE_FS);
    this.depth = program(gl, SHAPE_VS, DEPTH_FS);
    this.ground = program(gl, GROUND_VS, GROUND_FS);
    this.sign = program(gl, SIGN_VS, SIGN_FS);
    this.floor = gl.createVertexArray()!;
    gl.bindVertexArray(this.floor);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, -1, -1, 1, 1, 1, -1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.shadowMap = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.shadowMap);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    this.shadowTarget = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowMap, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.listen();
  }

  // --- What's shown -----------------------------------------------------------

  setParts(parts: Part[]): void {
    const { gl } = this;
    this.parts = parts;
    const used = new Set(parts.map((part) => part.key));
    for (const [key, kept] of this.kept)
      if (!used.has(key)) {
        gl.deleteBuffer(kept.buffer);
        gl.deleteVertexArray(kept.array);
        this.kept.delete(key);
      }
    for (const part of parts) {
      const was = this.kept.get(part.key);
      if (was?.mesh === part.mesh) continue;
      const array = was?.array ?? gl.createVertexArray()!;
      const buffer = was?.buffer ?? gl.createBuffer()!;
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, part.mesh, gl.STATIC_DRAW);
      [3, 3, 3, 2].reduce((from, size, at) => {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, STRIDE * 4, from * 4);
        return from + size;
      }, 0);
      this.kept.set(part.key, { mesh: part.mesh, buffer, array, corners: part.mesh.length / STRIDE });
    }
    this.draw();
  }

  /** A new scene's size: the city with its months laid out another way. */
  setFit(points: readonly Vec3[]): void {
    this.camera.fit = points;
    this.fitted.aspect = 0;
    this.draw();
  }

  setLook(look: Look): void {
    this.look = look;
    this.draw();
  }

  /** Paint these words on the scene, all from one picture of them. */
  setSigns(signs: Sign[]): void {
    const { gl } = this;
    if (this.words) {
      gl.deleteTexture(this.words.texture);
      gl.deleteBuffer(this.words.buffer);
      gl.deleteVertexArray(this.words.array);
      this.words = null;
    }
    const paint = document.createElement('canvas').getContext('2d');
    if (signs.length === 0 || !paint) return this.draw();
    const LINE = 64;
    const font = (sign: Sign) => `${sign.weight ?? 700} 46px Inter, -apple-system, system-ui, sans-serif`;
    const widths = signs.map((sign) => {
      paint.font = font(sign);
      return Math.ceil(paint.measureText(sign.text).width) + 8;
    });
    paint.canvas.width = Math.max(...widths);
    paint.canvas.height = LINE * signs.length;
    const data: number[] = [];
    signs.forEach((sign, row) => {
      paint.font = font(sign);
      paint.textBaseline = 'middle';
      paint.fillStyle = sign.colour;
      paint.fillText(sign.text, 4, row * LINE + LINE / 2 + 2);
      const u = widths[row]! / paint.canvas.width;
      const [v0, v1] = [row / signs.length, (row + 1) / signs.length];
      const across = sign.across(widths[row]! / LINE);
      const up = typeof sign.up === 'function' ? sign.up(widths[row]! / LINE) : sign.up;
      const middle = sign.align === 'start' ? ([0, 1, 2].map((k) => sign.middle[k]! + across[k]!) as unknown as Vec3) : sign.middle;
      const corner = (a: number, b: number) => [0, 1, 2].map((k) => middle[k]! + across[k]! * a + up[k]! * b);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) data.push(...corner(a, b), a > 0 ? u : 0, b > 0 ? v0 : v1);
    });
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paint.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const array = gl.createVertexArray()!;
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    this.words = { texture, array, buffer, on: signs.map((sign) => sign.on) };
    this.draw();
  }

  /** Run `step` each frame, with the seconds since the last, until it says it's done. With Reduce Motion, straight to the end. */
  animate(step: (seconds: number) => boolean): void {
    if (this.calm()) {
      step(Infinity);
      this.tick = null;
      return this.draw();
    }
    this.tick = step;
    this.draw();
  }

  /** Turn to face a way, gently (or at once with Reduce Motion). */
  turnTo(yaw: number, pitch: number, from?: { yaw: number; pitch: number }): void {
    if (from && !this.calm()) {
      this.yaw = from.yaw;
      this.pitch = from.pitch;
    }
    if (this.calm()) {
      this.yaw = yaw;
      this.pitch = pitch;
    } else this.wanted = { yaw, pitch };
    this.draw();
  }

  /** Another scene in the same view: its camera and ground, stood where they say at once. */
  setScene(camera: Camera, scene: { middle: Vec3; reach: number; ground: number }): void {
    this.camera = camera;
    this.scene = scene;
    this.fitted.aspect = 0;
    this.target = camera.target;
    this.sent = { target: camera.target, near: this.near };
    this.yaw = camera.yaw;
    this.pitch = camera.pitch;
    this.wanted = null;
    this.spin = 0;
    this.draw();
  }

  /** Stand here at once: for something moving it frame by frame. `by` turns it on from where it is. */
  pose({ by = 0, near, yaw, pitch, target }: { by?: number; near?: number; yaw?: number; pitch?: number; target?: Vec3 }): void {
    this.wanted = null;
    this.yaw = (yaw ?? this.yaw) + by;
    this.pitch = pitch ?? this.pitch;
    if (target) {
      this.target = target;
      this.sent = { ...this.sent, target };
    }
    if (near !== undefined) {
      this.near = near;
      this.sent = { target: this.sent.target, near };
    }
  }

  /** Turn to face this way by the shorter way round. */
  face(yaw: number, pitch: number): void {
    const round = Math.PI * 2;
    this.turnTo(yaw + round * Math.round((this.yaw - yaw) / round), pitch);
  }

  /** Where it's looked at from. */
  eye(): Vec3 {
    return this.matrix().eye;
  }

  /** Once round and back to how it stood, quick then settling (nothing with Reduce Motion). */
  spinRound(): void {
    const { yaw, pitch } = this.camera;
    // From wherever it's been turned to, on round to the next time it faces this way.
    const turns = Math.ceil((this.yaw - yaw) / (Math.PI * 2) + 0.35);
    if (!this.calm()) this.wanted = { yaw: yaw + turns * Math.PI * 2, pitch };
    this.draw();
  }

  /** Go nearer a spot (`near` below 1 is closer), or back to the whole scene with null. */
  goTo(point: Vec3 | null, near = 1): void {
    this.sent = point ? { target: point, near } : { target: this.camera.target, near: 1 };
    if (this.calm()) {
      this.target = this.sent.target;
      this.near = this.sent.near;
    }
    this.draw();
  }

  turnBy(yaw: number, pitch: number): void {
    this.wanted = null;
    this.setAngles(this.yaw + yaw, this.pitch + pitch);
  }

  /** Where a point of the scene is on the canvas, in points from its top left. */
  spot(point: Vec3): { x: number; y: number } | null {
    const at = project(this.matrix().seen, point);
    return at && { x: ((at[0] + 1) / 2) * this.canvas.clientWidth, y: ((1 - at[1]) / 2) * this.canvas.clientHeight };
  }

  /** What a guest needs to look up a spot on it: how the scene is seen now, and the canvas's size. */
  seeing(): { seen: Mat4; w: number; h: number } {
    return { seen: this.matrix().seen, w: this.canvas.clientWidth, h: this.canvas.clientHeight };
  }

  /** Draw it at once, as it stands, to be copied from its canvas straight after. */
  now(): void {
    this.render();
  }

  /** A phone app's: drawn and finished but not shown yet, as Android throws a picture's pixels away once it's on the screen. */
  held(): void {
    this.render(false);
    // Waits for the drawing to be done.
    this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  /** The picture as it stands, for sharing: drawn and read in one go, as the browser clears it after. */
  picture(): string {
    this.render();
    return this.canvas.toDataURL('image/png');
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    for (const stop of this.stop) stop();
    this.stop = [];
    this.onDrawn = null;
    // A browser keeps only so many at once (Safari 16): give it back now, not when it's next tidied up.
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  // --- Drawing ------------------------------------------------------------------

  draw(): void {
    if (this.busy || this.fixed) return;
    this.busy = true;
    this.frame = requestAnimationFrame((now) => {
      this.busy = false;
      const seconds = this.last > 0 ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
      const more = this.advance(seconds);
      this.render();
      this.last = more ? now : 0;
      if (more) this.draw();
    });
  }

  private advance(seconds: number): boolean {
    let more = false;
    if (this.tick) {
      if (this.tick(seconds)) more = true;
      else this.tick = null;
    }
    const step = 1 - Math.exp(-seconds * 5.5);
    const [from, to] = [this.target, this.sent.target];
    if (from !== to || this.near !== this.sent.near) {
      this.target = [from[0] + (to[0] - from[0]) * step, from[1] + (to[1] - from[1]) * step, from[2] + (to[2] - from[2]) * step];
      this.near += (this.sent.near - this.near) * step;
      if (Math.hypot(this.target[0] - to[0], this.target[1] - to[1], this.target[2] - to[2]) + Math.abs(this.near - this.sent.near) < 0.004) {
        this.target = to;
        this.near = this.sent.near;
      } else more = true;
    }
    if (this.wanted) {
      const dy = this.wanted.yaw - this.yaw;
      const dp = this.wanted.pitch - this.pitch;
      this.yaw += dy * step;
      this.pitch += dp * step;
      if (Math.abs(dy) + Math.abs(dp) < 0.0015) this.wanted = null;
      else more = true;
    } else if (Math.abs(this.spin) > 0.02) {
      this.setAngles(this.yaw + this.spin * seconds, this.pitch);
      this.spin *= Math.exp(-seconds * 4);
      more = true;
    }
    return more;
  }

  private setAngles(yaw: number, pitch: number): void {
    const { camera } = this;
    this.yaw = camera.turn === undefined ? yaw : Math.min(camera.yaw + camera.turn, Math.max(camera.yaw - camera.turn, yaw));
    this.pitch = Math.min(camera.pitchMax, Math.max(camera.pitchMin, pitch));
    this.draw();
  }

  private matrix(): { eye: Vec3; seen: Mat4; aspect: number } {
    const { camera, canvas } = this;
    const aspect = this.fixed ? this.fixed.w / this.fixed.h : Math.max(0.1, canvas.clientWidth / Math.max(1, canvas.clientHeight));
    if (this.fitted.aspect !== aspect) this.fitted = { aspect, distance: distanceFor(camera.fit, camera.target, camera.yaw, camera.pitch, camera.fov, aspect) };
    const distance = this.fitted.distance * this.near;
    const eye = orbit(this.target, distance, this.yaw, this.pitch);
    const seen = multiply(perspective(camera.fov, aspect, distance * 0.08, Math.max(distance, this.fitted.distance) * 6), lookAt(eye, this.target));
    for (let col = 0; col < 4; col += 1) {
      seen[col * 4] = seen[col * 4]! + this.shift[0] * seen[col * 4 + 3]!;
      seen[col * 4 + 1] = seen[col * 4 + 1]! + this.shift[1] * seen[col * 4 + 3]!;
    }
    return { eye, aspect, seen };
  }

  private at(of: WebGLProgram, name: string): WebGLUniformLocation | null {
    let names = this.where.get(of);
    if (!names) this.where.set(of, (names = new Map()));
    if (!names.has(name)) names.set(name, this.gl.getUniformLocation(of, name));
    return names.get(name)!;
  }

  private shapes(of: WebGLProgram): void {
    const { gl } = this;
    gl.uniform1f(this.at(of, 'rise'), this.rise);
    for (const part of this.parts) {
      const kept = this.kept.get(part.key);
      if (!kept) continue;
      gl.uniform3f(this.at(of, 'offset'), ...(part.offset as [number, number, number]));
      gl.uniform1f(this.at(of, 'size'), part.size ?? 1);
      gl.uniformMatrix4fv(this.at(of, 'own'), false, part.own ?? AS_IT_IS);
      gl.bindVertexArray(kept.array);
      gl.drawArrays(gl.TRIANGLES, 0, kept.corners);
    }
  }

  private render(shown = true): void {
    const { gl, canvas, scene, look } = this;
    if (gl.isContextLost()) return;
    // A phone app's view has as many pixels as it has (GLBox.tsx).
    const own = (canvas as { pixels?: () => [number, number] }).pixels?.();
    const sharp = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = own ?? (this.fixed ? [this.fixed.w, this.fixed.h] : [Math.round(canvas.clientWidth * sharp), Math.round(canvas.clientHeight * sharp)]);
    if (w < 1 || h < 1) return;
    if (!own && (canvas.width !== w || canvas.height !== h)) {
      canvas.width = w;
      canvas.height = h;
    }
    const { eye, seen } = this.matrix();
    const towards: Vec3 = look.beside !== undefined ? [Math.sin(this.yaw + look.beside), 1.1, Math.cos(this.yaw + look.beside)] : (look.towards ?? LIGHT);
    const length = Math.hypot(...towards);
    const sunAt = scene.middle.map((value, k) => value + (towards[k]! / length) * scene.reach * 2) as unknown as Vec3;
    const lit = multiply(orthographic(scene.reach, scene.reach * 0.4, scene.reach * 4), lookAt(sunAt, scene.middle));

    // What the light sees, for the shadows.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth);
    gl.uniformMatrix4fv(this.at(this.depth, 'seen'), false, lit);
    gl.uniformMatrix4fv(this.at(this.depth, 'lit'), false, lit);
    this.shapes(this.depth);
    this.guest?.shadow(lit);

    // Then the scene.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowMap);
    gl.useProgram(this.shape);
    gl.uniformMatrix4fv(this.at(this.shape, 'seen'), false, seen);
    gl.uniformMatrix4fv(this.at(this.shape, 'lit'), false, lit);
    gl.uniform3f(this.at(this.shape, 'eye'), ...(eye as [number, number, number]));
    gl.uniform3f(this.at(this.shape, 'sun'), towards[0] / length, towards[1] / length, towards[2] / length);
    gl.uniform3f(this.at(this.shape, 'sky'), ...(look.sky as [number, number, number]));
    gl.uniform3f(this.at(this.shape, 'bounce'), ...(look.bounce as [number, number, number]));
    gl.uniform1f(this.at(this.shape, 'key'), look.key);
    gl.uniform1f(this.at(this.shape, 'shine'), look.shine ?? 0);
    gl.uniform1f(this.at(this.shape, 'near'), look.studio ?? 0);
    gl.uniform3f(this.at(this.shape, 'fold'), ...((look.fold ?? [1, 1, 1]) as [number, number, number]));
    gl.uniform1f(this.at(this.shape, 'soft'), 0.0028);
    gl.uniform1i(this.at(this.shape, 'shadows'), 0);
    this.shapes(this.shape);
    this.guest?.draw({ seen, lit, eye, sun: [towards[0] / length, towards[1] / length, towards[2] / length], look });

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.useProgram(this.ground);
    gl.uniformMatrix4fv(this.at(this.ground, 'seen'), false, seen);
    gl.uniformMatrix4fv(this.at(this.ground, 'lit'), false, lit);
    gl.uniform3f(this.at(this.ground, 'middle'), scene.middle[0], scene.ground, scene.middle[2]);
    gl.uniform1f(this.at(this.ground, 'size'), scene.reach * 1.5);
    gl.uniform1f(this.at(this.ground, 'dark'), look.shadow);
    gl.uniform1f(this.at(this.ground, 'soft'), 0.007);
    gl.uniform1i(this.at(this.ground, 'shadows'), 0);
    gl.bindVertexArray(this.floor);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    if (this.words) {
      gl.useProgram(this.sign);
      gl.bindTexture(gl.TEXTURE_2D, this.words.texture);
      gl.uniformMatrix4fv(this.at(this.sign, 'seen'), false, seen);
      gl.uniform1i(this.at(this.sign, 'words'), 0);
      gl.bindVertexArray(this.words.array);
      this.words.on.forEach((key, at) => {
        const part = key === undefined ? undefined : this.parts.find((each) => each.key === key);
        // Its plate has gone.
        if (key !== undefined && !part) return;
        gl.uniform3f(this.at(this.sign, 'offset'), ...((part?.offset ?? [0, 0, 0]) as [number, number, number]));
        gl.uniform1f(this.at(this.sign, 'size'), part?.size ?? 1);
        gl.drawArrays(gl.TRIANGLES, at * 6, 6);
      });
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
    // A phone app shows the picture when it's told it's finished.
    if (shown) (gl as { endFrameEXP?: () => void }).endFrameEXP?.();
    this.onDrawn?.();
  }

  // --- Turning it ---------------------------------------------------------------

  private listen(): void {
    const { canvas } = this;
    const on = <K extends keyof HTMLElementEventMap>(name: K, handler: (event: HTMLElementEventMap[K]) => void) => {
      canvas.addEventListener(name, handler);
      this.stop.push(() => canvas.removeEventListener(name, handler));
    };
    canvas.style.touchAction = 'pan-y';
    let held: { id: number; x: number; y: number; at: number; moved: number } | null = null;
    on('pointerdown', (event) => {
      if (event.button !== 0 || held) return;
      held = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, moved: 0 };
      this.spin = 0;
      this.wanted = null;
      canvas.setPointerCapture?.(event.pointerId);
    });
    on('pointermove', (event) => {
      if (held?.id !== event.pointerId) return;
      const [dx, dy] = [event.clientX - held.x, event.clientY - held.y];
      held.moved += Math.abs(dx) + Math.abs(dy);
      const seconds = Math.max(0.001, (event.timeStamp - held.at) / 1000);
      held = { ...held, x: event.clientX, y: event.clientY, at: event.timeStamp };
      const turn = -dx * 0.0085;
      this.spin = this.calm() ? 0 : this.spin * 0.5 + (turn / seconds) * 0.5;
      this.setAngles(this.yaw + turn, this.pitch + dy * 0.006);
    });
    on('pointerup', (event) => {
      if (held?.id !== event.pointerId) return;
      const { moved, at } = held;
      held = null;
      // Held still before letting go: it stays where it was put.
      if (event.timeStamp - at > 80) this.spin = 0;
      this.spin = Math.max(-6, Math.min(6, this.spin));
      if (moved < 8 && this.onTap && !(event as { dragged?: boolean }).dragged) {
        const box = canvas.getBoundingClientRect();
        const { eye, aspect } = this.matrix();
        const across = ((event.clientX - box.left) / box.width) * 2 - 1;
        const up = 1 - ((event.clientY - box.top) / box.height) * 2;
        this.onTap(eye, rayThrough(eye, this.target, this.camera.fov, aspect, across, up), { x: event.clientX - box.left, y: event.clientY - box.top });
      } else this.draw();
    });
    // The page took it over to scroll.
    on('pointercancel', () => {
      held = null;
      this.spin = 0;
    });
    on('keydown', (event) => {
      const by = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[event.key];
      if (!by) return;
      event.preventDefault();
      this.turnBy(by[0]!, by[1]!);
    });
    // A phone app's says when its size changes itself (GLBox.tsx).
    if (typeof ResizeObserver !== 'undefined' && !('pixels' in canvas)) {
      const sized = new ResizeObserver(() => this.draw());
      sized.observe(canvas);
      this.stop.push(() => sized.disconnect());
    }
  }
}
