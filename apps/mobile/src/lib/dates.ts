/**
 * Dates in words, with one formatter kept for each way of writing them.
 * `toLocaleDateString` sets a new formatter up on every call (about 60
 * times slower), and a long log's lists (Progress's history, an exercise's
 * Every time, the calendar) wrote hundreds of dates each time they drew.
 *
 * No React Native here, so it is unit-tested in Node.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * The phone's time zone, near enough to tell when it changes (a flight):
 * its UTC offsets in January and July, cheap to read where asking a
 * formatter isn't. A formatter keeps the zone it was made in, so each zone
 * gets its own.
 */
function zoneNow(): string {
  const year = new Date().getFullYear();
  return `${new Date(year, 0, 1).getTimezoneOffset()},${new Date(year, 6, 1).getTimezoneOffset()}`;
}

/** As `date.toLocaleDateString(locale, options)` (or toLocaleTimeString's, given a time), from a kept formatter. */
export function formatDate(date: Date | number | string, options: Intl.DateTimeFormatOptions, locale?: string): string {
  const key = `${locale ?? ''}|${options.timeZone ? '' : zoneNow()}|${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, formatter);
  }
  return formatter.format(typeof date === 'string' ? new Date(date) : date);
}
