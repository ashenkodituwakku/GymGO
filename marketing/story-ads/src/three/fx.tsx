/**
 * Effects for the 3D world: glows around lights, confetti, fireworks, flames,
 * sparkles, and a crowd of hundreds that jumps when it's told to. Each is a
 * function of the frame (no clocks, no randomness), and the many-of-a-kind
 * ones are single instanced meshes, so a stadium of fans costs a few draw calls.
 */

import { useMemo } from 'react';
import * as THREE from 'three';
import { painted, roundedBox, seeded } from './kit';

type V3 = [number, number, number];

// --- Glow --------------------------------------------------------------------------------------

const glowTexture = () =>
  painted('glow', 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.65)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });

/** A soft glow that always faces the camera, added on top of what's behind it (a lamp, a flame, a star). */
export const Halo: React.FC<{ position?: V3; size?: number; color?: string; opacity?: number }> = ({ position, size = 3, color = '#FFFFFF', opacity = 1 }) =>
  opacity <= 0.001 ? null : (
    <sprite position={position} scale={[size, size, 1]} renderOrder={10}>
      <spriteMaterial map={glowTexture()} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </sprite>
  );

// --- Instanced helpers -------------------------------------------------------------------------

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

function useInstances(count: number, geometry: THREE.BufferGeometry, material: THREE.Material, shadows = false) {
  return useMemo(() => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    mesh.frustumCulled = false;
    return mesh;
  }, [count, geometry, material, shadows]);
}

const unlit = new Map<string, THREE.Material>();
/** A material that ignores light (for things that glow, or paper catching a spotlight anyway). */
function flat(key: string, make: () => THREE.Material) {
  let material = unlit.get(key);
  if (!material) {
    material = make();
    unlit.set(key, material);
  }
  return material;
}

// --- Confetti ----------------------------------------------------------------------------------

const CONFETTI = ['#FF3B5C', '#FFD23F', '#3BE8B0', '#5856D6', '#38B6FF', '#FF8A3D', '#FFFFFF', '#D9FF43'];

/**
 * Confetti falling from `from` (frames since the burst start). It bursts up
 * out of `origin` (or falls from above when `rain`), tumbling, in an area `spread` wide.
 */
export const Confetti: React.FC<{ t: number; from: number; origin?: V3; spread?: number; count?: number; rain?: boolean; height?: number }> = ({
  t,
  from,
  origin = [0, 0, 0],
  spread = 16,
  count = 260,
  rain = false,
  height = 18,
}) => {
  const material = useMemo(() => flat('confetti', () => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0.1 })), []);
  const geometry = useMemo(() => new THREE.PlaneGeometry(0.32, 0.2), []);
  const mesh = useInstances(count, geometry, material);
  const age = t - from;
  for (let i = 0; i < count; i++) {
    const r = (k: number) => seeded(i * 13.7 + k);
    let x: number, y: number, z: number;
    if (rain) {
      x = origin[0] + (r(1) - 0.5) * spread;
      z = origin[2] + (r(2) - 0.5) * spread * 0.6;
      y = origin[1] + height - ((age * (0.08 + r(3) * 0.06) + r(4) * height) % height) + Math.sin(age * 0.1 + i) * 0.2;
      x += Math.sin(age * 0.05 + i) * 0.6;
    } else {
      const s = age / 30;
      const vx = (r(1) - 0.5) * spread * 0.55;
      const vz = (r(2) - 0.5) * spread * 0.3;
      const vy = 9 + r(3) * 9;
      const drag = 1 - Math.exp(-s * 2.2);
      x = origin[0] + (vx * drag) / 2.2 + Math.sin(age * 0.12 + i) * 0.25 * s;
      z = origin[2] + (vz * drag) / 2.2;
      y = origin[1] + (vy * drag) / 2.2 - Math.max(0, s - 0.5) * (1.3 + r(5) * 0.8);
    }
    dummy.position.set(x, age < 0 ? -100 : y, z);
    dummy.rotation.set(age * (0.15 + r(6) * 0.2) + i, age * (0.1 + r(7) * 0.15), age * 0.07 + i * 0.3);
    dummy.scale.setScalar(age < 0 ? 0.0001 : 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, tint.set(CONFETTI[i % CONFETTI.length]!));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return <primitive object={mesh} />;
};

