/**
 * The loaded bar on Plates in 3D (web): a real bar's shape, plates in the
 * colours and sizes of each weight with their numbers painted on, and both
 * ends loaded. Drag it round (or use the arrow keys). Changing the weight
 * slides on only the plates that changed, heaviest first, and the ones no
 * longer needed slide off.
 *
 * The drawing code loads when Plates opens, not with the app. A browser that
 * can't do it gets the flat drawing (BarDiagram). A drawing of the load
 * worked out, not a picture of any gym's bar.
 */

import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarDiagram } from '@/components/BarDiagram';
import { useThemeVersion } from '@/components/Redrawn';
import { useCalm } from '@/components/motion';
import { plateColour, WHITE, YELLOW } from '@/lib/plateShapes';
import { currentTheme, radius } from '@/lib/theme';
import type { WeightUnit } from '@/lib/training';
import type { Part, Sign, SolidView } from './view';

const load3D = () => Promise.all([import('./view'), import('@/lib/solid/barbell')]);

interface OnBar {
  id: number;
  weight: number;
  thickness: number;
  mesh: Float32Array;
  x: number;
  to: number;
  /** Seconds until it moves. */
  wait: number;
  leaving: boolean;
}

/** How far out a plate comes on from, past the end of the sleeve, growing to its size by the time it's there. */
const FROM = 1.5;
const FULL = 1.15;

/** Its top and bottom edges fade, where a bar turned end on runs past them. */
const FADE = 'linear-gradient(transparent, #000 8%, #000 92%, transparent)';

/** Plates too light for a white number. */
const PALE = [WHITE, YELLOW];

