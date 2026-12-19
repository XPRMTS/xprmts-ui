import { h } from '../../pieces/core.js';
import { choices } from '../specimen.js';
import { studio, photo, select, plate, aim, row, code } from '../studio.js';

export const id = 'safelight-reveal',
  name = 'Safelight reveal',
  about = 'Find the color';
export const use =
  'Sweep a circle of daylight across the print. Pick a lens to change its size. Use the arrow keys to move it.';
export const keys = [
  ['Arrow keys', 'Move across the field'],
  ['Home', 'Return to the center'],
];
export const settings = (t) => [
  select(t, 'mode', 'Lens', 'medium', ['Medium', 'Small', 'Large'], 'Choose the starting lens.'),
];
export const variants = [
  ['Medium', { mode: 'medium' }],
  ['Small', { mode: 'small' }],
  ['Large', { mode: 'large' }],
];
export const connect = `const demo = document.querySelector('#safelight-reveal');
mount(demo, pictures, demo.dataset);
demo.addEventListener('safelightrevealchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'safelightrevealchange');
  let index = Math.max(0, ['medium', 'small', 'large'].indexOf(options.mode));
  const board = plate('Print under red light'),
    { el } = board;
  const lens = ['Medium', 'Small', 'Large'],
    sizes = [30, 18, 52];
  const group = choices('Lens size', ['Small', 'Medium', 'Large'], (i) => {
    index = [1, 0, 2][i];
    group.show(i);
    move();
  });
  const surface = h('div', { class: 'st-cut safelight' }, photo(pictures[2]), photo(pictures[2]), el);
  const move = aim(board, 'Move the lens', onClose, (x, y, send) => {
    surface.style.setProperty('--center', x / 3.8 + '% ' + y / 2.28 + '%');
    surface.style.setProperty('--lens', sizes[index] + 'cqi');
    if (send) emit({ x, y, lens: lens[index] });
  });
  host.replaceChildren(row(h('strong', {}, pictures[2].name), code('Safelight')), surface, group.row);
  group.show([1, 0, 2][index]);
  move(260, 110, false);
  return { destroy: dispose };
}
