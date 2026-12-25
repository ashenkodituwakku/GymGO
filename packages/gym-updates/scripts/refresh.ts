/**
 * Brings the website's built-in gyms up to date: reads every city GymGO
 * carries on OpenStreetMap again and writes what's different (new gyms,
 * changed details, gyms gone from the map) to the file the website serves
 * beside the app, which lays it over the gyms built into it.
 *
 *     pnpm --filter @gymgo/gym-updates refresh [--older 3] [--minutes 20] [--out <file>] [--with <url>] [--wait 90] [city …]
 *
 * One city at a time, oldest first, saving after each: it can be stopped
 * and run again. A city that can't be read keeps what it had. `--older`
 * leaves cities read within that many days; `--minutes` stops after that
 * long. `--with` starts from another copy of the file too, the one on the
 * live website, say: whichever read each city last. Never fails a build: with no map to read, the file stays as it was.
 *
 * A GymGO server does the same by itself (apps/server/src/gymWatch.ts).
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PlaceReading } from '@gymgo/osm';
import { DEFAULT_OVERPASS } from '@gymgo/osm/read';
import { readPlace, readingsIn } from '@gymgo/osm/watch';
import { CARRIED_GYMS, WATCHED_PLACES, leaveOut } from '../src/index';

const args = process.argv.slice(2);
const take = (name: string, otherwise: string) => {
  const at = args.indexOf(name);
  return at < 0 ? otherwise : (args.splice(at, 2)[1] ?? otherwise);
};
const olderDays = Number(take('--older', '3'));
const minutes = Number(take('--minutes', '20'));
const out = take('--out', join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'apps', 'mobile', 'public', 'gym-updates.json'));
/** How long to wait for one map server before trying the next. */
const waitMs = Number(take('--wait', '90')) * 1000;
const also = take('--with', '');
const only = new Set(args);
const endpoints = (process.env.GYMGO_OVERPASS_URL ?? '').split(',').map((url) => url.trim()).filter(Boolean);

const readings = new Map<string, PlaceReading>();
const keep = (file: unknown) => {
  for (const reading of readingsIn(file) ?? []) {
    if (WATCHED_PLACES.some((place) => place.id === reading.place.id) && reading.place.at > (readings.get(reading.place.id)?.place.at ?? '')) readings.set(reading.place.id, reading);
  }
};
if (existsSync(out)) keep(JSON.parse(readFileSync(out, 'utf8')));
if (also) {
  await fetch(also, { signal: AbortSignal.timeout(20_000) })
    .then(async (response) => (response.ok ? keep(await response.json()) : console.log(`${also} answered ${response.status}`)))
    .catch(() => console.log(`${also} couldn't be read`));
}
const cutoff = new Date(Date.now() - olderDays * 86_400_000).toISOString();
// Those never read in any order, so a day when the map is busy doesn't always get stuck on the same few.
const draw = new Map(WATCHED_PLACES.map((place) => [place.id, Math.random()]));
const due = WATCHED_PLACES.filter((place) => (only.size === 0 || only.has(place.id)) && (readings.get(place.id)?.place.at ?? '') < cutoff).sort((a, b) =>
  (readings.get(a.id)?.place.at ?? '').localeCompare(readings.get(b.id)?.place.at ?? '') || draw.get(a.id)! - draw.get(b.id)!,
);
const save = () => writeFileSync(out, `${JSON.stringify({ version: 1, attribution: '© OpenStreetMap contributors (ODbL)', readings: WATCHED_PLACES.flatMap((place) => readings.get(place.id) ?? []) })}\n`);

if (readings.size > 0) save();
const until = Date.now() + minutes * 60_000;
let preferred: string | null = null;
let missed = 0;
for (const place of due) {
  if (Date.now() > until) break;
  try {
    const { reading, endpoint } = await readPlace(place, CARRIED_GYMS, { endpoints: endpoints.length ? endpoints : DEFAULT_OVERPASS, preferred, leaveOut, perServerMs: waitMs, log: (line) => console.log(line), retryDelayMs: 8000 });
    preferred = endpoint;
    readings.set(place.id, reading);
    save();
    missed = 0;
    console.log(`${place.id}: ${reading.added.length} new, ${reading.changed.length} changed, ${reading.gone.length} gone`);
  } catch (error) {
    missed += 1;
    console.log(`${place.id}: kept as it was (${error instanceof Error ? error.message : 'error'})`);
    // Four in a row: the map is having a bad day.
    if (missed >= 4 && only.size === 0) break;
  }
  await new Promise((done) => setTimeout(done, 3000));
}
const all = [...readings.values()];
const sum = (of: (reading: PlaceReading) => number) => all.reduce((total, reading) => total + of(reading), 0);
console.log(`${all.length} of ${WATCHED_PLACES.length} cities read: ${sum((r) => r.added.length)} new, ${sum((r) => r.changed.length)} changed, ${sum((r) => r.gone.length)} gone`);
