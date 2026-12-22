/**
 * Sculpts GymGO's athlete (src/lib/solid/athlete.ts) and writes it as a
 * small file the app can load at once: src/lib/solid/athleteBody.ts.
 *
 *   node_modules/.bin/tsx scripts/athlete-body.mts
 *
 * Run it again whenever the athlete's shapes change (a test says when).
 */

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sculpt } from '../src/lib/solid/athlete';
import { pack } from '../src/lib/solid/athleteFile';

const bytes = pack(sculpt());
const text = `/**
 * GymGO's athlete, sculpted: half of it, squeezed small (lib/solid/athleteFile.ts).
 * Written by scripts/athlete-body.mts; don't edit it by hand.
 */

// prettier-ignore
export const ATHLETE_BODY = '${Buffer.from(bytes).toString('base64')}';
`;
writeFileSync(join(process.cwd(), 'src/lib/solid/athleteBody.ts'), text);
console.log(`${bytes.length} bytes`);
