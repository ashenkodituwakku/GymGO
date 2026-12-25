/**
 * The workout's video (lib/film.ts), playing as it'll be shared: GymGO's
 * athlete doing your exercises in 3D, your sets under each, your totals at
 * the end. Make the video, and the browser writes the file itself; then
 * share it or save it.
 *
 * Making it and sharing it are two taps, as a browser only opens its share
 * sheet straight after one. With Reduce Motion it waits to be played.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FILM, INTRO, filmOf } from '@/lib/film';
import { haptic } from '@/lib/haptics';
import { TAP } from '@/lib/pointer';
import { canShareFile, saveFile, shareFile, shareFileName } from '@/lib/shareImage';
import { color, face, radius, shadow, space, themed } from '@/lib/theme';
import { Icon } from './Icon';
import { useCalm } from './motion';
import type { FilmStage } from './solid/filmStage';
import { Toggle } from './Toggle';
import { LiveLine, PrimaryButton, Txt } from './ui';
import type { WorkoutFilmProps } from './WorkoutFilm';

/** The preview is drawn at half size. */
const PREVIEW = 0.5;

const files = () => import('./solid/filmFile');

export const filmsHere = async (): Promise<boolean> => {
  if (typeof VideoEncoder === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return false;
  return files().then(
    async ({ filmFormat }) => (await filmFormat()) !== null,
    () => false,
  );
};

type Making = { state: 'idle' } | { state: 'making'; done: number } | { state: 'made'; file: File };

export function WorkoutFilm({ session, records, onCannot }: WorkoutFilmProps) {
  const calm = useCalm();
  const film = useMemo(() => filmOf(session, records), [session, records]);
  const [gym, setGym] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(!calm);
  const [seen, setSeen] = useState(true);
  const [making, setMaking] = useState<Making>({ state: 'idle' });
  const [said, setSaid] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const stage = useRef<FilmStage | null>(null);
  // It opens on its name, not on the dark it comes up out of.
  const clock = useRef(INTRO * 0.6);
  const stop = useRef<AbortController | null>(null);
  const cannot = useRef(onCannot);
  cannot.current = onCannot;
  useEffect(() => () => stop.current?.abort(), []);

  const show = () => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) stage.current?.draw(ctx, clock.current);
  };

  useEffect(() => {
    if (!film) return;
    let gone = false;
    import('./solid/filmStage')
      .then(async ({ filmStage, filmFonts }) => {
        await filmFonts();
        if (gone) return;
        stage.current = filmStage(film, { scale: PREVIEW, gym });
        show();
        setReady(true);
      })
      .catch(() => !gone && cannot.current());
    return () => {
      gone = true;
      stage.current?.destroy();
      stage.current = null;
    };
  }, [film, gym]);

  useEffect(() => {
    if (!canvas.current || typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting), { threshold: 0.1 });
    watch.observe(canvas.current);
    return () => watch.disconnect();
  }, []);

  const busy = making.state === 'making';
  useEffect(() => {
    if (!ready || !playing || !seen || busy || !film) return;
    let frame = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const passed = last === null ? 0 : (now - last) / 1000;
      // The video has thirty pictures a second, and so does this.
      if (last === null || passed >= 0.95 / FILM.fps) {
        last = now;
        clock.current += Math.min(0.1, passed);
        if (clock.current >= film.seconds) {
          clock.current = 0;
          // Asked for with Reduce Motion on: once through, not round and round.
          if (calm) {
            clock.current = film.seconds;
            show();
            clock.current = 0;
            setPlaying(false);
            return;
          }
        }
        show();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ready, playing, seen, busy, film, calm, gym]);

  if (!film) return null;

  const make = async () => {
    setSaid(null);
    setMaking({ state: 'making', done: 0 });
    const control = new AbortController();
    stop.current = control;
    let drawn = 0;
    try {
      const { filmFile } = await files();
      const blob = await filmFile(film, {
        gym,
        signal: control.signal,
        onPicture: (from, done) => {
          const now = performance.now();
          if (now - drawn < 90 && done < 1) return;
          drawn = now;
          const ctx = canvas.current?.getContext('2d');
          if (ctx) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.drawImage(from, 0, 0, ctx.canvas.width, ctx.canvas.height);
          }
          setMaking({ state: 'making', done });
        },
      });
      haptic.success();
      setMaking({ state: 'made', file: new File([blob], shareFileName(`workout-${film.name}`, 'mp4'), { type: 'video/mp4' }) });
    } catch (error) {
      setMaking({ state: 'idle' });
      if ((error as { name?: string }).name !== 'AbortError') setSaid('Couldn’t make the video here. You can still share the picture.');
    } finally {
      stop.current = null;
    }
  };

  const share = async (file: File) => {
    const outcome = await shareFile(file, film.name);
    setSaid(outcome === 'ready' ? `${TAP} once more to share it.` : outcome === 'failed' ? 'Couldn’t open sharing here. You can save it instead.' : null);
  };
  const save = (file: File) => {
    saveFile(file, file.name);
    setSaid('Saved to your downloads.');
  };

  const about = `A video of ${film.name}, ${film.day}: ${film.lifts.map((lift) => `${lift.name}, ${lift.line}${lift.record ? ', a new record' : ''}`).join('; ')}. ${film.time}, ${film.sets} sets${film.lifted ? `, ${film.lifted} lifted` : ''}.`;
  return (
    <View style={styles.wrap}>
      <View style={styles.frame}>
        <canvas
          ref={canvas}
          width={FILM.width * PREVIEW}
          height={FILM.height * PREVIEW}
          role="img"
          aria-label={about}
          style={{ display: 'block', width: '100%', height: '100%', opacity: ready ? 1 : 0, transition: calm ? undefined : 'opacity 320ms ease-out' }}
        />
        {ready && !busy && (
          <button
            type="button"
            aria-label={playing ? 'Pause the video' : 'Play the video'}
            onClick={() => {
              haptic.select();
              setPlaying(!playing);
            }}
            className="gymgo-film-play"
            style={{ position: 'absolute', inset: 0, border: 0, padding: 0, background: 'none', cursor: 'pointer', borderRadius: radius.sheet }}
          >
            <View style={[styles.play, playing ? styles.playCorner : styles.playMiddle]}>
              <Icon name={playing ? 'pause' : 'play'} size={playing ? 16 : 26} color="#FFFFFF" />
            </View>
          </button>
        )}
        {busy && (
          <View style={styles.progress} role="progressbar" aria-label="Making the video" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(making.done * 100)}>
            <View style={[styles.progressOn, { width: `${making.done * 100}%` }]} />
          </View>
        )}
      </View>

      {film.gym && !busy && (
        <View style={styles.row}>
          <Txt style={styles.rowText}>Show the gym’s name</Txt>
          <Toggle
            value={gym}
            onValueChange={(on) => {
              setGym(on);
              setMaking({ state: 'idle' });
              setSaid(null);
              clock.current = INTRO * 0.6;
            }}
            accessibilityLabel="Show the gym’s name"
          />
        </View>
      )}

      <View style={styles.actions}>
        {making.state === 'idle' && <PrimaryButton label="Make the video" icon="play" disabled={!ready} onPress={() => void make()} />}
        {making.state === 'making' && (
          <>
            <Txt variant="subhead" style={[face('semibold'), styles.center]}>
              {`Making the video, ${Math.round(making.done * 100)}%`}
            </Txt>
            <PrimaryButton label="Stop" tone="quiet" onPress={() => stop.current?.abort()} />
          </>
        )}
        {making.state === 'made' &&
          (canShareFile(making.file) ? (
            <>
              <PrimaryButton label="Share the video" icon="share" onPress={() => void share(making.file)} />
              <PrimaryButton label="Save it" tone="quiet" onPress={() => save(making.file)} />
            </>
          ) : (
            <PrimaryButton label="Save the video" icon="download" onPress={() => save(making.file)} />
          ))}
      </View>
      <LiveLine>
        <Txt variant="footnote" color={color.labelSecondary} style={styles.center}>
          {said ?? (making.state === 'made' ? 'Your video’s ready.' : busy ? 'Keep GymGO open while it’s made.' : `${Math.round(film.seconds)} seconds, no sound. It’s made on this device and goes nowhere until you share it.`)}
        </Txt>
      </LiveLine>
    </View>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    wrap: { gap: space[4] },
    frame: { alignSelf: 'center', width: '66%', maxWidth: 300, aspectRatio: FILM.width / FILM.height, borderRadius: radius.sheet, overflow: 'hidden', backgroundColor: '#110C2C', ...shadow.plate },
    play: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: 'rgba(10, 8, 22, 0.55)' },
    playCorner: { right: 14, bottom: 14, width: 36, height: 36 },
    playMiddle: { left: '50%', bottom: 20, width: 60, height: 60, marginLeft: -30 },
    progress: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, backgroundColor: 'rgba(255, 255, 255, 0.24)' },
    progressOn: { height: '100%', backgroundColor: '#FFFFFF' },
    row: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 52, paddingHorizontal: space[4], borderRadius: radius.xl, backgroundColor: color.card },
    rowText: { flex: 1 },
    actions: { gap: space[2] },
    center: { textAlign: 'center' },
  }),
);
