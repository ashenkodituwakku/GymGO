#!/usr/bin/env node
/**
 * Renders the story ads: stills first (one from inside each shot, tiled into
 * a contact sheet to check), then the MP4, its sound brought to TikTok's
 * loudness (-14 LUFS, peaks under -1 dB), and its real spec read back.
 *
 *   node render.mjs [OneMoreSet HowMuch] [--stills-only] [--at=0.6] [--frames=12,340]
 *
 * Output in out/: <id>.mp4, stills/<id>-NN.png and <id>-sheet.png.
 * Needs the voice (voice.py) and the music (music.py, run here if missing).
 * The 3D is drawn by Chrome's software GL (ANGLE), so no GPU is needed.
 * Set REMOTION_BROWSER to a Chrome Headless Shell already on the machine.
 */

import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const scripts = join(root, '.claude', 'skills', 'explainer-video', 'scripts');
const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1];
const stillsOnly = args.includes('--stills-only');
const at = Number(option('at') ?? 0.6);
const only = option('frames')?.split(',').map(Number);
const wanted = args.filter((arg) => !arg.startsWith('--'));
const ids = wanted.length ? wanted : ['OneMoreSet', 'HowMuch'];
const browserExecutable = process.env.REMOTION_BROWSER || null;
const chromiumOptions = { gl: 'angle' };
const out = join(here, 'out');
mkdirSync(join(out, 'stills'), { recursive: true });

const sh = (command, list) => {
  const result = spawnSync(command, list, { cwd: here, encoding: 'utf8' });
  process.stdout.write(result.stdout ?? '');
  if (result.status !== 0) {
    process.stderr.write(result.stderr ?? '');
    throw new Error(`${command} failed`);
  }
  return result;
};

if (!existsSync(join(here, 'public', 'audio', 'story.wav'))) sh('python3', ['music.py']);

console.log('Bundling…');
const serveUrl = await bundle({ entryPoint: join(here, 'src', 'index.ts') });

for (const id of ids) {
  if (!existsSync(join(here, 'public', 'audio', id, 'voice.wav'))) throw new Error(`${id}: make its voice with voice.py first`);
  const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions });
  const timeline = JSON.parse(readFileSync(join(here, 'src', 'timelines', `${id}.json`), 'utf8'));
  const frames = only ?? timeline.shots.map((shot) => shot.start + Math.floor((shot.end - shot.start) * at));
  const stills = [];
  for (const [n, frame] of frames.entries()) {
    const output = join(out, 'stills', `${id}-${String(n).padStart(2, '0')}.png`);
    await renderStill({ serveUrl, composition, frame, output, browserExecutable, chromiumOptions });
    stills.push(output);
  }
  const small = stills.map((file) => file.replace(/\.png$/, '.small.png'));
  for (const [i, file] of stills.entries()) sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-vf', 'scale=270:-1', small[i]]);
  sh('bash', [join(scripts, 'contact-sheet.sh'), join(out, `${id}-sheet.png`), ...small]);
  if (stillsOnly) continue;

  const raw = join(out, `${id}.raw.mp4`);
  const file = join(out, `${id}.mp4`);
  console.log(`Rendering ${id} (${composition.durationInFrames} frames)…`);
  let last = -1;
  await renderMedia({
    serveUrl,
    composition,
    codec: 'h264',
    crf: 17,
    pixelFormat: 'yuv420p',
    audioCodec: 'aac',
    outputLocation: raw,
    browserExecutable,
    chromiumOptions,
    concurrency: 4,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 20) * 5;
      if (pct !== last) console.log(`  ${id}: ${pct}%`), (last = pct);
    },
  });
  // TikTok plays everything at about -14 LUFS: mixed to that here, so the platform doesn't squash it.
  sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', file]);
  renameSync(raw, join(out, 'stills', `${id}.raw.mp4`));
  sh('bash', [join(scripts, 'probe-mp4.sh'), file, '1080x1920', '30']);
}
