/**
 * The rep counter's eyes (web): the camera, and the model that finds your
 * joints in each picture. Everything runs in this browser. The pictures are
 * looked at and let go; nothing is recorded, kept or sent.
 *
 * The engine and the model (about 8 MB) are GymGO's own copies, fetched from
 * wherever the app came from the first time you count, and kept by the
 * browser after that. The version matters: from 1.0 the engine reports its
 * use to Google, and this one doesn't (repEyes.test.ts checks).
 */

import { Asset } from 'expo-asset';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Spot } from '@/lib/repCounter';

const ENGINE = { asset: require('@mediapipe/tasks-vision/vision_wasm_internal.wasm') as number, bytes: 11_153_617 };
const MODEL = { asset: require('../../assets/pose/pose_landmarker_lite.task') as number, bytes: 5_777_746 };

export const canSee = (): boolean => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof WebAssembly !== 'undefined';

async function fetched({ asset, bytes }: { asset: number; bytes: number }, onBytes: (sofar: number) => void, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(Asset.fromModule(asset).uri, { signal });
  if (!response.ok || !response.body) throw new Error(`answered ${response.status}`);
  let into = new Uint8Array(bytes);
  let at = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return at === into.length ? into : into.slice(0, at);
    if (at + value.length > into.length) {
      const more = new Uint8Array(at + value.length + 1_000_000);
      more.set(into);
      into = more;
    }
    into.set(value, at);
    at += value.length;
    onBytes(at);
  }
}

let ready: Promise<PoseLandmarker> | null = null;

/** The model, loaded once and kept for the next set. `onProgress` from 0 to 1. */
export function wakeEyes(onProgress: (part: number) => void, signal: AbortSignal): Promise<PoseLandmarker> {
  ready ??= (async () => {
    const got = [0, 0];
    const say = () => onProgress(Math.min(1, (got[0]! + got[1]!) / (ENGINE.bytes + MODEL.bytes)));
    const [{ PoseLandmarker: Landmarker }, loader, engine, model] = await Promise.all([
      import('@mediapipe/tasks-vision'),
      import('@mediapipe/tasks-vision/vision_wasm_internal.js'),
      fetched(ENGINE, (sofar) => ((got[0] = sofar), say()), signal),
      fetched(MODEL, (sofar) => ((got[1] = sofar), say()), signal),
    ]);
    const url = URL.createObjectURL(new Blob([engine], { type: 'application/wasm' }));
    // Text either way: a bundler may wrap what a plain module exports.
    const script = typeof loader === 'string' ? loader : loader.default;
    const start = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }));
    const make = (delegate: 'GPU' | 'CPU') =>
      Landmarker.createFromOptions({ wasmLoaderPath: start, wasmBinaryPath: url }, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numPoses: 1 });
    try {
      return await make('GPU').catch(() => make('CPU'));
    } finally {
      URL.revokeObjectURL(url);
      URL.revokeObjectURL(start);
    }
  })();
  // Stopped or offline: started again next time.
  ready.catch(() => (ready = null));
  return ready;
}

/** Your joints in this picture, in its own pixels, or null when nobody's there. */
export function jointsIn(eyes: PoseLandmarker, picture: HTMLCanvasElement, ms: number): Spot[] | null {
  const found = eyes.detectForVideo(picture, ms);
  const flat = found.landmarks[0];
  const deep = found.worldLandmarks[0];
  if (!flat || !deep) return null;
  // The first eleven are the face, which counting has no use for.
  return flat.slice(11).map((point, k) => {
    const at = deep[k + 11]!;
    return { x: point.x * picture.width, y: point.y * picture.height, at: [at.x, at.y, at.z] as const, seen: point.visibility ?? 0 };
  });
}

export type CameraTrouble = 'refused' | 'none' | 'busy';

export async function openCamera(facing: 'user' | 'environment'): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
}

export function troubleOf(error: unknown): CameraTrouble {
  const name = (error as { name?: string } | null)?.name ?? '';
  return name === 'NotAllowedError' || name === 'SecurityError' ? 'refused' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'none' : 'busy';
}
