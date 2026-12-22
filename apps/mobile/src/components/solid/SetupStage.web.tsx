/**
 * The welcome's stage in 3D (web): one canvas for the whole of it. GymGO's
 * coin spins away and comes back as the globe, the globe as a bar, the bar
 * as your week in towers, and that as a coin to strike your promise into.
 * Within each, an answer moves it: the globe turns to your country, plates
 * slide on, the bar does your goal's reps, towers rise.
 *
 * It draws only while something moves, except the coin it opens on, which
 * turns slowly until you begin. With Reduce Motion each is there, finished.
 * A browser that can't do it gets the flat ones (SetupFlat).
 */

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCalm } from '@/components/motion';
import { useThemeVersion } from '@/components/Redrawn';
import { Txt } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { activeCities } from '@/lib/places';
import { barCorners, barMesh, LARGEST, loadPlates, plateMesh } from '@/lib/solid/barbell';
import { citiesMesh, earthMesh, sunAt } from '@/lib/solid/globe';
import type { Vec3 } from '@/lib/solid/matrix';
import { BLANK, FACE, medalCorners, medalMesh, METAL_COLOURS } from '@/lib/solid/medal';
import { dayX, dumbbellMesh, matMesh, repAt, sparksMesh, towerFor, weekDayAt, weekMesh, type SetupScene } from '@/lib/solid/setup';
import { skylineColours } from '@/lib/solid/skylineColours';
import { color, currentTheme, face } from '@/lib/theme';
import { facing, globeColours } from './globeLook';
import type { StageProps } from './SetupStage';
import { SetupFlat } from './SetupFlat';
import type { Camera, Look, Part, Sign, SolidView } from './view';

const RAD = Math.PI / 180;
/** Leaving: away and spinning. Arriving: back, slowing to a stop. In seconds. */
const OUT = 0.24;
const IN = 0.62;
/** How far away it goes to change, in lengths of where it stands. */
const FAR = 6;
const TURNS = 2.8;
/** How high a rep lifts the bar, in metres. */
const LIFT = 0.24;
const OFF_BAR = 1.5;

const corners = (x: number, y: readonly [number, number], z: number): Vec3[] => [-x, x].flatMap((a) => y.flatMap((b) => [-z, z].map((c): Vec3 => [a, b, c])));

function setting(scene: SetupScene): { camera: Camera; scene: { middle: Vec3; reach: number; ground: number } } {
  if (scene.kind === 'coin') return { camera: { target: [0, -0.04, 0], fit: medalCorners(), yaw: Math.PI / 2 - 0.42, pitch: 0.13, fov: 0.5, pitchMin: -0.5, pitchMax: 0.7 }, scene: { middle: [0, 0, 0], reach: 1.9, ground: -1.1 } };
  if (scene.kind === 'globe') {
    const over = facing(scene.country);
    return { camera: { target: [0, 0, 0], fit: [...corners(1.1, [0, 0], 0), [0, 1.1, 0], [0, -1.1, 0], [0, 0, 1.1], [0, 0, -1.1]], yaw: over.lng * RAD, pitch: over.lat * RAD * 0.72, fov: 0.45, pitchMin: -1.25, pitchMax: 1.25 }, scene: { middle: [0, 0, 0], reach: 1.6, ground: -9 } };
  }
  if (scene.kind === 'kit') return { camera: { target: [0, 0, 0], fit: corners(0.33, [-0.07, 0.08], 0.2), yaw: 0.5, pitch: 0.46, fov: 0.45, pitchMin: 0.1, pitchMax: 1.3 }, scene: { middle: [0, 0, 0], reach: 0.65, ground: -0.069 } };
  if (scene.kind === 'week') return { camera: { target: [0, 0.95, 0], fit: corners(4.15, [0, 2.9], 0.75), yaw: 0.36, pitch: 0.4, fov: 0.45, pitchMin: 0.12, pitchMax: 1.3 }, scene: { middle: [0, 0.6, 0], reach: 5.6, ground: 0 } };
  return { camera: { target: [0.42, 0.06, 0], fit: [...barCorners(), [0.7, LARGEST + LIFT, 0], [-0.7, LARGEST + LIFT, 0]], yaw: 0.92, pitch: 0.22, fov: 0.42, pitchMin: -0.05, pitchMax: 1.1 }, scene: { middle: [0, 0, 0], reach: 1.4, ground: -LARGEST - 0.004 } };
}

