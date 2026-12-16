/**
 * The building blocks of the story ads' blocky 3D world: rounded boxes with
 * shared geometry and materials, painted faces, signs with words on them,
 * and the characters themselves, posed by joint angles. Everything is a
 * function of the frame it's given (no clocks, no randomness), so every frame
 * renders the same every time.
 *
 * A character stands with its feet at its origin, faces +z, and is about 5.2
 * units tall: legs 2, body 2, head 1.2.
 */

import { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fontsReady, useFonts } from '../fonts';

// --- Shared geometry and materials --------------------------------------------------------

const geometries = new Map<string, THREE.BufferGeometry>();
/** A rounded box, made once per size and shared. */
export function roundedBox(w: number, h: number, d: number, r = 0.12): THREE.BufferGeometry {
  const key = `${w}|${h}|${d}|${r}`;
  let geometry = geometries.get(key);
  if (!geometry) {
    geometry = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
    geometries.set(key, geometry);
  }
  return geometry;
}

const materials = new Map<string, THREE.Material>();
/** A matte painted surface in one colour, made once and shared. */
export function paint(color: string, options: { rough?: number; metal?: number; glow?: number } = {}): THREE.Material {
  const key = `${color}|${options.rough ?? 0.7}|${options.metal ?? 0}|${options.glow ?? 0}`;
  let material = materials.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      color,
      roughness: options.rough ?? 0.7,
      metalness: options.metal ?? 0,
      emissive: options.glow ? new THREE.Color(color) : new THREE.Color('#000000'),
      emissiveIntensity: options.glow ?? 0,
    });
    materials.set(key, material);
  }
  return material;
}

type V3 = [number, number, number];

/** A rounded box at a place, casting and catching shadows. */
export const Block: React.FC<{
  size: V3;
  color: string;
  position?: V3;
  rotation?: V3;
  radius?: number;
  rough?: number;
  metal?: number;
  glow?: number;
  material?: THREE.Material;
  shadow?: boolean;
}> = ({ size, color, position, rotation, radius = 0.08, rough, metal, glow, material, shadow = true }) => (
  <mesh
    geometry={roundedBox(size[0], size[1], size[2], radius)}
    material={material ?? paint(color, { rough, metal, glow })}
    position={position}
    rotation={rotation}
    castShadow={shadow}
    receiveShadow
    dispose={null}
  />
);

const cylinders = new Map<string, THREE.CylinderGeometry>();
export function cylinder(radius: number, length: number, segments = 28): THREE.CylinderGeometry {
  const key = `${radius}|${length}|${segments}`;
  let geometry = cylinders.get(key);
  if (!geometry) {
    geometry = new THREE.CylinderGeometry(radius, radius, length, segments);
    cylinders.set(key, geometry);
  }
  return geometry;
}

/** A cylinder along y (rotate it to lay it down). */
export const Rod: React.FC<{ radius: number; length: number; color: string; position?: V3; rotation?: V3; rough?: number; metal?: number; glow?: number }> = ({
  radius,
  length,
  color,
  position,
  rotation,
  rough,
  metal,
  glow,
}) => <mesh geometry={cylinder(radius, length)} material={paint(color, { rough, metal, glow })} position={position} rotation={rotation} castShadow receiveShadow dispose={null} />;

// --- Pictures painted on a canvas -------------------------------------------------------

const canvasTextures = new Map<string, THREE.CanvasTexture>();
/** A texture painted once per key on a canvas (after the fonts have loaded, so words are in Inter). */
export function painted(key: string, width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const full = `${key}|${fontsReady() ? 'f' : 'n'}`;
  let texture = canvasTextures.get(full);
  if (!texture) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d')!;
    draw(g);
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    canvasTextures.set(full, texture);
  }
  return texture;
}