// --- Fireworks ---------------------------------------------------------------------------------

/** Bursts of glowing sparks high up: each burst [x, y, z, frame it goes off, colour]. */
export const Fireworks: React.FC<{ t: number; bursts: Array<[number, number, number, number, string]>; size?: number }> = ({ t, bursts, size = 7 }) => {
  const per = 70;
  const material = useMemo(() => flat('spark', () => new THREE.MeshBasicMaterial({ toneMapped: false })), []);
  const geometry = useMemo(() => new THREE.SphereGeometry(0.16, 6, 4), []);
  const mesh = useInstances(bursts.length * per, geometry, material);
  const halos: React.ReactNode[] = [];
  bursts.forEach(([bx, by, bz, at, color], b) => {
    const age = t - at;
    const life = age / 34;
    for (let i = 0; i < per; i++) {
      const k = b * per + i;
      const u = seeded(k * 3.1);
      const v = seeded(k * 7.3);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const dist = size * (1 - Math.exp(-life * 3.2)) * (0.85 + seeded(k) * 0.3);
      const fall = Math.max(0, life - 0.3) * 1.6;
      const visible = age >= 0 && life < 1.15;
      dummy.position.set(bx + dist * Math.sin(phi) * Math.cos(theta), by + dist * Math.cos(phi) - fall, bz + dist * Math.sin(phi) * Math.sin(theta) * 0.4);
      dummy.scale.setScalar(visible ? Math.max(0.0001, 1.4 * (1 - life * 0.8)) : 0.0001);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
      mesh.setColorAt(k, tint.set(i % 5 === 0 ? '#FFFFFF' : color));
    }
    if (age >= 0 && life < 1) halos.push(<Halo key={b} position={[bx, by, bz]} size={size * 2.6} color={color} opacity={(1 - life) * 0.8} />);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return (
    <>
      <primitive object={mesh} />
      {halos}
    </>
  );
};

// --- Flames, sparkles ----------------------------------------------------------------------------

/** A pyro column (a stage flame): on from `at` for `frames`, flickering. */
export const Flame: React.FC<{ t: number; at: number; frames?: number; position?: V3; height?: number }> = ({ t, at, frames = 24, position, height = 6 }) => {
  const age = t - at;
  if (age < 0 || age > frames + 8) return null;
  const on = Math.min(1, age / 3) * (age > frames ? 1 - (age - frames) / 8 : 1);
  const flick = 0.85 + 0.15 * Math.sin(age * 2.1) + 0.1 * Math.sin(age * 5.3);
  const h = height * on * flick;
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]} scale={[1, h, 1]}>
        <coneGeometry args={[0.9, 1, 16, 1, true]} />
        <meshBasicMaterial color="#FFB23F" transparent opacity={0.85} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, h * 0.35, 0]} scale={[0.6, h * 0.7, 0.6]}>
        <coneGeometry args={[0.9, 1, 12, 1, true]} />
        <meshBasicMaterial color="#FFF3C4" transparent opacity={0.9} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Halo position={[0, h * 0.5, 0]} size={h * 1.8} color="#FF8A2A" opacity={on * 0.9} />
      <pointLight position={[0, h * 0.4, 0]} color="#FF9A3D" intensity={120 * on} distance={22} decay={1.6} />
    </group>
  );
};

/** Twinkling four-point sparkles scattered in a box (for anything glamorous, or brand new). */
export const Sparkles: React.FC<{ t: number; count?: number; position?: V3; box?: V3; color?: string; size?: number }> = ({ t, count = 24, position, box = [10, 6, 4], color = '#FFFFFF', size = 0.9 }) => (
  <group position={position}>
    {Array.from({ length: count }, (_, i) => {
      const phase = (t * 0.09 + seeded(i * 5.1) * 6.28) % 6.28;
      const o = Math.max(0, Math.sin(phase));
      if (o < 0.05) return null;
      return (
        <Halo
          key={i}
          position={[(seeded(i * 2.3) - 0.5) * box[0], (seeded(i * 3.7) - 0.5) * box[1], (seeded(i * 4.9) - 0.5) * box[2]]}
          size={size * (0.6 + o)}
          color={color}
          opacity={o}
        />
      );
    })}
  </group>
);

// --- A crowd -----------------------------------------------------------------------------------

