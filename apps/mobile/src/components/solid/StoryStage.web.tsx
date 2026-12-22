/**
 * The welcome's story in 3D (web): one canvas filling the page, played by
 * scrolling. You fly through GymGO's mark, out over the world, down to a bar
 * whose plates slide on as you go, and past a year of training rising as a
 * city, to the mark again. It follows the scroll a little behind, so a mouse
 * wheel's steps glide.
 *
 * It draws only while it's catching up, or while the mark turns at the top
 * and the end. With Reduce Motion each chapter is there, finished. A browser
 * that can't do it gets the flat pictures (StoryFlat).
 */

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useCalm } from '@/components/motion';
import { activeCities } from '@/lib/places';
import { barCorners, barMesh, LARGEST, loadPlates, plateMesh, plateNumber } from '@/lib/solid/barbell';
import { citiesMesh, earthMesh } from '@/lib/solid/globe';
import { markCorners, markMesh } from '@/lib/solid/mark';
import { distanceFor, type Vec3 } from '@/lib/solid/matrix';
import { cityCorners, skyline, skylineMesh } from '@/lib/solid/skyline';
import { CHAPTERS, chapterAt, ease, exampleYear, OPENING, platesOn, poseOf, type Chapter } from '@/lib/solid/story';
import type { StoryStageProps } from './StoryStage';
import { StoryFlat } from './StoryFlat';
import { MARK, STORY_CITY, STORY_GLOBE } from './storyLook';
import type { Camera, Look, Part, Sign, SolidView } from './view';

const ZERO: Vec3 = [0, 0, 0];
/** The mark's light, polished metal in a dark studio; and the world's, a low sun. */
const METAL: Look = { sky: [0.5, 0.53, 0.62], bounce: [0.2, 0.2, 0.28], shadow: 0, key: 0.95, shine: 0.16, studio: 1.5, towards: [0.42, 0.78, 0.46] };
const NIGHT: Look = { sky: [0.2, 0.21, 0.32], bounce: [0.12, 0.12, 0.2], shadow: 0, key: 1.15, shine: 0, studio: 0, towards: [0.7, 0.55, 0.6] };
const mixed = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** From the one light to the other, as you go through the mark. */
const lightAt = (t: number): Look => ({ sky: mixed(METAL.sky, NIGHT.sky, t), bounce: mixed(METAL.bounce, NIGHT.bounce, t), shadow: 0, key: METAL.key + (NIGHT.key - METAL.key) * t, shine: METAL.shine! * (1 - t), studio: METAL.studio, towards: mixed(METAL.towards!, NIGHT.towards!, t) });
/** The world as it waits beyond the mark: this many times smaller, so it's near enough to be seen through it. */
const BEYOND = 0.3;
const FREE = { pitchMin: -1.4, pitchMax: 1.4, yaw: 0, pitch: 0 };

