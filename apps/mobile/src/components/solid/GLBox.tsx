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
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

export const HAS_GL: boolean = requireOptionalNativeModule('ExponentGLObjectManager') !== null;

type Heard = (event: object) => void;

/** As much of a canvas as view.ts uses. */
export class PhoneCanvas {
  readonly style: Record<string, string> = {};
  clientWidth = 0;
  clientHeight = 0;
  private heard = new Map<string, Set<Heard>>();

  constructor(readonly gl: ExpoWebGLRenderingContext) {}

  getContext(): ExpoWebGLRenderingContext {
    return this.gl;
  }
  /** The view sets its own number of pixels, from its size and the screen's sharpness. */
  pixels(): [number, number] {
    return [this.gl.drawingBufferWidth, this.gl.drawingBufferHeight];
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
  /** Its canvas, sized and ready to draw on. */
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
      .activeOffsetX([-8, 8])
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
            tell();
          }}
        />
      </View>
    </GestureDetector>
  );
}
