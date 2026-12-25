/**
 * Run on a web export (apps/mobile/dist) before it's published, by
 * web-assets.sh and online.mjs.
 *
 * The app's code comes in parts, and each names the next only once it has
 * run: the frame of the app, then Home, then the gyms built in for your part
 * of the world (apps/mobile/src/lib/builtInGyms.ts). On a phone each of
 * those was another trip to the site, one after the other. This writes into
 * index.html what the first screen always needs, so the browser fetches it
 * all at once while the largest part is still on its way.
 *
 * Usage: node scripts/web-preload.mjs <export dir>
 */

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** A name only one part's gyms have, to tell the three "gyms-….js" apart. */
const PARTS = { AU: /['"]?gold-coast['"]?:/, US: /['"]?new-york['"]?:/, EU: /['"]?london['"]?:/ };

export function preload(dist) {
  const page = join(dist, 'index.html');
  const html = readFileSync(page, 'utf8');
  if (html.includes('data-gg-preload')) return 0;
  const entry = /src="([^"]*\/_expo\/static\/js\/web\/)index-[^"]*\.js"/.exec(html);
  if (!entry) throw new Error('web-preload: no entry script in index.html');
  const base = entry[1];
  const dir = join(dist, '_expo/static/js/web');
  const files = readdirSync(dir).filter((name) => name.endsWith('.js') && !html.includes(name));
  // The app's frame (each _layout), and Home: the one index screen with the tabs' Home in it.
  const home = files.filter((name) => name.startsWith('index-') && readFileSync(join(dir, name), 'utf8').includes('Browse '));
  const first = [...files.filter((name) => name.startsWith('_layout-')), ...home];
  const gyms = {};
  for (const name of files.filter((each) => each.startsWith('gyms-'))) {
    const text = readFileSync(join(dir, name), 'utf8').slice(0, 4000);
    for (const [part, sign] of Object.entries(PARTS)) if (sign.test(text)) gyms[part] = base + name;
  }
  // The short welcome, which a first visit opens on (apps/mobile/src/lib/firstVisit.ts), and its 3D.
  const greeting = files.filter((name) => /^(welcome|view)-[0-9a-f]{32}\.js$/.test(name)).map((name) => base + name);
  if (first.length === 0 || Object.keys(gyms).length !== 3) throw new Error(`web-preload: found ${first.length} first parts and gyms for ${Object.keys(gyms).join(', ') || 'nowhere'}`);
  const links = first.map((name) => `<link rel="preload" as="script" href="${base}${name}" data-gg-preload />`).join('\n    ');
  // The gyms for the country you chose (the US until you have, as the app opens), as builtInGyms.ts sorts them.
  const which = `<script data-gg-preload>try{var g=${JSON.stringify(gyms)},k=localStorage.getItem('gymgo.prefs.v1'),c=(JSON.parse(k||'{}')||{}).country||'US',w=[g[c]||(/^(AT|CH|DE|DK|ES|FR|GB|IE|IT|NL|PT|SE)$/.test(c)?g.EU:'')].concat(k||localStorage.getItem('gymgo.visited.v1')?[]:${JSON.stringify(greeting)});w.forEach(function(h){if(!h)return;var l=document.createElement('link');l.rel='preload';l.as='script';l.href=h;document.head.appendChild(l)})}catch(e){}</script>`;
  writeFileSync(page, html.replace('</head>', `  ${links}\n    ${which}\n  </head>`));
  return first.length + 1;
}

if (process.argv[1] && process.argv[1].endsWith('web-preload.mjs')) {
  const dist = process.argv[2];
  if (!dist) {
    console.error('Usage: web-preload.mjs <export dir>');
    process.exit(1);
  }
  console.log(`Preloads ${preload(dist)} parts of the first screen`);
}