/** A flat sign with words on it, in Inter Black. */
export const Sign: React.FC<{
  text: string;
  width: number;
  height: number;
  color?: string;
  ink?: string;
  position?: V3;
  rotation?: V3;
  size?: number;
  glow?: boolean;
  border?: string;
}> = ({ text, width, height, color = '#FFFFFF', ink = '#16112E', position, rotation, size = 0.62, glow = false, border }) => {
  useFonts();
  const scale = 160;
  const texture = painted(`sign|${text}|${width}|${height}|${color}|${ink}|${size}|${border}`, Math.round(width * scale), Math.round(height * scale), (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = scale * 0.12;
      g.strokeRect(scale * 0.1, scale * 0.1, g.canvas.width - scale * 0.2, g.canvas.height - scale * 0.2);
    }
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lines = text.split('\n');
    let px = Math.round(height * scale * size) / lines.length;
    g.font = `900 ${px}px Inter`;
    const widest = Math.max(...lines.map((line) => g.measureText(line).width));
    if (widest > g.canvas.width * 0.9) px *= (g.canvas.width * 0.9) / widest;
    g.font = `900 ${px}px Inter`;
    lines.forEach((line, i) => g.fillText(line, g.canvas.width / 2, g.canvas.height / 2 + (i - (lines.length - 1) / 2) * px * 1.1));
  });
  return (
    <mesh position={position} rotation={rotation} castShadow={false} receiveShadow={!glow}>
      <planeGeometry args={[width, height]} />
      {glow ? <meshBasicMaterial map={texture} toneMapped={false} /> : <meshStandardMaterial map={texture} roughness={0.6} />}
    </mesh>
  );
};

// --- Faces --------------------------------------------------------------------------------

export type Expr = 'smile' | 'grin' | 'neutral' | 'shock' | 'angry' | 'sad' | 'smug' | 'tired' | 'determined' | 'sleep' | 'cry' | 'cool' | 'hype' | 'scream' | 'skull';

