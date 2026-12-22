/**
 * A first visit to GymGO's website: whoever opens it without an account sees
 * the short welcome once (app/welcome.tsx, `visit`), where the app used to
 * ask only for a country. Remembered on the device, so it never comes twice;
 * someone who skipped it is asked for their country next time, as before.
 *
 * The app itself, and GymGO run on a computer, open on signing in instead,
 * and the whole welcome follows making an account.
 */

import { deviceStore } from './deviceStore';

export const visitStore = deviceStore<boolean>('gymgo.visited.v1', (stored) => stored === true, false);

/**
 * Whether this looks like a first visit before anything has been read
 * properly: nothing of GymGO's kept yet. Asked as the page opens, so Home
 * isn't seen for a moment first.
 */
export function looksLikeFirstVisit(store: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return store !== null && store.getItem('gymgo.visited.v1') === null && store.getItem('gymgo.prefs.v1') === null && store.getItem('gymgo.session.v1') === null;
  } catch {
    return false;
  }
}
