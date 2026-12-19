/**
 * WebKit clears what a website keeps (its storage, photos and all) after a week of using Safari, or any browser on an
 * iPhone or iPad, without visiting it; a website opened from the Home Screen, or the Dock on a Mac, is spared. On the
 * limited website saved gyms, trips, measurements and progress photos are kept only there, so where that applies
 * they say so.
 */

import { Platform } from 'react-native';

type Browser = { agent: string; platform: string; touchPoints: number; ownWindow: boolean };

/** The line for this browser, or null where it doesn't clear a website's storage like that. */
export function weekAwayFor({ agent, platform, touchPoints, ownWindow }: Browser): string | null {
  if (ownWindow) return null;
  // An iPad's browser says it's a Mac, with a touch screen. A Home Screen web app has its own storage, apart from
  // the browser's, so nothing saved in the browser moves over.
  if (/iPhone|iPad|iPod/.test(agent) || (platform === 'MacIntel' && touchPoints > 1))
    return 'On an iPhone or iPad, the browser can clear what GymGO keeps here after a week without a visit. Added to your Home Screen, GymGO isn’t cleared that way, but it starts empty.';
  if (/Macintosh/.test(agent) && /Version\/[\d.]+.* Safari\//.test(agent) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(agent))
    return 'Safari can clear what GymGO keeps here after a week without a visit.';
  return null;
}

let line: string | null | undefined;

/** `text`, followed by the week-away line where this browser needs it. */
export function andWeekAway(text: string): string {
  if (line === undefined) {
    line =
      Platform.OS === 'web' && typeof navigator !== 'undefined' && typeof window !== 'undefined'
        ? weekAwayFor({
            agent: navigator.userAgent,
            platform: navigator.platform,
            touchPoints: navigator.maxTouchPoints,
            ownWindow: (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true,
          })
        : null;
  }
  return line ? `${text} ${line}` : text;
}
