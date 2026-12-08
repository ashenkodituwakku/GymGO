/**
 * Whether the tab a part is drawn in is the one showing, set by the tab bar's HeldWhileAway (lib/app-state.tsx).
 * One object per tab that never changes, so reading it draws nothing again; whoever needs to know when it changes
 * listens. Outside the tabs (a page of the stack) there's none: always showing.
 */

import { createContext } from 'react';

export interface ScreenShown {
  now: boolean;
  readonly listeners: Set<() => void>;
}

export const ScreenShownContext = createContext<ScreenShown | null>(null);
