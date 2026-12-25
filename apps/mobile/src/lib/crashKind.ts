/**
 * Whether what broke is a screen's code not arriving (a browser fetches each screen's code the first time it's opened,
 * and a dropped connection loses it), rather than a fault in GymGO: Expo's loader throws an AsyncRequireError,
 * "Loading module … failed". No platform code, so it's tested in Node.
 */
export function codeDidntArrive(error: unknown): boolean {
  const { name, message } = (error ?? {}) as { name?: unknown; message?: unknown };
  return name === 'AsyncRequireError' || (typeof message === 'string' && /^Loading module .* failed/.test(message));
}
