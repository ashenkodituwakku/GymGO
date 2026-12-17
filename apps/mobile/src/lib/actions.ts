/**
 * Things you can do with a gym from anywhere in the app: share it, or get
 * directions. Each says whether it worked, so the caller can explain when
 * it didn't. Invented demo gyms can't be shared or routed to.
 */

import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform, Share } from 'react-native';
import type { GymRecord } from '@gymgo/domain';
import { googleMapsSearchUrl } from './present';

export async function shareGym(record: GymRecord): Promise<ShareOutcome> {
  const { name, address, website, isDemoData } = record.location;
  if (isDemoData) return 'failed';
  const where = [address.line1, address.suburb].filter(Boolean).join(', ');
  const link = website ?? googleMapsSearchUrl(record);
  try {
    await Share.share(
      // The link on its own where it can be (an iPhone, and a browser's share sheet): Messages shows it as a link, with its preview.
      Platform.OS === 'ios' || Platform.OS === 'web' ? { message: `${name}, ${where}`, url: link, title: name } : { message: `${name}, ${where}\n${link}`, title: name },
    );
    return 'shared';
  } catch (error) {
    if (cancelled(error)) return 'cancelled';
    // A browser with no share sheet (most on a computer): copied, to paste anywhere.
    return (await copyOnWeb(`${name}, ${where}\n${link}`)) ? 'copied' : 'failed';
  }
}

/**
 * A saved workout to send: its exercises as text and its link (lib/routineLink.ts),
 * which opens it in GymGO to do or keep.
 */
export async function shareWorkoutLink(name: string, text: string, link: string): Promise<ShareOutcome> {
  try {
    // The link on its own where it can be (an iPhone, a browser's share sheet), so it shows as a link with its preview.
    await Share.share(Platform.OS === 'ios' || Platform.OS === 'web' ? { message: text, url: link, title: name } : { message: `${text}\n${link}`, title: name });
    return 'shared';
  } catch (error) {
    if (cancelled(error)) return 'cancelled';
    // A browser with no share sheet (most on a computer): the link copied, to paste anywhere.
    return (await copyOnWeb(link)) ? 'copied' : 'failed';
  }
}

/** The page last opened, and when: a double tap opens it once. */
const lastOpened = { url: '', at: 0 };
/** Taps on the same link closer together than this are one tap. */
const DOUBLE_TAP_MS = 1000;

/**
 * Opens a web page in the in-app browser (Safari's sheet on iPhone, a Chrome
 * tab on Android), or in the phone's own browser when that can't open (an
 * Android phone with no browser that does custom tabs). A double tap opens
 * it once. Unanswered, a second tap while the first was opening, or no
 * custom tabs, failed with an unhandled rejection: a warning over the app in
 * Expo Go, and nothing opened. (A browser opened the page twice.)
 */
export function openPage(url: string): void {
  const now = Date.now();
  if (url === lastOpened.url && now - lastOpened.at < DOUBLE_TAP_MS) return;
  lastOpened.url = url;
  lastOpened.at = now;
  WebBrowser.openBrowserAsync(url).catch((error: unknown) => {
    if (error instanceof Error && /already/i.test(error.message)) return;
    return Linking.openURL(url).catch(() => undefined);
  });
}

/** A browser on an iPhone or iPad (an iPad's says it's a Mac, but one with a touch screen). */
function appleTouchBrowser(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  const agent = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && (navigator.maxTouchPoints ?? 0) > 1);
}

/**
 * Directions to a place in the device's own maps: Apple Maps on an iPhone or
 * iPad, the website's there too (Safari hands its links to the Maps app), the
 * system's maps app on Android, Google Maps in any other browser.
 */
export function directionsUrl(name: string, position: { lat: number; lng: number }): string {
  const { lat, lng } = position;
  const label = encodeURIComponent(name);
  if (Platform.OS === 'ios' || appleTouchBrowser()) return `https://maps.apple.com/?daddr=${lat},${lng}&q=${label}`;
  return Platform.select({
    android: `geo:${lat},${lng}?q=${lat},${lng}(${label})`,
    default: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
  });
}

/**
 * Opens directions from directionsUrl. In a browser on an iPhone or iPad, in
 * the same tab, as a phone number is: iOS hands the link to the Maps app, and
 * a new tab for it stayed behind in Safari, empty.
 */
export async function openDirectionsUrl(url: string): Promise<void> {
  if (appleTouchBrowser() && typeof window !== 'undefined') {
    window.location.assign(url);
    return;
  }
  await Linking.openURL(url);
}

export async function openDirections(record: GymRecord): Promise<boolean> {
  const { name, position, isDemoData } = record.location;
  if (isDemoData) return false;
  try {
    await openDirectionsUrl(directionsUrl(name, position));
    return true;
  } catch {
    return false;
  }
}

/** What sharing did: handed to a share sheet, closed without sharing, copied for pasting, or neither. */
export type ShareOutcome = 'shared' | 'cancelled' | 'copied' | 'failed';

/**
 * A browser's share sheet closed without sharing (Safari on an iPhone): not a
 * failure to copy round. It was taken for one, and said "Copied" each time.
 */
function cancelled(error: unknown): boolean {
  return (error as { name?: string } | null)?.name === 'AbortError';
}

/**
 * Copies text in a browser: the clipboard API where the page may use it,
 * else the older copy command (an address without https, older Safari).
 */
async function copyOnWeb(message: string): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(message);
      return true;
    }
  } catch {
    // Not allowed here: the older way below.
  }
  try {
    const box = document.createElement('textarea');
    box.value = message;
    box.setAttribute('readonly', '');
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.appendChild(box);
    box.select();
    const done = document.execCommand('copy');
    box.remove();
    return done;
  } catch {
    return false;
  }
}

/**
 * Hands some text to the phone's share sheet. A browser without one copies
 * it instead. Says what happened: shared, copied, or neither.
 */
export async function shareText(message: string, title: string): Promise<ShareOutcome> {
  try {
    await Share.share(Platform.OS === 'ios' ? { message } : { message, title });
    return 'shared';
  } catch (error) {
    if (cancelled(error)) return 'cancelled';
    return (await copyOnWeb(message)) ? 'copied' : 'failed';
  }
}

/** What to say after sharing, if anything. */
export function shareLine(outcome: ShareOutcome): string | null {
  if (outcome === 'copied') return 'Copied, ready to paste.';
  if (outcome === 'failed') return 'Sharing isn’t available here.';
  return null;
}
