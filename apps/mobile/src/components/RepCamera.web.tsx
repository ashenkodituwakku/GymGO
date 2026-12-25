/**
 * The camera that counts your reps, over the whole screen: you, the lines of
 * your body as it sees them, and the count big enough to read from where
 * you're training. It says each number aloud, so you needn't look.
 *
 * It waits until you're standing still in the picture, counts, and finishes
 * by itself once you've stopped, so nothing has to be touched with a bar in
 * your hands. The pictures stay in this browser (repEyes.ts).
 */

import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { drawsPath, handsIn, type HandFrame } from '@/lib/barPath';
import { useDialogName } from '@/lib/dialogName';
import { filmed } from '@/lib/filmable';
import { haptic } from '@/lib/haptics';
import { POINT, RepCounter, SURE, type Spot, type Watching } from '@/lib/repCounter';
import { face, radius, space } from '@/lib/theme';
import { Icon, type IconName } from './Icon';
import { Pressy, useCalm } from './motion';
import type { RepCameraProps } from './RepCamera';
import { canSee, jointsIn, openCamera, troubleOf, wakeEyes, type CameraTrouble } from './repEyes';
import { LiveLine, PrimaryButton, Txt } from './ui';

export const COUNTS_REPS = canSee();

const KEEP_AWAKE = 'gymgo-rep-camera';
/** Still for this long after a rep, or out of the picture, and the set's over. */
const OVER_MS = 7000;
/** Your hands' line stays this long behind them. */
const TRAIL_MS = 2600;
/** Five minutes of pictures at 30 a second: past any set. */
const MOST_HANDS = 9000;
const WHITE = '#FFFFFF';
const SOFT = 'rgba(255, 255, 255, 0.72)';
const LINE = 'rgba(255, 255, 255, 0.85)';
const LIT = '#8F85FF';

const TROUBLE: Record<CameraTrouble, { title: string; text: string }> = {
  refused: { title: 'The camera is off for GymGO', text: 'Allow the camera for this site in your browser’s settings, then try again.' },
  none: { title: 'No camera found', text: 'This device doesn’t seem to have one GymGO can use.' },
  busy: { title: 'The camera didn’t start', text: 'Another app may be using it. Close that, then try again.' },
};

const BONES = (() => {
  const { shoulder, elbow, wrist, hip, knee, ankle } = POINT;
  const each = ([0, 1] as const).flatMap((s) => [[shoulder[s], elbow[s]], [elbow[s], wrist[s]], [shoulder[s], hip[s]], [hip[s], knee[s]], [knee[s], ankle[s]]] as Array<[number, number]>);
  return [...each, [shoulder[0], shoulder[1]], [hip[0], hip[1]]] as Array<[number, number]>;
})();

/** Say a number with a voice on this device: some of a browser's voices are read out by a server. */
function say(words: string) {
  const speech = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
  if (!speech) return;
  const voices = speech.getVoices().filter((voice) => voice.localService);
  const voice = voices.find((item) => item.default && item.lang.startsWith('en')) ?? voices.find((item) => item.lang.startsWith('en'));
  if (!voice) return;
  speech.cancel();
  const line = new SpeechSynthesisUtterance(words);
  line.voice = voice;
  line.lang = voice.lang;
  line.rate = 1.15;
  speech.speak(line);
}

type Stage = { at: 'loading'; part: number } | { at: 'offline' } | { at: 'trouble'; what: CameraTrouble } | { at: 'on' };

