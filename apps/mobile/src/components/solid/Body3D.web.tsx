/**
 * The muscle map's body in 3D (web): GymGO's athlete, each muscle lit as
 * much as it's told. Point at a muscle and it brightens; pick one and the
 * athlete strikes a pose for it and turns to show it, its name beside it.
 * Drag to look from anywhere.
 *
 * Nothing is drawn once it has settled. With Reduce Motion it changes pose
 * at once. A browser that can't do it gets the flat one (BodyFlat).
 */

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCalm } from '@/components/motion';
import { useThemeVersion } from '@/components/Redrawn';
import { Txt } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { color, currentTheme, face, radius, shadow, themed } from '@/lib/theme';
import type { BodyProps } from './Body3D';
import { BodyFlat } from './BodyFlat';
import type { BodyStage } from './bodyStage';

export const TURNS = true;

const FADE = 'linear-gradient(to bottom, transparent 0, #000 5%, #000 90%, transparent 100%)';

export function Body3D({ levels, shades, chosen, onChoose, tag, height, proud = false, turning = null, label, ref }: BodyProps) {
  const theme = useThemeVersion();
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const float = useRef<HTMLDivElement | null>(null);
  const stage = useRef<BodyStage | null>(null);
  const still = useRef(calm);
  still.current = calm;
  const latest = useRef({ chosen, onChoose });
  latest.current = { chosen, onChoose };
  const [held, setHeld] = useState<string | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      hold: async (on) => {
        const picture = on ? (stage.current?.picture() ?? null) : null;
        setHeld(picture);
        if (picture) await new Promise((done) => setTimeout(done, 120));
      },
    }),
    [],
  );

  useEffect(() => {
    let gone = false;
    const drop = () => !gone && setState('flat');
    import('./bodyStage').then(({ bodyStage }) => {
      const on = canvas.current;
      if (gone || !on) return;
      try {
        const made = bodyStage(on, { calm: () => still.current, dark: currentTheme().scheme === 'dark', proud });
        stage.current = made;
        made.onTap = (x, y) => {
          const hit = made.under(x, y);
          if (hit === null && latest.current.chosen === null) return;
          haptic.select();
          latest.current.onChoose(hit === latest.current.chosen ? null : hit);
        };
        // The name keeps to its muscle as the body turns.
        made.onDrawn = () => {
          const words = float.current;
          const muscle = latest.current.chosen;
          if (!words || !muscle) return;
          const at = made.label(muscle);
          if (!at) return;
          const w = words.offsetWidth;
          const x = Math.min(on.clientWidth - w - 8, Math.max(8, at.x + 26));
          words.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(8, at.y - 44))}px)`;
          words.style.opacity = '1';
        };
        on.addEventListener('webglcontextlost', drop);
        setState('ready');
      } catch {
        drop();
      }
    }, drop);
    return () => {
      gone = true;
      stage.current?.destroy();
      stage.current = null;
    };
  }, [proud]);

  // A mouse brightens what it's over; once a frame is plenty.
  useEffect(() => {
    const on = canvas.current;
    if (state !== 'ready' || !on || !window.matchMedia?.('(hover: hover)').matches) return;
    let frame = 0;
    const over = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.buttons) return;
      cancelAnimationFrame(frame);
      const box = on.getBoundingClientRect();
      frame = requestAnimationFrame(() => {
        on.style.cursor = stage.current?.hover(event.clientX - box.left, event.clientY - box.top) ? 'pointer' : 'grab';
      });
    };
    const out = () => {
      cancelAnimationFrame(frame);
      stage.current?.hover(-1, -1);
    };
    on.addEventListener('pointermove', over);
    on.addEventListener('pointerleave', out);
    return () => {
      cancelAnimationFrame(frame);
      on.removeEventListener('pointermove', over);
      on.removeEventListener('pointerleave', out);
    };
  }, [state]);

  useEffect(() => {
    if (state === 'ready') stage.current?.light((muscle) => levels.get(muscle) ?? 0, (muscle) => shades?.get(muscle));
  }, [state, levels, shades]);
  useEffect(() => {
    if (state === 'ready') stage.current?.choose(chosen ? [chosen] : [], true);
  }, [state, chosen]);
  useEffect(() => {
    if (state === 'ready') stage.current?.spin(turning);
  }, [state, turning]);
  useEffect(() => {
    if (state === 'ready') stage.current?.paint(currentTheme().scheme === 'dark');
  }, [state, theme]);

  if (state === 'flat') return <BodyFlat levels={levels} shades={shades} chosen={chosen} onChoose={onChoose} height={height} />;
  return (
    <View style={{ height }}>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="img"
        aria-label={`${label} Drag it, or use the arrow keys, to turn it.`}
        style={{ maskImage: FADE, WebkitMaskImage: FADE, display: 'block', width: '100%', height: '100%', cursor: 'grab', opacity: state === 'ready' ? 1 : 0, transition: calm ? undefined : 'opacity 320ms ease-out' }}
      />
      {held && <img src={held} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />}
      {chosen && tag && state === 'ready' && (
        <div key={chosen} ref={float} aria-hidden style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', willChange: 'transform', opacity: 0, transition: calm ? undefined : 'opacity 200ms ease-out' }}>
          <View style={styles.tag}>
            <Txt variant="footnote" color={color.label} style={face('semibold')} numberOfLines={1}>
              {tag}
            </Txt>
          </View>
        </div>
      )}
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: color.cardRaised, ...shadow.plate },
  }),
);
