/**
 * What a page's back button says in a browser (components/WebBack.tsx): the
 * page it goes back to.
 */

/** The tabs' own names, as their bar shows them (app/(tabs)/_layout.tsx). */
const TAB_LABELS: Record<string, string> = { index: 'Home', explore: 'Explore', saved: 'Saved', profile: 'Profile' };

type StackRoute = { key: string; name: string; state?: { index?: number; routes: Array<{ name: string }> } };

/**
 * What the page behind this one is called: the tab you came from, or the
 * page's own title. Untitled pages (a gym's, say) are just "Back".
 */
export function backLabel(routes: readonly StackRoute[], key: string | undefined, title: string | undefined): string {
  const previous = routes[routes.findIndex((route) => route.key === key) - 1];
  if (!previous) return 'Back';
  // The sign-in screen has no title of its own.
  if (previous.name === 'sign-in') return 'Sign in';
  if (previous.name === '(tabs)') {
    const tabs = previous.state;
    return TAB_LABELS[tabs?.routes[tabs.index ?? 0]?.name ?? 'index'] ?? 'Back';
  }
  return title?.trim() || 'Back';
}

/** Longer than this, a page's name on the button runs into the title in the middle of a phone's bar. */
const LONGEST = 14;
/** What fits beside the title: the name, or on a phone just "Back" for a long one, as an iPhone's own does. */
export const fittingBack = (label: string, width: number): string => (width < 500 && label.length > LONGEST ? 'Back' : label);
