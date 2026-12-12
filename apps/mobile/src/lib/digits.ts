/**
 * Which characters of a number as shown (or any short line) changed, for
 * the new digits to arrive one after another while the rest hold still
 * (components/craft.tsx's usePopDigits). What it starts with in common
 * (≈, a currency sign) stays; the rest is lined up from the right, as
 * numbers are, so 95 to 105 brings in the 1 and the 0 and keeps the 5.
 */
export function changedFromRight(before: string, now: string): boolean[] {
  const was = Array.from(before);
  const chars = Array.from(now);
  let same = 0;
  while (same < was.length && same < chars.length && was[same] === chars[same]) same += 1;
  const shift = chars.length - was.length;
  return chars.map((char, at) => at >= same && (at - shift < same || was[at - shift] !== char));
}
