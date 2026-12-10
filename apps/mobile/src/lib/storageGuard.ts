/**
 * A phone's storage is the app's own and always there: nothing to guard.
 * The website's is lib/storageGuard.web.ts.
 */
export function guardStorage(): string[] {
  return [];
}