export function RepCamera({ exerciseId, name, trail = false, onDone, onClose }: RepCameraProps) {
  const way = filmed(exerciseId);
  const calm = useCalm();
  const dialog = useDialogName(`Counting your reps of ${name}`);
  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState<Stage>({ at: 'loading', part: 0 });
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [attempt, setAttempt] = useState(0);
  const [aloud, setAloud] = useState(true);
  const [count, setCount] = useState(0);
  const [watching, setWatching] = useState<Watching>('looking');
  /** Seconds until it finishes by itself. */
  const [ending, setEnding] = useState<number | null>(null);
  const counter = useRef<RepCounter | null>(null);
  counter.current ??= way ? new RepCounter(way.measure, way.bends) : null;
  const speaks = useRef(aloud);
  speaks.current = aloud;
  const finished = useRef(false);
  const hands = useRef<HandFrame[]>([]);
  const traced = useRef(false);
  traced.current = trail && drawsPath(exerciseId);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onDone(counter.current?.reps ?? [], hands.current);
  }, [onDone]);
  const finishNow = useRef(finish);
  finishNow.current = finish;

  useEffect(() => {
    void activateKeepAwakeAsync(KEEP_AWAKE).catch(() => undefined);
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE).catch(() => undefined);
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    const stop = new AbortController();
    let stream: MediaStream | null = null;
    let frame = 0;
    const mirrored = facing === 'user';
    const follows = drawsPath(exerciseId);
    // The other camera sees you from somewhere else: its line starts afresh.
    hands.current = [];
    const run = async () => {
      setStage({ at: 'loading', part: 0 });
      // The camera first: it's what you're asked about, and it warms up while the rest loads.
      try {
        stream = await openCamera(facing);
      } catch (error) {
        if (!stop.signal.aborted) setStage({ at: 'trouble', what: troubleOf(error) });
        return;
      }
      if (stop.signal.aborted) return stream.getTracks().forEach((track) => track.stop());
      const film = video.current!;
      film.srcObject = stream;
      await film.play().catch(() => undefined);
      let eyes: Awaited<ReturnType<typeof wakeEyes>>;
      try {
        eyes = await wakeEyes((part) => !stop.signal.aborted && setStage({ at: 'loading', part }), stop.signal);
      } catch (error) {
        if (stop.signal.aborted) return;
        console.warn('The rep counter didn’t load:', error);
        setStage({ at: 'offline' });
        return;
      }
      if (stop.signal.aborted) return;
      setStage({ at: 'on' });
      const pen = canvas.current!.getContext('2d')!;
      // One picture at a time, held still while it's read, so the lines are drawn on the very one they came from.
      const still = document.createElement('canvas');
      const hold = still.getContext('2d')!;
      let seen = -1;
      let flash = 0;
      let state: Watching = 'looking';
      let secondsLeft: number | null = null;
      const tick = () => {
        if (stop.signal.aborted) return;
        frame = requestAnimationFrame(tick);
        const reps = counter.current;
        if (!reps || film.readyState < 2 || film.currentTime === seen) return;
        seen = film.currentTime;
        const now = performance.now();
        if (still.width !== film.videoWidth || still.height !== film.videoHeight) [still.width, still.height] = [film.videoWidth, film.videoHeight];
        hold.drawImage(film, 0, 0);
        const body = jointsIn(eyes, still, now);
        if (body && follows && reps.watching === 'counting' && hands.current.length < MOST_HANDS) hands.current.push(handsIn(body, now, exerciseId));
        if (reps.see(body, now)) {
          flash = now;
          haptic.tap();
          setCount(reps.reps.length);
          if (speaks.current) say(String(reps.reps.length));
        }
        if (reps.watching !== state) {
          // Only the first time: it may lose sight of you for a moment mid-set.
          if (reps.watching === 'counting' && reps.reps.length === 0 && speaks.current) say('Go');
          setWatching((state = reps.watching));
        }
        const quiet = reps.reps.length === 0 ? 0 : now - Math.max(reps.movedAt, reps.reps[reps.reps.length - 1]!.to);
        const left = quiet > OVER_MS - 4000 ? Math.max(0, Math.ceil((OVER_MS - quiet) / 1000)) : null;
        if (left !== secondsLeft) setEnding((secondsLeft = left));
        if (left === 0) return finishNow.current();
        draw(pen, still, body, { mirrored, depth: reps.state.depth, flash: calm ? 0 : Math.max(0, 1 - (now - flash) / 420), counting: state === 'counting', hands: traced.current ? recent(hands.current, now) : [], now });
      };
      frame = requestAnimationFrame(tick);
    };
    void run();
    return () => {
      stop.abort();
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [facing, attempt, calm, exerciseId]);

  const line =
    stage.at === 'loading'
      ? stage.part > 0 && stage.part < 1
        ? `Getting ready, ${Math.round(stage.part * 100)}%`
        : 'Getting ready'
      : ending !== null
        ? `Finishing in ${ending}`
        : watching === 'looking'
          ? 'Step back until I can see all of you'
          : watching === 'settling'
            ? 'Get into position and hold still'
            : count === 0
              ? 'Go'
              : null;

  return (
    <Modal visible animationType={calm ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={styles.root} ref={dialog}>
        <video ref={video} muted playsInline aria-hidden style={{ ...FILL, objectFit: 'cover', opacity: stage.at === 'on' ? 0 : 1, transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />
        <canvas ref={canvas} aria-hidden style={FILL} />
        <View style={styles.shade} />
        <View style={styles.top}>
          <Round icon="close" label="Stop and close" onPress={onClose} />
          <Txt variant="headline" color={WHITE} numberOfLines={1} style={styles.name}>
            {name}
          </Txt>
          <Round icon="sound" label={aloud ? 'Stop counting aloud' : 'Count aloud'} off={!aloud} onPress={() => setAloud((on) => !on)} />
          <Round icon="refresh" label="Use the other camera" onPress={() => setFacing((now) => (now === 'user' ? 'environment' : 'user'))} />
        </View>

        {stage.at === 'trouble' || stage.at === 'offline' ? (
          <View style={styles.middle}>
            <Txt variant="title2" color={WHITE} style={styles.centre}>
              {stage.at === 'offline' ? 'Couldn’t get the counter' : TROUBLE[stage.what].title}
            </Txt>
            <Txt variant="subhead" color={SOFT} style={styles.centre}>
              {stage.at === 'offline' ? 'It’s downloaded the first time you use it. Check your connection, then try again.' : TROUBLE[stage.what].text}
            </Txt>
            <PrimaryButton label="Try again" onPress={() => setAttempt((n) => n + 1)} />
          </View>
        ) : (
          <View style={styles.bottom}>
            {stage.at === 'on' && (
              <View accessible accessibilityLabel={`${count} rep${count === 1 ? '' : 's'}`}>
                <Txt variant="largeTitle" color={WHITE} style={styles.count}>
                  {count}
                </Txt>
              </View>
            )}
            <LiveLine>
              {line && (
                <View style={styles.pill}>
                  <Txt variant="headline" color={WHITE} style={styles.centre}>
                    {line}
                  </Txt>
                </View>
              )}
            </LiveLine>
            {stage.at === 'on' && (
              <View style={styles.done}>
                <PrimaryButton label={count === 0 ? 'Stop' : 'Done'} onPress={finish} />
              </View>
            )}
          </View>
        )}
      </View>
    </Modal>
  );
}

function Round({ icon, label, off = false, onPress }: { icon: IconName; label: string; off?: boolean; onPress: () => void }) {
  return (
    <Pressy onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.round, off && styles.roundOff]}>
      <Icon name={icon} size={20} color={off ? SOFT : WHITE} />
    </Pressy>
  );
}

/** The last stretch of your hands' line. */
function recent(frames: readonly HandFrame[], now: number): readonly HandFrame[] {
  let from = frames.length;
  while (from > 0 && now - frames[from - 1]!.ms < TRAIL_MS) from -= 1;
  return frames.slice(from);
}

/**
 * The picture that was just looked at with your body's lines over it, so the two never drift apart however slow the
 * phone, and a bar that fills as you go through the rep.
 */
function draw(pen: CanvasRenderingContext2D, film: HTMLCanvasElement, body: Spot[] | null, { mirrored, depth, flash, counting, hands, now }: { mirrored: boolean; depth: number; flash: number; counting: boolean; hands: readonly HandFrame[]; now: number }) {
  const { canvas } = pen;
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  const [w, h] = [Math.round(canvas.clientWidth * sharp), Math.round(canvas.clientHeight * sharp)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  // The picture covers the screen, unless that would cut a lot of it off (a phone's tall picture on a computer): you
  // need to see that all of you is in it.
  const [across, down] = [w / film.width, h / film.height];
  const size = Math.max(across, down) / Math.min(across, down) > 1.6 ? Math.min(across, down) : Math.max(across, down);
  const [left, top] = [(w - film.width * size) / 2, (h - film.height * size) / 2];
  pen.fillStyle = '#08070F';
  pen.fillRect(0, 0, w, h);
  pen.save();
  if (mirrored) pen.transform(-1, 0, 0, 1, w, 0);
  pen.drawImage(film, left, top, film.width * size, film.height * size);
  pen.restore();
  if (flash > 0) {
    pen.fillStyle = `rgba(110, 98, 255, ${0.34 * flash})`;
    pen.fillRect(left, top, film.width * size, film.height * size);
  }
  const put = (spot: Spot): [number, number] => {
    const x = left + spot.x * size;
    return [mirrored ? w - x : x, top + spot.y * size];
  };
  // Under your body's lines, the one your hands have just drawn, thinning out behind them.
  if (hands.length > 1) {
    pen.lineCap = 'round';
    pen.strokeStyle = LIT;
    for (const side of [0, 1] as const)
      for (let k = 1; k < hands.length; k += 1) {
        const [a, b] = [hands[k - 1]!, hands[k]!];
        if (Math.min(a.hands[side].seen, b.hands[side].seen) < SURE || b.ms - a.ms > 300) continue;
        const fresh = Math.max(0, 1 - (now - b.ms) / TRAIL_MS);
        pen.globalAlpha = fresh * 0.9;
        pen.lineWidth = (2 + 5 * fresh) * sharp;
        pen.beginPath();
        pen.moveTo(...put(a.hands[side] as Spot));
        pen.lineTo(...put(b.hands[side] as Spot));
        pen.stroke();
      }
    pen.globalAlpha = 1;
  }
  if (body) {
    pen.lineCap = 'round';
    pen.lineWidth = 5 * sharp;
    pen.shadowColor = 'rgba(60, 40, 255, 0.9)';
    pen.shadowBlur = counting ? 16 * sharp : 0;
    pen.strokeStyle = counting ? LINE : 'rgba(255, 255, 255, 0.4)';
    for (const [a, b] of BONES) {
      const [from, to] = [body[a]!, body[b]!];
      if (Math.min(from.seen, to.seen) < SURE) continue;
      pen.beginPath();
      pen.moveTo(...put(from));
      pen.lineTo(...put(to));
      pen.stroke();
    }
    pen.fillStyle = counting ? LIT : LINE;
    pen.shadowBlur = 0;
    for (const at of new Set(BONES.flat())) {
      const spot = body[at]!;
      if (spot.seen < SURE) continue;
      const [x, y] = put(spot);
      pen.beginPath();
      pen.arc(x, y, 6 * sharp, 0, Math.PI * 2);
      pen.fill();
    }
  }
  if (counting) {
    const [tall, wide, x, foot] = [h * 0.36, 8 * sharp, w - 26 * sharp, h * 0.68];
    pen.lineCap = 'round';
    pen.lineWidth = wide;
    pen.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    pen.beginPath();
    pen.moveTo(x, foot);
    pen.lineTo(x, foot - tall);
    pen.stroke();
    if (depth > 0.02) {
      pen.strokeStyle = LIT;
      pen.beginPath();
      pen.moveTo(x, foot);
      pen.lineTo(x, foot - tall * depth);
      pen.stroke();
    }
  }
}

const FILL = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const;
const GLASS = 'rgba(20, 18, 34, 0.62)';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#08070F', overflow: 'hidden' },
  shade: { ...StyleSheet.absoluteFill, pointerEvents: 'none', experimental_backgroundImage: 'linear-gradient(180deg, rgba(8,7,15,0.62) 0%, rgba(8,7,15,0) 18%, rgba(8,7,15,0) 58%, rgba(8,7,15,0.78) 100%)' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[2], padding: space[4] },
  name: { flex: 1, textAlign: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: GLASS },
  roundOff: { opacity: 0.6 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[6], maxWidth: 420, alignSelf: 'center' },
  bottom: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: space[3], padding: space[4], paddingBottom: space[6] },
  count: { fontSize: 168, lineHeight: 176, letterSpacing: -6, ...face('bold'), fontVariant: ['tabular-nums'], textShadowColor: 'rgba(40, 24, 160, 0.7)', textShadowRadius: 28, textShadowOffset: { width: 0, height: 4 } },
  pill: { paddingHorizontal: space[5], paddingVertical: space[3], borderRadius: radius.pill, backgroundColor: GLASS, maxWidth: 360 },
  centre: { textAlign: 'center' },
  done: { width: '100%', maxWidth: 360 },
});
