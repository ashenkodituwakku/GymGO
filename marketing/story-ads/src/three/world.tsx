/**
 * The story ads' props and places, built from rounded boxes: a gym and its
 * kit, a street, a gym's front desk, a sauna, a smoothie bar, a room of pure
 * vibes, a tiny room, a newsroom, a kitchen, a living room, a helicopter.
 * Every gym here is made up (its name too); none is a real one.
 */

import * as THREE from 'three';
import { Block, Rod, Sign, paint, painted, seeded } from './kit';

type V3 = [number, number, number];

// --- Light -------------------------------------------------------------------------------

export type LightMode = 'day' | 'night' | 'spot' | 'vibes' | 'studio' | 'warm' | 'dusk';

/** The light for a place: daylight with soft shadows, a dark gym with one spotlight, a party, a studio. */
export const Lights: React.FC<{ mode: LightMode; target?: V3; spot?: V3; flicker?: number }> = ({ mode, target = [0, 1, 0], spot = [0, 14, 3], flicker = 1 }) => {
  const sun = (intensity: number, color: string, at: V3 = [8, 16, 10]) => (
    <directionalLight
      position={at}
      intensity={intensity}
      color={color}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-18}
      shadow-camera-right={18}
      shadow-camera-top={18}
      shadow-camera-bottom={-18}
      shadow-camera-near={1}
      shadow-camera-far={60}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
    />
  );
  if (mode === 'day') return (<><hemisphereLight args={['#E8EEFF', '#9C8F7E', 1.5]} />{sun(2.6, '#FFF4E2')}</>);
  if (mode === 'warm') return (<><hemisphereLight args={['#FFE7CF', '#8A6A55', 1.4]} />{sun(2.2, '#FFD9AE', [6, 14, 9])}</>);
  if (mode === 'studio') return (<><hemisphereLight args={['#F1F4FF', '#7D86A8', 1.7]} />{sun(2.4, '#FFFFFF', [3, 12, 14])}</>);
  if (mode === 'dusk') return (<><hemisphereLight args={['#7E77D9', '#3B2C4C', 1.0]} />{sun(1.6, '#FFB38A', [-10, 8, 8])}</>);
  if (mode === 'vibes')
    return (
      <>
        <hemisphereLight args={['#6A3BFF', '#2A0838', 0.7]} />
        <pointLight position={[-5, 7, 4]} intensity={160 * flicker} color="#FF3FD2" distance={30} />
        <pointLight position={[5, 7, 2]} intensity={160} color="#38D9FF" distance={30} />
        <pointLight position={[0, 9, -4]} intensity={120} color="#B4FF3B" distance={30} />
      </>
    );
  // Night: the room in moonlight blue, and one light on what matters.
  return (
    <>
      <hemisphereLight args={['#33407A', '#0E0D1C', mode === 'spot' ? 0.5 : 0.7]} />
      <Spot position={spot} target={target} intensity={420 * flicker} />
      {mode === 'night' && sun(0.6, '#8EA2FF', [-8, 14, 8])}
    </>
  );
};

