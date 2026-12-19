// All coordinates and dimensions refer to source pixels. The frame can be
// rendered at any scale. Keep its edges inside even for fractional drags.
export const ratios = { square: 1, portrait: 4 / 5, wide: 16 / 9 };
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
export function frame(image, ratio, scale = 0.72, cx = image.width / 2, cy = image.height / 2) {
  const w = Math.min(image.width, image.height * ratio) * clamp(scale, 0.36, 1);
  const h = w / ratio;
  return { x: clamp(cx - w / 2, 0, image.width - w), y: clamp(cy - h / 2, 0, image.height - h), w, h };
}
export function stretch(image, box, corner, dx, dy) {
  const sx = corner.endsWith('e') ? 1 : -1;
  const sy = corner.startsWith('s') ? 1 : -1;
  const left = box.x + (sx < 0 ? box.w : 0);
  const top = box.y + (sy < 0 ? box.h : 0);
  const ratio = box.w / box.h;
  const limit = Math.min(sx > 0 ? image.width - left : left, (sy > 0 ? image.height - top : top) * ratio);
  // Project the pointer delta onto the frame diagonal. The other corner stays put.
  const w = clamp(
    box.w + (dx * sx + (dy * sy) / ratio) / (1 + 1 / ratio ** 2),
    frame(image, ratio, 0).w,
    limit,
  );
  const h = w / ratio;
  return { x: left - (sx < 0 ? w : 0), y: top - (sy < 0 ? h : 0), w, h };
}
export const pixels = ({ x, y, w, h }) => ({
  x: Math.round(x),
  y: Math.round(y),
  width: Math.round(x + w) - Math.round(x),
  height: Math.round(y + h) - Math.round(y),
});
