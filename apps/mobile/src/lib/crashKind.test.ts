import { describe, expect, it } from 'vitest';
import { codeDidntArrive } from './crashKind';

describe('codeDidntArrive', () => {
  it('is a screen’s code that failed to download', () => {
    const lost = Object.assign(new Error('Loading module /_expo/static/js/web/explore-08f8.js failed.\n(error: /_expo/static/js/web/explore-08f8.js)'), { name: 'AsyncRequireError' });
    expect(codeDidntArrive(lost)).toBe(true);
    expect(codeDidntArrive(new Error('Loading module /x.js failed.'))).toBe(true);
  });

  it('is not a fault in GymGO, or nothing to go by', () => {
    expect(codeDidntArrive(new TypeError('Cannot read properties of undefined'))).toBe(false);
    expect(codeDidntArrive(null)).toBe(false);
    expect(codeDidntArrive('Loading module')).toBe(false);
  });
});
