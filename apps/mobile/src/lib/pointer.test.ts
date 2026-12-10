import { describe, expect, it } from 'vitest';
import { slopEdges } from './pointer';

describe('slopEdges', () => {
  it('spreads a number to every edge', () => {
    expect(slopEdges(12)).toEqual({ top: 12, bottom: 12, left: 12, right: 12 });
  });

  it('keeps the edges given and leaves the rest at nothing', () => {
    expect(slopEdges({ top: 6, bottom: 6, left: 10 })).toEqual({ top: 6, bottom: 6, left: 10, right: 0 });
  });

  it('is null when the slop reaches nowhere', () => {
    expect(slopEdges(undefined)).toBeNull();
    expect(slopEdges(null)).toBeNull();
    expect(slopEdges(0)).toBeNull();
    expect(slopEdges({ top: 0, left: 0 })).toBeNull();
  });
});
