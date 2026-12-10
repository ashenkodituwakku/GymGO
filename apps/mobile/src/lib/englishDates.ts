/**
 * GymGO is written in English, so its dates are too. On a phone or browser set to another language, a date was
 * written in that language ("MITTWOCH, 9. DEZEMBER" over "Good morning"). Where the code gives no locale, a date
 * now takes English in the device's own region: German settings get "Wednesday, 9 December" with Germany's clock,
 * and British English where English has no form of its own for the region. A device in English is left as it is,
 * and numbers are left too: they read the same in English. Runs first (index.ts), before anything formats a date.
 */

/** English in the region of this device locale ("de-DE" → "en-DE"); null when the device is in English already. */
export function englishLocale(device: string): string | null {
  const parts = device.replace(/_/g, '-').split('-');
  const language = parts[0]?.toLowerCase();
  if (!language || language === 'en') return null;
  const region = parts.slice(1).find((part) => /^[A-Za-z]{2}$|^\d{3}$/.test(part));
  const wanted = region ? `en-${region.toUpperCase()}` : 'en-GB';
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([wanted]).length ? wanted : 'en-GB';
  } catch {
    return 'en-GB';
  }
}

type DateLocales = string | string[] | undefined;

let applied = false;

/** Dates with no locale given take English in the device's region, when the device isn't in English. */
export function applyEnglishDates(device: string = deviceLocale()): void {
  const english = englishLocale(device);
  if (!english || applied) return;
  applied = true;
  const date = Date.prototype as unknown as Record<'toLocaleDateString' | 'toLocaleTimeString' | 'toLocaleString', (locales?: DateLocales, options?: Intl.DateTimeFormatOptions) => string>;
  for (const name of ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString'] as const) {
    const original = date[name];
    date[name] = function (this: Date, locales?: DateLocales, options?: Intl.DateTimeFormatOptions) {
      return original.call(this, locales ?? english, options);
    };
  }
  const Original = Intl.DateTimeFormat;
  const English = function (locales?: DateLocales, options?: Intl.DateTimeFormatOptions) {
    return new Original(locales ?? english, options);
  } as unknown as typeof Intl.DateTimeFormat;
  Object.defineProperty(English, 'prototype', { value: Original.prototype });
  English.supportedLocalesOf = Original.supportedLocalesOf;
  Intl.DateTimeFormat = English;
}

/** The device's own locale, as dates would have used it ("de-DE", "en-AU"). */
function deviceLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return 'en';
  }
}
