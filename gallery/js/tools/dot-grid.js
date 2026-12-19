import { h } from '../../pieces/core.js';
import { choices } from '../specimen.js';
import { studio, select, plate, aim } from '../studio.js';

export const id = 'dot-grid',
  name = 'Dot grid',
  about = 'Bend the grid';
export const use =
  'Move across the poster to bend the grid around the title. Choose a pitch to adjust the distance between dots.';
export const keys = [
  ['Arrow keys', 'Move across the field'],
  ['Home', 'Return to the center'],
];
export const settings = (t) => [
  select(t, 'pitch', 'Pitch', 'medium', ['Fine', 'Medium', 'Wide'], 'Set the distance between dots.'),
  t.B('invert', 'Dark ink', false, 'Print on light paper.'),
];
export const variants = [
  ['Fine print', { pitch: 'fine' }],
  ['Paper', { invert: true, x: 88 }],
  ['Wide', { pitch: 'wide', x: 298, y: 182 }],
];
export const connect = `const demo = document.querySelector('#dot-grid');
mount(demo, [], demo.dataset);
demo.addEventListener('gridmove', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'gridmove');
  let index = ['fine', 'medium', 'wide'].indexOf(options.pitch ?? 'medium');
  const board = plate('Grid'),
    { el, ctx } = board;
  const wrap = h('div', { class: 'grid-print' }, el, h('strong', {}, 'FORM'), h('span', {}, 'STUDY 02'));
  wrap.classList.toggle('paper', String(options.invert) === 'true');
  const group = choices('Pitch', ['Fine', 'Medium', 'Wide'], (i) => {
    index = i;
    group.show(i);
    move();
  });
  host.replaceChildren(wrap, group.row);
  const move = aim(board, 'Bend dots', onClose, (x, y, send) => {
    const pitch = [8, 12, 19][index];
    ctx.clearRect(0, 0, 380, 228);
    ctx.fillStyle = getComputedStyle(el).color;
    ctx.beginPath();
    for (let i = -25; i <= 25; i++)
      for (let j = -15; j <= 15; j++) {
        const a = i * pitch + 190,
          b = j * pitch + 114;
        const w = Math.exp(-((a - x) ** 2 + (b - y) ** 2) / 5100);
        const u = a + (a - x) * w * 0.7,
          v = b + (b - y) * w * 0.7,
          r = pitch * (0.1 + 0.21 * w);
        ctx.moveTo(u + r, v);
        ctx.arc(u, v, r, 0, 2 * Math.PI);
      }
    ctx.fill();
    if (send) emit({ pitch, x, y });
  });
  group.show(index);
  move(options.x ?? 266, options.y ?? 62, false);
  return { destroy: dispose };
}
