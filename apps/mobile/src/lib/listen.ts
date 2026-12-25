/**
 * Listening for a set said aloud (components/QuickLog.tsx), in a browser
 * that can turn speech into words (Chrome, Edge and Safari can; Firefox
 * can't). The browser does the hearing, and GymGO gets only the words.
 * A phone app has no button for it: the keyboard's own dictation fills the
 * same field.
 */

import { Platform } from 'react-native';

/**
 * Off until the owner says go, as ads are (lib/ads.ts ADS_LIVE): some
 * browsers send what they hear to their maker (Google, Apple) to turn it
 * into words, which the Privacy Policy doesn't say yet, and the website's
 * headers keep the microphone shut. What turning it on takes is in
 * docs/HANDOFF.md, under Quick log.
 */
export const LISTEN_LIVE = false;

interface Alternative {
  transcript: string;
}
interface Result {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: Alternative;
}
interface ResultEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: Result };
}
interface Recogniser {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: ResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecogniserClass = new () => Recogniser;

function recogniser(): RecogniserClass | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const scope = window as unknown as { SpeechRecognition?: RecogniserClass; webkitSpeechRecognition?: RecogniserClass };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

/** Whether to offer the microphone: switched on, in a browser that can listen. */
export const canListen = (): boolean => LISTEN_LIVE && recogniser() !== null;

/** Why listening stopped without words: no microphone allowed, nothing heard, or something else. */
export type ListenTrouble = 'blocked' | 'silence' | 'other';

/**
 * Listens once: what's heard so far as it comes (`onWords`), then the
 * whole of it when the speaker stops (`onDone`), or why not (`onTrouble`).
 * Returns a way to stop early, which keeps what was heard.
 */
export function listen(handlers: {
  onWords: (text: string) => void;
  onDone: (text: string) => void;
  onTrouble: (trouble: ListenTrouble) => void;
  onEnd: () => void;
}): () => void {
  const Class = recogniser();
  if (!Class) {
    handlers.onTrouble('other');
    handlers.onEnd();
    return () => undefined;
  }
  const heard = new Class();
  heard.lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-AU';
  heard.interimResults = true;
  heard.continuous = false;
  heard.maxAlternatives = 1;
  let finalText = '';
  let latest = '';
  let finished = false;
  heard.onresult = (event) => {
    let interim = '';
    for (let at = event.resultIndex; at < event.results.length; at += 1) {
      const result = event.results[at]!;
      const words = result[0]?.transcript ?? '';
      if (result.isFinal) finalText += words;
      else interim += words;
    }
    latest = (finalText + interim).trim();
    handlers.onWords(latest);
  };
  heard.onerror = (event) => {
    finished = true;
    handlers.onTrouble(event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'blocked' : event.error === 'no-speech' ? 'silence' : 'other');
  };
  heard.onend = () => {
    if (!finished) {
      finished = true;
      const text = (finalText || latest).trim();
      if (text) handlers.onDone(text);
      else handlers.onTrouble('silence');
    }
    handlers.onEnd();
  };
  try {
    heard.start();
  } catch {
    finished = true;
    handlers.onTrouble('other');
    handlers.onEnd();
  }
  return () => {
    try {
      heard.stop();
    } catch {
      // Already stopped.
    }
  };
}
