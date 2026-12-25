/**
 * The device asking for solid surfaces: Reduce Transparency (iPhone, iPad,
 * Mac and browsers that report it), Increase Contrast (an iPhone's or
 * iPad's own; browsers' prefers-contrast: more; Android's high-contrast
 * text) or Windows' High
 * Contrast themes (forced-colors: active, where the browser picks every
 * colour but keeps each one's transparency, so glass showed the map behind
 * its labels in the system's colours). Apple's guidelines
 * ask that both have an answer; GymGO's is to draw its Liquid Glass solid
 * while either is on (theme.ts setSolidAsked). Watched from the start, and
 * followed live when the setting changes.
 */

import { AccessibilityInfo, Platform } from 'react-native';
import { setSolidAsked } from './theme';

let started = false;

export function watchSystemSolid(): void {
  if (started) return;
  started = true;
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const queries = ['(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)', '(forced-colors: active)'].map((query) => window.matchMedia(query));
    const update = () => setSolidAsked(queries.some((query) => query.matches));
    for (const query of queries) query.addEventListener?.('change', update);
    update();
    return;
  }
  const native = AccessibilityInfo as typeof AccessibilityInfo & { isHighTextContrastEnabled?: () => Promise<boolean> };
  let transparency = false;
  let contrast = false;
  const update = () => setSolidAsked(transparency || contrast);
  if (Platform.OS === 'ios') {
    void AccessibilityInfo.isReduceTransparencyEnabled().then((on) => {
      transparency = on;
      update();
    });
    AccessibilityInfo.addEventListener('reduceTransparencyChanged', (on) => {
      transparency = on;
      update();
    });
    // And Increase Contrast, which React Native calls darker system colours.
    void AccessibilityInfo.isDarkerSystemColorsEnabled().then((on) => {
      contrast = on;
      update();
    });
    AccessibilityInfo.addEventListener('darkerSystemColorsChanged', (on) => {
      contrast = on;
      update();
    });
  }
  if (Platform.OS === 'android' && native.isHighTextContrastEnabled) {
    void native.isHighTextContrastEnabled().then((on) => {
      contrast = on;
      update();
    });
    AccessibilityInfo.addEventListener('highTextContrastChanged' as 'change', (on: boolean) => {
      contrast = on;
      update();
    });
  }
}
