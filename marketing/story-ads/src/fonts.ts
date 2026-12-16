/**
 * Inter (and Permanent Marker, for anything handwritten), loaded before
 * anything renders (captions, and the words painted on 3D signs, which are
 * drawn once onto canvases and so must not be drawn in a fallback font).
 * Every frame waits for them.
 */

import { useEffect, useState } from 'react';
import { cancelRender, continueRender, delayRender, staticFile } from 'remotion';

let ready = false;
const FACES: Array<[string, string]> = [
  ['Inter_900Black.otf', '900'],
  ['Inter_800ExtraBold.ttf', '800'],
  ['Inter_700Bold.ttf', '700'],
  ['Inter_600SemiBold.ttf', '600'],
];
const handle = typeof window !== 'undefined' ? delayRender('Loading Inter') : null;
export const fontsLoaded: Promise<void> =
  typeof window === 'undefined'
    ? Promise.resolve()
    : Promise.all([
        ...FACES.map(([file, weight]) => new FontFace('Inter', `url(${staticFile(`fonts/${file}`)})`, { weight }).load().then((face) => document.fonts.add(face))),
        new FontFace('Permanent Marker', `url(${staticFile('fonts/PermanentMarker-Regular.woff2')})`).load().then((face) => document.fonts.add(face)),
      ]).then(
        () => {
          ready = true;
          if (handle !== null) continueRender(handle);
        },
        (error) => cancelRender(error),
      );

export const fontsReady = () => ready;

/** True once Inter is in. */
export function useFonts(): boolean {
  const [ok, setOk] = useState(ready);
  useEffect(() => {
    if (ok) return;
    let live = true;
    fontsLoaded.then(() => live && setOk(true));
    return () => {
      live = false;
    };
  }, [ok]);
  return ok;
}
