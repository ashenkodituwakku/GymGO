import { expect, it } from 'vitest';

// Vite's import.meta.glob (declared in cssGradients.test.ts), for this test only.
const sources = import.meta.glob(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true });

/** A hook asked only sometimes on this line: `a || useB()`, `a && useB()`, `a ? useB() : c`. */
const sometimes = (line: string) => /(\|\||&&|\?\?|\?)\s+use[A-Z]\w*\(/.test(line.replace(/\/\/.*/, '').replace(/^\s*\*.*/, ''));

it('asks no hook only sometimes: skipped while the other half decides, it crashes the page when that changes', () => {
  expect(sometimes("const palButton = launcher !== 'hidden' || useActiveSessionName() !== null;")).toBe(true);
  expect(sometimes('const working = useActiveSessionName() !== null;')).toBe(false);
  expect(Object.keys(sources).length).toBeGreaterThan(300);
  const found = Object.entries(sources).flatMap(([file, text]) => text.split('\n').flatMap((line, at) => (sometimes(line) ? [`${file}:${at + 1} ${line.trim()}`] : [])));
  expect(found).toEqual([]);
});
