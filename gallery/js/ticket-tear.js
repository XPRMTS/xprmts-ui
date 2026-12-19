// The tear progresses from the grip towards the right edge. The last
// tooth is the hinge. After release the whole stub can fly free.
export const threshold = 0.62;
export function pulled(start, dx, width) {
  return Math.max(0, Math.min(1, start + dx / (width * 0.72)));
}
export function strip(value) {
  const turn = Math.min(1, value);
  const loose = Math.max(0, value - 1);
  const tilt = -turn * 5 + loose * 13;
  return {
    seam: Math.floor(turn * 28) / 28,
    tilt,
    inset: Math.min(0, Math.sin((tilt * Math.PI) / 180) * 64),
    slide: loose * 1.12,
    drop: loose * 0.55,
  };
}
