/** The colours of the welcome's story, which is always on near-black, and of GymGO's mark wherever it's solid. */

export const STORY_GLOBE = { sea: '#0E0F22', land: '#8F8BFF', city: '#FFE2A0', visited: '#FFE2A0', picked: '#FFFFFF', halo: '#6E66FF40' };
export const STORY_CITY = { ground: '#1B1B26', tile: '#262633', low: '#4A45B8', high: '#C9C6FF', gold: '#FFD98A' };

export interface MarkColours {
  top: string;
  foot: string;
  edge: string;
  /** What its colour is multiplied by deep in the ribbon's folds, in light rather than a screen's numbers. */
  fold: readonly [number, number, number];
  /** The folds' colour where it's drawn flat. */
  crease: string;
}
/** GymGO's mark on the dark: the white ribbon of the logo, its folds blue. */
export const MARK: MarkColours = { top: '#FFFFFF', foot: '#E3E1FF', edge: '#5B4BFF', fold: [0.12, 0.2, 0.98], crease: '#5C78FF' };
/** On a light page, where white would be lost: the app icon's blue. */
export const MARK_LIGHT: MarkColours = { top: '#7088FF', foot: '#4A35F0', edge: '#2C1BB0', fold: [0.16, 0.1, 0.5], crease: '#2414A0' };
/** Pro's. */
export const MARK_PRO: MarkColours = { top: '#9C95FF', foot: '#4B2FF0', edge: '#8A80FF', fold: [0.16, 0.1, 0.55], crease: '#2A14A8' };
/** The mark's on a page of this theme. */
export const markFor = (scheme: string): MarkColours => (scheme === 'dark' ? MARK : MARK_LIGHT);
