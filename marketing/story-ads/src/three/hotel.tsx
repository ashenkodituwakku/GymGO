/**
 * The places of "The Hotel Gym" (all made up, the hotel's name too): the
 * gym in the hotel's brochure, its lobby, the lift, the basement where the gym
 * really is, the pool, the beach, and a real gym down the road. And the
 * locals: a crab who is a personal trainer, and a seagull.
 */

import * as THREE from 'three';
import { Halo, Sparkles } from './fx';
import { Block, painted, Rod, seeded, Sign } from './kit';
import { Dumbbell, DumbbellRack, Plant, Room, SquatRack, Treadmill } from './world';

type V3 = [number, number, number];

export const HOTEL = 'HOTEL FANCYPANTS';

const repeat = (texture: THREE.Texture, x: number, y: number) => {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(x, y);
  return texture;
};

const materials = new Map<string, THREE.Material>();
const once = (key: string, make: () => THREE.Material) => {
  let m = materials.get(key);
  if (!m) {
    m = make();
    materials.set(key, m);
  }
  return m;
};

// --- Surfaces ------------------------------------------------------------------------------------

const marble = () =>
  once('marble', () => {
    const map = painted('marble', 512, 512, (g) => {
      g.fillStyle = '#F3EFE8';
      g.fillRect(0, 0, 512, 512);
      g.strokeStyle = 'rgba(150, 140, 130, 0.35)';
      for (let i = 0; i < 14; i++) {
        g.lineWidth = 1 + seeded(i) * 3;
        g.beginPath();
        let x = seeded(i * 3) * 512;
        let y = 0;
        g.moveTo(x, y);
        while (y < 512) {
          x += (seeded(i * 7 + y) - 0.5) * 60;
          y += 30 + seeded(i + y) * 40;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.strokeStyle = 'rgba(200, 170, 110, 0.6)';
      g.lineWidth = 3;
      g.strokeRect(0, 0, 512, 512);
    });
    return new THREE.MeshStandardMaterial({ map: repeat(map, 6, 6), roughness: 0.12, metalness: 0.05 });
  });

const concrete = () =>
  once('concrete', () => {
    const map = painted('concrete', 256, 256, (g) => {
      g.fillStyle = '#4A4750';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 500; i++) {
        g.fillStyle = `rgba(${seeded(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + seeded(i + 1) * 0.06})`;
        g.fillRect(seeded(i + 2) * 256, seeded(i + 3) * 256, 2 + seeded(i + 4) * 6, 2 + seeded(i + 5) * 6);
      }
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(30, 0);
      g.lineTo(80, 120);
      g.lineTo(60, 256);
      g.stroke();
    });
    return new THREE.MeshStandardMaterial({ map: repeat(map, 5, 5), roughness: 0.95 });
  });

const sand = () =>
  once('sand', () => {
    const map = painted('sand', 256, 256, (g) => {
      g.fillStyle = '#F4D9A0';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${seeded(i) > 0.5 ? '255,250,235' : '190,150,90'},${0.15 + seeded(i + 1) * 0.25})`;
        g.fillRect(seeded(i + 2) * 256, seeded(i + 3) * 256, 2, 2);
      }
    });
    return new THREE.MeshStandardMaterial({ map: repeat(map, 14, 14), roughness: 1 });
  });

const poolTiles = () =>
  once('pool-tiles', () => {
    const map = painted('pool-tiles', 256, 256, (g) => {
      g.fillStyle = '#F5F2EC';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#D9D2C6';
      g.lineWidth = 4;
      for (let x = 0; x <= 256; x += 64) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, 256);
        g.moveTo(0, x);
        g.lineTo(256, x);
        g.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({ map: repeat(map, 12, 12), roughness: 0.4 });
  });

/** Water: a bright blue with drifting light lines (caustics), its pattern moving with t. */
const Water: React.FC<{ t: number; size: [number, number]; position?: V3; color?: string; scale?: number }> = ({ t, size, position, color = '#39C6F0', scale = 4 }) => {
  const map = painted('caustics', 256, 256, (g) => {
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(30, 90, 160, 0.22)';
    g.lineWidth = 5;
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const y = i * 16 + Math.sin(x * 0.05 + i * 1.7) * 8 + Math.sin(x * 0.11 + i) * 4;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  });
  repeat(map, size[0] / scale, size[1] / scale);
  map.offset.set((t * 0.002) % 1, (t * 0.0035) % 1);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={position} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial map={map} color={color} roughness={0.08} metalness={0.1} />
    </mesh>
  );
};

// --- The brochure's gym -------------------------------------------------------------------------

/** The gym in the brochure: gold dumbbells, a glossy floor, a sunset through glass, everything sparkling. */
export const BrochureGym: React.FC<{ t: number }> = ({ t }) => {
  const gold = { color: '#E8C25A', metal: 1, rough: 0.22 };
  const sunset = painted('sunset', 512, 256, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, '#FF7AA8');
    sky.addColorStop(0.55, '#FFB36B');
    sky.addColorStop(0.56, '#3FA9D6');
    sky.addColorStop(1, '#1D5E9A');
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#FFF1B8';
    g.beginPath();
    g.arc(256, 140, 38, Math.PI, 0);
    g.fill();
  });
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#16122E" roughness={0.06} metalness={0.4} />
      </mesh>
      <mesh position={[0, 7, -10]}>
        <planeGeometry args={[30, 14]} />
        <meshBasicMaterial map={sunset} toneMapped={false} />
      </mesh>
      {[-12, -6, 0, 6, 12].map((x) => (
        <Block key={x} size={[0.5, 14, 0.5]} color="#F2F2F7" position={[x, 7, -9.8]} metal={0.6} rough={0.2} />
      ))}
      <Block size={[30, 0.6, 0.6]} color="#F2F2F7" position={[0, 14, -9.8]} metal={0.6} rough={0.2} />
      <Sign text="✦ FITNESS ✦" width={9} height={1.6} color="#16122E" ink="#FFD7F0" position={[0, 11.4, -9.6]} glow />
      <Halo position={[0, 11.4, -9.4]} size={14} color="#FF7AD9" opacity={0.45} />
      <group position={[-3.4, 0, -5]}>
        <Block size={[6, 0.25, 1.4]} color={gold.color} position={[0, 1.4, 0]} metal={1} rough={0.22} />
        <Block size={[6, 0.25, 1.4]} color={gold.color} position={[0, 0.6, 0]} metal={1} rough={0.22} />
        {[-2.2, -1.1, 0, 1.1, 2.2].map((x) => (
          <group key={x}>
            <Dumbbell position={[x, 1.78, 0]} color="#E8C25A" />
            <Dumbbell position={[x, 0.98, 0]} color="#E8C25A" />
          </group>
        ))}
      </group>
      <group position={[3.6, 0, -3.2]} rotation={[0, -0.5, 0]}>
        <Treadmill />
        <Halo position={[0, 3.4, -1.9]} size={3} color="#5EE6FF" opacity={0.6} />
      </group>
      <Plant position={[-7.5, 0, -7]} scale={1.4} />
      <Plant position={[7.5, 0, -7]} scale={1.4} />
      <Sparkles t={t} count={30} position={[0, 3.5, -3]} box={[10, 6, 5]} size={1.0} />
      <pointLight position={[0, 9, 4]} intensity={200} color="#FFE3F2" distance={30} />
    </group>
  );
};

// --- The lobby ------------------------------------------------------------------------------------

/** A grand lobby: marble, columns, a chandelier, the desk with its bell, keys on the wall. */
export const Lobby: React.FC<{ t: number; children?: React.ReactNode }> = ({ t, children }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} material={marble()} receiveShadow>
      <planeGeometry args={[44, 44]} />
    </mesh>
    <Block size={[40, 18, 0.4]} color="#F6EBDD" position={[0, 9, -10]} radius={0} />
    <Block size={[0.4, 18, 30]} color="#EFE1CF" position={[-16, 9, 4]} radius={0} />
    <Block size={[0.4, 18, 30]} color="#EFE1CF" position={[16, 9, 4]} radius={0} />
    <Block size={[40, 0.5, 0.5]} color="#D4A94E" position={[0, 2.2, -9.7]} metal={0.9} rough={0.25} radius={0.05} />
    <Sign text={`★★★★★\n${HOTEL}`} width={14} height={3} color="#2A1B3D" ink="#E8C25A" position={[0, 11, -9.75]} size={0.4} />
    {[-11, -5.5, 5.5, 11].map((x) => (
      <group key={x} position={[x, 0, -8.8]}>
        <Rod radius={0.75} length={17} color="#FBF6EE" position={[0, 8.5, 0]} rough={0.25} />
        <Block size={[2.1, 0.7, 2.1]} color="#D4A94E" position={[0, 0.35, 0]} metal={0.9} rough={0.25} />
        <Block size={[2.1, 0.7, 2.1]} color="#D4A94E" position={[0, 16.8, 0]} metal={0.9} rough={0.25} />
      </group>
    ))}
    {/* Keys on the wall behind the desk. */}
    {Array.from({ length: 24 }, (_, i) => (
      <Block key={i} size={[0.22, 0.5, 0.1]} color="#D4A94E" position={[-3.3 + (i % 8) * 0.95, 4.8 + Math.floor(i / 8) * 1.1, -9.72]} metal={1} rough={0.2} radius={0.04} />
    ))}
    <Block size={[8.4, 3.6, 0.2]} color="#5A2E1E" position={[0, 5.9, -9.78]} radius={0.05} />
    {/* The desk. */}
    <Block size={[11, 3.4, 2.4]} color="#4A2618" position={[0, 1.7, -3.6]} radius={0.2} rough={0.35} />
    <Block size={[11.4, 0.3, 2.8]} color="#F3EFE8" position={[0, 3.5, -3.6]} radius={0.1} rough={0.1} />
    <Block size={[11.1, 0.18, 0.1]} color="#D4A94E" position={[0, 2.9, -2.38]} metal={1} rough={0.25} radius={0.04} />
    <group position={[2.4, 3.65, -2.9]}>
      <mesh position={[0, 0.2, 0]}>
        <sphereGeometry args={[0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#E8C25A" metalness={1} roughness={0.18} />
      </mesh>
      <Block size={[0.8, 0.1, 0.8]} color="#2B1B12" radius={0.04} />
      <Rod radius={0.05} length={0.2} color="#E8C25A" position={[0, 0.58, 0]} metal={1} rough={0.2} />
    </group>
    {/* Chandelier. */}
    <group position={[0, 13.5, -1]}>
      <Rod radius={0.06} length={4} color="#D4A94E" position={[0, 2, 0]} metal={1} />
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.2, 0.12, 8, 40]} />
        <meshStandardMaterial color="#E8C25A" metalness={1} roughness={0.2} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return <Halo key={i} position={[Math.cos(a) * 2.2, 0.3, Math.sin(a) * 2.2]} size={1.6 + 0.2 * Math.sin(t * 0.2 + i)} color="#FFE7B0" />;
      })}
      <Halo position={[0, 0, 0]} size={9} color="#FFE7B0" opacity={0.5} />
      <pointLight position={[0, -0.5, 0]} intensity={220} color="#FFE2B0" distance={30} decay={1.6} />
    </group>
    <Plant position={[-13, 0, -6]} scale={1.6} />
    <Plant position={[13, 0, -6]} scale={1.6} />
    {/* A luggage trolley. */}
    <group position={[-8.5, 0, 0]} rotation={[0, 0.4, 0]}>
      <Block size={[3, 0.2, 1.6]} color="#D4A94E" position={[0, 0.5, 0]} metal={1} rough={0.25} />
      <Rod radius={0.07} length={5} color="#D4A94E" position={[-1.4, 2.8, 0]} metal={1} rough={0.25} />
      <Rod radius={0.07} length={5} color="#D4A94E" position={[1.4, 2.8, 0]} metal={1} rough={0.25} />
      <Rod radius={0.07} length={2.8} color="#D4A94E" position={[0, 5.3, 0]} rotation={[0, 0, Math.PI / 2]} metal={1} rough={0.25} />
      <Block size={[2.2, 1.4, 1.2]} color="#5856D6" position={[0, 1.3, 0]} radius={0.15} />
      <Block size={[1.8, 1.1, 1.0]} color="#FF8FC4" position={[0, 2.55, 0]} radius={0.15} />
      <Block size={[1.4, 0.9, 0.9]} color="#3BE8B0" position={[0, 3.55, 0]} radius={0.15} />
    </group>
    {children}
  </group>
);

// --- The lift ---------------------------------------------------------------------------------------

/** Inside the lift: brass walls, a handrail, a red carpet, a light panel that flickers as it goes down. Camera looks in from the doors (+z). */
export const LiftCar: React.FC<{ t: number; flicker?: number; children?: React.ReactNode }> = ({ t, flicker = 0, children }) => {
  const on = flicker > 0 && seeded(Math.floor(t / 3)) < flicker * 0.5 ? 0.25 : 1;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[9, 9]} />
        <meshStandardMaterial color="#8E1E2E" roughness={0.95} />
      </mesh>
      <Block size={[8, 9, 0.3]} color="#C9A25A" position={[0, 4.5, -3]} metal={0.85} rough={0.28} radius={0} />
      <Block size={[0.3, 9, 6]} color="#B8914C" position={[-4, 4.5, 0]} metal={0.85} rough={0.3} radius={0} />
      <Block size={[0.3, 9, 6]} color="#B8914C" position={[4, 4.5, 0]} metal={0.85} rough={0.3} radius={0} />
      <Block size={[8, 0.3, 6]} color="#2B2230" position={[0, 9, 0]} radius={0} />
      <Block size={[5, 0.12, 3]} color="#FFF4D6" position={[0, 8.82, -0.2]} glow={2 * on} radius={0.04} />
      <Rod radius={0.1} length={7.4} color="#E8C25A" position={[0, 3.2, -2.7]} rotation={[0, 0, Math.PI / 2]} metal={1} rough={0.2} />
      <group position={[3.75, 4.2, -1]}>
        <Block size={[0.12, 2.6, 1]} color="#2B2230" radius={0.04} />
        {Array.from({ length: 8 }, (_, i) => (
          <Block key={i} size={[0.1, 0.18, 0.18]} color={i === 7 ? '#FF4040' : '#FFE7B0'} position={[-0.08, 1 - i * 0.28, 0]} glow={i === 7 ? 2 : 0.6} radius={0.06} />
        ))}
      </group>
      <hemisphereLight args={['#FFE7CF', '#5A4030', 1.0 * on]} />
      <pointLight position={[0, 7.5, 2]} intensity={110 * on} color="#FFE6C4" distance={16} />
      {children}
    </group>
  );
};

/** Lift doors in the plane z = 0, opening by `open` (0 shut, 1 open), 6 wide. */
export const LiftDoors: React.FC<{ open: number; position?: V3 }> = ({ open, position }) => (
  <group position={position}>
    <Block size={[3, 8.4, 0.2]} color="#B8914C" position={[-1.5 - open * 2.9, 4.2, 0]} metal={0.85} rough={0.3} radius={0.02} />
    <Block size={[3, 8.4, 0.2]} color="#B8914C" position={[1.5 + open * 2.9, 4.2, 0]} metal={0.85} rough={0.3} radius={0.02} />
    <Block size={[1.2, 8.8, 0.4]} color="#2B2230" position={[-3.6, 4.4, 0.05]} radius={0} />
    <Block size={[1.2, 8.8, 0.4]} color="#2B2230" position={[3.6, 4.4, 0.05]} radius={0} />
    <Block size={[8.4, 1, 0.4]} color="#2B2230" position={[0, 8.9, 0.05]} radius={0} />
  </group>
);

// --- The basement ----------------------------------------------------------------------------------

const cobweb = () =>
  painted('cobweb', 256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(235, 235, 245, 0.7)';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * (Math.PI / 2);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * 256, Math.sin(a) * 256);
      g.stroke();
    }
    for (let r = 30; r < 256; r += 34) {
      g.beginPath();
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * (Math.PI / 2);
        const rr = r + Math.sin(i * 2.1) * 6;
        if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else g.quadraticCurveTo(Math.cos(a - 0.1) * (rr - 8), Math.sin(a - 0.1) * (rr - 8), Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.stroke();
    }
  });

export const Cobweb: React.FC<{ position?: V3; rotation?: V3; size?: number }> = ({ position, rotation, size = 4 }) => (
  <mesh position={position} rotation={rotation}>
    <planeGeometry args={[size, size]} />
    <meshBasicMaterial map={cobweb()} transparent depthWrite={false} side={THREE.DoubleSide} />
  </mesh>
);

/** Floor minus seven: concrete, pipes, one bulb, one pink dumbbell, a treadmill out of order since 1987. */
export const Basement: React.FC<{ t: number; light?: number; children?: React.ReactNode }> = ({ t, light = 1, children }) => {
  const flick = seeded(Math.floor(t / 2)) < 0.12 ? 0.3 : 1;
  const swing = Math.sin(t * 0.05) * 0.15;
  return (
    <group>
      <hemisphereLight args={['#3A4580', '#0E0D1C', 0.55 * light]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={concrete()} receiveShadow>
        <planeGeometry args={[30, 30]} />
      </mesh>
      <Block size={[26, 12, 0.4]} color="#2E2B36" position={[0, 6, -10]} radius={0} />
      <Block size={[0.4, 12, 22]} color="#28252F" position={[-12, 6, 0]} radius={0} />
      <Block size={[0.4, 12, 22]} color="#28252F" position={[12, 6, 0]} radius={0} />
      {[3, 6.5].map((y, i) => (
        <Rod key={y} radius={0.25 + i * 0.1} length={26} color={i ? '#6B4A3A' : '#5A5F6A'} position={[0, 9 + y * 0.3, -9.4 + i * 0.5]} rotation={[0, 0, Math.PI / 2]} metal={0.5} rough={0.6} />
      ))}
      <Sign text={'✦ FITNESS ✦\nCENTRE'} width={3.6} height={1.9} color="#FFFFFF" ink="#3A3442" position={[0.4, 4.6, -9.75]} rotation={[0, 0, -0.06]} size={0.5} />
      <Block size={[0.5, 0.18, 0.02]} color="#E8D9A8" position={[-1.2, 5.5, -9.72]} rotation={[0, 0, 0.5]} radius={0.01} />
      <Block size={[0.5, 0.18, 0.02]} color="#E8D9A8" position={[2.0, 5.4, -9.72]} rotation={[0, 0, -0.5]} radius={0.01} />
      <Cobweb position={[-11.7, 11.6, -9.7]} size={6} />
      <Cobweb position={[11.7, 11.6, -9.7]} rotation={[0, 0, -Math.PI / 2]} size={6} />
      <Cobweb position={[-11.7, 0.1, -9.7]} rotation={[0, 0, Math.PI / 2]} size={4} />
      {/* The bulb, on its wire, swinging. */}
      <group position={[0, 12, -2]} rotation={[0, 0, swing]}>
        <Rod radius={0.03} length={4} color="#111" position={[0, -2, 0]} />
        <mesh position={[0, -4.2, 0]}>
          <sphereGeometry args={[0.35, 16, 12]} />
          <meshBasicMaterial color="#FFE9B0" toneMapped={false} />
        </mesh>
        <Halo position={[0, -4.2, 0]} size={4.5} color="#FFD98A" opacity={0.9 * flick * light} />
        <pointLight position={[0, -4.4, 0]} intensity={160 * flick * light} color="#FFD98A" distance={22} decay={1.7} castShadow shadow-mapSize={[1024, 1024]} />
      </group>
      <group position={[7, 0, -6]} rotation={[0, -0.6, 0]}>
        <Treadmill />
        <Sign text={'OUT OF ORDER\nSINCE 1987'} width={2.3} height={1.2} color="#FFF6C9" ink="#C0272D" position={[0, 2.2, -1.7]} rotation={[-0.15, 0, 0.12]} size={0.3} />
        <Cobweb position={[0.9, 3.2, -2.1]} rotation={[0, 0, -0.4]} size={2.2} />
      </group>
      {children}
    </group>
  );
};

/** A small pink dumbbell, the whole of the hotel's weights. */
export const PinkDumbbell: React.FC<{ position?: V3; rotation?: V3 }> = ({ position, rotation }) => (
  <group position={position} rotation={rotation} scale={0.7}>
    <Dumbbell color="#FF8FC4" />
  </group>
);

// --- Pool and beach -------------------------------------------------------------------------------

export const Palm: React.FC<{ position?: V3; height?: number; sway?: number }> = ({ position, height = 9, sway = 0 }) => (
  <group position={position}>
    {Array.from({ length: 6 }, (_, i) => (
      <Block key={i} size={[0.8 - i * 0.05, height / 6 + 0.1, 0.8 - i * 0.05]} color={i % 2 ? '#9A6A3E' : '#A8784A'} position={[Math.sin(i * 0.25) * 0.3 * i * 0.3, (i + 0.5) * (height / 6), 0]} radius={0.12} />
    ))}
    <group position={[0.5, height, 0]} rotation={[0, 0, sway * 0.1]}>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, a, 0]}>
            <Block size={[0.9, 0.12, 3.6]} color={i % 2 ? '#3FAE5A' : '#56C46F'} position={[0, -0.4, 1.7]} rotation={[0.45, 0, 0]} radius={0.05} />
          </group>
        );
      })}
      <mesh position={[0, -0.3, 0.3]}>
        <sphereGeometry args={[0.35, 12, 8]} />
        <meshStandardMaterial color="#6B4A2A" roughness={0.8} />
      </mesh>
    </group>
  </group>
);

/** A sun lounger: white slats, legs, the back raised. Its seat top is at about y 1.1. */
export const Lounger: React.FC<{ position?: V3; rotation?: V3; color?: string; back?: number }> = ({ position, rotation, color = '#FFFFFF', back = 0.9 }) => (
  <group position={position} rotation={rotation}>
    {Array.from({ length: 8 }, (_, i) => (
      <Block key={i} size={[1.8, 0.14, 0.42]} color={color} position={[0, 1.0, -1.4 + i * 0.5]} radius={0.05} rough={0.4} />
    ))}
    <group position={[0, 1.05, -1.65]} rotation={[back, 0, 0]}>
      {Array.from({ length: 4 }, (_, i) => (
        <Block key={i} size={[1.8, 0.14, 0.42]} color={color} position={[0, 0, -0.3 - i * 0.5]} radius={0.05} rough={0.4} />
      ))}
    </group>
    {[-1.6, 2].map((z) => [-0.8, 0.8].map((x) => <Block key={`${x}${z}`} size={[0.15, 1, 0.15]} color="#C9C9D2" position={[x, 0.5, z]} metal={0.5} />))}
  </group>
);

export const Umbrella: React.FC<{ position?: V3; colors?: [string, string] }> = ({ position, colors = ['#FF5A7A', '#FFFFFF'] }) => (
  <group position={position}>
    <Rod radius={0.08} length={6} color="#EDEDF2" position={[0, 3, 0]} />
    {Array.from({ length: 8 }, (_, i) => (
      <mesh key={i} position={[0, 5.9, 0]} rotation={[0, (i / 8) * Math.PI * 2, 0]} castShadow>
        <coneGeometry args={[3.2, 1.2, 2, 1, true, 0, (Math.PI * 2) / 8]} />
        <meshStandardMaterial color={colors[i % 2]} side={THREE.DoubleSide} roughness={0.6} />
      </mesh>
    ))}
  </group>
);

/** The hotel's pool deck: tiles, a pool, loungers, umbrellas, palms, a lifeguard's chair, the sea beyond. */
export const PoolDeck: React.FC<{ t: number; children?: React.ReactNode }> = ({ t, children }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} material={poolTiles()} receiveShadow>
      <planeGeometry args={[60, 50]} />
    </mesh>
    <Block size={[18.6, 0.3, 9.6]} color="#FFFFFF" position={[-2, 0.05, -6]} radius={0.1} />
    <Water t={t} size={[18, 9]} position={[-2, 0.22, -6]} />
    <Water t={t * 0.6} size={[200, 60]} position={[0, -0.6, -48]} color="#2B8FD9" scale={10} />
    <Lounger position={[8, 0, 2]} rotation={[0, -0.3, 0]} />
    <Lounger position={[11.5, 0, 0]} rotation={[0, -0.3, 0]} color="#BDEBFF" />
    <Umbrella position={[10, 0, -2.5]} />
    <Palm position={[-13, 0, -14]} height={11} sway={Math.sin(t * 0.04)} />
    <Palm position={[14, 0, -14]} height={9} sway={Math.sin(t * 0.04 + 1)} />
    <Palm position={[18, 0, -6]} height={12} sway={Math.sin(t * 0.04 + 2)} />
    {children}
  </group>
);

/** A lifeguard's tall chair; whoever sits in it sits at y 5. */
export const LifeguardChair: React.FC<{ position?: V3; rotation?: V3; children?: React.ReactNode }> = ({ position, rotation, children }) => (
  <group position={position} rotation={rotation}>
    {[-1, 1].map((x) => [-0.8, 0.8].map((z) => <Block key={`${x}${z}`} size={[0.25, 5, 0.25]} color="#FFFFFF" position={[x, 2.5, z]} rotation={[z * -0.06, 0, x * 0.06]} />))}
    <Block size={[2.6, 0.3, 2]} color="#FF3B30" position={[0, 5.0, 0]} radius={0.1} />
    <Block size={[2.6, 2, 0.25]} color="#FF3B30" position={[0, 6.1, -0.9]} radius={0.1} />
    <Sign text="LIFEGUARD" width={2.4} height={0.5} color="#FF3B30" ink="#FFFFFF" position={[0, 2.2, 0.85]} />
    <group position={[0, 5.15, 0]}>{children}</group>
  </group>
);

/** The beach: sand, the sea with its foam coming in and out, palms. */
export const Beach: React.FC<{ t: number; children?: React.ReactNode }> = ({ t, children }) => {
  const wash = Math.sin(t * 0.04);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={sand()} receiveShadow position={[0, 0, 10]}>
        <planeGeometry args={[120, 60]} />
      </mesh>
      <Water t={t} size={[200, 80]} position={[0, 0.02, -50 + wash * 0.6]} color="#2FA6E0" scale={8} />
      {[0, 1, 2].map((i) => {
        const z = -10 - i * 5 + ((t * 0.05 + i * 1.7) % 5);
        return <Block key={i} size={[120, 0.06, 0.6 + i * 0.2]} color="#FFFFFF" position={[0, 0.06, z + wash * 0.8]} radius={0.02} rough={0.5} />;
      })}
      <Palm position={[-14, 0, -4]} height={12} sway={Math.sin(t * 0.05)} />
      <Palm position={[16, 0, -2]} height={10} sway={Math.sin(t * 0.05 + 1)} />
      <Umbrella position={[11, 0, 3]} colors={['#38B6FF', '#FFFFFF']} />
      <Block size={[2.4, 0.06, 4.4]} color="#FFD23F" position={[8, 0.05, 5]} rotation={[0, 0.3, 0]} radius={0.02} />
      {children}
    </group>
  );
};

// --- A crab and a seagull --------------------------------------------------------------------------

const crabFace = (open: boolean) =>
  painted(`crab-face|${open}`, 256, 128, (g) => {
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#5A1E2E';
    g.strokeStyle = '#1B1530';
    g.lineWidth = 8;
    g.beginPath();
    if (open) g.ellipse(128, 60, 46, 34, 0, 0, Math.PI * 2);
    else g.arc(128, 30, 50, 0.2 * Math.PI, 0.8 * Math.PI);
    if (open) g.fill();
    g.stroke();
    if (open) {
      g.fillStyle = '#FFFFFF';
      g.fillRect(96, 32, 64, 10);
    }
  });

/**
 * A crab who is a personal trainer: a sweatband, a whistle, claws that snap.
 * Faces +z; `step` walks it sideways (the legs scuttle), `snap` opens the claws.
 */
export const Crab: React.FC<{ t: number; position?: V3; rotation?: V3; scale?: number; open?: boolean; snap?: number; step?: number; squat?: number }> = ({
  t,
  position,
  rotation,
  scale = 1,
  open = false,
  snap = 0,
  step = 0,
  squat = 0,
}) => {
  const red = '#FF5A3C';
  const bob = Math.abs(Math.sin(t * 0.5 * (step ? 1.6 : 0.4))) * 0.12 - squat * 0.6;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <group position={[0, 1.6 + bob, 0]}>
        <Block size={[3.2, 1.4, 2.2]} color={red} radius={0.6} rough={0.35} />
        <Block size={[3.0, 0.3, 2.0]} color="#FF8A6B" position={[0, -0.55, 0]} radius={0.15} />
        <mesh position={[0, 0.05, 1.11]}>
          <planeGeometry args={[1.4, 0.7]} />
          <meshStandardMaterial map={crabFace(open)} transparent polygonOffset polygonOffsetFactor={-2} />
        </mesh>
        {/* Eyes on stalks, in a sweatband. */}
        {[-0.6, 0.6].map((x) => (
          <group key={x} position={[x, 0.7, 0.4]} rotation={[0, 0, x * -0.2 + Math.sin(t * 0.2 + x) * 0.08]}>
            <Rod radius={0.1} length={0.9} color={red} position={[0, 0.45, 0]} />
            <mesh position={[0, 1.0, 0]}>
              <sphereGeometry args={[0.32, 16, 12]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
            </mesh>
            <mesh position={[0, 1.02, 0.25]}>
              <sphereGeometry args={[0.13, 12, 8]} />
              <meshStandardMaterial color="#1B1530" roughness={0.2} />
            </mesh>
          </group>
        ))}
        <Block size={[2.0, 0.22, 0.3]} color="#FF8FC4" position={[0, 0.95, 0.4]} radius={0.08} />
        {/* Whistle on a cord. */}
        <Block size={[0.06, 0.6, 0.06]} color="#FFFFFF" position={[0.7, 0.1, 1.15]} radius={0.02} />
        <Block size={[0.32, 0.2, 0.2]} color="#C9CED8" position={[0.7, -0.25, 1.2]} metal={0.8} rough={0.25} radius={0.06} />
        {/* Claws. */}
        {[-1, 1].map((side) => {
          const lift = Math.sin(t * 0.3 + side) * 0.15 + (open ? 0.25 : 0);
          return (
            <group key={side} position={[side * 1.7, 0.2, 0.6]} rotation={[-0.4 - lift, side * 0.3, side * -0.5]}>
              <Block size={[0.45, 1.2, 0.45]} color={red} position={[0, 0.5, 0]} radius={0.18} />
              <group position={[0, 1.2, 0]}>
                <Block size={[0.9, 0.9, 0.7]} color={red} radius={0.3} />
                <Block size={[0.28, 0.8, 0.5]} color="#E8432A" position={[-0.2, 0.75, 0]} rotation={[0, 0, 0.25 + snap * 0.45]} radius={0.12} />
                <Block size={[0.28, 0.8, 0.5]} color="#E8432A" position={[0.2, 0.75, 0]} rotation={[0, 0, -0.25 - snap * 0.45]} radius={0.12} />
              </group>
            </group>
          );
        })}
      </group>
      {/* Legs, three a side, scuttling. */}
      {[-1, 1].map((side) =>
        [-0.6, 0, 0.6].map((z, i) => {
          const kick = step ? Math.sin(t * 0.9 + i * 2 + (side > 0 ? 1 : 0)) * 0.35 : 0;
          return (
            <group key={`${side}${z}`} position={[side * 1.4, 1.3 + bob, z]} rotation={[0, 0, side * (0.9 + kick - squat * 0.4)]}>
              <Block size={[0.22, 1.6, 0.22]} color="#E8432A" position={[0, -0.75, 0]} radius={0.08} />
            </group>
          );
        }),
      )}
    </group>
  );
};

/** A seagull, flapping (or not, gliding), facing +x. Something can hang from its beak. */
export const Seagull: React.FC<{ t: number; position?: V3; rotation?: V3; flap?: number; scale?: number; carry?: React.ReactNode }> = ({ t, position, rotation, flap = 1, scale = 1, carry }) => {
  const wing = Math.sin(t * 0.8) * 0.7 * flap;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <Block size={[1.8, 0.8, 0.8]} color="#FFFFFF" radius={0.38} rough={0.5} />
      <Block size={[0.7, 0.6, 0.6]} color="#FFFFFF" position={[0.95, 0.35, 0]} radius={0.28} rough={0.5} />
      <Block size={[0.5, 0.14, 0.16]} color="#FFC21A" position={[1.45, 0.3, 0]} radius={0.05} />
      {[-1, 1].map((side) => (
        <mesh key={side} position={[1.15, 0.5, side * 0.24]}>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      ))}
      <Block size={[0.6, 0.12, 0.5]} color="#9AA0B4" position={[-1.05, 0.1, 0]} radius={0.05} />
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0.25, side * 0.35]} rotation={[side * wing, 0, 0]}>
          <Block size={[0.9, 0.1, 1.8]} color="#C9CED8" position={[0, 0, side * 0.9]} radius={0.05} />
          <Block size={[0.6, 0.1, 0.5]} color="#2A2833" position={[-0.1, 0, side * 1.75]} radius={0.04} />
        </group>
      ))}
      {carry && <group position={[1.6, 0.1, 0]}>{carry}</group>}
    </group>
  );
};

/** A protein bar in its wrapper. */
export const ProteinBar: React.FC<{ position?: V3; rotation?: V3 }> = ({ position, rotation }) => (
  <group position={position} rotation={rotation}>
    <Block size={[0.9, 0.2, 0.35]} color="#5856D6" radius={0.06} />
    <Block size={[0.4, 0.21, 0.36]} color="#D9FF43" radius={0.05} />
  </group>
);

// --- The real gym --------------------------------------------------------------------------------

/** A proper gym (made up: "Gains & Co."): bright, racks, dumbbells, treadmills. */
export const RealGym: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <Room wall="#F4F1FF" side="#E6E1FA" stripe="#5856D6" width={34} depth={26} floor="rubber">
    <Sign text="GAINS & CO." width={10} height={2.2} color="#5856D6" ink="#FFFFFF" position={[0, 9.4, -12.75]} glow />
    <DumbbellRack position={[-9, 0, -10.6]} />
    <SquatRack position={[9.5, 0, -9.5]} />
    <Treadmill position={[-14, 0, -3]} rotation={[0, Math.PI / 2, 0]} />
    <Plant position={[14.5, 0, -11.5]} scale={1.2} />
    {[-10, 0, 10].map((x) => (
      <Block key={x} size={[5, 0.12, 2.2]} color="#FFFFFF" position={[x, 13.9, -4]} glow={1.5} radius={0.04} />
    ))}
    {children}
  </Room>
);
