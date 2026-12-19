// Coordinates are in page widths, with the origin at the top of the spine.
// Fold along the perpendicular bisector between the outer corner and its
// dragged position. The underside reads left to right after reflection.
export function fold(progress, height, bend = 0.48) {
  const p = Math.max(0, Math.min(progress, 1));
  const slope = bend * (1 - p);
  const length = 1 + slope * slope;
  const bottom = 1 - p * length;
  const top = bottom + slope * height;
  const a = 2 / length - 1,
    b = (2 * slope) / length;
  return { top, bottom, a, b, x: 1 - (2 * (1 - top)) / length, y: -b * (1 - top) };
}
export function landing(origin, position, velocity, last) {
  const direction = position - origin;
  const cancel = Math.abs(velocity) > 0.4 && velocity * direction < 0;
  if (cancel || (Math.abs(direction) < 0.23 && Math.abs(velocity) < 0.55)) return origin;
  return Math.max(0, Math.min(last, origin + Math.sign(direction)));
}
