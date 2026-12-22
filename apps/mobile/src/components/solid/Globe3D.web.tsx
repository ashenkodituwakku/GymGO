/**
 * The globe on Around the world in 3D (web): land in dots, a beacon on each
 * city with gyms built in, and night where it's night now. Drag it, or use
 * the arrow keys; a tap on a beacon picks its city, and the globe turns to it
 * with the way there from where you're searching.
 *
 * The drawing code loads with the page, not with the app. A browser that
 * can't do it gets the flat one (GlobeFlat).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCalm } from '@/components/motion';
import { Txt } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { beaconHeight, citiesMesh, cityAt, earthMesh, faces, onGlobe, sunAt, wayMesh } from '@/lib/solid/globe';
import { STRIDE } from '@/lib/solid/mesh';
import { color, currentTheme, face, radius, shadow, themed } from '@/lib/theme';
import type { GlobeProps } from './Globe3D';
import { GlobeFlat } from './GlobeFlat';
import type { Part, SolidView } from './view';

export const TURNS = true;

const RAD = Math.PI / 180;
/** A little below a city's own height, so the globe isn't seen from over the pole. */
const angles = (place: { lat: number; lng: number }) => ({ yaw: place.lng * RAD, pitch: place.lat * RAD * 0.72 });

export function Globe3D({ cities, picked, home, now, height, colours, onPick, label }: GlobeProps) {
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const float = useRef<HTMLDivElement | null>(null);
  const view = useRef<SolidView | null>(null);
  const still = useRef(calm);
  still.current = calm;
  const city = cities.find((each) => each.id === picked) ?? null;
  const most = useMemo(() => Math.max(0, ...cities.map((each) => each.gyms)), [cities]);
  const latest = useRef({ cities, onPick, city, most });
  latest.current = { cities, onPick, city, most };
  const start = useRef(home);

  useEffect(() => {
    let gone = false;
    import('./view').then(
      ({ SolidView }) => {
        if (gone || !canvas.current) return;
        try {
          const first = angles(start.current);
          const made = new SolidView(
            canvas.current,
            { target: [0, 0, 0], fit: [0, 1, 2].flatMap((axis) => [-1.1, 1.1].map((way) => [0, 1, 2].map((k) => (k === axis ? way : 0)) as unknown as [number, number, number])), ...first, fov: 0.45, pitchMin: -1.25, pitchMax: 1.25 },
            { middle: [0, 0, 0], reach: 1.6, ground: -9 },
            () => still.current,
          );
          made.onTap = (_from, _direction, at) => {
            const hit = cityAt(latest.current.cities, made.eye(), (point) => made.spot(point), at);
            if (!hit) return;
            haptic.select();
            latest.current.onPick(hit.id);
          };
          // The city's name over its beacon, while it's on this side.
          made.onDrawn = () => {
            const at = latest.current.city;
            if (!float.current || !at) return;
            const spot = faces(at.centre, made.eye()) ? made.spot(onGlobe(at.centre, 1.04 + beaconHeight(at.gyms, latest.current.most))) : null;
            float.current.style.opacity = spot ? '1' : '0';
            if (spot) float.current.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px) translate(-50%, -100%)`;
          };
          canvas.current.addEventListener('webglcontextlost', () => !gone && setState('flat'));
          view.current = made;
          made.turnTo(first.yaw, first.pitch, { yaw: first.yaw - 1.5, pitch: 0.1 });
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

  const earth = useMemo(() => (state === 'ready' ? earthMesh(colours) : null), [state, colours]);
  const beacons = useMemo(() => (state === 'ready' ? citiesMesh(cities, colours, picked, colours.picked) : null), [state, cities, colours, picked]);
  const place = city?.centre;
  const way = useMemo(() => (state === 'ready' && place ? wayMesh(home, place, colours.picked) : null), [state, home, place, colours]);
  useEffect(() => {
    const made = view.current;
    if (!made || !earth || !beacons) return;
    const parts: Part[] = [
      { key: 'earth', mesh: earth, offset: [0, 0, 0] },
      { key: 'cities', mesh: beacons, offset: [0, 0, 0] },
    ];
    if (!way || way.length === 0) return made.setParts(parts);
    // The way there, bead by bead (each eight sides of three corners).
    const bead = 24 * STRIDE;
    const beads = way.length / bead;
    let shown = 0;
    let at = 0;
    made.animate((seconds) => {
      at = Math.min(1, at + seconds / 1.1);
      const now = Math.max(1, Math.round(beads * at));
      if (now !== shown) made.setParts([...parts, { key: 'way', mesh: way.subarray(0, now * bead), offset: [0, 0, 0] }]);
      shown = now;
      return at < 1;
    });
  }, [earth, beacons, way]);

  useEffect(() => {
    if (state !== 'ready' || !place) return;
    const to = angles(place);
    view.current?.face(to.yaw, to.pitch);
  }, [state, place]);

  useEffect(() => {
    const dark = currentTheme().scheme === 'dark';
    view.current?.setLook({ sky: dark ? [0.17, 0.18, 0.26] : [0.42, 0.43, 0.5], bounce: dark ? [0.13, 0.13, 0.2] : [0.38, 0.38, 0.46], key: dark ? 1.1 : 0.72, shadow: 0, towards: sunAt(new Date(now)).towards });
  }, [state, now, colours]);

  if (state === 'flat') return <GlobeFlat cities={cities} picked={picked} home={home} height={height} colours={colours} />;
  return (
    <View style={{ height }}>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="img"
        aria-label={`${label} Drag it, or use the arrow keys, to turn it.`}
        style={{ display: 'block', width: '100%', height: '100%', cursor: 'grab', opacity: state === 'ready' ? 1 : 0, transition: calm ? undefined : 'opacity 400ms ease-out', background: `radial-gradient(circle closest-side, transparent 80%, ${colours.halo} 87%, transparent 100%)` }}
      />
      {city && state === 'ready' && (
        <div ref={float} aria-hidden style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', transition: calm ? undefined : 'opacity 160ms' }}>
          <View style={styles.tag}>
            <Txt variant="footnote" color={color.label} style={face('semibold')} numberOfLines={1}>
              {city.name}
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
