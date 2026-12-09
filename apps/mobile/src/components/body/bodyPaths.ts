/**
 * The body drawings (paths.ts), fetched in a browser the first time a body is
 * drawn rather than with the first page; Explore and Home don't draw one. Once
 * the app is idle they're fetched ahead too ((tabs)/_layout.tsx), so a body is
 * usually drawn at once. A phone has them inside the app.
 */

import { useEffect, useState } from 'react';

export type BodyPaths = typeof import('./paths');

let paths: BodyPaths | null = null;
let fetching: Promise<BodyPaths> | null = null;

export function fetchBodyPaths(): Promise<BodyPaths> {
  fetching ??= import('./paths').then(
    (fetched) => (paths = fetched),
    (error: unknown) => {
      // Offline, say: the next body drawn asks again.
      fetching = null;
      throw error;
    },
  );
  return fetching;
}

/** The drawings, or null until they're here (and the body draws once they are). */
export function useBodyPaths(): BodyPaths | null {
  const [now, setNow] = useState(paths);
  useEffect(() => {
    if (now) return;
    let gone = false;
    fetchBodyPaths().then(
      (fetched) => {
        if (!gone) setNow(fetched);
      },
      () => undefined,
    );
    return () => {
      gone = true;
    };
  }, [now]);
  return now;
}
