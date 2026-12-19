import { action as primary } from '../studio-action.js';
import { h, clamp } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, photo, select } from '../studio.js';

export const id = 'picture-trail',
  name = 'Picture trail',
  about = 'Scatter prints';
export const use =
  'Move across the board to leave prints. Tap Place print to add one without dragging. Clear removes the trail.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'size', 'Print size', 'small', ['Small', 'Large'], 'Change the size of each print.'),
  t.B('straight', 'Straight', false, 'Keep every print upright.'),
];
export const variants = [
  ['One print', { start: 1, size: 'large' }],
  ['Aligned', { straight: true }],
  ['Full board', { start: 7 }],
];
export const connect = `const demo = document.querySelector('#picture-trail');
mount(demo, pictures, demo.dataset);
demo.addEventListener('trailchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'trailchange');
  const board = h('div', { class: 'board st-surface', role: 'group', 'aria-label': 'Print board' });
  board.classList.toggle('large', options.size === 'large');
  const slots = [
    [20, 42],
    [40, 51],
    [60, 42],
    [80, 53],
    [67, 70],
    [45, 65],
    [20, 64],
    [50, 35],
  ];
  let index = 0,
    last = [];
  const count = h('span', { class: 'st-sub', role: 'status' });
  function place(x, y, send = true) {
    const pic = pictures[index % 4],
      el = photo(pic);
    const n = options.size === 'large' ? 22 : 15;
    el.style.left = clamp(x, n, 100 - n) + '%';
    el.style.top = clamp(y, n * 1.7, 100 - n * 1.7) + '%';
    el.style.rotate = String(options.straight) === 'true' ? '0deg' : [-11, 6, -6, 10][index % 4] + 'deg';
    if (board.childElementCount === 8) board.firstChild.remove();
    board.append(el);
    index++;
    last = [x, y];
    count.textContent = board.childElementCount + ' / 8';
    if (send) {
      pop(el, 0.74);
      emit({ count: board.childElementCount, title: pic.title });
    }
  }
  board.onpointerdown = (e) => stamp(e, true);
  board.onpointermove = (e) => {
    if (e.pointerType === 'mouse' || e.buttons) stamp(e, false);
  };
  function stamp(e, force) {
    const r = board.getBoundingClientRect(),
      x = ((e.clientX - r.left) * 100) / r.width,
      y = ((e.clientY - r.top) * 100) / r.height;
    if (force || !last.length || Math.hypot(x - last[0], (y - last[1]) * 0.72) > 17) place(x, y);
  }
  const clear = key('Clear', 'Clear', () => {
    board.replaceChildren();
    last = [];
    index = 0;
    count.textContent = '0 / 8';
    emit({ count: 0, title: null });
  });
  const more = primary(onClose, ['Place print'], () => place(...slots[index % 8]));
  host.replaceChildren(board, h('div', { class: 'xpui-tool-row' }, count, clear, more));
  for (let i = 0; i < (options.start ?? 4); i++) place(...slots[i], false);
  return { destroy: dispose };
}
