/**
 * What both stories share: the cast's looks, and "you" on a bench, from
 * pressing to racking to sitting up.
 */

import { Barbell, Bench } from '../three/world';
import { Character, Expr, Look, Pose } from '../three/kit';
import { mix, V3 } from '../Story';

export const YOU: Look = { skin: '#F2C38B', shirt: '#5856D6', pants: '#23232E', shoes: '#F4F4F8', hair: 'headband', hairColor: '#3B2618', hatColor: '#FF3B5C', shortSleeves: true };

/** The bench's pivot, at the hips: lying, the body hinges up from here. */
const PIVOT: V3 = [0, 1.71, 0.6];
const SHOULDER_Z = -1.25;
/** How far back (towards the rack) the arms tilt to put the bar on its hooks. */
const RACK_TILT = 0.72;
export const RACKED: V3 = [0, 3.2, -2.55];

export type BenchState = {
  /** 0 lying, 1 sitting up. */
  sit?: number;
  /** Arm length while pressing: 0.55 is the bar at the chest, 1 locked out. */
  reach?: number;
  /** 0 pressing, 1 the bar on its hooks. */
  rack?: number;
  /** The bar stays on the hooks (after racking). */
  barRacked?: boolean;
  expr?: Expr;
  open?: boolean;
  look?: Look;
  bend?: number;
  faces?: boolean;
  /** Arms while sitting. */
  arms?: Pose;
  position?: V3;
  rotation?: V3;
  /** Just the bench and the bar (whoever it was has got up). */
  nobody?: boolean;
};

/** Pressing reps: the bar's height (as reach) at frame t, `speed` reps a second-ish. */
export const pressing = (t: number, speed = 1) => 0.55 + 0.45 * (0.5 + 0.5 * Math.cos(t * 0.16 * speed));

export const BenchRig: React.FC<BenchState> = ({ sit = 0, reach = 1, rack = 0, barRacked = false, expr = 'determined', open = false, look = YOU, bend = 0, faces = false, arms, position, rotation, nobody = false }) => {
  const sink = -0.55 * bend;
  const tilt = RACK_TILT * rack;
  const r = mix(reach, 1, rack);
  const hand: V3 = [0, PIVOT[1] + sink + 1.95 * r * Math.cos(tilt), SHOULDER_Z - 1.95 * r * Math.sin(tilt)];
  const onHooks = barRacked || sit > 0;
  const lying: Pose = { armL: [-Math.PI / 2 - tilt, 0.15], armR: [-Math.PI / 2 - tilt, 0.15], reachL: r, reachR: r };
  const sitting: Pose = arms ?? { armL: [-0.5, 0.25], armR: [-0.5, 0.25], reachL: 0.8, reachR: 0.8 };
  const pose: Pose =
    sit <= 0
      ? lying
      : {
          armL: [mix(lying.armL![0], sitting.armL?.[0] ?? 0, sit), mix(0.15, sitting.armL?.[1] ?? 0, sit)],
          armR: [mix(lying.armR![0], sitting.armR?.[0] ?? 0, sit), mix(0.15, sitting.armR?.[1] ?? 0, sit)],
          reachL: mix(r, sitting.reachL ?? 1, sit),
          reachR: mix(r, sitting.reachR ?? 1, sit),
          head: sitting.head,
        };
  return (
    <group position={position} rotation={rotation}>
      <Bench bend={bend} />
      {!nobody && <group position={[PIVOT[0], PIVOT[1] + sink, PIVOT[2]]} rotation={[(-Math.PI / 2) * (1 - sit), 0, 0]}>
        <Character look={look} expr={expr} open={open} position={[0, -2, 0]} pose={{ ...pose, legL: mix(0.97, -0.8, sit), legR: mix(0.97, -0.8, sit), splay: 0.26 }} />
      </group>}
      <Barbell position={onHooks ? RACKED : hand} faces={faces} />
    </group>
  );
};

/** A colour part of the way from a to b (hex), in steps so materials are shared. */
export function blend(a: string, b: string, t: number, steps = 12): string {
  const q = Math.round(Math.min(1, Math.max(0, t)) * steps) / steps;
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i]! - v) * q).toString(16).padStart(2, '0')).join('');
}

/** Facing: the y rotation that turns +z towards (dx, dz). */
export const facing = (dx: number, dz: number) => Math.atan2(dx, dz);
