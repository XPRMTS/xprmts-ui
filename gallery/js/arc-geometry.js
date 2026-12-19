// Distance along a 260° sweep. The dead zone below the dial stays on the
// previous end, so a drag through six o'clock cannot jump from max to min.
export const span = 130;
export function position(x, y, from) {
  if (Math.hypot(x, y) < 0.12) return from;
  const angle = (Math.atan2(x, -y) * 180) / Math.PI;
  if (from != null && Math.abs(angle) > span && Math.sign(angle) !== Math.sign(from))
    return Math.sign(from || 1) * span;
  return Math.max(-span, Math.min(span, angle));
}
export function setting(angle, steps) {
  return Math.max(-steps, Math.min(steps, Math.round((angle * steps) / span))) || 0;
}
