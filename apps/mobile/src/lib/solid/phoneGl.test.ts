import { describe, expect, it } from 'vitest';
import { SETS, ignoringNowhere } from './phoneGl';

const files = import.meta.glob(['../../components/solid/*.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('the phone apps’ GL', () => {
  it('leaves alone a number the shader has no place for, as a browser does', () => {
    const set: unknown[][] = [];
    const gl = ignoringNowhere(Object.fromEntries(SETS.map((name) => [name, (...given: unknown[]) => void set.push([name, ...given])])) as Record<string, (...given: unknown[]) => void>);
    gl.uniform1f!(null, 1);
    gl.uniform3f!(undefined, 1, 2, 3);
    gl.uniform3f!({ id: 4 }, 1, 2, 3);
    gl.uniformMatrix4fv!({ id: 0 }, false, [1]);
    expect(set).toEqual([['uniform3f', { id: 4 }, 1, 2, 3], ['uniformMatrix4fv', { id: 0 }, false, [1]]]);
  });

  it('covers every way the drawing code sets one', () => {
    const used = new Set(Object.values(files).flatMap((text) => Array.from(text.matchAll(/gl\.(uniform\w+)\(/g), ([, name]) => name!)));
    expect(used.size).toBeGreaterThan(5);
    expect([...used].filter((name) => !(SETS as readonly string[]).includes(name))).toEqual([]);
  });
});
