/**
 * In a browser, Tab scrolls a control just into the window, and at the foot
 * of a page that put it behind what floats there (the tab bar, GymPal's
 * button, Customise Home's editing bar), which hid most of it. This sets the
 * page's bottom scroll padding as deep as the highest of them, measured where
 * they are (just after arrival, again once GymPal's button has popped in, and when
 * the window changes size), and at least `least`, so Tab brings a control up
 * clear of them all.
 */

import { useEffect } from 'react';
import { Platform } from 'react-native';

export function useClearOfFloaters(node: { current: unknown }, least = 0) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const fit = () => {
      const page = node.current as HTMLElement | null;
      if (!page?.getBoundingClientRect || !page.style) return;
      const box = page.getBoundingClientRect();
      const tops = Array.from(document.querySelectorAll<HTMLElement>('[data-gympal-launcher], [data-glass="bar"], [data-workout-bar]'))
        .map((each) => each.getBoundingClientRect())
        .filter((each) => each.width > 0 && each.top < box.bottom && each.bottom > box.bottom - 240 && each.right > box.left && each.left < box.right)
        .map((each) => Math.round(box.bottom - each.top + 8));
      page.style.scrollPaddingBottom = `${Math.max(least, 0, ...tops)}px`;
    };
    // Measured just after the page has drawn, not as it arrives: reading where things are then made the
    // browser lay the whole new page out in the middle of opening it (a long log's Progress, the library).
    const soon = setTimeout(fit, 250);
    const later = setTimeout(fit, 1200);
    window.addEventListener('resize', fit);
    return () => {
      clearTimeout(soon);
      clearTimeout(later);
      window.removeEventListener('resize', fit);
    };
  }, [node, least]);
}
