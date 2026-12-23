/**
 * Draws GymGO's athlete (lib/solid/athlete.ts) in a 3D view: its skin carried
 * by its bones on the graphics chip, in one soft studio light, with the
 * muscles a move works glowing through it, brighter as they shorten.
 *
 * The bones come as dual quaternions rather than matrices: blended at a
 * joint they turn without pinching it in, so a deep squat keeps its knees.
 */

import { BODY_STRIDE, BONES, HEM, LIMB, LIT, REST, type Body } from '@/lib/solid/athlete';
import type { Mat4, Vec3 } from '@/lib/solid/matrix';
import { SHADE, program, type Guest, type Look } from './view';

const three = (v: Vec3) => v.map((n) => n.toFixed(5)).join(', ');

const VS = `#version 300 es
layout(location=0) in vec3 place; layout(location=1) in vec3 facing; layout(location=2) in vec2 over; layout(location=3) in vec3 bones; layout(location=4) in vec3 shares; layout(location=5) in vec2 also; layout(location=6) in float open;
uniform mat4 seen, lit; uniform vec4 turn[${BONES.length}], shift[${BONES.length}]; uniform float glow[${LIT.length + 1}]; uniform vec3 hue[${LIT.length + 1}]; uniform vec2 flex;
out vec3 vHot; out vec3 vPlace, vFacing, vRest; out vec4 vLit; out float vGlow, vOpen; flat out float vMuscle;
void main() {
  // A biceps bunches up as its elbow bends: out from the front of the upper arm, most just past halfway down it.
  vec3 near = vec3(abs(place.x), place.y, place.z) - vec3(${three(REST.shoulder)});
  float down = dot(near, vec3(${three(REST.arm)}));
  float off = length(near - down * vec3(${three(REST.arm)}));
  float bunch = exp(-pow((down / ${LIMB.upper.toFixed(4)} - 0.6) / 0.21, 2.0)) * smoothstep(-0.15, 0.75, facing.z) * (1.0 - smoothstep(0.075, 0.1, off));
  vec3 from = place + facing * bunch * 0.026 * (place.x > 0.0 ? flex.x : flex.y);
  ivec3 b = ivec3(bones + 0.5);
  vec4 q0 = turn[b.x], q1 = turn[b.y], q2 = turn[b.z];
  float s1 = dot(q0, q1) < 0.0 ? -shares.y : shares.y, s2 = dot(q0, q2) < 0.0 ? -shares.z : shares.z;
  vec4 r = q0 * shares.x + q1 * s1 + q2 * s2;
  vec4 d = shift[b.x] * shares.x + shift[b.y] * s1 + shift[b.z] * s2;
  float n = length(r); r /= n; d /= n;
  vec3 p = from + 2.0 * cross(r.xyz, cross(r.xyz, from) + r.w * from);
  p += 2.0 * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz));
  vPlace = p; vFacing = facing + 2.0 * cross(r.xyz, cross(r.xyz, facing) + r.w * facing);
  int a = int(over.x + 0.5), c = int(also.x + 0.5); float ga = glow[a] * over.y, gc = glow[c] * also.y;
  // Where two lit muscles meet, their colours meet too, by how brightly each is lit.
  vHot = (hue[a] * (ga + 1e-4) + hue[c] * gc) / (ga + gc + 1e-4);
  vMuscle = over.y > 0.3 ? over.x : 0.0; vRest = place; vGlow = ga + gc; vOpen = open;
  vLit = lit * vec4(p, 1.0); gl_Position = seen * vec4(p, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vPlace, vFacing, vRest, vHot; in vec4 vLit; in float vGlow, vOpen;
uniform vec3 eye, sun, skin, cloth, shoe, sole, rim; uniform float key, tall;
out vec4 result;
${SHADE}
void main() {
  vec3 n = normalize(vFacing), v = normalize(eye - vPlace);
  float lean = max(dot(n, v), 0.0);
  // Its clothes are cut from the resting body, point by point, so their edges are clean however it bends.
  float waist = ${HEM.waist.toFixed(4)} + vRest.z * 0.12, middle = step(abs(vRest.x), ${HEM.wide.toFixed(3)});
  float px = max(fwidth(vRest.y), 0.0004);
  float shorts = middle * smoothstep(-px, px, waist - vRest.y) * smoothstep(-px, px, vRest.y - ${HEM.leg.toFixed(4)});
  float shoes = smoothstep(-px, px, ${HEM.shoe.toFixed(4)} + clamp(0.022 - vRest.z * 0.34, 0.0, 0.03) - vRest.y);
  float soles = smoothstep(-px, px, ${HEM.sole.toFixed(4)} - vRest.y);
  // A band at the waist, and a fine line round each leg.
  float band = middle * (smoothstep(-px, px, waist - vRest.y) - smoothstep(-px, px, waist - 0.017 - vRest.y));
  vec3 paint = mix(skin, cloth, shorts);
  paint = mix(paint, cloth * 1.9 + 0.02, band);
  paint = mix(paint, mix(shoe, sole, soles), shoes);
  // A working muscle takes its colour, and keeps the shape the light gives it.
  float hot = clamp(vGlow, 0.0, 1.0);
  float cover = max(shorts, shoes);
  paint = mix(paint, vHot, hot * 0.94);
  // Its creases: darker, and in the skin's own shade rather than grey.
  float open = mix(vOpen, 1.0, shorts * 0.85);
  vec3 crease = mix(vec3(open), vec3(1.0), 0.1 + 0.3 * (1.0 - open) * paint / (max(paint.r, max(paint.g, paint.b)) + 0.001));
  float slope = 1.0 - max(dot(n, sun), 0.0);
  float shade = lightAt(vLit, slope);
  // One big soft light wrapped round it, warming where it turns to shadow as light through skin does, a cool fill from
  // the other side, and a little back from the ground.
  float turned = dot(n, sun);
  float wrap = clamp((turned + 0.42) / 1.42, 0.0, 1.0);
  float lamp = wrap * wrap * mix(0.42, 1.0, shade);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), sun));
  float fill = clamp(dot(n, normalize(-sun * vec3(1.0, 0.0, 1.0) + vec3(0.0, 0.35, 0.0))) * 0.5 + 0.5, 0.0, 1.0);
  float edge = smoothstep(0.02, 0.4, wrap) * (1.0 - smoothstep(0.35, 0.8, wrap));
  vec3 light = paint * (0.25 * crease + 0.92 * key * lamp * mix(crease, vec3(1.0), 0.45) + 0.2 * fill * crease * vec3(0.84, 0.88, 1.14) + 0.09 * (0.5 - 0.5 * n.y) * crease);
  light += paint * edge * vec3(0.022, 0.012, 0.036) * (1.0 - cover);
  // Its finish, satin: a soft box overhead, a tall strip either side, seen more the more it faces away.
  vec3 r = reflect(-v, n);
  float box = smoothstep(0.35, 0.98, dot(r, normalize(sun + vec3(0.0, 0.35, 0.0))));
  float strips = smoothstep(0.62, 0.96, abs(dot(normalize(r * vec3(1.0, 0.25, 1.0)), side)));
  float sheen = 0.045 + 0.55 * pow(1.0 - lean, 4.0);
  float gloss = mix(mix(1.0, 0.45, shorts), 0.8, shoes);
  light += gloss * (box * box * 0.2 * mix(0.35, 1.0, shade) + strips * sheen * 0.42 * open) * vec3(0.98, 0.97, 1.06);
  light += gloss * pow(max(dot(n, normalize(sun + v)), 0.0), 70.0) * 0.16 * shade;
  light += pow(1.0 - lean, 3.4) * rim * open;
  // And it glows a little from within, most where it faces you.
  light += vHot * hot * (0.1 + 0.26 * lean) * (0.45 + 0.55 * open) + vHot * hot * pow(1.0 - lean, 3.0) * 0.4;
  light = light / (1.0 + max(light - 0.8, 0.0) * 0.72);
  result = vec4(pow(clamp(light, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
  // Fading away at the picture's foot and head rather than cut off there.
  if (tall > 0.0) result *= smoothstep(0.0, 0.1, gl_FragCoord.y / tall) * smoothstep(0.0, 0.05, 1.0 - gl_FragCoord.y / tall);
}`;

