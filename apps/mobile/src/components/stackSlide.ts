/** A browser's pages sliding over one another (stackSlide.web.ts). A phone app's stack does this natively. */
export const slides = (): boolean => false;
export function slideOver(_page: unknown, _sheet: boolean): boolean {
  return false;
}
export function slideAway(_from: unknown, then: () => void): void {
  then();
}
export const swipedBack = (): boolean => false;
export const SLIDE_MS = 0;
