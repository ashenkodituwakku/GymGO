import { expect, it } from 'vitest';

// Vite's import.meta.glob (declared in cssGradients.test.ts), for this test only.
const code = import.meta.glob('../../node_modules/@mediapipe/tasks-vision/{vision_bundle.mjs,wasm/vision_wasm_internal.js}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// The app says the video, and that you used it, stay on your device. From version 1.0 the engine posts its use to Google.
it('counts with an engine that has nobody to report to', () => {
  const files = Object.values(code);
  expect(files).toHaveLength(2);
  // "type.googleapis.com/…" is the name of a kind of message, not an address: an address starts with https.
  for (const file of files) expect(/https?:\/\/[\w.-]*(googleapis|google-analytics|gstatic|google)\.com(?!\/closure)|sendBeacon/.test(file)).toBe(false);
});
