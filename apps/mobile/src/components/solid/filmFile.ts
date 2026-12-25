/**
 * Makes the workout film's video file, on this device: every picture drawn
 * by filmStage.ts, squeezed by the browser's own H.264 encoder (WebCodecs)
 * and written as an MP4 (lib/mp4.ts). Nothing is sent anywhere.
 */

import { FILM, type Film } from '@/lib/film';
import { mp4, type Mp4Sample } from '@/lib/mp4';
import { filmStage } from './filmStage';

/** Every so many pictures, one that stands on its own, so the video can be scrubbed. */
const KEY_EVERY = 60;
/** The best picture first; a phone that can't manage it gets the next. */
const TRIES = [
  { scale: 1, codec: 'avc1.640028', bitrate: 7_000_000 },
  { scale: 1, codec: 'avc1.4D0028', bitrate: 7_000_000 },
  { scale: 1, codec: 'avc1.42E028', bitrate: 8_000_000 },
  { scale: 2 / 3, codec: 'avc1.4D001F', bitrate: 4_000_000 },
  { scale: 2 / 3, codec: 'avc1.42E01F', bitrate: 4_500_000 },
] as const;

const settings = ({ scale, codec, bitrate }: (typeof TRIES)[number]): VideoEncoderConfig => ({
  codec,
  width: Math.round(FILM.width * scale),
  height: Math.round(FILM.height * scale),
  bitrate,
  framerate: FILM.fps,
  avc: { format: 'avc' },
});

let known: Promise<(typeof TRIES)[number] | null> | null = null;
/** What this browser can make, or null when it can't make a video. */
export function filmFormat(): Promise<(typeof TRIES)[number] | null> {
  known ??= (async () => {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
    for (const option of TRIES) {
      const { supported } = await VideoEncoder.isConfigSupported(settings(option)).catch(() => ({ supported: false }));
      if (supported) return option;
    }
    return null;
  })();
  return known;
}

/** A moment for the page to draw itself and answer taps. Not a timer, which a page slows down when it isn't in front. */
const breathe = () =>
  new Promise<void>((done) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      done();
    };
    channel.port2.postMessage(0);
  });

const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6 };
const TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 };
const MATRIX: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };

export async function filmFile(film: Film, options: { gym: boolean; signal: AbortSignal; onPicture: (canvas: HTMLCanvasElement, done: number) => void }): Promise<Blob> {
  const format = await filmFormat();
  if (!format) throw new Error('No video encoder');
  const config = settings(format);
  const canvas = document.createElement('canvas');
  canvas.width = config.width;
  canvas.height = config.height;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const stage = filmStage(film, { scale: format.scale, gym: options.gym });
  const samples: Mp4Sample[] = [];
  let description: Uint8Array | null = null;
  let colour: VideoColorSpaceInit | undefined;
  let failed: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, about) => {
      const made = about?.decoderConfig;
      if (made?.description && !description) {
        const from = made.description;
        description = new Uint8Array(ArrayBuffer.isView(from) ? from.buffer.slice(from.byteOffset, from.byteOffset + from.byteLength) : from.slice(0)) as Uint8Array;
        colour = made.colorSpace;
      }
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === 'key', time: chunk.timestamp });
    },
    error: (error) => (failed = error),
  });
  try {
    encoder.configure(config);
    const pictures = Math.round(film.seconds * FILM.fps);
    for (let k = 0; k < pictures; k += 1) {
      stage.draw(ctx, k / FILM.fps);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((k * 1e6) / FILM.fps), duration: Math.round(1e6 / FILM.fps) });
      encoder.encode(frame, { keyFrame: k % KEY_EVERY === 0 });
      frame.close();
      options.onPicture(canvas, (k + 1) / pictures);
      await breathe();
      // Not so far ahead of the encoder that a phone runs out of room.
      while (encoder.encodeQueueSize > 4 && !failed && !options.signal.aborted) await new Promise((done) => setTimeout(done, 4));
      if (options.signal.aborted) throw new DOMException('Stopped', 'AbortError');
      if (failed) throw failed;
    }
    await encoder.flush();
    if (failed) throw failed;
    if (!description || samples.length === 0) throw new Error('No video');
    const file = mp4(
      {
        width: config.width,
        height: config.height,
        fps: FILM.fps,
        description,
        colour: colour?.matrix ? { primaries: PRIMARIES[colour.primaries ?? ''] ?? 2, transfer: TRANSFER[colour.transfer ?? ''] ?? 2, matrix: MATRIX[colour.matrix] ?? 2, full: Boolean(colour.fullRange) } : undefined,
      },
      samples,
    );
    return new Blob([file as BlobPart], { type: 'video/mp4' });
  } finally {
    if (encoder.state !== 'closed') encoder.close();
    stage.destroy();
  }
}