export function StoryStage({ index, wide, ref }: StoryStageProps) {
  const calm = useCalm();
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const run = useRef<() => void>(() => undefined);
  const want = useRef({ at: 0, charge: 0, wide, calm });
  want.current.wide = wide;
  want.current.calm = calm;
  useImperativeHandle(
    ref,
    () => ({
      scrub: (at) => {
        want.current.at = at;
        run.current();
      },
      charge: (share) => {
        want.current.charge = share;
        run.current();
      },
    }),
    [],
  );

  useEffect(() => {
    let gone = false;
    let view: SolidView | null = null;
    import('./view').then(
      ({ SolidView }) => {
        if (gone || !canvas.current) return;
        try {
          const node = canvas.current;
          const year = new Date().getFullYear() - 1;
          const city = skyline(exampleYear(year), year, 'lifted', new Date(), 4);
          const load = loadPlates([25, 20, 15, 10], 'kg');
          const made: Partial<Record<string, Float32Array>> = {};
          const kept = (key: string, make: () => Float32Array) => (made[key] ??= make());
          const globeFit: Vec3[] = [[-1.08, 0, 0], [1.08, 0, 0], [0, 1.08, 0], [0, -1.08, 0], [0, 0, 1.08]];
          const settings: Record<Chapter, { camera: Camera; scene: { middle: Vec3; reach: number; ground: number }; look: Look }> = {
            open: { camera: { ...FREE, target: ZERO, fit: markCorners(), fov: 0.5 }, scene: { middle: ZERO, reach: 0.9, ground: -9 }, look: METAL },
            find: { camera: { ...FREE, target: ZERO, fit: globeFit, fov: 0.5 }, scene: { middle: ZERO, reach: 1.5, ground: -9 }, look: NIGHT },
            train: { camera: { ...FREE, target: [0.42, 0, 0], fit: barCorners(), fov: 0.42 }, scene: { middle: ZERO, reach: 1.4, ground: -LARGEST - 0.004 }, look: { sky: [0.5, 0.52, 0.6], bounce: [0.16, 0.16, 0.22], shadow: 0.6, key: 0.95 } },
            year: { camera: { ...FREE, target: [0, 1, 0], fit: cityCorners(city), fov: 0.5 }, scene: { middle: ZERO, reach: 27, ground: 0 }, look: { sky: [0.46, 0.48, 0.58], bounce: [0.18, 0.18, 0.26], shadow: 0.5, key: 0.95 } },
            begin: { camera: { ...FREE, target: ZERO, fit: markCorners(), fov: 0.5 }, scene: { middle: ZERO, reach: 0.9, ground: -9 }, look: METAL },
          };
          const canvasView = new SolidView(node, settings.open.camera, settings.open.scene, () => false);
          view = canvasView;
          // Scrolled, not dragged: a finger on it scrolls the page.
          node.style.touchAction = 'auto';
          node.addEventListener('webglcontextlost', () => !gone && setState('flat'));

          const still = () => want.current.calm;
          const world = (offset: Vec3, size: number): Part[] => [
            { key: 'earth', mesh: kept('earth', () => earthMesh(STORY_GLOBE)), offset, size },
            { key: 'cities', mesh: kept('cities', () => citiesMesh(activeCities().map(({ id, name, centre }) => ({ id, name, centre, gyms: 1, visited: false })), STORY_GLOBE, null, STORY_GLOBE.picked)), offset, size },
          ];
          const mark = (): Part => ({ key: 'mark', mesh: kept('mark', () => markMesh(MARK)), offset: ZERO });
          const parts = (chapter: Chapter, play: number, beside: number): Part[] => {
            if (chapter === 'begin') return [mark()];
            if (chapter === 'open') {
              if (play <= 0 || still()) return [mark()];
              // The world, where its own chapter starts from as this one ends.
              const aspect = node.clientWidth / Math.max(1, node.clientHeight);
              const last = poseOf('open', 1);
              const from = distanceFor(markCorners(), ZERO, 0, 0, 0.5, aspect) * last.near * beside;
              const off = distanceFor(globeFit, ZERO, 0, 0, 0.5, aspect) * poseOf('find', 0).near * beside;
              return [mark(), ...world([OPENING[0], 0, from - off * BEYOND], BEYOND * play)];
            }
            if (chapter === 'find') return world(ZERO, 1);
            if (chapter === 'year') return [{ key: 'city', mesh: kept('city', () => skylineMesh(city, STORY_CITY)), offset: ZERO }];
            const on = platesOn(play, load.length);
            return [
              { key: 'bar', mesh: kept('bar', barMesh), offset: ZERO },
              ...load.flatMap((plate, at): Part[] => {
                if (on[at]! <= 0.01) return [];
                const mesh = kept(`plate${at}`, () => plateMesh(plate, 'kg'));
                const x = plate.x + (1 - on[at]!) * 0.75;
                const size = Math.min(1, on[at]! * 2.2);
                return [{ key: `p${at}`, mesh, offset: [x, 0, 0], size }, { key: `q${at}`, mesh, offset: [-x, 0, 0], size }];
              }),
            ];
          };
          const signs = (chapter: Chapter): Sign[] =>
            chapter !== 'train'
              ? []
              : load.flatMap((plate, at) => {
                  const place = plateNumber(plate, load[at + 1]);
                  if (!place) return [];
                  const half = place.height / 2;
                  return [1, -1].map((way): Sign => ({ text: String(plate.weight), middle: [place.x, place.up * way, 0], across: (across) => [0, 0, -half * across * way], up: [0, half * way, 0], colour: plate.weight === 15 ? '#26282C' : '#FFFFFF', weight: 800, on: `p${at}` }));
                });

          let shown: Chapter | null = null;
          let at = want.current.at;
          let turned = 0;
          canvasView.animate(() => false);
          const step = (seconds: number): boolean => {
            const { at: to, charge, wide: beside, calm } = want.current;
            at = calm ? to : at + (to - at) * (1 - Math.exp(-Math.min(0.1, seconds) * 9));
            if (Math.abs(to - at) < 0.0004) at = to;
            const { chapter, t } = chapterAt(at);
            // With Reduce Motion, each as it is in the middle of its chapter.
            const pose = poseOf(chapter, calm ? (chapter === 'open' ? 0.2 : chapter === 'begin' ? 1 : 0.76) : t);
            if (chapter !== shown) {
              shown = chapter;
              const place = settings[chapter];
              canvasView.setScene(place.camera, place.scene);
              canvasView.setLook(place.look);
              canvasView.setSigns(signs(chapter));
            }
            if (chapter === 'open') canvasView.setLook(lightAt(calm ? 0 : ease(t, 0.62, 1)));
            const turns = chapter === 'open' || chapter === 'begin';
            // The mark sways where it waits, and spins up as it's held.
            if (turns && !calm) turned += Math.min(0.1, seconds) * (0.7 + charge * charge * 22);
            const sway = calm || !turns ? 0 : chapter === 'begin' ? (charge > 0.02 ? turned : Math.sin(turned) * 0.32) : Math.sin(turned) * 0.12 * (1 - ease(t, 0, 0.6));
            if (charge <= 0.02 && chapter === 'begin') turned %= Math.PI * 2;
            canvasView.rise = chapter === 'year' ? pose.play : 1;
            // Beside the words on a wide page; over them on a phone. In the middle to go through the mark.
            const centre = calm ? 1 : chapter === 'open' ? 1 - ease(t, 0.3, 0.75) : chapter === 'find' ? ease(t, 0, 0.42) : 1;
            canvasView.shift = beside ? [(chapter === 'year' ? 0.46 : 0.42) * centre, 0] : [0, 0.3 * centre];
            const back = beside ? { open: 1.42, find: 1.42, train: 1.75, year: 2.05, begin: 1.42 }[chapter] : 1.12;
            canvasView.pose({ yaw: pose.yaw + sway + (beside && chapter === 'train' ? 0.26 * ease(t, 0, 0.6) : 0), pitch: pose.pitch, target: pose.target, near: pose.near * back * (1 - charge * 0.18) });
            node.style.opacity = pose.shown.toFixed(3);
            canvasView.setParts(parts(chapter, pose.play, back));
            return at !== to || (turns && !calm && pose.shown > 0 && document.visibilityState === 'visible');
          };
          run.current = () => canvasView.animate(step);
          run.current();
          const seen = () => run.current();
          document.addEventListener('visibilitychange', seen);
          stop.current = () => document.removeEventListener('visibilitychange', seen);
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
      stop.current();
      view?.destroy();
    };
  }, []);
  const stop = useRef<() => void>(() => undefined);
  useEffect(() => run.current(), [wide, calm]);

  if (state === 'flat') return <StoryFlat index={index} wide={wide} />;
  return (
    <canvas
      ref={canvas}
      aria-hidden
      data-chapter={CHAPTERS[index]}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
    />
  );
}