const SHIRTS = ['#FF3B5C', '#FFD23F', '#5856D6', '#3BE8B0', '#38B6FF', '#FFFFFF', '#FF8A3D', '#1E1B3A', '#D9FF43', '#E58FC0'];
const SKINS = ['#F7D7C4', '#F2C38B', '#E0AC69', '#C68642', '#8D5524', '#5C3A21', '#F1C27D'];

export type Seat = [number, number, number, number];

/**
 * A crowd in its seats (x, y, z, which way it faces): bodies, heads and arms,
 * as three instanced meshes. `hype` 0 is sitting still, 1 is everyone up and
 * jumping with their arms in the air; `boo` turns the arms down and heads away.
 */
export const Crowd: React.FC<{ t: number; seats: Seat[]; hype?: number; boo?: number; seed?: number }> = ({ t, seats, hype = 0.2, boo = 0, seed = 0 }) => {
  const n = seats.length;
  const material = useMemo(() => flat('crowd', () => new THREE.MeshStandardMaterial({ roughness: 0.75 })), []);
  const bodies = useInstances(n, roundedBox(0.95, 1.25, 0.6, 0.18), material);
  const heads = useInstances(n, roundedBox(0.62, 0.62, 0.58, 0.2), material);
  const arms = useInstances(n * 2, roundedBox(0.24, 0.9, 0.24, 0.1), material);
  seats.forEach(([x, y, z, rot], i) => {
    const r = (k: number) => seeded(i * 9.13 + k + seed);
    const phase = r(1) * 6.28;
    const jump = hype * Math.max(0, Math.sin(t * (0.42 + r(2) * 0.12) + phase)) * (0.5 + r(3) * 0.5);
    const sway = Math.sin(t * 0.07 + phase) * 0.06;
    const lift = y + jump * 0.9;
    const base = new THREE.Matrix4().makeRotationY(rot + sway + boo * (r(4) - 0.5) * 0.8);
    base.setPosition(x, lift, z);
    dummy.position.set(0, 0.62, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(base, dummy.matrix));
    bodies.setColorAt(i, tint.set(SHIRTS[Math.floor(r(5) * SHIRTS.length)]!));
    dummy.position.set(0, 1.58, 0);
    dummy.rotation.set(boo * 0.35, 0, 0);
    dummy.updateMatrix();
    heads.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(base, dummy.matrix));
    heads.setColorAt(i, tint.set(SKINS[Math.floor(r(6) * SKINS.length)]!));
    const up = Math.min(1, hype * (0.6 + r(7) * 0.8)) * (1 - boo);
    for (const side of [-1, 1]) {
      const wave = Math.sin(t * 0.5 + phase + side) * 0.25 * hype;
      dummy.position.set(side * 0.58, 1.15, 0);
      dummy.rotation.set(0, 0, side * (0.15 + up * 2.6 + wave));
      dummy.updateMatrix();
      const pivot = new THREE.Matrix4().multiplyMatrices(base, dummy.matrix);
      pivot.multiply(new THREE.Matrix4().makeTranslation(0, -0.4, 0));
      arms.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), pivot);
      arms.setColorAt(i * 2 + (side > 0 ? 1 : 0), tint.set(SKINS[Math.floor(r(6) * SKINS.length)]!));
    }
  });
  for (const mesh of [bodies, heads, arms]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return (
    <>
      <primitive object={bodies} />
      <primitive object={heads} />
      <primitive object={arms} />
    </>
  );
};

/** Seats on curved tiers around the origin, facing it: rows from radius r0 up, between two angles. */
export function tiers(rows: number, r0: number, step: number, rise: number, from: number, to: number, spacing = 1.25, skip = 0.12, base = 0): Seat[] {
  const seats: Seat[] = [];
  for (let row = 0; row < rows; row++) {
    const r = r0 + row * step;
    const count = Math.floor((Math.abs(to - from) * r) / spacing);
    for (let k = 0; k < count; k++) {
      if (seeded(row * 101 + k * 7) < skip) continue;
      const a = from + ((k + 0.5) / count) * (to - from);
      const x = Math.sin(a) * r;
      const z = -Math.cos(a) * r;
      seats.push([x, base + row * rise + 0.02, z, Math.atan2(-x, -z)]);
    }
  }
  return seats;
}
