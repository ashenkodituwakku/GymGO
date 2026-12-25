import { describe, expect, it } from 'vitest';
import { changedFromRight } from './digits';

describe('changedFromRight (digits that arrive)', () => {
  it('marks the digits that changed, lined up from the right', () => {
    expect(changedFromRight('65.78', '77.05')).toEqual([true, true, false, true, true]);
  });
  it('marks every new digit when the number grows', () => {
    expect(changedFromRight('95', '102')).toEqual([true, true, true]);
    expect(changedFromRight('≈ 95 kg', '≈ 105 kg')).toEqual([false, false, true, true, false, false, false, false]);
  });
  it('keeps what it starts with in common, and marks what follows it', () => {
    expect(changedFromRight('$1,200', '$1,250')).toEqual([false, false, false, false, true, false]);
    expect(changedFromRight('≈ 100 kg', '≈ 95 kg')).toEqual([false, false, true, true, false, false, false]);
  });
  it('marks nothing when nothing changed', () => {
    expect(changedFromRight('80 kg', '80 kg')).toEqual([false, false, false, false, false]);
  });
});
