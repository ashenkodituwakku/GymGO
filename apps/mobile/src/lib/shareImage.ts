/**
 * Share part of the screen as a picture: a collected card, a completed set.
 *
 * On a phone it's captured as a PNG (react-native-view-shot) and handed to
 * the share sheet (expo-sharing), so it can go to Messages, Instagram or
 * Photos. In a browser it's drawn with html2canvas, then shared where the
 * browser can share files (phones' browsers, Safari, Edge) or downloaded
 * where it can't (most desktop browsers).
 *
 * Only what's on the card goes: a gym's name, city and the card's look,
 * never the days you visited.
 */

import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import { Platform, type ViewInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { TAP } from './pointer';
import { color } from './theme';

/** `ready`: made, but the browser wouldn't share it yet (see `ready` below): the next tap shares it. */
export type ImageShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed' | 'ready';

/** "gymgo-carlton-fitness.png" */
export const imageFileName = (name: string): string => shareFileName(name, 'png');

export function shareFileName(name: string, kind: 'png' | 'mp4'): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `gymgo-${slug || 'card'}.${kind}`;
}

/**
 * The picture, in a browser: drawn by html2canvas-pro (the library
 * react-native-view-shot uses on the web, called here so the picture can
 * have the page's own background, not white behind a dark-mode card, and be
 * sharp on any screen).
 */
async function pictureOnWeb(target: unknown): Promise<Blob> {
  const html2canvas = (await import('html2canvas-pro')).default;
  const canvas = await html2canvas(target as HTMLElement, {
    useCORS: true,
    backgroundColor: color.groupedBackground,
    scale: Math.max(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1),
  });
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png'));
}

/**
 * A browser shares only in answer to a tap, and making the picture can take long enough (on an iPhone, the first time,
 * as the drawing code arrives) that Safari no longer counts the share as that tap: it refused, and the picture went to
 * your downloads instead of the share sheet. It's kept for a couple of minutes, and the next tap shares it at once.
 */
let ready: { fileName: string; file: File; at: number } | null = null;
const READY_FOR_MS = 2 * 60_000;

async function shareOnWeb(target: unknown, fileName: string, title: string): Promise<ImageShareOutcome> {
  const shares = canShareFile;
  const kept = ready;
  ready = null;
  if (kept && kept.fileName === fileName && Date.now() - kept.at < READY_FOR_MS && shares(kept.file)) {
    try {
      await navigator.share({ files: [kept.file], title });
      return 'shared';
    } catch (error) {
      if ((error as { name?: string }).name === 'AbortError') return 'cancelled';
      // Refused again: made afresh below, as before.
    }
  }
  const blob = await pictureOnWeb(target);
  const file = new File([blob], fileName, { type: 'image/png' });
  if (shares(file)) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (error) {
      const name = (error as { name?: string }).name;
      if (name === 'AbortError') return 'cancelled';
      if (name === 'NotAllowedError') {
        ready = { fileName, file, at: Date.now() };
        return 'ready';
      }
    }
  }
  saveFile(blob, fileName);
  return 'downloaded';
}

/** In a browser: into the downloads. */
export function saveFile(file: Blob, fileName: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Whether this browser can hand a file like this one to other apps. */
export function canShareFile(file: File): boolean {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { canShare?: (data: ShareData) => boolean }) : null;
  return Boolean(nav?.share && nav.canShare?.({ files: [file] }));
}

/** A file already made (a workout's video), to the share sheet. `ready`: the browser wants another tap first. */
export async function shareFile(file: File, title: string): Promise<ImageShareOutcome> {
  try {
    await navigator.share({ files: [file], title });
    return 'shared';
  } catch (error) {
    const name = (error as { name?: string }).name;
    return name === 'AbortError' ? 'cancelled' : name === 'NotAllowedError' ? 'ready' : 'failed';
  }
}

/** Capture the view and share it as a picture. */
export async function shareViewAsImage(view: RefObject<ViewInstance | null>, options: { name: string; title: string }): Promise<ImageShareOutcome> {
  const target = view.current;
  if (!target) return 'failed';
  const fileName = imageFileName(options.name);
  try {
    if (Platform.OS === 'web') return await shareOnWeb(target, fileName, options.title);
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    const uri = await captureRef(target, { format: 'png', quality: 1, result: 'tmpfile', fileName: fileName.replace(/\.png$/, '') });
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: options.title });
    return 'shared';
  } catch {
    return 'failed';
  }
}

/** What to say after trying, if anything. */
export function imageShareLine(outcome: ImageShareOutcome): string | null {
  if (outcome === 'ready') return `The picture’s ready. ${TAP} again to share it.`;
  if (outcome === 'downloaded') return 'Saved as a picture in your downloads.';
  if (outcome === 'failed') return 'Couldn’t make the picture here. Try a screenshot instead?';
  return null;
}
