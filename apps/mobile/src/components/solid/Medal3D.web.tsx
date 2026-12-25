/**
 * The medal picked on Your medals in 3D (web): a struck coin in its metal,
 * the number on its face and the day you earned it on its back. It spins in
 * as it's picked; drag it, tap it or use the arrow keys to spin it again.
 *
 * The drawing code loads with the page, not with the app. A browser that
 * can't do it gets the flat one (MedalFlat).
 */

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';
import { useCalm } from '@/components/motion';
import { useThemeVersion } from '@/components/Redrawn';
import { haptic } from '@/lib/haptics';
import { BLANK, FACE, METAL_COLOURS, medalCorners, medalMesh } from '@/lib/solid/medal';
import { currentTheme } from '@/lib/theme';
import type { MedalProps } from './Medal3D';
import { MedalFlat } from './MedalFlat';
import type { Sign, SolidView } from './view';

export const SPINS = true;

/** Face on is along X; a little to the side, so its edge shows. */
const REST = Math.PI / 2 - 0.42;
const PITCH = 0.13;
const TURN = Math.PI * 2;

export function Medal3D({ medal, height, back, ref }: MedalProps) {
  const theme = useThemeVersion();
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<SolidView | null>(null);
  const still = useRef(calm);
  still.current = calm;
  const [held, setHeld] = useState<string | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      hold: async (on) => {
        const picture = on ? (view.current?.picture() ?? null) : null;
        setHeld(picture);
        if (picture) await new Promise((done) => setTimeout(done, 120));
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
          const made = new SolidView(
            canvas.current,
            { target: [0, -0.04, 0], fit: medalCorners(), yaw: REST, pitch: PITCH, fov: 0.5, pitchMin: -0.5, pitchMax: 0.7 },
            { middle: [0, 0, 0], reach: 1.9, ground: -1.1 },
            () => still.current,
          );
          made.onTap = () => {
            haptic.select();
            made.spinRound();
          };
          canvas.current.addEventListener('webglcontextlost', () => !gone && setState('flat'));
          view.current = made;
          setState('ready');
        } catch {
          setState('flat');
        }
      },
      () => !gone && setState('flat'),
    );
    return () => {
      gone = true;
      view.current?.destroy();
      view.current = null;
    };
  }, []);

  const earned = medal.earned !== null;
  useEffect(() => {
    const made = view.current;
    if (state !== 'ready' || !made) return;
    const colours = earned ? METAL_COLOURS[medal.metal] : BLANK;
    made.setParts([{ key: 'medal', mesh: medalMesh(colours, earned), offset: [0, 0, 0] }]);
    // Struck into the metal: each word twice, light a hair below and dark over it.
    const struck = (text: string, up: number, tall: number, side: 1 | -1, weight = 800): Sign[] =>
      ([[colours.light, -0.008], [colours.deep, 0]] as const).map(([colour, drop]) => ({
        text,
        middle: [side * (FACE + 0.003), up + drop, 0],
        // As tall as asked, or as fits across the face.
        across: (width) => [0, 0, -side * Math.min(tall * width, 0.64)],
        up: (width) => [0, Math.min(tall, 0.64 / width), 0],
        colour,
        weight,
      }));
    made.setSigns([
      // Under the logo cut into each face (lib/solid/medal.ts).
      ...struck(medal.step.toLocaleString('en'), -0.255, 0.22, 1),
      ...struck(medal.word, -0.53, 0.075, 1, 700),
      ...struck(back, -0.51, 0.085, -1, 700),
    ]);
    made.turnTo(REST, PITCH, { yaw: REST - TURN * (earned ? 1.5 : 0.5), pitch: PITCH });
  }, [state, medal.id, medal.metal, medal.step, medal.word, earned, back]);

  useEffect(() => {
    const dark = currentTheme().scheme === 'dark';
    view.current?.setLook(
      dark
        ? { sky: [0.5, 0.53, 0.6], bounce: [0.22, 0.22, 0.25], shadow: 0.55, key: 0.85, shine: 0.42 }
        : { sky: [0.66, 0.68, 0.72], bounce: [0.42, 0.41, 0.42], shadow: 0.24, key: 0.8, shine: 0.5 },
    );
  }, [state, theme]);

  if (state === 'flat')
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center' }}>
        <MedalFlat medal={medal} size={height * 0.72} />
      </View>
    );
  return (
    <View style={{ height }}>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="img"
        aria-label={`The ${medal.name} medal in 3D. Drag it, or use the arrow keys, to turn it.`}
        style={{ display: 'block', width: '100%', height: '100%', cursor: 'grab', opacity: state === 'ready' ? 1 : 0, transition: calm ? undefined : 'opacity 200ms ease-out' }}
      />
      {held && <img src={held} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />}
    </View>
  );
}