const spotTargets = new Map<string, THREE.Object3D>();
/** A spotlight aimed at a point (its target lives in the scene, so the aim holds). */
export const Spot: React.FC<{ position: V3; target: V3; intensity?: number; angle?: number; color?: string }> = ({ position, target, intensity = 420, angle = 0.42, color = '#FFF1D6' }) => {
  const key = target.join(',');
  let aim = spotTargets.get(key);
  if (!aim) {
    aim = new THREE.Object3D();
    aim.position.set(...target);
    spotTargets.set(key, aim);
  }
  return (
    <>
      <primitive object={aim} />
      <spotLight
        position={position}
        target={aim}
        angle={angle}
        penumbra={0.55}
        intensity={intensity}
        distance={40}
        decay={1.6}
        color={color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
      />
    </>
  );
};

// --- Gym kit -----------------------------------------------------------------------------

/** A flat bench with a rack at its head (the head end is -z). `bend` folds it in the middle. */
export const Bench: React.FC<{ position?: V3; rotation?: V3; bend?: number; rack?: boolean }> = ({ position, rotation, bend = 0, rack = true }) => (
  <group position={position} rotation={rotation}>
    <group position={[0, 1.05, -1]} rotation={[-bend, 0, 0]}>
      <Block size={[1.3, 0.32, 2.05]} color="#20202A" position={[0, 0, -0.98]} radius={0.12} rough={0.5} />
    </group>
    <group position={[0, 1.05, -1]} rotation={[bend, 0, 0]}>
      <Block size={[1.3, 0.32, 2.05]} color="#20202A" position={[0, 0, 1.0]} radius={0.12} rough={0.5} />
    </group>
    <Block size={[0.5, 0.2, 4.0]} color="#9AA0B4" position={[0, 0.78, -1]} metal={0.6} rough={0.35} />
    {[-2.6, 0.6].map((z) => (
      <group key={z}>
        <Block size={[0.22, 0.9, 0.22]} color="#9AA0B4" position={[0, 0.4, z]} metal={0.6} rough={0.35} />
        <Block size={[1.4, 0.14, 0.4]} color="#9AA0B4" position={[0, 0.07, z]} metal={0.6} rough={0.35} />
      </group>
    ))}
    {rack &&
      [-1, 1].map((side) => (
        <group key={side}>
          <Block size={[0.24, 3.3, 0.24]} color="#3D3D4D" position={[side * 2.05, 1.65, -2.75]} metal={0.4} />
          <Block size={[0.4, 0.14, 0.5]} color="#FFD84A" position={[side * 2.05, 3.05, -2.55]} radius={0.04} />
          <Block size={[0.24, 0.24, 1.3]} color="#3D3D4D" position={[side * 2.05, 0.12, -2.3]} metal={0.4} />
        </group>
      ))}
  </group>
);

/** A plate's face, for the plates that file a complaint. */
const plateFace = () =>
  painted('plate-face', 256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#FFFFFF';
    for (const x of [92, 164]) {
      g.beginPath();
      g.ellipse(x, 110, 20, 24, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 12;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(66, 70);
    g.lineTo(112, 86);
    g.moveTo(190, 70);
    g.lineTo(144, 86);
    g.stroke();
    g.beginPath();
    g.arc(128, 200, 34, 1.15 * Math.PI, 1.85 * Math.PI);
    g.stroke();
  });

/** A barbell along x, loaded with a red and a blue plate a side. */
export const Barbell: React.FC<{ position?: V3; rotation?: V3; faces?: boolean; length?: number }> = ({ position, rotation, faces = false, length = 7 }) => (
  <group position={position} rotation={rotation}>
    <Rod radius={0.08} length={length} color="#C9CED8" rotation={[0, 0, Math.PI / 2]} metal={0.85} rough={0.25} />
    {[-1, 1].map((side) => (
      <group key={side}>
        <Rod radius={1.0} length={0.3} color="#D7263D" position={[side * (length / 2 - 1.05), 0, 0]} rotation={[0, 0, Math.PI / 2]} rough={0.55} />
        <Rod radius={0.8} length={0.26} color="#1E5BD8" position={[side * (length / 2 - 0.75), 0, 0]} rotation={[0, 0, Math.PI / 2]} rough={0.55} />
        <Rod radius={0.16} length={0.22} color="#2A2A33" position={[side * (length / 2 - 0.5), 0, 0]} rotation={[0, 0, Math.PI / 2]} metal={0.5} />
        {faces && (
          <mesh position={[side * (length / 2 - 0.6), 0, 0]} rotation={[0, side * (Math.PI / 2), 0]}>
            <planeGeometry args={[1.2, 1.2]} />
            <meshBasicMaterial map={plateFace()} transparent toneMapped={false} />
          </mesh>
        )}
      </group>
    ))}
  </group>
);

export const Dumbbell: React.FC<{ position?: V3; rotation?: V3; color?: string }> = ({ position, rotation, color = '#2C2C36' }) => (
  <group position={position} rotation={rotation}>
    <Rod radius={0.07} length={0.9} color="#BFC5D0" rotation={[0, 0, Math.PI / 2]} metal={0.8} rough={0.3} />
    {[-0.48, 0.48].map((x) => (
      <Block key={x} size={[0.3, 0.5, 0.5]} color={color} position={[x, 0, 0]} radius={0.06} />
    ))}
  </group>
);

export const DumbbellRack: React.FC<{ position?: V3; rotation?: V3 }> = ({ position, rotation }) => (
  <group position={position} rotation={rotation}>
    <Block size={[6, 0.2, 1.4]} color="#3D3D4D" position={[0, 1.4, 0]} />
    <Block size={[6, 0.2, 1.4]} color="#3D3D4D" position={[0, 0.6, 0]} />
    {[-2.8, 2.8].map((x) => (
      <Block key={x} size={[0.2, 1.6, 1.3]} color="#2A2A36" position={[x, 0.8, 0]} />
    ))}
    {[-2.2, -1.1, 0, 1.1, 2.2].map((x, i) => (
      <group key={x}>
        <Dumbbell position={[x, 1.78, 0]} color={['#2C2C36', '#D7263D', '#1E5BD8', '#2C2C36', '#F2B705'][i]} />
        <Dumbbell position={[x, 0.98, 0]} color="#2C2C36" />
      </group>
    ))}
  </group>
);

export const SquatRack: React.FC<{ position?: V3; rotation?: V3 }> = ({ position, rotation }) => (
  <group position={position} rotation={rotation}>
    {[
      [-1.6, -1.2],
      [1.6, -1.2],
      [-1.6, 1.2],
      [1.6, 1.2],
    ].map(([x, z], i) => (
      <Block key={i} size={[0.26, 7, 0.26]} color="#2E2E3C" position={[x!, 3.5, z!]} metal={0.4} />
    ))}
    <Block size={[3.5, 0.26, 0.26]} color="#2E2E3C" position={[0, 7, -1.2]} />
    <Block size={[3.5, 0.26, 0.26]} color="#2E2E3C" position={[0, 7, 1.2]} />
    <Barbell position={[0, 4.4, 0.9]} length={6} />
  </group>
);

export const Treadmill: React.FC<{ position?: V3; rotation?: V3 }> = ({ position, rotation }) => (
  <group position={position} rotation={rotation}>
    <Block size={[2, 0.5, 4.6]} color="#2B2B37" position={[0, 0.25, 0]} />
    <Block size={[1.6, 0.06, 4.2]} color="#15151C" position={[0, 0.52, 0]} radius={0.02} />
    {[-0.9, 0.9].map((x) => (
      <Block key={x} size={[0.16, 3, 0.16]} color="#9AA0B4" position={[x, 1.8, -2]} rotation={[0.15, 0, 0]} metal={0.5} />
    ))}
    <Block size={[2.1, 0.9, 0.6]} color="#2B2B37" position={[0, 3.3, -2.2]} rotation={[-0.4, 0, 0]} />
    <Block size={[1.2, 0.5, 0.05]} color="#5EE6FF" position={[0, 3.36, -1.93]} rotation={[-0.4, 0, 0]} glow={0.8} radius={0.02} />
  </group>
);

export const Plant: React.FC<{ position?: V3; scale?: number }> = ({ position, scale = 1 }) => (
  <group position={position} scale={scale}>
    <Block size={[1, 1, 1]} color="#E9E2D8" position={[0, 0.5, 0]} radius={0.2} />
    <Block size={[1.3, 1.6, 1.3]} color="#3FAE5A" position={[0, 1.8, 0]} radius={0.5} />
    <Block size={[0.9, 1.1, 0.9]} color="#56C46F" position={[0.25, 2.6, 0.1]} radius={0.4} />
  </group>
);

/** A mop, hanging from the hand: the stick runs down from it to the head. */
export const Mop: React.FC = () => (
  <group>
    <Rod radius={0.07} length={4.4} color="#C9A26B" position={[0, -0.6, 0]} />
    <Block size={[1.1, 0.3, 0.6]} color="#EDEDF2" position={[0, -2.85, 0]} radius={0.12} />
  </group>
);

export const Bucket: React.FC<{ position?: V3 }> = ({ position }) => (
  <group position={position}>
    <Block size={[1.3, 1.1, 1.3]} color="#FFC93C" position={[0, 0.55, 0]} radius={0.2} />
    <Block size={[1.0, 0.1, 1.0]} color="#7FB6FF" position={[0, 1.1, 0]} radius={0.05} />
  </group>
);

export const Phone3D: React.FC<{ screen?: string }> = ({ screen = '#5856D6' }) => (
  <group rotation={[Math.PI / 2, 0, 0]}>
    <Block size={[0.62, 1.2, 0.1]} color="#15141C" radius={0.06} />
    <Block size={[0.52, 1.06, 0.02]} color={screen} position={[0, 0, 0.055]} glow={0.7} radius={0.02} />
  </group>
);

export const Clipboard: React.FC = () => (
  <group rotation={[Math.PI / 2 - 0.3, 0, 0]}>
    <Block size={[0.9, 1.2, 0.08]} color="#B07A44" radius={0.04} />
    <Block size={[0.76, 0.98, 0.02]} color="#FFFFFF" position={[0, -0.05, 0.05]} radius={0.01} />
  </group>
);

export const Briefcase: React.FC = () => (
  <group>
    <Block size={[1.2, 0.9, 0.36]} color="#5A3A22" position={[0, -0.5, 0]} radius={0.08} />
    <Block size={[0.5, 0.12, 0.12]} color="#2E1E12" position={[0, 0.0, 0]} radius={0.04} />
  </group>
);

/** A wall clock; `hours` turns the hands (it can run as fast as the joke needs). */
export const Clock: React.FC<{ position?: V3; hours: number }> = ({ position, hours }) => (
  <group position={position}>
    <Rod radius={0.9} length={0.15} color="#FFFFFF" rotation={[Math.PI / 2, 0, 0]} />
    <Rod radius={0.98} length={0.12} color="#20202A" rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.03]} />
    <group rotation={[0, 0, -hours * (Math.PI / 6)]} position={[0, 0, 0.1]}>
      <Block size={[0.1, 0.5, 0.04]} color="#20202A" position={[0, 0.25, 0]} radius={0.02} />
    </group>
    <group rotation={[0, 0, -hours * 2 * Math.PI]} position={[0, 0, 0.12]}>
      <Block size={[0.07, 0.75, 0.04]} color="#D7263D" position={[0, 0.37, 0]} radius={0.02} />
    </group>
  </group>
);

