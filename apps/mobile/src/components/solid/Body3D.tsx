/**
 * The body on the muscle map (app/muscles.tsx), each muscle lit as much as
 * it's told; tap one to pick it. GymGO's athlete in 3D, drawn by the same
 * code in a browser (Body3D.web.tsx) and in the phone apps (here, through
 * GLBox.tsx). A phone without the GL view, or whose graphics can't, shows it
 * flat, front and back.
 */

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useCalm } from '@/components/motion';
import { useThemeVersion } from '@/components/Redrawn';
import { Txt } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import type { Levels } from '@/lib/muscleMap';
import { color, currentTheme, face, radius, shadow, themed } from '@/lib/theme';
import type { Muscle } from '@/lib/workout';
import { BodyFlat } from './BodyFlat';
import type { BodyStage } from './bodyStage';
import { GLBox, HAS_GL, type PhoneCanvas } from './GLBox';
import type { SkylineHandle } from './Skyline3D';

export interface BodyProps {
  levels: Levels;
  /** A colour of its own for a muscle; the accent for the rest. */
  shades?: ReadonlyMap<Muscle, string>;
  chosen: Muscle | null;
  onChoose: (muscle: Muscle | null) => void;
  /** Written beside the muscle picked. */
  tag: string | null;
  height: number;
  /** Arms up, as at the end of a workout. */
  proud?: boolean;
  /** Turning by itself, a full turn in this many seconds. */
  turning?: number | null;
  /** What it shows, for a screen reader. */
  label: string;
  ref?: Ref<SkylineHandle>;
}

export const TURNS = HAS_GL;

export function Body3D({ levels, shades, chosen, onChoose, tag, height, proud = false, turning = null, label, ref }: BodyProps) {
  const theme = useThemeVersion();
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>(HAS_GL ? 'loading' : 'flat');
  const stage = useRef<BodyStage | null>(null);
  const canvas = useRef<PhoneCanvas | null>(null);
  const still = useRef(calm);
  still.current = calm;
  const latest = useRef({ chosen, onChoose, proud });
  latest.current = { chosen, onChoose, proud };
  const gone = useRef(false);
  /** How many times it's been made: the phone can take the view's drawing away and give it another (GLBox.tsx). */
  const [made, setMade] = useState(0);
  const [held, setHeld] = useState<string | null>(null);
  /** Where the muscle's name goes. */
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  const [wide, setWide] = useState(0);

  useImperativeHandle(
    ref,
    () => ({
      // A picture of the page can't see into the GL view, so its own picture stands in for it.
      hold: async (on) => {
        if (!on || !canvas.current) return setHeld(null);
        const { GLView } = require('expo-gl') as typeof import('expo-gl');
        stage.current?.held();
        const taken = await GLView.takeSnapshotAsync(canvas.current.gl, { format: 'png' }).catch(() => null);
        if (typeof taken?.uri !== 'string') return;
        setHeld(taken.uri);
        await new Promise((done) => setTimeout(done, 160));
      },
    }),
    [],
  );

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stage.current?.destroy();
      stage.current = null;
    };
  }, []);

  const make = (on: PhoneCanvas) => {
    canvas.current = on;
    import('./bodyStage')
      .then(({ bodyStage }) => {
        if (gone.current || canvas.current !== on) return;
        stage.current?.destroy();
        const made = bodyStage(on as unknown as HTMLCanvasElement, { calm: () => still.current, dark: currentTheme().scheme === 'dark', proud: latest.current.proud });
        stage.current = made;
        made.onTap = (x, y) => {
          const hit = made.under(x, y);
          if (hit === null && latest.current.chosen === null) return;
          haptic.select();
          latest.current.onChoose(hit === latest.current.chosen ? null : hit);
        };
        made.onDrawn = () => {
          const muscle = latest.current.chosen;
          const at = muscle ? made.label(muscle) : null;
          // To the nearest couple of points: the name follows its muscle round without drawing the page for every frame.
          const next = at && { x: Math.round(at.x / 2) * 2, y: Math.round(at.y / 2) * 2 };
          setSpot((was) => (was?.x === next?.x && was?.y === next?.y ? was : next));
        };
        setState('ready');
        setMade((times) => times + 1);
      })
      .catch((why) => {
        if (gone.current) return;
        console.warn('Drawn flat, as 3D didn’t start:', why);
        setState('flat');
      });
  };

  useEffect(() => {
    if (state === 'ready') stage.current?.light((muscle) => levels.get(muscle) ?? 0, (muscle) => shades?.get(muscle));
  }, [state, made, levels, shades]);
  useEffect(() => {
    if (state === 'ready') stage.current?.choose(chosen ? [chosen] : [], true);
  }, [state, made, chosen]);
  useEffect(() => {
    if (state === 'ready') stage.current?.spin(turning);
  }, [state, made, turning]);
  useEffect(() => {
    if (state === 'ready') stage.current?.paint(currentTheme().scheme === 'dark');
  }, [state, made, theme]);

  if (state === 'flat') return <BodyFlat levels={levels} shades={shades} chosen={chosen} onChoose={onChoose} height={height} />;
  return (
    <View style={{ height }} onLayout={(event) => setWide(event.nativeEvent.layout.width)}>
      <GLBox style={StyleSheet.absoluteFill} onMade={make} onSized={() => stage.current?.paint(currentTheme().scheme === 'dark')} label={`${label} Drag it to turn it, or tap a muscle.`} />
      {held && <Image source={{ uri: held }} style={StyleSheet.absoluteFill} />}
      {chosen && tag && state === 'ready' && spot && (
        <Animated.View
          entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
          pointerEvents="none"
          style={[styles.tag, { left: Math.min(wide - TAG - 8, Math.max(8, spot.x + 26)), top: Math.max(8, spot.y - 44) }]}
        >
          <Txt variant="footnote" color={color.label} style={face('semibold')} numberOfLines={1}>
            {tag}
          </Txt>
        </Animated.View>
      )}
    </View>
  );
}

const TAG = 150;

const styles = themed(() =>
  StyleSheet.create({
    // As the website's (Body3D.web.tsx).
    tag: { position: 'absolute', maxWidth: TAG, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: color.cardRaised, ...shadow.plate },
  }),
);
