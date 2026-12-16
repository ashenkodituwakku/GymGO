/**
 * The stadium of "Chest Day LIVE" (made up): a bowl of curved stands full of
 * fans around a pitch, a lit stage in the middle with the bench on it,
 * floodlight towers, LED boards, a big screen, the commentary gantry, the
 * referee's video room, a players' tunnel and the interview board.
 *
 * The stands face the origin; the camera mostly looks from +z towards -z.
 */

import * as THREE from 'three';
import { Crowd, Halo, Seat, tiers } from './fx';
import { Block, painted, Rod, seeded, Sign } from './kit';

type V3 = [number, number, number];

/** Where the stands begin, how deep a row is and how high it rises. */
export const STANDS = { r0: 26, step: 2.1, rise: 1.25, rows: 9, from: -1.95, to: 1.95 };

const pitchTexture = () => {
  const texture = painted('pitch', 512, 512, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#2F9E55' : '#37AE5F';
      g.fillRect(0, i * 64, 512, 64);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(255,255,255,${0.02 + seeded(i) * 0.03})`;
      g.fillRect(seeded(i + 1) * 512, seeded(i + 2) * 512, 2, 5);
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
};

const boardTexture = (text: string, color: string, ink: string) => {
  const texture = painted(`board|${text}|${color}|${ink}`, 2048, 128, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 2048, 128);
    g.fillStyle = ink;
    g.font = '900 84px Inter';
    g.textBaseline = 'middle';
    let x = 20;
    while (x < 2048) {
      g.fillText(text, x, 68);
      x += g.measureText(text).width + 80;
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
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

/** A curved LED board around the origin at radius r, its words scrolling by. */
export const LedRing: React.FC<{ t: number; radius: number; from: number; to: number; y?: number; height?: number; text: string; color?: string; ink?: string; speed?: number }> = ({
  t,
  radius,
  from,
  to,
  y = 0.7,
  height = 1.3,
  text,
  color = '#100C2A',
  ink = '#D9FF43',
  speed = 0.004,
}) => {
  const texture = boardTexture(text, color, ink);
  const arc = to - from;
  texture.repeat.set(-Math.max(1, Math.round((arc * radius) / 30)), 1);
  texture.offset.x = (t * speed) % 1;
  return (
    <mesh position={[0, y + height / 2, 0]}>
      <cylinderGeometry args={[radius, radius, height, 64, 1, true, Math.PI - to, arc]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
};

/** The seats of the stands, minus the tunnel's gap. */
export const standSeats = (): Seat[] =>
  tiers(STANDS.rows, STANDS.r0, STANDS.step, STANDS.rise, STANDS.from, STANDS.to, 1.3, 0.1, 0.9).filter(([x, y]) => !(Math.abs(x) < 4.2 && y < 4.5));

/** The bowl: pitch, stands with their crowd, roof, floodlights, the big screen. */
export const Stadium: React.FC<{ t: number; hype?: number; boo?: number; screen?: string; board?: string; children?: React.ReactNode; crowd?: boolean }> = ({
  t,
  hype = 0.3,
  boo = 0,
  screen = 'CHEST DAY\nLIVE',
  board = 'CHEST DAY ★ LIVE ★ INTERNATIONAL CHEST DAY ★',
  children,
  crowd = true,
}) => {
  const { r0, step, rise, rows, from, to } = STANDS;
  const arc = to - from;
  const seats = standSeats();
  const riser = once('riser', () => new THREE.MeshStandardMaterial({ color: '#2A2550', roughness: 0.8, side: THREE.DoubleSide }));
  const tread = once('tread', () => new THREE.MeshStandardMaterial({ color: '#3A3470', roughness: 0.85, side: THREE.DoubleSide }));
  const outer = r0 + rows * step;
  return (
    <group>
      {/* Pitch and the track around it. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[r0 - 1, 64]} />
        <meshStandardMaterial map={pitchTexture()} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[outer + 30, 64]} />
        <meshStandardMaterial color="#1B1838" roughness={0.95} />
      </mesh>
      {/* Stands: a tread and a riser for each row. */}
      {Array.from({ length: rows }, (_, row) => {
        const r = r0 + row * step;
        const y = 0.9 + row * rise;
        return (
          <group key={row}>
            <mesh material={tread} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
              <ringGeometry args={[r - step / 2, r + step / 2, 48, 1, Math.PI / 2 - to, arc]} />
            </mesh>
            <mesh material={riser} position={[0, y - rise / 2, 0]}>
              <cylinderGeometry args={[r - step / 2, r - step / 2, rise, 48, 1, true, Math.PI - to, arc]} />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.9 + rows * rise + 4, 0]}>
        <cylinderGeometry args={[outer, outer, 8, 64, 1, true, Math.PI - to, arc]} />
        <meshStandardMaterial color="#17142F" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* Roof rim with a line of lights under it. */}
      <mesh position={[0, 0.9 + rows * rise + 8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[outer - 9, outer + 0.2, 64, 1, Math.PI / 2 - to, arc]} />
        <meshStandardMaterial color="#110E24" roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.9 + rows * rise + 7.6, 0]}>
        <cylinderGeometry args={[outer - 8.8, outer - 8.8, 0.35, 64, 1, true, Math.PI - to, arc]} />
        <meshBasicMaterial color="#FFF4D8" toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <LedRing t={t} radius={r0 - 1.2} from={from} to={to} y={0} height={1.3} text={board} />
      <LedRing t={t} radius={r0 + 3 * step - step / 2 - 0.05} from={from} to={to} y={0.9 + 3 * rise - 0.95} height={0.8} text="★ GO BRAD ★ NO REP NO GLORY ★ CHEST DAY ★" color="#5856D6" ink="#FFFFFF" speed={-0.003} />
      {crowd && <Crowd t={t} seats={seats} hype={hype} boo={boo} />}
      {/* Floodlight towers. */}
      {[-1, 1].map((side) =>
        [0.78, 1.55].map((a) => {
          const x = side * Math.sin(a) * (outer + 6);
          const z = -Math.cos(a) * (outer + 6);
          return (
            <group key={`${side}${a}`} position={[x, 0, z]} rotation={[0, Math.atan2(-x, -z), 0]}>
              <Block size={[1, 44, 1]} color="#2B2846" position={[0, 22, 0]} metal={0.5} />
              <Block size={[9, 5, 0.8]} color="#211E3A" position={[0, 45, 0]} metal={0.4} />
              {Array.from({ length: 12 }, (_, i) => (
                <Block key={i} size={[1.5, 1.4, 0.2]} color="#FFFBEA" position={[-3.3 + (i % 4) * 2.2, 46.3 - Math.floor(i / 4) * 1.6, 0.42]} glow={3} radius={0.1} />
              ))}
              <Halo position={[0, 45, 2]} size={34} color="#FFF3D6" opacity={0.75} />
              <Halo position={[0, 45, 2]} size={12} color="#FFFFFF" opacity={0.9} />
            </group>
          );
        }),
      )}
      {/* The big screen. */}
      <group position={[0, 32, -(outer + 2)]}>
        <Block size={[25, 14.5, 1]} color="#0E0C1E" />
        <Sign text={screen} width={23.6} height={13} color="#1A1060" ink="#D9FF43" position={[0, 0, 0.52]} glow size={0.42} />
        <Block size={[1.2, 18, 1.2]} color="#2B2846" position={[-8, -15, -1]} />
        <Block size={[1.2, 18, 1.2]} color="#2B2846" position={[8, -15, -1]} />
      </group>
      {/* Stars. */}
      {Array.from({ length: 30 }, (_, i) => (
        <Halo key={i} position={[(seeded(i * 3.3) - 0.5) * 200, 55 + seeded(i * 5.1) * 40, -110 - seeded(i) * 30]} size={1.2 + seeded(i * 9) * 1.4} opacity={0.5 + 0.5 * Math.sin(t * 0.1 + i)} />
      ))}
      {children}
    </group>
  );
};

/** Night-game light: a cool sky fill, a key spot on the stage, magenta and cyan rims. */
export const ArenaLights: React.FC<{ target?: V3; rim?: number; spot?: V3; tint?: string }> = ({ target = [0, 2, 0], rim = 1, spot = [8, 30, 18], tint = '#FFF1DC' }) => (
  <>
    <hemisphereLight args={['#5C6BC0', '#1A1430', 0.75]} />
    <ArenaSpot position={spot} target={target} color={tint} />
    <directionalLight position={[-20, 30, -30]} intensity={1.1} color="#B8C6FF" />
    <pointLight position={[-14, 9, 6]} intensity={260 * rim} color="#FF3FD2" distance={40} decay={1.6} />
    <pointLight position={[14, 9, 6]} intensity={260 * rim} color="#38D9FF" distance={40} decay={1.6} />
  </>
);

const aims = new Map<string, THREE.Object3D>();
const ArenaSpot: React.FC<{ position: V3; target: V3; color: string }> = ({ position, target, color }) => {
  const key = target.join(',');
  let aim = aims.get(key);
  if (!aim) {
    aim = new THREE.Object3D();
    aim.position.set(...target);
    aims.set(key, aim);
  }
  return (
    <>
      <primitive object={aim} />
      <spotLight
        position={position}
        target={aim}
        angle={0.34}
        penumbra={0.6}
        intensity={2600}
        distance={90}
        decay={1.6}
        color={color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
      />
    </>
  );
};

/** The stage in the middle: a round glossy platform with a glowing rim (its colour cycling) and steps. */
export const Stage: React.FC<{ t: number; children?: React.ReactNode; rim?: string }> = ({ t, children, rim }) => {
  const hue = (t * 2) % 360;
  const glow = rim ?? `hsl(${hue}, 90%, 62%)`;
  return (
    <group>
      <mesh position={[0, 0.5, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[7, 7.4, 1, 64]} />
        <meshStandardMaterial color="#1A1830" roughness={0.25} metalness={0.4} />
      </mesh>
      <mesh position={[0, 1.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[6.9, 64]} />
        <meshStandardMaterial color="#26223F" roughness={0.18} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <torusGeometry args={[7.02, 0.09, 8, 96]} />
        <meshBasicMaterial color={glow} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[7.45, 0.12, 8, 96]} />
        <meshBasicMaterial color={glow} toneMapped={false} />
      </mesh>
      <group position={[0, 1, 0]}>{children}</group>
    </group>
  );
};

/** A microphone on a short stand (for a desk), or held (stand false). */
export const Mic: React.FC<{ position?: V3; rotation?: V3; stand?: boolean; flag?: string }> = ({ position, rotation, stand = true, flag = '#5856D6' }) => (
  <group position={position} rotation={rotation}>
    {stand && <Rod radius={0.05} length={1.1} color="#2A2833" position={[0, 0.55, 0]} metal={0.6} />}
    <group position={[0, stand ? 1.2 : 0, 0]}>
      <Rod radius={0.09} length={0.9} color="#1B1A22" position={[0, stand ? 0 : 0.25, 0]} metal={0.5} rough={0.4} />
      <mesh position={[0, stand ? 0.5 : 0.78, 0]}>
        <sphereGeometry args={[0.2, 16, 12]} />
        <meshStandardMaterial color="#3A3A46" metalness={0.7} roughness={0.35} />
      </mesh>
      <Block size={[0.36, 0.32, 0.36]} color={flag} position={[0, stand ? 0.18 : 0.42, 0]} radius={0.05} />
    </group>
  </group>
);

/** A screen on a desk, its picture glowing. */
export const Monitor: React.FC<{ position?: V3; rotation?: V3; screen?: string; text?: string; width?: number }> = ({ position, rotation, screen = '#38D9FF', text, width = 2 }) => (
  <group position={position} rotation={rotation}>
    <Block size={[width + 0.2, width * 0.6 + 0.2, 0.16]} color="#15141C" position={[0, width * 0.3 + 0.6, 0]} radius={0.05} />
    {text ? (
      <Sign text={text} width={width} height={width * 0.6} color="#0D1B3A" ink={screen} position={[0, width * 0.3 + 0.6, 0.09]} glow size={0.5} />
    ) : (
      <Block size={[width, width * 0.6, 0.04]} color={screen} position={[0, width * 0.3 + 0.6, 0.08]} glow={1.2} radius={0.02} />
    )}
    <Block size={[0.2, 0.6, 0.2]} color="#2A2833" position={[0, 0.3, -0.05]} />
    <Block size={[0.9, 0.08, 0.6]} color="#2A2833" position={[0, 0.04, 0]} />
  </group>
);

/** The commentary position: a desk on a gantry high on the near side, its back to the pitch. Desk top is at y 3.1 above `position`. */
export const Gantry: React.FC<{ position?: V3; children?: React.ReactNode }> = ({ position = [0, 10, 24], children }) => (
  <group position={position}>
    <Block size={[16, 0.5, 9]} color="#221E3E" position={[0, -0.25, 0]} radius={0.06} />
    <Block size={[16, 1.1, 0.25]} color="#5856D6" position={[0, 0.55, -4.4]} glow={0.25} radius={0.04} />
    <Block size={[10, 1.0, 2.2]} color="#F2F2F7" position={[0, 2.6, 2.2]} radius={0.16} rough={0.3} />
    <Block size={[10.2, 2.1, 0.3]} color="#5856D6" position={[0, 1.05, 3.25]} radius={0.08} rough={0.35} />
    <Sign text="CHEST DAY LIVE" width={6} height={1} color="#5856D6" ink="#FFFFFF" position={[0, 1.15, 3.42]} glow />
    <Monitor position={[-3.6, 3.1, 2.6]} rotation={[0, Math.PI - 0.2, 0]} width={1.6} screen="#38D9FF" />
    <Monitor position={[3.6, 3.1, 2.6]} rotation={[0, Math.PI + 0.2, 0]} width={1.6} screen="#FF3FD2" />
    {children}
  </group>
);

/** The referee's video room: a dark room, a wall of screens, a desk. */
export const VarRoom: React.FC<{ t: number; children?: React.ReactNode }> = ({ t, children }) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[40, 40]} />
      <meshStandardMaterial color="#14122A" roughness={0.4} metalness={0.2} />
    </mesh>
    <Block size={[30, 16, 0.4]} color="#0F0D22" position={[0, 8, -9]} radius={0} />
    <Block size={[0.4, 16, 20]} color="#0F0D22" position={[-12, 8, 0]} radius={0} />
    <Block size={[0.4, 16, 20]} color="#0F0D22" position={[12, 8, 0]} radius={0} />
    {Array.from({ length: 12 }, (_, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const flicker = 0.9 + 0.1 * Math.sin(t * 0.3 + i * 1.7);
      const labels = ['CAM 1', 'CAM 2', 'BOUNCE CAM', 'CAM 4', 'REPLAY', 'CHEST CAM', 'CAM 7', 'SLOW-MO', 'CAM 9', 'DEPTH', 'CAM 11', 'CROWD'];
      return (
        <group key={i}>
          <Block size={[4.8, 2.9, 0.2]} color="#1D1B30" position={[-7.8 + col * 5.2, 4.6 + row * 3.2, -8.7]} radius={0.05} />
          <Sign text={labels[i]!} width={4.5} height={2.6} color={i === 2 ? '#3A0D1E' : '#0D1B3A'} ink={i === 2 ? '#FF5A7A' : '#7FE3FF'} position={[-7.8 + col * 5.2, 4.6 + row * 3.2, -8.58]} glow size={0.24 * flicker} />
        </group>
      );
    })}
    <Block size={[14, 1.4, 3.6]} color="#25223D" position={[0, 2.6, -1.5]} radius={0.12} rough={0.35} />
    <Block size={[14.2, 0.2, 3.8]} color="#FF3B5C" position={[0, 3.35, -1.5]} radius={0.06} glow={0.4} />
    <Block size={[14, 2.6, 0.3]} color="#1B1930" position={[0, 1.3, 0.3]} radius={0.06} />
    <Sign text="VAR" width={3} height={1.2} color="#FF3B5C" ink="#FFFFFF" position={[0, 1.6, 0.47]} glow />
    <pointLight position={[0, 6, 2]} intensity={90} color="#7FA8FF" distance={20} />
    <pointLight position={[0, 5, -6]} intensity={110} color="#38D9FF" distance={16} />
    {children}
  </group>
);

/** The players' tunnel in the stands (at the back, facing the pitch), smoke in its mouth. */
export const Tunnel: React.FC<{ glow?: number }> = ({ glow = 1 }) => {
  const z = -(STANDS.r0 - STANDS.step / 2);
  return (
    <group position={[0, 0, z]}>
      <Block size={[9, 5.6, 3]} color="#1A1733" position={[0, 2.8, -1.2]} radius={0.2} />
      <Block size={[6.4, 4.6, 0.4]} color="#05040C" position={[0, 2.3, 0.35]} radius={0.3} />
      <Block size={[9.4, 1, 0.6]} color="#5856D6" position={[0, 5.8, 0.4]} glow={0.6} radius={0.1} />
      <Sign text="PLAYERS" width={4} height={0.8} color="#5856D6" ink="#FFFFFF" position={[0, 5.8, 0.72]} glow />
      <Halo position={[0, 2.3, 0.8]} size={10} color="#B9A8FF" opacity={0.55 * glow} />
      <pointLight position={[0, 3, 2]} intensity={160 * glow} color="#C7B8FF" distance={14} />
    </group>
  );
};

/** The board behind a post-match interview: the event's name over and over. */
export const InterviewBoard: React.FC<{ position?: V3 }> = ({ position }) => {
  const texture = painted('interview-board', 1024, 512, (g) => {
    g.fillStyle = '#F4F3FF';
    g.fillRect(0, 0, 1024, 512);
    g.font = '900 46px Inter';
    g.textAlign = 'center';
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 4; col++) {
        const x = 128 + col * 256 + (row % 2 ? 128 : 0);
        const y = 52 + row * 84;
        g.fillStyle = (row + col) % 2 ? '#5856D6' : '#FF3B5C';
        g.fillText((row + col) % 2 ? 'CHEST DAY' : '★ LIVE ★', x % 1152, y);
      }
  });
  return (
    <group position={position}>
      <mesh position={[0, 4, 0]} receiveShadow>
        <boxGeometry args={[14, 8, 0.3]} />
        <meshStandardMaterial map={texture} roughness={0.5} />
      </mesh>
      <Block size={[0.3, 8.4, 0.5]} color="#2A2833" position={[-7.1, 4.2, -0.1]} />
      <Block size={[0.3, 8.4, 0.5]} color="#2A2833" position={[7.1, 4.2, -0.1]} />
    </group>
  );
};
