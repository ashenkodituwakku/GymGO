/**
 * The training skyline in 3D (web): each month a block of ground, each day
 * you trained a tower that rises as the page opens. Drag it round, or use
 * the arrow keys; a tap on a tower picks its day, whose figure stands over
 * it and follows as the city turns.
 *
 * The drawing code loads when the skyline opens, not with the app. A browser
 * that can't do it gets the same city drawn flat (SkylineFlat).
 */

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCalm } from '@/components/motion';
import { Txt } from '@/components/ui';
import { useThemeVersion } from '@/components/Redrawn';
import { haptic } from '@/lib/haptics';
import { GROUND, cityCorners, dayUnder, monthSigns, skylineMesh, towerMesh, trainedDays, type SkylineDay } from '@/lib/solid/skyline';
import { color, currentTheme, face, radius, shadow, themed } from '@/lib/theme';
import type { SkylineProps } from './Skyline3D';
import { SkylineFlat } from './SkylineFlat';
import type { Part, SolidView } from './view';

export const TURNS = true;

const FADE = 'linear-gradient(transparent, #000 9%, #000 93%, transparent)';

const TARGET = [0, 0, 0.4] as const;

export function Skyline3D({ city, colours, ink, height, picked, pickedColour, tag, onPick, label, ref }: SkylineProps) {
  const theme = useThemeVersion();
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<SolidView | null>(null);
  const float = useRef<HTMLDivElement | null>(null);
  const still = useRef(calm);
  still.current = calm;
  const latest = useRef({ city, onPick, day: null as SkylineDay | null });
  const day = picked ? (trainedDays(city).find((each) => each.key === picked) ?? null) : null;
  latest.current = { city, onPick, day };

  // Held still for a share: an ordinary picture over the canvas, which html2canvas can see.
  const [held, setHeld] = useState<string | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      hold: async (on) => {
        const picture = on ? (view.current?.picture() ?? null) : null;
        setHeld(picture);
        if (!picture) return;
        const image = new Image();
        image.src = picture;
        await image.decode().catch(() => undefined);
        // Until it's on the page.
        await new Promise((done) => setTimeout(done, 50));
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
            { target: TARGET, fit: cityCorners(latest.current.city), yaw: 0.42, pitch: 0.78, fov: 0.5, pitchMin: 0.22, pitchMax: 1.45 },
            { middle: [0, 0, 0], reach: 27, ground: 0 },
            () => still.current,
          );
          made.onTap = (from, direction, at) => {
            // The tower under it, or the nearest within a finger's width: seen whole, a tower is thinner than one.
            let hit = dayUnder(latest.current.city, from, direction);
            let nearest = 22;
            if (!hit)
              for (const each of trainedDays(latest.current.city)) {
                const spot = made.spot([each.x, GROUND + each.height / 2, each.z]);
                const far = spot ? Math.hypot(spot.x - at.x, spot.y - at.y) : Infinity;
                if (far < nearest) [hit, nearest] = [each, far];
              }
            if (hit) haptic.select();
            latest.current.onPick(hit?.key ?? null);
          };
          // The day's figure, over its tower and kept there as the city turns.
          made.onDrawn = () => {
            const at = latest.current.day;
            if (!float.current || !at) return;
            const spot = made.spot([at.x, GROUND + at.height * made.rise + 0.5, at.z]);
            if (spot) float.current.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px) translate(-50%, -100%)`;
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

  // The city: its towers rise from January on, each time it's a different one (not when only the colours change).
  const risen = useRef<SkylineProps['city'] | null>(null);
  const mesh = useRef<Float32Array | null>(null);
  useEffect(() => {
    const made = view.current;
    if (state !== 'ready' || !made) return;
    mesh.current = skylineMesh(city, colours);
    made.setFit(cityCorners(city));
    made.setSigns(
      monthSigns(city).map((sign) => ({
        text: sign.text,
        middle: [sign.x, 0.02, sign.z],
        across: (width) => [0.78 * width, 0, 0],
        up: [0, 0, -0.78],
        colour: ink,
        align: 'start',
      })),
    );
    if (risen.current === city) return;
    const first = risen.current === null;
    risen.current = city;
    let at = 0;
    made.rise = 0;
    if (first) made.turnTo(0.42, 0.78, { yaw: 0.05, pitch: 0.62 });
    made.animate((seconds) => {
      at = Math.min(1, at + seconds / (first ? 1.7 : 0.9));
      made.rise = at;
      return at < 1;
    });
  }, [state, city, colours, ink]);

  useEffect(() => {
    const made = view.current;
    if (state !== 'ready' || !made || !mesh.current) return;
    const parts: Part[] = [{ key: 'city', mesh: mesh.current, offset: [0, 0, 0] }];
    if (day) parts.push({ key: 'picked', mesh: towerMesh(day, pickedColour), offset: [0, 0, 0] });
    made.setParts(parts);
    // Nearer the day picked, keeping its neighbours in view; back out when none is.
    made.goTo(day ? [day.x, GROUND + day.height * 0.4, day.z] : null, 0.52);
  }, [state, city, colours, day, pickedColour]);

  useEffect(() => {
    const dark = currentTheme().scheme === 'dark';
    view.current?.setLook(
      dark
        ? { sky: [0.5, 0.53, 0.6], bounce: [0.2, 0.2, 0.23], shadow: 0.5, key: 0.85 }
        : { sky: [0.66, 0.68, 0.72], bounce: [0.42, 0.41, 0.42], shadow: 0.2, key: 0.62 },
    );
  }, [state, theme]);

  if (state === 'flat') return <SkylineFlat city={city} colours={colours} picked={picked} pickedColour={pickedColour} height={height} />;
  return (
    <View style={{ height }}>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="img"
        aria-label={`${label} Drag it, or use the arrow keys, to turn it.`}
        // Its edges fade, where a day looked at close up runs past them.
        style={{ maskImage: FADE, WebkitMaskImage: FADE, display: 'block', width: '100%', height: '100%', borderRadius: radius.lg, cursor: 'grab', opacity: state === 'ready' ? 1 : 0, transition: calm ? undefined : 'opacity 260ms ease-out' }}
      />
      {held && <img src={held} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />}
      {day && tag && state === 'ready' && (
        <div ref={float} aria-hidden style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', willChange: 'transform' }}>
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
