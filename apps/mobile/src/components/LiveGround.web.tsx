/**
 * A page that moves behind its cards, in a look that has one (Daylight,
 * Aurora, Retro, Liquid): see ground/liveGround.ts, which comes only when
 * one of them is in use. Laid first inside a page whose still background
 * (theme.ts ambientGlow) is already drawn.
 */

import { useEffect, useRef, useState } from 'react';
import { ACCENTS, currentLook, currentTheme, glassLevel } from '@/lib/theme';
import { useGlassLevel } from './Glass';
import { useCalm } from './motion';
import { useThemeVersion } from './Redrawn';

export function LiveGround() {
  const version = useThemeVersion();
  useGlassLevel();
  const calm = useCalm();
  const home = useRef<HTMLDivElement | null>(null);
  const [seen, setSeen] = useState(false);
  const kind = glassLevel() === 0 && !currentLook().backdrop ? undefined : currentLook().live;
  const { scheme, accent } = currentTheme();
  const brand = ACCENTS[accent][scheme].brand;

  // Only the page on screen: the tabs behind it, and pages under it, are out of sight.
  useEffect(() => {
    const at = home.current;
    if (!kind || !at || typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting));
    watch.observe(at);
    return () => watch.disconnect();
  }, [kind]);

  useEffect(() => {
    if (!kind || !seen) return;
    let stop: (() => void) | null = null;
    let gone = false;
    void import('./ground/liveGround').then(
      ({ showGround }) => {
        if (!gone && home.current) stop = showGround(home.current, { kind, scheme, brand }, calm);
      },
      () => undefined,
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, [kind, seen, scheme, brand, calm, version]);

  if (!kind) return null;
  return <div ref={home} aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }} />;
}
