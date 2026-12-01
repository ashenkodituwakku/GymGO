/**
 * GymPal's button, in points (GymPal.tsx): the corner button on a phone,
 * the pill on a wide screen, the tab on the edge, and how far in from the
 * screen's edge it sits. Kept here so a page can leave room for it
 * (PageScroll.tsx) and the two can't drift apart: when the button grew from
 * 52 to 60 points, the room under every page stayed at 52's.
 */
export const GYMPAL_BUTTON = 60;
export const GYMPAL_PILL = { tall: 56, wide: 176, mark: 40 };
export const GYMPAL_TAB = { wide: 42, tall: 64, mark: 32 };
export const GYMPAL_EDGE = 16;

/**
 * How high above a page's bottom edge the button reaches, whichever kind it
 * is: the tab, centred on the line of the corner button or the pill, is the
 * tallest (78 points).
 */
export const GYMPAL_REACH =
  GYMPAL_EDGE + Math.max(GYMPAL_BUTTON, GYMPAL_PILL.tall, (GYMPAL_BUTTON + GYMPAL_TAB.tall) / 2, (GYMPAL_PILL.tall + GYMPAL_TAB.tall) / 2);
