/** Where Expo's GL (the phone apps' 3D, components/solid/GLBox.tsx) differs from a browser's. */

/** Every way view.ts and athleteView.ts set a shader's number. */
export const SETS = ['uniform1f', 'uniform2f', 'uniform3f', 'uniform1i', 'uniform1fv', 'uniform3fv', 'uniform4fv', 'uniformMatrix4fv'] as const;

/**
 * A shader's compiler leaves out what it doesn't use, and the place to set it
 * is then null. A browser ignores setting it; Expo's GL takes null for place
 * 0 and sets whatever is there instead (EXJsiArgsTransform.h).
 */
export function ignoringNowhere<GL extends object>(gl: GL): GL {
  const all = gl as unknown as Record<string, (...given: unknown[]) => unknown>;
  for (const name of SETS) {
    const set = all[name]!;
    all[name] = (place, ...numbers) => (place === null || place === undefined ? undefined : set.call(gl, place, ...numbers));
  }
  return gl;
}
