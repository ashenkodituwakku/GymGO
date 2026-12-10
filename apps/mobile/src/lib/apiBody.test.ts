import { describe, expect, it } from 'vitest';
import { ApiError, OfflineError, failure, failureText, needsSignIn, readBody } from './apiErrors';

describe('reading what the server answered', () => {
  it('reads its JSON, and nothing as nothing', () => {
    expect(readBody(200, '{"ok":true}')).toEqual({ ok: true });
    expect(readBody(404, '{"error":"No gym with that id.","code":"none"}')).toEqual({ error: 'No gym with that id.', code: 'none' });
    expect(readBody(204, '')).toEqual({});
  });

  it('says the server isn’t answering when a proxy in front of it says so, never a parse error', () => {
    for (const status of [502, 503, 504]) {
      expect(() => readBody(status, '<html><body>Bad Gateway</body></html>')).toThrow(OfflineError);
    }
    // The dev server's proxy, with the server off.
    expect(() => readBody(504, 'Error occurred while trying to proxy: localhost:8081/api/weather')).toThrow(OfflineError);
  });

  it('turns any other page into a failure with no reason, not a crash', () => {
    const thrown = (() => {
      try {
        readBody(500, 'Internal Server Error');
      } catch (error) {
        return error;
      }
      return null;
    })();
    expect(thrown).toBeInstanceOf(ApiError);
    expect(thrown).toMatchObject({ status: 500, code: 'not_json' });
    // A 200 that isn't JSON (a captive portal's page) is a failure too.
    expect(() => readBody(200, '<html>Sign in to the Wi-Fi</html>')).toThrow(ApiError);
    expect(() => readBody(200, '[1,2]')).toThrow(ApiError);
  });
});

describe('a failed answer', () => {
  it('is the server being unreachable only when something in front of it says so', () => {
    // The dev server's proxy, with the GymGO server off.
    const off = failure(502, { error: 'The GymGO server isn’t running on this computer. Start GymGO with the launcher.', code: 'server_down' });
    expect(off).toBeInstanceOf(OfflineError);
    expect(off.message).toContain('isn’t running');
    // Caddy with nothing behind it: a gateway error and no message.
    expect(failure(502, {})).toBeInstanceOf(OfflineError);
    expect(failure(504, {})).toBeInstanceOf(OfflineError);
    expect(failure(503, {})).toBeInstanceOf(OfflineError);
    // A Cloudflare tunnel's own page.
    expect(() => readBody(530, '<html>error code: 1033</html>')).toThrow(OfflineError);
  });

  it('keeps the server’s own failures, with their words, its 502s and 503s included', () => {
    expect(failure(503, { error: 'No forecast.', code: 'weather_unavailable' })).toMatchObject({ status: 503, code: 'weather_unavailable', message: 'No forecast.' });
    // The place finder busy, a friend code not made: the server's own 502 and 503, with no code.
    expect(failure(502, { error: 'The place finder is busy. Try again in a moment.' })).toMatchObject({ status: 502, message: 'The place finder is busy. Try again in a moment.' });
    expect(failure(503, { error: 'Couldn’t make a friend code just now. Try again?' })).toBeInstanceOf(ApiError);
    expect(failure(401, { error: 'Sign in.' })).toMatchObject({ status: 401, code: null });
    expect(failure(500, {})).toBeInstanceOf(ApiError);
  });

  it('tells someone what the server said, and only says it couldn’t be reached when it couldn’t', () => {
    const unreached = 'Couldn’t connect to GymGO to load your saved workouts.';
    expect(failureText(failure(500, { error: 'The server had a problem.' }), unreached)).toBe('The server had a problem.');
    expect(failureText(failure(404, { error: 'No workout with that id.' }), unreached)).toBe('No workout with that id.');
    expect(failureText(new OfflineError('The GymGO server isn’t answering.'), unreached)).toBe(unreached);
    expect(failureText(new TypeError('Failed to fetch'), unreached)).toBe(unreached);
  });
});

describe('refused for want of a sign-in', () => {
  it('is the server saying "Sign in first", and nothing else', () => {
    expect(needsSignIn(failure(401, { error: 'Sign in first.' }))).toBe(true);
    expect(needsSignIn(failure(403, { error: 'Not yours.' }))).toBe(false);
    expect(needsSignIn(failure(500, {}))).toBe(false);
    expect(needsSignIn(new OfflineError('Couldn’t connect to GymGO.'))).toBe(false);
    expect(needsSignIn(new Error('x'))).toBe(false);
  });
});
