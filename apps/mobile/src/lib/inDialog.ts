/**
 * Whether a key press or focus is a dialog's (GymPal, a sort or time choice) rather than the page's under it, in a
 * browser. A Modal takes focus on its own frame as it opens, round the element marked aria-modal rather than inside
 * it, so where the key was pressed can be either: inside it, or the frame holding it.
 */
export function inDialog(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element || typeof element.closest !== 'function') return false;
  return element.closest('[aria-modal="true"]') !== null || element.querySelector('[aria-modal="true"]') !== null;
}