/** A face on a transparent canvas: eyes, brows and mouth, open or shut. */
function faceTexture(expr: Expr, open: boolean, blush = false): THREE.CanvasTexture {
  return painted(`face|${expr}|${open}|${blush}`, 256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    const ink = '#1B1530';
    g.fillStyle = ink;
    g.strokeStyle = ink;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const eyeY = 102;
    if (expr === 'skull') {
      // Sockets, a nose, a row of teeth (the jaw drops when it talks).
      for (const x of [80, 176]) {
        g.beginPath();
        g.ellipse(x, eyeY + 4, 34, 38, x < 128 ? 0.2 : -0.2, 0, Math.PI * 2);
        g.fill();
      }
      g.beginPath();
      g.moveTo(128, 136);
      g.lineTo(112, 162);
      g.lineTo(144, 162);
      g.closePath();
      g.fill();
      const drop = open ? 22 : 0;
      g.fillStyle = '#F4F0E2';
      g.fillRect(74, 184, 108, 22);
      g.fillRect(74, 206 + drop, 108, 22);
      g.fillStyle = ink;
      if (open) g.fillRect(78, 206, 100, drop);
      g.lineWidth = 5;
      for (let x = 74; x <= 182; x += 18) {
        g.beginPath();
        g.moveTo(x, 184);
        g.lineTo(x, 206);
        g.moveTo(x, 206 + drop);
        g.lineTo(x, 228 + drop);
        g.stroke();
      }
      g.strokeRect(74, 184, 108, 22);
      g.strokeRect(74, 206 + drop, 108, 22);
      return;
    }
    if (blush) {
      g.fillStyle = 'rgba(255, 110, 140, 0.35)';
      for (const x of [62, 194]) {
        g.beginPath();
        g.ellipse(x, 150, 24, 13, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = ink;
    }
    // Eyes.
    if (expr === 'sleep' || expr === 'tired') {
      g.lineWidth = 11;
      for (const x of [84, 172]) {
        g.beginPath();
        if (expr === 'sleep') g.arc(x, eyeY - 4, 18, 0.15 * Math.PI, 0.85 * Math.PI);
        else {
          g.moveTo(x - 20, eyeY + 4);
          g.lineTo(x + 20, eyeY + 4);
        }
        g.stroke();
      }
      if (expr === 'tired') {
        g.fillStyle = 'rgba(120, 90, 160, 0.35)';
        for (const x of [84, 172]) g.fillRect(x - 22, eyeY + 14, 44, 10);
        g.fillStyle = ink;
      }
    } else if (expr === 'hype') {
      g.lineWidth = 12;
      for (const x of [84, 172]) {
        g.beginPath();
        g.arc(x, eyeY + 10, 20, 1.1 * Math.PI, 1.9 * Math.PI);
        g.stroke();
      }
    } else if (expr === 'cool') {
      g.fillStyle = '#0B0B10';
      g.beginPath();
      g.roundRect(46, eyeY - 26, 76, 46, 14);
      g.roundRect(134, eyeY - 26, 76, 46, 14);
      g.fill();
      g.fillRect(118, eyeY - 18, 22, 8);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.fillRect(58, eyeY - 18, 22, 7);
      g.fillRect(146, eyeY - 18, 22, 7);
      g.fillStyle = ink;
    } else {
      const big = expr === 'shock' || expr === 'scream';
      for (const x of [84, 172]) {
        if (big) {
          g.fillStyle = '#FFFFFF';
          g.beginPath();
          g.ellipse(x, eyeY, 30, 34, 0, 0, Math.PI * 2);
          g.fill();
          g.lineWidth = 6;
          g.stroke();
          g.fillStyle = ink;
          g.beginPath();
          g.ellipse(x, eyeY + 4, 12, 14, 0, 0, Math.PI * 2);
          g.fill();
        } else {
          g.beginPath();
          g.ellipse(x, eyeY, 15, expr === 'smug' ? 9 : 21, 0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#FFFFFF';
          g.beginPath();
          g.ellipse(x + 5, eyeY - 7, 5, 6, 0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = ink;
        }
      }
    }
    // Brows.
    g.lineWidth = 10;
    const brow = (x: number, tilt: number, lift = 0) => {
      g.beginPath();
      g.moveTo(x - 22, eyeY - 40 - lift + tilt);
      g.lineTo(x + 22, eyeY - 40 - lift - tilt);
      g.stroke();
    };
    if (expr === 'angry' || expr === 'determined') {
      brow(84, -9);
      brow(172, 9);
    } else if (expr === 'sad' || expr === 'cry' || expr === 'tired') {
      brow(84, 8, 2);
      brow(172, -8, 2);
    } else if (expr === 'shock' || expr === 'scream' || expr === 'hype') {
      brow(84, 0, 20);
      brow(172, 0, 20);
    } else if (expr === 'smug') {
      brow(84, 0, 4);
      brow(172, 8, 10);
    }
    // Tears.
    if (expr === 'cry') {
      g.fillStyle = '#5EC8FF';
      for (const x of [74, 182]) {
        g.beginPath();
        g.roundRect(x - 7, eyeY + 18, 14, 60, 7);
        g.fill();
      }
      g.fillStyle = ink;
    }
    // Mouth.
    const mouthY = 178;
    g.lineWidth = 10;
    if (expr === 'hype' || expr === 'scream') {
      g.fillStyle = '#5A1E2E';
      g.beginPath();
      if (expr === 'scream') g.ellipse(128, mouthY + 10, 30, open ? 44 : 38, 0, 0, Math.PI * 2);
      else {
        g.moveTo(84, mouthY - 16);
        g.lineTo(172, mouthY - 16);
        g.quadraticCurveTo(170, mouthY + (open ? 56 : 46), 128, mouthY + (open ? 58 : 48));
        g.quadraticCurveTo(86, mouthY + (open ? 56 : 46), 84, mouthY - 16);
      }
      g.fill();
      g.stroke();
      g.fillStyle = '#FF7A90';
      g.beginPath();
      g.ellipse(128, mouthY + (expr === 'scream' ? 34 : 30), 20, 10, 0, 0, Math.PI * 2);
      g.fill();
      if (expr === 'hype') {
        g.fillStyle = '#FFFFFF';
        g.fillRect(92, mouthY - 12, 72, 10);
      }
      g.fillStyle = ink;
    } else if (open) {
      g.fillStyle = '#5A1E2E';
      g.beginPath();
      if (expr === 'shock') g.ellipse(128, mouthY + 6, 22, 30, 0, 0, Math.PI * 2);
      else if (expr === 'angry') g.ellipse(128, mouthY + 4, 34, 18, 0, 0, Math.PI * 2);
      else g.ellipse(128, mouthY, 30, 20, 0, 0, Math.PI);
      g.fill();
      g.stroke();
      if (expr !== 'shock') {
        g.fillStyle = '#FFFFFF';
        g.fillRect(104, mouthY + (expr === 'angry' ? -10 : 2), 48, 7);
      }
      g.fillStyle = ink;
    } else if (expr === 'smile' || expr === 'grin') {
      g.beginPath();
      g.arc(128, mouthY - 22, 36, 0.2 * Math.PI, 0.8 * Math.PI);
      g.stroke();
      if (expr === 'grin') {
        g.fillStyle = '#FFFFFF';
        g.beginPath();
        g.arc(128, mouthY - 22, 32, 0.22 * Math.PI, 0.78 * Math.PI);
        g.closePath();
        g.fill();
        g.fillStyle = ink;
      }
    } else if (expr === 'smug') {
      g.beginPath();
      g.moveTo(100, mouthY);
      g.quadraticCurveTo(140, mouthY + 6, 162, mouthY - 14);
      g.stroke();
    } else if (expr === 'sad' || expr === 'cry' || expr === 'tired') {
      g.beginPath();
      g.arc(128, mouthY + 30, 30, 1.2 * Math.PI, 1.8 * Math.PI);
      g.stroke();
    } else if (expr === 'shock') {
      g.beginPath();
      g.ellipse(128, mouthY + 6, 14, 18, 0, 0, Math.PI * 2);
      g.fillStyle = '#5A1E2E';
      g.fill();
      g.stroke();
      g.fillStyle = ink;
    } else if (expr === 'cool') {
      g.beginPath();
      g.moveTo(102, mouthY - 2);
      g.quadraticCurveTo(128, mouthY + 14, 156, mouthY - 8);
      g.stroke();
    } else {
      g.beginPath();
      g.moveTo(104, mouthY);
      g.lineTo(152, mouthY);
      g.stroke();
    }
  });
}

// --- Characters ---------------------------------------------------------------------------

export type Look = {
  skin: string;
  shirt: string;
  pants: string;
  shoes?: string;
  hair?: 'short' | 'spiky' | 'cap' | 'headband' | 'bun' | 'ponytail' | 'bald' | 'nightcap' | 'slick';
  hairColor?: string;
  hatColor?: string;
  /** 0 to 1: how long the beard has grown. */
  beard?: number;
  beardColor?: string;
  coat?: string;
  tie?: string;
  /** Pyjamas: stripes of this colour on the shirt and trousers. */
  stripes?: string;
  shortSleeves?: boolean;
  /** 1 is everyone; a bouncer is about 1.25. */
  bulk?: number;
  glasses?: boolean;
  /** Head size (1 is the first stories'; about 1.25 reads as a cartoon). */
  headScale?: number;
  /** How thick the legs are (1 is everyone; a man who skips leg day is about 0.35). */
  legWidth?: number;
  /** How thick the arms are. */
  armWidth?: number;
  /** A skeleton's ribcage on the front of the body. */
  ribs?: boolean;
  /** A commentator's headset, in this colour. */
  headset?: string;
  moustache?: string;
  /** Two rows of buttons down a coat, in this colour. */
  buttons?: string;
  /** Pink in the cheeks. */
  blush?: boolean;
};

/** Joint angles in radians. Arms: [forward (negative lifts it forward, -PI points up), out to the side]. Legs: forward is negative. */
export type Pose = {
  armL?: [number, number];
  armR?: [number, number];
  /** How long each arm is, 0.5 to 1 (shortened, it reads as a bent elbow). */
  reachL?: number;
  reachR?: number;
  legL?: number;
  legR?: number;
  head?: [number, number];
  lean?: number;
  /** Legs out to the sides (sitting astride a bench). */
  splay?: number;
};

const stripeTextures = (base: string, stripe: string) =>
  painted(`stripes|${base}|${stripe}`, 64, 64, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = stripe;
    for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 7, 64);
  });

/** Ribs, a spine and a pelvis line on a transparent canvas (for a skeleton's dark body). */
const ribTexture = () =>
  painted('ribs', 256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#2A2438';
    g.beginPath();
    g.roundRect(8, 6, 240, 244, 40);
    g.fill();
    g.strokeStyle = '#F4F0E2';
    g.lineCap = 'round';
    g.lineWidth = 16;
    g.beginPath();
    g.moveTo(128, 14);
    g.lineTo(128, 240);
    g.stroke();
    g.lineWidth = 13;
    for (let i = 0; i < 5; i++) {
      const y = 36 + i * 34;
      const w = 92 - i * 6;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(128, y);
        g.quadraticCurveTo(128 + side * w, y - 8, 128 + side * (w - 10), y + 20);
        g.stroke();
      }
    }
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(70, 236);
    g.quadraticCurveTo(128, 206, 186, 236);
    g.stroke();
  });