const DEPTH = `#version 300 es
precision mediump float; out vec4 result; void main() { result = vec4(1.0); }`;

/** Which muscle each spot is, as a number: what a tap is looked up in. */
const WHICH = `#version 300 es
precision highp float; flat in float vMuscle; out vec4 result;
void main() { result = vec4(floor(vMuscle + 0.5) / 255.0, 0.0, 0.0, 1.0); }`;

export interface AthletePaint {
  skin: Vec3;
  cloth: Vec3;
  shoe: Vec3;
  sole: Vec3;
  /** A working muscle. */
  hot: Vec3;
  /** Light catching its outline. */
  rim: Vec3;
}

export class AthleteView implements Guest {
  private body: WebGLProgram;
  private dark: WebGLProgram;
  private which: { program: WebGLProgram; target: WebGLFramebuffer; colour: WebGLTexture; depth: WebGLRenderbuffer; w: number; h: number } | null = null;
  private array: WebGLVertexArrayObject;
  private count: number;
  private where = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  /** Each bone's turn and shift (a dual quaternion), 4 numbers each. */
  turn: Float32Array<ArrayBuffer> = new Float32Array(BONES.length * 4);
  shift: Float32Array<ArrayBuffer> = new Float32Array(BONES.length * 4);
  /** How brightly each muscle glows, 0 to 1; the first is none of them. */
  glow = new Float32Array(LIT.length + 1);
  /** How far each elbow is bent, its left then its right (skeleton.ts `bends`). */
  flex: readonly [number, number] = [0, 0];
  /** Fades out at the foot and head of the picture: a browser does that with a mask over the canvas (Body3D.web.tsx), a phone app here. */
  fades = false;
  /** What colour each glows, when it isn't the paint's `hot`. */
  hues: ReadonlyMap<number, Vec3> = new Map();

