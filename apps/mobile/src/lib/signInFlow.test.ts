import { describe, expect, it } from 'vitest';
import { endSignIn, signInUnderWay, startSignIn } from './signInFlow';

describe('a sign-in started on the sign-in screen', () => {
  it('is under way from its start until it has taken you on, so nothing else moves you on meanwhile', () => {
    expect(signInUnderWay()).toBe(false);
    startSignIn();
    // A sign-in screen drawn again meanwhile sees this and waits for it.
    expect(signInUnderWay()).toBe(true);
    endSignIn();
    expect(signInUnderWay()).toBe(false);
  });

  it('is no longer under way once it has failed', () => {
    startSignIn();
    endSignIn();
    expect(signInUnderWay()).toBe(false);
  });
});
