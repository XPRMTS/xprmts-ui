import { choices } from '../specimen.js';
import { studio, select, plate, aim } from '../studio.js';

export const id = 'iron-filings',
  name = 'Iron filings',
  about = 'Move a magnet';
export const use =
  'Move across the field to pull the needles toward you. Switch to Swirl to turn them across the field.';
export const keys = [
  ['Arrow keys', 'Move across the field'],
  ['Home', 'Return to the center'],
];
export const settings = (t) => [
  select(t, 'mode', 'Direction', 'pull', ['Pull', 'Swirl'], 'Choose how the needles line up.'),
  t.B('fine', 'Fine strokes', false, 'Fit more needles into the frame.'),
];
export const variants = [
  ['Off center', { x: 92, y: 72 }],
  ['Fine', { fine: true, mode: 'swirl' }],
  ['Edge', { x: 356, y: 180, mode: 'swirl' }],
];
export const connect = `const demo = document.querySelector('#iron-filings');
mount(demo, [], demo.dataset);
demo.addEventListener('magnetmove', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'magnetmove');
  const board = plate('Needles'),
    { el, ctx } = board;
  const step = String(options.fine) === 'true' ? 10 : 15;
  let swirl = options.mode === 'swirl';
  const group = choices('Direction', ['Pull', 'Swirl'], (i) => {
    swirl = !!i;
    group.show(i);
    move();
  });
  host.replaceChildren(el, group.row);
  const move = aim(board, 'Magnet', onClose, (x, y, send) => {
    ctx.clearRect(0, 0, 380, 228);
    ctx.strokeStyle = ctx.fillStyle = getComputedStyle(el).color;
    ctx.lineCap = 'round';
    ctx.lineWidth = step * 0.16;
    for (let a = 10; a < 380; a += step)
      for (let b = 9; b < 228; b += step) {
        const distance = Math.hypot(a - x, b - y);
        if (distance < 15) continue;
        const angle = Math.atan2(y - b, x - a) + (swirl ? 1.36 : 0);
        const dx = step * 0.35 * Math.cos(angle),
          dy = step * 0.35 * Math.sin(angle);
        ctx.globalAlpha = 0.28 + 0.72 * Math.exp(-distance / 133);
        ctx.beginPath();
        ctx.moveTo(a - dx, b - dy);
        ctx.lineTo(a + dx, b + dy);
        ctx.stroke();
      }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, 7);
    ctx.fill();
    if (send) emit({ x, y, mode: swirl ? 'swirl' : 'pull' });
  });
  el.dataset.step = step;
  group.show(+swirl);
  move(options.x ?? 227, options.y ?? 95, false);
  return { destroy: dispose };
}