function lookFor(kind: SetupScene['kind']): Look {
  const dark = currentTheme().scheme === 'dark';
  if (kind === 'globe') return { sky: dark ? [0.17, 0.18, 0.26] : [0.42, 0.43, 0.5], bounce: dark ? [0.13, 0.13, 0.2] : [0.38, 0.38, 0.46], key: dark ? 1.1 : 0.72, shadow: 0, towards: sunAt(new Date()).towards };
  const base: Look = dark ? { sky: [0.5, 0.53, 0.6], bounce: [0.22, 0.22, 0.25], shadow: 0.5, key: 0.85 } : { sky: [0.66, 0.68, 0.72], bounce: [0.42, 0.41, 0.42], shadow: kind === 'week' ? 0.2 : 0.26, key: kind === 'week' ? 0.66 : 0.85 };
  return kind === 'coin' ? { ...base, shine: 0.46 } : base;
}

interface OnBar {
  id: number;
  weight: number;
  mesh: Float32Array;
  x: number;
  to: number;
  wait: number;
}

export function SetupStage({ scene, height, unit, onDay, ref }: StageProps) {
  const theme = useThemeVersion();
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const [rep, setRep] = useState<{ now: number; of: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const flash = useRef<HTMLDivElement | null>(null);
  const view = useRef<SolidView | null>(null);
  const latest = useRef({ scene, unit, onDay, calm });
  latest.current = { scene, unit, onDay, calm };
  const run = useRef<() => void>(() => undefined);
  const charge = useRef(0);
  useImperativeHandle(
    ref,
    () => ({
      charge: (share) => {
        charge.current = share;
        run.current();
      },
    }),
    [],
  );

  useEffect(() => {
    let gone = false;
    import('./view').then(
      ({ SolidView }) => {
        if (gone || !canvas.current) return;
        try {
          const node = canvas.current;
          const first = latest.current.scene;
          const set = setting(first);
          const made = new SolidView(node, set.camera, set.scene, () => latest.current.calm);
          node.addEventListener('webglcontextlost', () => !gone && setState('flat'));
          view.current = made;

          // What's on it now, and how far through each change it is.
          let shown = first;
          let phase: 'in' | 'out' | 'still' = 'in';
          let t = 0;
          const cache = new Map<string, Float32Array>();
          const kept = (key: string, make: () => Float32Array) => {
            const was = cache.get(key);
            if (was) return was;
            const mesh = make();
            cache.set(key, mesh);
            return mesh;
          };
          let plates: OnBar[] = [];
          let ids = 0;
          let lift = 0;
          let reps = 0;
          let repsFor = '';
          let said = 0;
          let heights = [0, 0, 0, 0, 0, 0, 0];
          let week: Float32Array | null = null;
          let strike = -1;
          let struck = false;
          let signsFor = '';

          const parts = (): Part[] => {
            const zero: Vec3 = [0, 0, 0];
            if (shown.kind === 'coin') {
              const gold = shown.promise ? struck : true;
              const mesh = kept(`coin:${shown.promise ? (gold ? 'gold' : 'blank') : 'silver'}`, () => (shown.kind === 'coin' && shown.promise ? medalMesh(gold ? METAL_COLOURS.gold : BLANK, gold) : medalMesh(METAL_COLOURS.silver, true, true)));
              return [{ key: 'coin', mesh, offset: zero }, ...(strike > 0.1 && strike < 1.2 ? [{ key: 'sparks', mesh: sparksMesh((strike - 0.1) / 1.1, '#FFC94A'), offset: zero }] : [])];
            }
            if (shown.kind === 'globe') {
              const { country } = shown;
              const colours = globeColours();
              return [
                { key: 'earth', mesh: kept(`earth:${colours.sea}${colours.land}`, () => earthMesh(colours)), offset: zero },
                // Your country's cities in one colour, the rest in another.
                { key: 'cities', mesh: kept(`cities:${country}:${colours.city}`, () => citiesMesh(activeCities().map(({ id, name, centre, country: at }) => ({ id, name, centre, gyms: at === country ? 1 : 0.35, visited: at === country })), { city: colours.city, visited: colours.picked }, null, colours.picked)), offset: zero },
              ];
            }
            if (shown.kind === 'kit') {
              const bell = kept('dumbbell', dumbbellMesh);
              return shown.dumbbells
                ? [{ key: 'a', mesh: bell, offset: [0, 0, 0.1] }, { key: 'b', mesh: bell, offset: [0.03, 0, -0.1] }]
                : [{ key: 'mat', mesh: kept('mat', matMesh), offset: [0, 0.003, 0] }];
            }
            if (shown.kind === 'week') return [{ key: 'week', mesh: (week ??= weekMesh(heights, skylineColours())), offset: zero }];
            const y = lift * LIFT;
            return [
              { key: 'bar', mesh: kept('bar', barMesh), offset: [0, y, 0] },
              ...plates.flatMap((plate): Part[] => {
                if (plate.x >= OFF_BAR - 0.01) return [];
                const size = Math.min(1, (OFF_BAR - plate.x) / 0.35);
                return [{ key: `${plate.id}`, mesh: plate.mesh, offset: [plate.x, y, 0], size }, { key: `${plate.id}b`, mesh: plate.mesh, offset: [-plate.x, y, 0], size }];
              }),
            ];
          };

          const signs = () => {
            const key = shown.kind === 'coin' ? `coin${shown.promise?.days}${struck}` : shown.kind;
            if (key === signsFor) return;
            signsFor = key;
            const list: Sign[] = [];
            if (shown.kind === 'coin') {
              const tone = shown.promise ? (struck ? METAL_COLOURS.gold : BLANK) : METAL_COLOURS.silver;
              const word = (text: string, up: number, tall: number, side: 1 | -1) =>
                ([[tone.light, -0.008], [tone.deep, 0]] as const).forEach(([colour, drop]) =>
                  list.push({ text, middle: [side * (FACE + 0.003), up + drop, 0], across: (wide) => [0, 0, -side * Math.min(tall * wide, 0.64)], up: (wide) => [0, Math.min(tall, 0.64 / wide), 0], colour, weight: 800 }),
                );
              if (shown.promise) {
                word(String(shown.promise.days), -0.255, 0.22, 1);
                word(shown.promise.days === 1 ? 'DAY A WEEK' : 'DAYS A WEEK', -0.53, 0.075, 1);
                word(shown.promise.on, -0.51, 0.085, -1);
              } else for (const side of [1, -1] as const) word('GYMGO', -0.52, 0.09, side);
            }
            if (shown.kind === 'week') ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((letter, day) => list.push({ text: letter, middle: [dayX(day), 0.215, 0.62], across: (wide) => [0.13 * wide, 0, 0], up: [0, 0, -0.13], colour: color.labelSecondary, weight: 700 }));
            made.setSigns(list);
          };

          /** Another scene in the canvas, from far away. */
          const put = (next: SetupScene) => {
            shown = next;
            const place = setting(next);
            made.setScene(place.camera, place.scene);
            made.setLook(lookFor(next.kind));
            strike = -1;
            struck = next.kind === 'coin' && next.promise?.struck === true;
            plates = [];
            heights = [0, 0, 0, 0, 0, 0, 0];
            week = null;
            lift = 0;
            repsFor = '';
            setRep(null);
            const halo = next.kind === 'globe' ? `radial-gradient(circle closest-side, transparent 80%, ${globeColours().halo} 87%, transparent 100%)` : 'none';
            node.style.background = halo;
          };

          /** Moves what's shown towards what it's asked to show. Whether there's more to do. */
          const follow = (seconds: number): boolean => {
            const want = latest.current.scene;
            const instantly = seconds === Infinity;
            let more = false;
            if (want.kind === 'globe' && shown.kind === 'globe' && want.country !== shown.country) {
              shown = want;
              const over = facing(want.country);
              made.face(over.lng * RAD, over.lat * RAD * 0.72);
            }
            if (want.kind === 'kit') shown = want;
            if (want.kind === 'coin' && shown.kind === 'coin') {
              shown = want;
              if (want.promise?.struck && !struck && strike < 0) strike = 0;
              if (strike >= 0) {
                strike = instantly ? 9 : strike + seconds;
                // In, the blow, and back out with a turn.
                const near = strike < 0.1 ? 1 - strike * 2.2 : 1 - 0.22 * Math.exp(-(strike - 0.1) * 7) * Math.cos((strike - 0.1) * 16);
                if (strike >= 0.1 && !struck) {
                  struck = true;
                  if (!instantly) flash.current?.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
                }
                const turn = (at: number) => (at <= 0.1 ? 0 : 1 - Math.exp(-(at - 0.1) * 2.6));
                if (!instantly) made.pose({ by: (turn(strike) - turn(strike - seconds)) * Math.PI * 2, near });
                if (strike < 2.4) more = true;
                else strike = 9;
              } else if (!want.promise && !instantly) {
                // Turning slowly, and faster the longer it's held.
                const held = charge.current;
                made.pose({ by: seconds * (0.55 + held * held * 26), near: 1 - held * 0.16 + (held > 0.05 ? Math.sin(performance.now() / 14) * held * 0.012 : 0) });
                more = true;
              }
            }
            if (want.kind === 'bar') {
              shown = want;
              const load = loadPlates(want.plates, latest.current.unit);
              const on = plates.filter((plate) => plate.to < OFF_BAR);
              const same = on.length === load.length && load.every((plate, at) => plate.weight === on[at]!.weight);
              if (!same) {
                let keep = 0;
                while (keep < on.length && keep < load.length && on[keep]!.weight === load[keep]!.weight) keep += 1;
                on.slice(keep).reverse().forEach((plate, at) => Object.assign(plate, { to: OFF_BAR, wait: at * 0.05 }));
                const after = on.length > keep ? 0.16 : 0;
                plates.push(...load.slice(keep).map((plate, at): OnBar => ({ id: (ids += 1), weight: plate.weight, mesh: kept(`plate:${latest.current.unit}:${plate.weight}:${plate.thickness.toFixed(4)}`, () => plateMesh(plate, latest.current.unit)), x: OFF_BAR, to: plate.x, wait: after + at * 0.1 })));
                plates.sort((a, b) => a.to - b.to);
              }
              let sliding = false;
              for (const plate of plates) {
                if (instantly) plate.x = plate.to;
                else if (plate.wait > 0) plate.wait -= seconds;
                else plate.x += (plate.to - plate.x) * (1 - Math.exp(-seconds * 11));
                if (Math.abs(plate.to - plate.x) > 0.0006) sliding = true;
                else plate.x = plate.to;
              }
              plates = plates.filter((plate) => plate.x < OFF_BAR - 0.001 || plate.to < OFF_BAR);
              // Its reps, once it's loaded.
              const key = want.reps ? `${want.reps.count}:${want.reps.seconds}` : '';
              if (key !== repsFor) {
                [repsFor, reps, said] = [key, instantly ? Infinity : 0, 0];
                setRep(null);
              }
              if (sliding) more = true;
              else if (want.reps && reps !== Infinity) {
                reps += seconds;
                const at = repAt(reps, want.reps);
                lift = at.height;
                if (at.rep !== said) {
                  said = at.rep;
                  setRep({ now: at.rep, of: want.reps.count });
                }
                if (at.done) reps = Infinity;
                else more = true;
              } else if (lift > 0.002) {
                lift = instantly || want.reps ? 0 : lift * Math.exp(-seconds * 12);
                more = true;
              } else lift = 0;
            }
            if (want.kind === 'week') {
              shown = want;
              const to = want.days.map((on) => (on ? towerFor(want.minutes) : 0));
              if (heights.some((height, day) => Math.abs(height - to[day]!) > 0.004)) {
                heights = heights.map((height, day) => (instantly ? to[day]! : height + (to[day]! - height) * (1 - Math.exp(-seconds * 9))));
                week = null;
                more = !instantly;
              } else heights = to;
            }
            return more;
          };

          const spun = (k: number) => TURNS * (1 - (1 - k) ** 3);
          const step = (seconds: number): boolean => {
            const want = latest.current.scene;
            if (seconds === Infinity) {
              if (want.kind !== shown.kind) put(want);
              follow(Infinity);
              made.pose({ near: 1 });
              node.style.opacity = '1';
              phase = 'still';
              signs();
              made.setParts(parts());
              return false;
            }
            let more = true;
            if (want.kind !== shown.kind && phase !== 'out') {
              phase = 'out';
              t = 0;
            }
            if (phase === 'out') {
              t += seconds;
              const k = Math.min(1, t / OUT);
              made.pose({ by: seconds * (3 + k * 20), near: 1 + k * k * (FAR - 1) });
              node.style.opacity = String(1 - k * k * k);
              if (k === 1) {
                put(want);
                made.pose({ by: -TURNS, near: FAR });
                phase = 'in';
                t = 0;
              }
            } else if (phase === 'in') {
              const was = Math.min(1, t / IN);
              t += seconds;
              const k = Math.min(1, t / IN);
              // A touch past its size, and back.
              const c = 1.4;
              const back = 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
              made.pose({ by: spun(k) - spun(was), near: 1 + (1 - back) * (FAR - 1) * (1 - k * 0.5) });
              node.style.opacity = String(Math.min(1, k * 3));
              if (k === 1) {
                made.pose({ near: 1 });
                phase = 'still';
              }
              // Towers and plates come once it's nearly here.
              if (k > 0.55) follow(seconds);
            } else more = follow(seconds);
            signs();
            made.setParts(parts());
            return more;
          };
          made.onTap = (from, direction) => {
            if (shown.kind !== 'week') return;
            const day = weekDayAt(heights, from, direction);
            if (day === null) return;
            haptic.select();
            latest.current.onDay?.(day);
          };
          run.current = () => made.animate(step);
          put(first);
          made.pose({ by: -TURNS, near: FAR });
          node.style.opacity = '0';
          run.current();
          setState('ready');
        } catch {
          setState('flat');
        }
      },
      () => !gone && setState('flat'),
    );
    return () => {
      gone = true;
      run.current = () => undefined;
      view.current?.destroy();
      view.current = null;
    };
  }, []);

  useEffect(() => run.current(), [scene, unit, calm]);
  useEffect(() => view.current?.setLook(lookFor(latest.current.scene.kind)), [theme]);

  if (state === 'flat') return <SetupFlat scene={scene} height={height} unit={unit} />;
  return (
    <View style={[styles.stage, { height }]} aria-hidden>
      <canvas ref={canvas} style={{ display: 'block', width: '100%', height: '100%', cursor: 'grab' }} />
      <div ref={flash} style={{ position: 'absolute', inset: 0, opacity: 0, pointerEvents: 'none', background: 'radial-gradient(circle closest-side, #fff 10%, rgba(255,240,200,.7) 45%, transparent 100%)' }} />
      {rep && scene.kind === 'bar' && (
        <View style={styles.rep} pointerEvents="none">
          <Txt variant="title" color={color.label} style={[face('bold'), { fontVariant: ['tabular-nums'] }]}>
            {rep.now}
          </Txt>
          <Txt variant="footnote" color={color.labelSecondary}>
            {rep.now >= rep.of ? 'reps' : `of ${rep.of} reps`}
          </Txt>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignSelf: 'stretch' },
  rep: { position: 'absolute', top: 6, right: 20, alignItems: 'center' },
});
