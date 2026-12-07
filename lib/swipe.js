export function swipeIntent(dx, dy, direction) {
  if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) return 'scroll';
  if (dx * direction > 10 && Math.abs(dx) > Math.abs(dy) * 1.4) return 'swipe';
  return 'pending';
}
export const SWIPE_THRESHOLD = 64;