export function Barbell3D({ plates, unit }: { plates: number[]; unit: WeightUnit }) {
  const theme = useThemeVersion();
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const tools = useRef<{ view: SolidView; shapes: typeof import('@/lib/solid/barbell') } | null>(null);
  const onBar = useRef<OnBar[]>([]);
  const next = useRef(0);
  const bar = useRef<Float32Array | null>(null);
  const still = useRef(calm);
  still.current = calm;

  useEffect(() => {
    let gone = false;
    load3D().then(
      ([{ SolidView }, shapes]) => {
        if (gone || !canvas.current) return;
        try {
          const view = new SolidView(
            canvas.current,
            { target: [0.5, -0.03, 0], fit: shapes.barCorners(), yaw: 1, pitch: 0.25, fov: 0.42, pitchMin: -0.1, pitchMax: 1.1 },
            { middle: [0, 0, 0], reach: 1.35, ground: -shapes.LARGEST - 0.004 },
            () => still.current,
          );
          tools.current = { view, shapes };
          bar.current = shapes.barMesh();
          canvas.current.addEventListener('webglcontextlost', () => !gone && setState('flat'));
          setState('ready');
        } catch {
          setState('flat');
        }
      },
      () => !gone && setState('flat'),
    );
    return () => {
      gone = true;
      tools.current?.view.destroy();
      tools.current = null;
      onBar.current = [];
    };
  }, []);

  const key = `${unit}:${plates.join(',')}`;
  useEffect(() => {
    const now = tools.current;
    if (state !== 'ready' || !now) return;
    const { view, shapes } = now;
    const wanted = shapes.loadPlates(plates, unit);
    const kept = onBar.current.filter((plate) => !plate.leaving);
    // The plates by the shoulder that are the same stay put.
    let same = 0;
    while (same < kept.length && same < wanted.length && kept[same]!.weight === wanted[same]!.weight) same += 1;
    const off = [...onBar.current.filter((plate) => plate.leaving), ...kept.slice(same)];
    // The outermost comes off first.
    kept.slice(same).reverse().forEach((plate, at) => Object.assign(plate, { leaving: true, to: FROM, wait: at * 0.05 }));
    const after = off.length > 0 ? 0.16 : 0;
    const on = wanted.map((plate, at): OnBar => {
      const was = at < same ? kept[at]! : null;
      if (was && Math.abs(was.thickness - plate.thickness) < 1e-6) return Object.assign(was, { to: plate.x });
      return {
        id: (next.current += 1),
        weight: plate.weight,
        thickness: plate.thickness,
        mesh: shapes.plateMesh(plate, unit),
        // One only squeezed thinner is where it was; a new one comes on from the end.
        x: was?.x ?? FROM,
        to: plate.x,
        wait: was ? 0 : after + (at - same) * 0.09,
        leaving: false,
      };
    });
    onBar.current = [...on, ...off];
    const signs = wanted.flatMap((plate, at): Sign[] => {
      const place = shapes.plateNumber(plate, wanted[at + 1]);
      if (!place) return [];
      const text = String(Number(plate.weight.toFixed(2)));
      const pale = PALE.includes(plateColour(plate.weight, unit));
      const half = place.height / 2;
      // Painted twice, as plates are: upright at the top, and the other way up at the bottom.
      return [1, -1].map((way) => ({
        text,
        middle: [place.x, place.up * way, 0],
        across: (width) => [0, 0, -half * width * way],
        up: [0, half * way, 0],
        colour: pale ? '#26282C' : '#FFFFFF',
        weight: 800,
        on: `${on[at]!.id}`,
      }));
    });
    view.setSigns(signs);
    const place = () => {
      const parts: Part[] = [{ key: 'bar', mesh: bar.current!, offset: [0, 0, 0] }];
      for (const plate of onBar.current) {
        // Fully off: gone. (Not yet on: not drawn.)
        if (plate.x >= FROM - 0.02) continue;
        const size = Math.min(1, (FROM - plate.x) / (FROM - FULL));
        parts.push({ key: `${plate.id}`, mesh: plate.mesh, offset: [plate.x, 0, 0], size }, { key: `${plate.id}b`, mesh: plate.mesh, offset: [-plate.x, 0, 0], size });
      }
      view.setParts(parts);
    };
    view.animate((seconds) => {
      let moving = false;
      for (const plate of onBar.current) {
        if (seconds === Infinity) {
          plate.x = plate.to;
          continue;
        }
        if (plate.wait > 0) {
          plate.wait -= seconds;
          moving = true;
          continue;
        }
        const left = plate.to - plate.x;
        if (Math.abs(left) < 0.0004) plate.x = plate.to;
        else {
          // On: quick, then easing home against the last plate. Off: drawn away.
          plate.x += left * (1 - Math.exp(-seconds * (plate.leaving ? 9 : 11)));
          if (plate.leaving && FROM - plate.x < 0.03) plate.x = FROM;
          moving = true;
        }
      }
      onBar.current = onBar.current.filter((plate) => !(plate.leaving && plate.x >= FROM - 0.001));
      place();
      return moving;
    });
    // `key` is the plates and unit, in words.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, key]);

  useEffect(() => {
    const dark = currentTheme().scheme === 'dark';
    tools.current?.view.setLook(
      dark
        ? { sky: [0.5, 0.53, 0.6], bounce: [0.2, 0.2, 0.23], shadow: 0.55, key: 0.85 }
        : { sky: [0.66, 0.68, 0.72], bounce: [0.42, 0.41, 0.42], shadow: 0.26, key: 0.85 },
    );
  }, [state, theme]);

  if (state === 'flat') return <BarDiagram plates={plates} unit={unit} />;
  return (
    <View style={styles.stage}>
      <canvas
        ref={canvas}
        className="gg-solid"
        tabIndex={0}
        role="img"
        aria-label="The loaded bar in 3D. Drag it, or use the arrow keys, to turn it."
        style={{ maskImage: FADE, WebkitMaskImage: FADE, display: 'block', width: '100%', height: '100%', borderRadius: radius.md, cursor: 'grab', opacity: state === 'ready' ? 1 : 0, transition: calm ? undefined : 'opacity 260ms ease-out' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ stage: { height: 208, marginHorizontal: -8 } });