function cloth(color: string, stripe?: string): THREE.Material {
  if (!stripe) return paint(color, { rough: 0.85 });
  const key = `cloth|${color}|${stripe}`;
  let material = materials.get(key);
  if (!material) {
    const map = stripeTextures(color, stripe);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    material = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
    materials.set(key, material);
  }
  return material;
}

const Part: React.FC<{ size: V3; material: THREE.Material; position?: V3; radius?: number; rotation?: V3 }> = ({ size, material, position, radius = 0.1, rotation }) => (
  <mesh geometry={roundedBox(size[0], size[1], size[2], radius)} material={material} position={position} rotation={rotation} castShadow receiveShadow dispose={null} />
);

export const Character: React.FC<{
  look: Look;
  pose?: Pose;
  expr?: Expr;
  /** Mouth open this frame (lip flap while talking). */
  open?: boolean;
  position?: V3;
  rotation?: V3;
  scale?: number;
  /** Something in the right hand (in the hand's own space: the hand is at the arm's end, -y). */
  holdR?: React.ReactNode;
  holdL?: React.ReactNode;
}> = ({ look, pose = {}, expr = 'smile', open = false, position, rotation, scale = 1, holdR, holdL }) => {
  const bulk = look.bulk ?? 1;
  const skin = paint(look.skin, { rough: 0.6 });
  const shirt = cloth(look.coat ?? look.shirt, look.coat ? undefined : look.stripes);
  const inner = cloth(look.shirt, look.stripes);
  const pants = cloth(look.pants, look.stripes);
  const shoes = paint(look.shoes ?? '#2A2733', { rough: 0.8 });
  const face = useMemo(() => faceTexture(expr, open, look.blush), [expr, open, look.blush]);
  const hs = look.headScale ?? 1;
  const lw = look.legWidth ?? 1;
  const aw = look.armWidth ?? 1;
  const W = 2 * bulk;
  const armX = W / 2 + 0.5 * bulk;
  const arm = (side: 1 | -1, angles: [number, number] = [0, 0], reach = 1, held?: React.ReactNode) => (
    <group position={[side * armX, 3.85, 0]} rotation={[angles[0], 0, side * angles[1]]}>
      <group scale={[1, reach, 1]}>
        <Part size={[0.95 * bulk * aw, look.shortSleeves ? 0.75 : 1.4, aw < 1 ? aw : 1]} material={shirt} position={[0, look.shortSleeves ? -0.32 : -0.65, 0]} />
        <Part size={[0.9 * bulk * aw, look.shortSleeves ? 1.3 : 0.65, 0.95 * (aw < 1 ? aw : 1)]} material={skin} position={[0, look.shortSleeves ? -1.3 : -1.65, 0]} />
      </group>
      {held && <group position={[0, -1.95 * reach, 0]}>{held}</group>}
    </group>
  );
  const leg = (side: 1 | -1, angle = 0) => (
    <group position={[side * 0.5 * bulk, 2.0, 0]} rotation={[angle, 0, side * (pose.splay ?? 0)]}>
      <Part size={[0.95 * bulk * lw, 1.75, lw < 1 ? Math.max(0.4, lw) : 1]} material={pants} position={[0, -0.88, 0]} radius={lw < 0.6 ? 0.05 : 0.1} />
      <Part size={[1.0 * bulk * Math.max(0.55, lw), 0.3, 1.15]} material={shoes} position={[0, -1.85, 0.07]} radius={0.08} />
    </group>
  );
  const hairColor = look.hairColor ?? '#3A2A20';
  const hair = paint(hairColor, { rough: 0.9 });
  const hat = paint(look.hatColor ?? '#E8463C', { rough: 0.8 });
  const beard = look.beard ?? 0;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {leg(1, pose.legL)}
      {leg(-1, pose.legR)}
      <group position={[0, 2.0, 0]} rotation={[pose.lean ?? 0, 0, 0]}>
        <group position={[0, -2.0, 0]}>
          {/* Body, and a coat or a tie over the shirt. */}
          <Part size={[W, 2.0, 1.0 * bulk]} material={shirt} position={[0, 3.0, 0]} radius={0.14} />
          {look.coat && <Part size={[W * 0.36, 1.9, 0.08]} material={inner} position={[0, 3.02, 0.5 * bulk]} radius={0.03} />}
          {look.tie && <Part size={[0.32, 1.35, 0.1]} material={paint(look.tie)} position={[0, 3.25, 0.55 * bulk]} radius={0.04} />}
          {look.ribs && (
            <mesh position={[0, 3.05, 0.5 * bulk + 0.012]}>
              <planeGeometry args={[W * 0.92, 1.9]} />
              <meshStandardMaterial map={ribTexture()} transparent roughness={0.6} polygonOffset polygonOffsetFactor={-2} />
            </mesh>
          )}
          {look.buttons &&
            [-1, 1].flatMap((side) => [3.6, 3.05, 2.5].map((y) => <Part key={`${side}${y}`} size={[0.16, 0.16, 0.08]} material={paint(look.buttons!, { metal: 0.7, rough: 0.3 })} position={[side * W * 0.27, y, 0.52 * bulk]} radius={0.06} />))}
          {arm(1, pose.armL, pose.reachL, holdL)}
          {arm(-1, pose.armR, pose.reachR, holdR)}
          {/* Head. */}
          <group position={[0, 4.0 + 0.62 * hs, 0]} rotation={[pose.head?.[0] ?? 0, pose.head?.[1] ?? 0, 0]} scale={hs}>
            <Part size={[1.3, 1.24, 1.24]} material={skin} radius={0.26} />
            <mesh position={[0, -0.02, 0.625]}>
              <planeGeometry args={[1.18, 1.18]} />
              <meshStandardMaterial map={face} transparent roughness={0.7} polygonOffset polygonOffsetFactor={-2} />
            </mesh>
            {look.hair === 'short' && <Part size={[1.38, 0.34, 1.32]} material={hair} position={[0, 0.58, -0.02]} radius={0.12} />}
            {look.hair === 'short' && <Part size={[1.38, 0.9, 0.3]} material={hair} position={[0, 0.25, -0.56]} radius={0.1} />}
            {look.hair === 'slick' && <Part size={[1.38, 0.42, 1.34]} material={hair} position={[0, 0.58, -0.05]} radius={0.18} />}
            {look.hair === 'spiky' &&
              [-0.45, -0.15, 0.15, 0.45].map((x, i) => <Part key={i} size={[0.36, 0.55, 1.1]} material={hair} position={[x, 0.72 + (i % 2) * 0.1, -0.05]} rotation={[0, 0, (x * -0.6) as number]} radius={0.08} />)}
            {look.hair === 'cap' && (
              <>
                <Part size={[1.4, 0.45, 1.36]} material={hat} position={[0, 0.66, -0.02]} radius={0.16} />
                <Part size={[1.2, 0.08, 0.7]} material={hat} position={[0, 0.48, 0.85]} radius={0.04} />
              </>
            )}
            {look.hair === 'headband' && (
              <>
                <Part size={[1.38, 0.3, 1.3]} material={hair} position={[0, 0.6, -0.02]} radius={0.1} />
                <Part size={[1.36, 0.2, 1.3]} material={hat} position={[0, 0.36, 0]} radius={0.06} />
              </>
            )}
            {(look.hair === 'bun' || look.hair === 'ponytail') && (
              <>
                <Part size={[1.38, 0.36, 1.32]} material={hair} position={[0, 0.58, -0.02]} radius={0.14} />
                <Part size={[1.38, 1.1, 0.34]} material={hair} position={[0, 0.12, -0.56]} radius={0.12} />
                {look.hair === 'bun' ? (
                  <Part size={[0.62, 0.55, 0.6]} material={hair} position={[0, 0.9, -0.3]} radius={0.26} />
                ) : (
                  <Part size={[0.38, 1.1, 0.36]} material={hair} position={[0, -0.2, -0.82]} radius={0.16} />
                )}
              </>
            )}
            {look.hair === 'nightcap' && (
              <>
                <Part size={[1.4, 0.4, 1.36]} material={hat} position={[0, 0.6, -0.02]} radius={0.14} />
                <Part size={[0.9, 0.7, 0.9]} material={hat} position={[0.22, 1.0, -0.1]} rotation={[0, 0, -0.5]} radius={0.2} />
                <Part size={[0.32, 0.32, 0.32]} material={paint('#FFFFFF')} position={[0.62, 1.3, -0.1]} radius={0.15} />
              </>
            )}
            {beard > 0.02 && (
              <Part
                size={[1.34, 0.3 + beard * 1.25, 0.5]}
                material={paint(look.beardColor ?? hairColor, { rough: 0.95 })}
                position={[0, -0.5 - beard * 0.6, 0.42]}
                radius={0.16}
              />
            )}
            {look.glasses && <Part size={[1.2, 0.06, 0.06]} material={paint('#1B1530')} position={[0, 0.09, 0.66]} radius={0.02} />}
            {look.moustache && <Part size={[0.62, 0.14, 0.1]} material={paint(look.moustache, { rough: 0.95 })} position={[0, -0.2, 0.66]} radius={0.05} />}
            {look.headset && (
              <>
                <Part size={[1.46, 0.12, 0.2]} material={paint('#22212C', { rough: 0.4 })} position={[0, 0.7, 0]} radius={0.05} />
                {[-1, 1].map((side) => (
                  <Part key={side} size={[0.16, 0.5, 0.5]} material={paint('#22212C', { rough: 0.4 })} position={[side * 0.73, 0.05, 0]} radius={0.08} />
                ))}
                <Part size={[0.08, 0.08, 0.75]} material={paint('#22212C')} position={[-0.64, -0.3, 0.38]} rotation={[0, -0.5, 0]} radius={0.03} />
                <Part size={[0.2, 0.16, 0.16]} material={paint(look.headset, { glow: 0.4 })} position={[-0.45, -0.38, 0.68]} radius={0.06} />
              </>
            )}
          </group>
        </group>
      </group>
    </group>
  );
};