  constructor(
    private gl: WebGL2RenderingContext,
    skin: Body,
    public paint: AthletePaint,
  ) {
    this.body = program(gl, VS, FS);
    this.dark = program(gl, VS, DEPTH);
    this.array = gl.createVertexArray()!;
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, skin.points, gl.STATIC_DRAW);
    [3, 3, 2, 3, 3, 2, 1].reduce((from, size, at) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, BODY_STRIDE * 4, from * 4);
      return from + size;
    }, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, skin.index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.count = skin.index.length;
    for (let bone = 0; bone < BONES.length; bone += 1) this.turn[bone * 4 + 3] = 1;
  }

  private at(of: WebGLProgram, name: string): WebGLUniformLocation | null {
    let names = this.where.get(of);
    if (!names) this.where.set(of, (names = new Map()));
    if (!names.has(name)) names.set(name, this.gl.getUniformLocation(of, name));
    return names.get(name)!;
  }

  private pose(of: WebGLProgram, seen: Mat4, lit: Mat4): void {
    const { gl } = this;
    gl.useProgram(of);
    gl.uniformMatrix4fv(this.at(of, 'seen'), false, seen);
    gl.uniformMatrix4fv(this.at(of, 'lit'), false, lit);
    gl.uniform4fv(this.at(of, 'turn'), this.turn);
    gl.uniform4fv(this.at(of, 'shift'), this.shift);
    gl.uniform1fv(this.at(of, 'glow'), this.glow);
    gl.uniform2f(this.at(of, 'flex'), this.flex[0], this.flex[1]);
    const hues = new Float32Array((LIT.length + 1) * 3);
    for (let at = 0; at <= LIT.length; at += 1) hues.set(this.hues.get(at) ?? this.paint.hot, at * 3);
    gl.uniform3fv(this.at(of, 'hue'), hues);
  }

  private skin(): void {
    const { gl } = this;
    gl.bindVertexArray(this.array);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
  }

  /**
   * The muscle at a spot on the canvas (in its points, from the top left), or
   * the nearest within `room` points of it: its number in LIT, or -1.
   */
  pick(seen: Mat4, w: number, h: number, x: number, y: number, room = 10): number {
    const { gl } = this;
    if (!this.which) this.which = { program: program(gl, VS, WHICH), target: gl.createFramebuffer()!, colour: gl.createTexture()!, depth: gl.createRenderbuffer()!, w: 0, h: 0 };
    const { which } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, which.target);
    if (which.w !== w || which.h !== h) {
      [which.w, which.h] = [w, h];
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, which.colour);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, which.colour, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, which.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, which.depth);
      gl.activeTexture(gl.TEXTURE0);
    }
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.pose(which.program, seen, seen);
    this.skin();
    const side = room * 2 + 1;
    const spots = new Uint8Array(side * side * 4);
    gl.readPixels(Math.round(x) - room, h - 1 - Math.round(y) - room, side, side, gl.RGBA, gl.UNSIGNED_BYTE, spots);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindVertexArray(null);
    let [best, near] = [-1, room + 0.5];
    for (let k = 0; k < side * side; k += 1) {
      const muscle = spots[k * 4]!;
      const far = Math.hypot((k % side) - room, Math.floor(k / side) - room);
      if (muscle > 0 && far < near) [best, near] = [muscle - 1, far];
    }
    return best;
  }

  shadow(lit: Mat4): void {
    this.pose(this.dark, lit, lit);
    this.skin();
  }

  draw({ seen, lit, eye, sun, look }: { seen: Mat4; lit: Mat4; eye: Vec3; sun: Vec3; look: Look }): void {
    const { gl, body, paint } = this;
    this.pose(body, seen, lit);
    const three = (name: string, value: Vec3) => gl.uniform3f(this.at(body, name), value[0], value[1], value[2]);
    three('eye', eye);
    three('sun', sun);
    for (const name of ['skin', 'cloth', 'shoe', 'sole', 'rim'] as const) three(name, paint[name]);
    gl.uniform1f(this.at(body, 'key'), look.key);
    gl.uniform1f(this.at(body, 'tall'), this.fades ? gl.drawingBufferHeight : 0);
    gl.uniform1f(this.at(body, 'soft'), 0.0026);
    gl.uniform1i(this.at(body, 'shadows'), 0);
    this.skin();
  }
}
