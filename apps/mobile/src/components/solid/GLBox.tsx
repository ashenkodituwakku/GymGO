/**
 * Where GymGO's 3D is drawn in the phone apps: Expo's own GL view, dressed as
 * the browser's canvas the drawing code was written for (view.ts), so a
 * phone draws the very same scene as the website, with the same light.
 *
 * Drag sideways to turn it: up and down is left to the page's scrolling, as
 * on the website. A tap is passed on to whatever's drawn.
 *
 * The GL view comes with Expo Go and with any build made since it was added;
 * an older build hasn't got it (`HAS_GL`), and whoever asked draws it flat.
 */

import { requireOptionalNativeModule } from 'expo';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { ignoringNowhere } from '@/lib/solid/phoneGl';

export const HAS_GL: boolean = requireOptionalNativeModule('ExponentGLObjectManager') !== null;

type Heard = (event: object) => void;

/** As much of a canvas as view.ts uses. */
export class PhoneCanvas {
  readonly style: Record<string, string> = {};
  clientWidth = 0;
  clientHeight = 0;
  private heard = new Map<string, Set<Heard>>();

  constructor(readonly gl: ExpoWebGLRenderingContext) {
    ignoringNowhere(gl);
  }

  getContext(): ExpoWebGLRenderingContext {
    return this.gl;
  }
  /**
   * The view sets its own number of pixels, from its size and the screen's sharpness. The numbers GL gives are from when
   * it was made and stay so when it changes size (a foldable opened), so they're only taken while they still fit.
   */
  pixels(): [number, number] {
    const { drawingBufferWidth: w, drawingBufferHeight: h } = this.gl;
    const now = [this.clientWidth, this.clientHeight].map((size) => Math.round(size * PixelRatio.get())) as [number, number];
    return Math.abs(now[0] - w) <= 2 && Math.abs(now[1] - h) <= 2 ? [w, h] : now;
  }
  addEventListener(name: string, heard: Heard): void {
    if (!this.heard.has(name)) this.heard.set(name, new Set());
    this.heard.get(name)!.add(heard);
  }
  removeEventListener(name: string, heard: Heard): void {
    this.heard.get(name)?.delete(heard);
  }
  getBoundingClientRect(): { left: number; top: number; width: number; height: number } {
    return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight };
  }
  /** A finger, told as the browser tells it. `dragged`: however short it was, not a tap, which has a gesture of its own. */
  touch(name: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', x: number, y: number, dragged = false): void {
    for (const heard of this.heard.get(name) ?? []) heard({ button: 0, pointerId: 1, clientX: x, clientY: y, timeStamp: Date.now(), dragged });
  }
}

export function GLBox({
  style,
  onMade,
  onSized,
  label,
  turns = true,
}: {
  style?: StyleProp<ViewStyle>;
  /**
   * Its canvas, sized and ready to draw on. Told again with another when the phone has taken the first away: Android does
   * when a page is covered by the next one, so coming back to it needs its scene made afresh.
   */
  onMade: (canvas: PhoneCanvas) => void;
  /** Its size changed: draw it again. */
  onSized?: () => void;
  label: string;
  /** Turned by dragging. */
  turns?: boolean;
}) {
  // Only once it's known to be there: without its native half, loading it throws.
  const { GLView } = useMemo(() => require('expo-gl') as typeof import('expo-gl'), []);
  const canvas = useRef<PhoneCanvas | null>(null);
  const size = useRef({ width: 0, height: 0 });
  const made = useRef(onMade);
  made.current = onMade;
  const told = useRef(false);

  // The GL view and its size come in either order.
  const tell = useCallback(() => {
    const on = canvas.current;
    if (!on || size.current.width < 1) return;
    [on.clientWidth, on.clientHeight] = [size.current.width, size.current.height];
    if (told.current) return;
    told.current = true;
    made.current(on);
  }, []);
  useEffect(
    () => () => {
      canvas.current = null;
    },
    [],
  );

  const gesture = useMemo(() => {
    const on = () => canvas.current;
    const drag = Gesture.Pan()
      .runOnJS(true)
      .enabled(turns)
      // Sideways is its; up and down is the page's.
      // Before iPhone's swipe back takes it, which starts anywhere on a page.
      .activeOffsetX([-5, 5])
      .failOffsetY([-14, 14])
      .onStart((event) => on()?.touch('pointerdown', event.x, event.y))
      .onUpdate((event) => on()?.touch('pointermove', event.x, event.y))
      .onEnd((event) => on()?.touch('pointerup', event.x, event.y, true))
      .onFinalize((_event, done) => {
        if (!done) on()?.touch('pointercancel', 0, 0);
      });
    const tap = Gesture.Tap()
      .runOnJS(true)
      .maxDistance(8)
      .onEnd((event, done) => {
        if (!done) return;
        on()?.touch('pointerdown', event.x, event.y);
        on()?.touch('pointerup', event.x, event.y);
      });
    return Gesture.Race(drag, tap);
  }, [turns]);

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={style}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          const same = size.current.width === width && size.current.height === height;
          size.current = { width, height };
          tell();
          if (!same && told.current) onSized?.();
        }}
      >
        <GLView
          style={StyleSheet.absoluteFill}
          msaaSamples={4}
          onContextCreate={(gl) => {
            canvas.current = new PhoneCanvas(gl);
            told.current = false;
            tell();
          }}
        />
      </View>
    </GestureDetector>
  );
}