// --- Moves --------------------------------------------------------------------------------

/** Walking: legs and arms swing, in step with frame t. */
export const walk = (t: number, speed = 1): Pose => {
  const s = Math.sin(t * 0.32 * speed);
  return { legL: s * 0.6, legR: -s * 0.6, armL: [-s * 0.55, 0.08], armR: [s * 0.55, 0.08] };
};
/** Standing, breathing, the arms swaying a touch. */
export const idle = (t: number, seed = 0): Pose => {
  const s = Math.sin(t * 0.08 + seed);
  return { armL: [0.04 * s, 0.06], armR: [-0.04 * s, 0.06], head: [0.03 * s, 0] };
};
/** Talking with the hands. */
export const gesture = (t: number, seed = 0): Pose => {
  const s = Math.sin(t * 0.22 + seed);
  const c = Math.cos(t * 0.17 + seed);
  return { armL: [-0.5 - 0.35 * s, 0.25], armR: [-0.3 - 0.3 * c, 0.2], head: [0.05 * s, 0.08 * c] };
};
/** Hands on hips. */
export const hips: Pose = { armL: [0.15, 0.75], armR: [0.15, 0.75], reachL: 0.75, reachR: 0.75 };
/** Both arms up, out to the sides: a flex, or a cheer. */
export const flex: Pose = { armL: [0, 2.3], armR: [0, 2.3], reachL: 0.8, reachR: 0.8 };
/** Both hands up by the head: shock. */
export const shock: Pose = { armL: [-2.6, 0.5], armR: [-2.6, 0.5], reachL: 0.75, reachR: 0.75, head: [-0.15, 0] };
/** A phone to the ear. */
export const phoneCall: Pose = { armR: [-2.4, -0.55], reachR: 0.62 };

/** Is anyone mouthing a word at this frame? `words` are frame spans. */
export const mouthOpen = (frame: number, words: Array<{ s: number; e: number }>) =>
  words.some((w) => frame >= w.s && frame < w.e - 1) && Math.floor(frame / 3) % 2 === 0;

/** A seeded number in [0, 1), the same every render. */
export const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