/** A soft puff of steam, rising and fading. */
const puff = () =>
  painted('puff', 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
export const Steam: React.FC<{ t: number; count?: number; spread?: number; position?: V3 }> = ({ t, count = 14, spread = 8, position }) => (
  <group position={position}>
    {Array.from({ length: count }, (_, i) => {
      const life = ((t * 0.6 + seeded(i) * 100) % 100) / 100;
      const x = (seeded(i + 7) - 0.5) * spread;
      const z = (seeded(i + 13) - 0.5) * 4;
      const size = 2 + life * 4;
      return (
        <mesh key={i} position={[x + Math.sin(t * 0.03 + i) * 0.5, 1 + life * 7, z]}>
          <planeGeometry args={[size, size]} />
          <meshBasicMaterial map={puff()} transparent opacity={Math.sin(life * Math.PI) * 0.6} depthWrite={false} toneMapped={false} />
        </mesh>
      );
    })}
  </group>
);

// --- Places ------------------------------------------------------------------------------

const rubber = () => {
  const texture = painted('rubber', 256, 256, (g) => {
    g.fillStyle = '#2F303B';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#262732';
    g.lineWidth = 6;
    g.strokeRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${0.02 + seeded(i) * 0.04})`;
      g.fillRect(seeded(i + 1) * 256, seeded(i + 2) * 256, 3, 3);
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  return texture;
};
const floorMaterials = new Map<string, THREE.Material>();
const floorOf = (kind: 'rubber' | 'wood' | 'tile') => {
  let material = floorMaterials.get(kind);
  if (!material) {
    if (kind === 'rubber') material = new THREE.MeshStandardMaterial({ map: rubber(), roughness: 0.9 });
    else {
      const texture = painted(`floor-${kind}`, 256, 256, (g) => {
        g.fillStyle = kind === 'wood' ? '#C08A5B' : '#E9E6F2';
        g.fillRect(0, 0, 256, 256);
        g.strokeStyle = kind === 'wood' ? '#A87447' : '#D6D2E4';
        g.lineWidth = 4;
        for (let y = 0; y <= 256; y += kind === 'wood' ? 32 : 128) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(256, y);
          g.stroke();
        }
        if (kind === 'tile') {
          g.beginPath();
          g.moveTo(128, 0);
          g.lineTo(128, 256);
          g.stroke();
        }
      });
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(8, 8);
      material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.75 });
    }
    floorMaterials.set(kind, material);
  }
  return material;
};

/** A room: a floor, a back wall and two side walls, open to the camera at +z. */
export const Room: React.FC<{
  width?: number;
  depth?: number;
  height?: number;
  wall?: string;
  side?: string;
  floor?: 'rubber' | 'wood' | 'tile';
  stripe?: string;
  /** How far towards the camera the side walls run. */
  front?: number;
  children?: React.ReactNode;
}> = ({ width = 30, depth = 24, height = 14, wall = '#E8E4F4', side, floor = 'rubber', stripe, front = 22, children }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow material={floorOf(floor)} dispose={null}>
      <planeGeometry args={[width, depth + 20]} />
    </mesh>
    <Block size={[width, height, 0.4]} color={wall} position={[0, height / 2, -depth / 2]} radius={0} />
    <Block size={[0.4, height, depth / 2 + front]} color={side ?? wall} position={[-width / 2, height / 2, (front - depth / 2) / 2]} radius={0} />
    <Block size={[0.4, height, depth / 2 + front]} color={side ?? wall} position={[width / 2, height / 2, (front - depth / 2) / 2]} radius={0} />
    {stripe && <Block size={[width - 0.2, 0.7, 0.1]} color={stripe} position={[0, 3.2, -depth / 2 + 0.25]} radius={0} />}
    {children}
  </group>
);

/** The gym of the first story ("Pump House", made up): indigo walls, a sign, the kit around the bench. */
export const Gym: React.FC<{ dark?: boolean; children?: React.ReactNode }> = ({ dark = false, children }) => (
  <Room wall={dark ? '#24224A' : '#3A36A8'} side={dark ? '#1C1A3C' : '#2F2C8C'} stripe="#D9FF43" width={34} depth={26}>
    <Sign text="PUMP HOUSE" width={12} height={2.4} color="#16112E" ink="#D9FF43" position={[0, 9.4, -12.75]} glow={!dark} />
    <DumbbellRack position={[-9, 0, -10.6]} />
    <SquatRack position={[9.5, 0, -9.5]} />
    <Treadmill position={[-14, 0, -3]} rotation={[0, Math.PI / 2, 0]} />
    <Treadmill position={[-14, 0, 2.5]} rotation={[0, Math.PI / 2, 0]} />
    <Plant position={[14.5, 0, -11.5]} scale={1.2} />
    {children}
  </Room>
);

/** A street: road, footpath, shopfronts and flats along the back, lamps and trees. Its sky is the canvas's own background. */
export const Street: React.FC<{ night?: boolean; children?: React.ReactNode; signs?: string[] }> = ({ night = false, children, signs = ['CAFÉ', 'BOOKS', 'LAUNDRY'] }) => {
  const fronts = ['#F28F6B', '#7FC8A9', '#F7D26B', '#8DA7F2', '#E58FC0', '#9FD0F0'];
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 6]} receiveShadow>
        <planeGeometry args={[120, 40]} />
        <meshStandardMaterial color={night ? '#2A2B36' : '#4A4C58'} roughness={0.95} />
      </mesh>
      <Block size={[120, 0.4, 8]} color={night ? '#5B5A6E' : '#C9C4D6'} position={[0, 0.2, -4]} radius={0} />
      {[-30, -15, 0, 15, 30].map((x) => (
        <Block key={x} size={[4, 0.05, 0.4]} color="#F4F1E8" position={[x, 0.02, 6]} radius={0} shadow={false} />
      ))}
      {Array.from({ length: 9 }, (_, i) => {
        const x = -40 + i * 10;
        const h = 9 + seeded(i + 3) * 9;
        const color = fronts[i % fronts.length]!;
        return (
          <group key={i} position={[x, 0, -12]}>
            <Block size={[9.6, h, 8]} color={color} position={[0, h / 2, 0]} radius={0.1} />
            {Array.from({ length: Math.floor((h - 4) / 3) }, (_, row) =>
              [-2.8, 0, 2.8].map((wx) => {
                const lit = night && seeded(i * 31 + row * 7 + wx) > 0.35;
                return <Block key={`${row}-${wx}`} size={[1.6, 1.6, 0.1]} color={lit ? '#FFE3A0' : night ? '#2B2E4A' : '#CFE8FF'} position={[wx, 5 + row * 3, 4.02]} glow={lit ? 1.2 : 0} radius={0.04} />;
              }),
            )}
            <Block size={[4, 2.8, 0.12]} color={night ? '#3D3550' : '#3B3355'} position={[0, 1.6, 4.02]} radius={0.04} />
            <Sign text={signs[i % signs.length]!} width={5} height={1.1} color="#FFFFFF" ink="#3B3355" position={[0, 3.6, 4.1]} glow={night} />
          </group>
        );
      })}
      {[-22, -6, 10, 26].map((x) => (
        <group key={x} position={[x, 0.4, -1.2]}>
          <Block size={[0.6, 2.6, 0.6]} color="#7A5432" position={[0, 1.3, 0]} />
          <Block size={[3, 3, 3]} color="#3FAE5A" position={[0, 3.9, 0]} radius={1.2} />
        </group>
      ))}
      {[-14, 2, 18].map((x) => (
        <group key={x} position={[x, 0.4, -0.6]}>
          <Rod radius={0.12} length={8} color="#3A3A48" position={[0, 4, 0]} metal={0.4} />
          <Block size={[1.4, 0.4, 0.7]} color={night ? '#FFF2C2' : '#E9E6F0'} position={[0.4, 8, 0]} glow={night ? 2 : 0} />
          {night && <pointLight position={[0.4, 7.4, 0.4]} intensity={60} distance={16} color="#FFE2A6" />}
        </group>
      ))}
      {children}
    </group>
  );
};

/** A gym's front desk, with its (made-up) name on the wall. */
export const FrontDesk: React.FC<{ name: string; wall?: string; accent?: string; night?: boolean; signAt?: V3; signWidth?: number; children?: React.ReactNode }> = ({
  name,
  wall = '#F3EFFA',
  accent = '#5856D6',
  night = false,
  signAt = [0, 8.6, -10.75],
  signWidth = 11,
  children,
}) => (
  <Room wall={night ? '#2A2950' : wall} side={night ? '#24234A' : '#E6E1F2'} floor="tile" width={30} depth={22}>
    <Sign text={name} width={signWidth} height={2.2} color={accent} ink="#FFFFFF" position={signAt} glow />
    <Block size={[9, 3.2, 2.4]} color="#FFFFFF" position={[0, 1.6, -4]} radius={0.3} />
    <Block size={[9.4, 0.3, 2.8]} color={accent} position={[0, 3.3, -4]} radius={0.12} />
    <Block size={[1.6, 1.1, 0.12]} color="#1B1A24" position={[2.6, 3.95, -4.6]} rotation={[-0.2, 0, 0]} />
    <Plant position={[-7, 0, -8]} scale={1.3} />
    <Plant position={[8, 0, -8]} scale={1.1} />
    {children}
  </Room>
);

export const Sauna: React.FC<{ t: number }> = ({ t }) => (
  <Room wall="#C88A55" side="#B87A47" floor="wood" width={24} depth={20}>
    {[0, 1, 2].map((tier) => (
      <Block key={tier} size={[20, 0.5, 2.4]} color="#D9A06A" position={[0, 1.2 + tier * 1.6, -8.6 + tier * -0.0 - tier * 0.4]} radius={0.06} />
    ))}
    {[-8, -4, 0, 4, 8].map((x) => (
      <Block key={x} size={[0.3, 6, 0.3]} color="#A86D3D" position={[x, 3, -9.6]} radius={0.04} />
    ))}
    <Block size={[2.4, 2.2, 2.4]} color="#4A4A55" position={[8, 1.1, -3]} radius={0.2} />
    {[-0.5, 0.2, 0.6, -0.2].map((x, i) => (
      <Block key={i} size={[0.7, 0.5, 0.7]} color="#7B7B86" position={[8 + x, 2.4, -3 + (i - 1.5) * 0.4]} radius={0.24} />
    ))}
    <Steam t={t} count={18} spread={18} position={[0, 0, -4]} />
  </Room>
);

export const SmoothieBar: React.FC = () => (
  <Room wall="#FFE7F1" side="#FFD5E7" floor="tile" width={28} depth={22}>
    <Sign text="SMOOTHIE BAR" width={10} height={2} color="#FF5FA2" ink="#FFFFFF" position={[0, 8.6, -10.75]} glow />
    <Block size={[14, 3.2, 2.4]} color="#7FD6C2" position={[0, 1.6, -6]} radius={0.3} />
    <Block size={[14.4, 0.3, 2.8]} color="#FFFFFF" position={[0, 3.3, -6]} radius={0.12} />
    {[-5, -3, -1, 1, 3, 5].map((x, i) => (
      <group key={x} position={[x, 3.45, -5.6]}>
        <Block size={[0.8, 1.6, 0.8]} color={['#FF7A59', '#B57BFF', '#7BE07B', '#FFD34E', '#FF5FA2', '#59C3FF'][i]!} position={[0, 0.8, 0]} radius={0.3} />
        <Rod radius={0.06} length={1.2} color="#FFFFFF" position={[0.2, 1.9, 0]} rotation={[0, 0, 0.3]} />
      </group>
    ))}
    {[-4, 0, 4].map((x) => (
      <group key={x} position={[x, 0, -2.6]}>
        <Rod radius={0.12} length={2.4} color="#C9CED8" position={[0, 1.2, 0]} metal={0.6} />
        <Rod radius={0.7} length={0.3} color="#FF5FA2" position={[0, 2.5, 0]} />
      </group>
    ))}
  </Room>
);

export const DiscoBall: React.FC<{ t: number; position?: V3 }> = ({ t, position }) => (
  <group position={position} rotation={[0, t * 0.05, 0]}>
    <Rod radius={0.04} length={3} color="#C9CED8" position={[0, 2, 0]} />
    <mesh castShadow>
      <icosahedronGeometry args={[1.3, 1]} />
      <meshStandardMaterial color="#E9ECF5" metalness={1} roughness={0.15} flatShading />
    </mesh>
  </group>
);

export const VibesRoom: React.FC<{ t: number }> = ({ t }) => (
  <Room wall="#1C1236" side="#160E2C" floor="tile" width={28} depth={22}>
    {[3, 6, 9].map((y, i) => (
      <Block key={y} size={[26, 0.18, 0.18]} color={['#FF3FD2', '#38D9FF', '#B4FF3B'][i]!} position={[0, y, -10.7]} glow={3} radius={0.05} />
    ))}
    <Sign text="THE VIBE ROOM" width={9} height={1.6} color="#1C1236" ink="#FF3FD2" position={[0, 11, -10.75]} glow />
    <DiscoBall t={t} position={[0, 10, -2]} />
  </Room>
);

export const TinyRoom: React.FC<{ t: number }> = ({ t }) => {
  const swing = Math.sin(t * 0.12) * 0.22;
  return (
    <Room wall="#5A5F73" side="#4E5366" floor="tile" width={11} depth={10} height={11} front={3}>
      <group position={[0, 10.5, -1]} rotation={[0, 0, swing]}>
        <Rod radius={0.03} length={3.4} color="#1B1B22" position={[0, -1.7, 0]} />
        <mesh position={[0, -3.6, 0]} castShadow>
          <coneGeometry args={[0.9, 0.8, 24, 1, true]} />
          <meshStandardMaterial color="#2C2E3A" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, -3.9, 0]}>
          <sphereGeometry args={[0.25, 16, 16]} />
          <meshBasicMaterial color="#FFF3C8" toneMapped={false} />
        </mesh>
        <spotLight position={[0, -3.9, 0]} target-position={[0, -12, 0]} angle={0.7} penumbra={0.45} intensity={220} distance={20} color="#FFE7B0" castShadow shadow-mapSize={[1024, 1024]} />
      </group>
      <pointLight position={[0, 6.5, 0]} intensity={60} distance={16} color="#FFE7B0" />
      <Block size={[4.6, 0.25, 2.6]} color="#7A7F92" position={[0, 2.6, -1.2]} />
      {[-2, 2].map((x) => [-2.3, -0.1].map((z) => <Block key={`${x}${z}`} size={[0.18, 2.5, 0.18]} color="#3A3D4C" position={[x, 1.25, z]} />))}
    </Room>
  );
};

/** A chair, its seat's top at `seat`. */
export const Chair: React.FC<{ position?: V3; rotation?: V3; color?: string; seat?: number }> = ({ position, rotation, color = '#3A3D4C', seat = 1.4 }) => (
  <group position={position} rotation={rotation}>
    <Block size={[2.1, 0.25, 2]} color={color} position={[0, seat - 0.125, 0]} />
    <Block size={[2.1, 2.6, 0.25]} color={color} position={[0, seat + 1.3, -0.9]} />
    {[-0.85, 0.85].map((x) => [-0.85, 0.85].map((z) => <Block key={`${x}${z}`} size={[0.2, seat - 0.25, 0.2]} color="#26283A" position={[x, (seat - 0.25) / 2, z]} />))}
  </group>
);

export const NewsDesk: React.FC<{ headline: string }> = ({ headline }) => (
  <Room wall="#1C3FA8" side="#17358F" floor="tile" width={30} depth={20}>
    <Block size={[16, 7.5, 0.3]} color="#0F1C4D" position={[0, 7.4, -9.6]} radius={0.2} />
    <Sign text={headline} width={15} height={6.8} color="#12205C" ink="#FFFFFF" position={[0, 7.4, -9.4]} glow size={0.34} />
    <Block size={[11, 3.2, 3]} color="#F4F6FF" position={[0, 1.6, -1]} radius={0.3} />
    <Block size={[11.4, 0.3, 3.4]} color="#E8463C" position={[0, 3.3, -1]} radius={0.12} />
    <Sign text="NEWS 24" width={5} height={1.1} color="#E8463C" ink="#FFFFFF" position={[0, 1.9, 0.52]} glow />
  </Room>
);

export const Kitchen: React.FC = () => (
  <Room wall="#FFF1D9" side="#FBE3BF" floor="wood" width={26} depth={20}>
    <Block size={[3.2, 7.4, 2.6]} color="#F4F6FA" position={[-8, 3.7, -8.5]} radius={0.3} />
    <Block size={[0.2, 2.6, 0.2]} color="#B8BCC8" position={[-6.9, 4.6, -7.1]} />
    <Block size={[10, 3.4, 2.6]} color="#7BA7D9" position={[3, 1.7, -8.5]} radius={0.12} />
    <Block size={[10.2, 0.3, 2.8]} color="#F2EEE6" position={[3, 3.5, -8.5]} radius={0.08} />
    <Block size={[10, 2.6, 1.4]} color="#7BA7D9" position={[3, 9, -9.2]} radius={0.12} />
    <Block size={[4, 3, 0.2]} color="#BFE3FF" position={[3, 6, -9.75]} glow={0.25} />
    <Sign text="WORLD'S BEST SON" width={3.6} height={1.2} color="#FFFFFF" ink="#E8463C" position={[-3, 6.5, -9.75]} size={0.3} border="#C88A55" />
  </Room>
);

export const LivingRoom: React.FC<{ calendar: string }> = ({ calendar }) => (
  <Room wall="#E7F0E4" side="#D9E6D5" floor="wood" width={26} depth={20}>
    <Block size={[9, 1.6, 3.2]} color="#E8735A" position={[0, 1.4, -6.5]} radius={0.4} />
    <Block size={[9, 2.6, 1]} color="#E8735A" position={[0, 2.8, -7.8]} radius={0.4} />
    {[-4.2, 4.2].map((x) => (
      <Block key={x} size={[1, 2.2, 3.2]} color="#D9614A" position={[x, 1.9, -6.5]} radius={0.4} />
    ))}
    <Sign text={calendar} width={3.4} height={3.6} color="#FFFFFF" ink="#E8463C" position={[7.5, 7, -9.75]} size={0.22} border="#E8463C" />
    <Plant position={[-9, 0, -8]} scale={1.3} />
    <Block size={[7, 0.06, 5]} color="#F2D06B" position={[0, 0.03, -2]} radius={0} shadow={false} />
  </Room>
);

/** A helicopter; `rotor` is how far the blades have turned. */
export const Helicopter: React.FC<{ position?: V3; rotation?: V3; rotor: number }> = ({ position, rotation, rotor }) => (
  <group position={position} rotation={rotation}>
    <Block size={[4, 3, 6]} color="#E8463C" position={[0, 2.6, 0]} radius={1.2} />
    <Block size={[3.4, 1.8, 2.4]} color="#9FD9FF" position={[0, 3.1, 2.2]} radius={0.8} metal={0.2} rough={0.2} />
    <Block size={[1, 1, 7]} color="#E8463C" position={[0, 3, -5.5]} radius={0.4} />
    <Block size={[0.3, 2.2, 1.2]} color="#E8463C" position={[0, 3.9, -8.8]} radius={0.12} />
    {[-1.6, 1.6].map((x) => (
      <group key={x}>
        <Block size={[0.2, 1, 0.2]} color="#2A2A36" position={[x, 0.8, 1.2]} />
        <Block size={[0.2, 1, 0.2]} color="#2A2A36" position={[x, 0.8, -1.2]} />
        <Block size={[0.3, 0.3, 5.5]} color="#2A2A36" position={[x, 0.2, 0]} />
      </group>
    ))}
    <Rod radius={0.2} length={1} color="#2A2A36" position={[0, 4.6, 0]} />
    <group position={[0, 5.15, 0]} rotation={[0, rotor, 0]}>
      <Block size={[16, 0.14, 0.8]} color="#1B1B24" />
      <Block size={[0.8, 0.14, 16]} color="#1B1B24" />
    </group>
  </group>
);

/** A building's side with a first-floor window, for leaving through. */
export const WindowWall: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <group>
    <Block size={[40, 22, 1]} color="#F2B880" position={[0, 11, -6]} radius={0} />
    <Block size={[5, 4.4, 1.3]} color="#FFFFFF" position={[0, 9.2, -5.6]} radius={0.1} />
    <Block size={[4.2, 3.6, 1.4]} color="#262A3E" position={[0, 9.2, -5.55]} radius={0.05} />
    <Block size={[6, 0.4, 1.8]} color="#FFFFFF" position={[0, 6.8, -5.2]} radius={0.08} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[80, 40]} />
      <meshStandardMaterial color="#6FBF6A" roughness={1} />
    </mesh>
    {[-12, 12].map((x) => (
      <Block key={x} size={[3, 3, 3]} color="#4FA85A" position={[x, 1.5, -3]} radius={1.2} />
    ))}
    {children}
  </group>
);

export const Moon: React.FC<{ position?: V3; size?: number }> = ({ position, size = 6 }) => {
  const texture = painted('moon', 256, 256, (g) => {
    g.fillStyle = '#FFF6D8';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(200, 180, 120, 0.45)';
    [
      [70, 80, 26],
      [170, 120, 34],
      [110, 180, 20],
      [190, 200, 14],
      [60, 170, 12],
    ].forEach(([x, y, r]) => {
      g.beginPath();
      g.arc(x!, y!, r!, 0, Math.PI * 2);
      g.fill();
    });
  });
  return (
    <mesh position={position}>
      <sphereGeometry args={[size, 48, 48]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
};
