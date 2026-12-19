import { studio, select, photo, plate, aim, row, code, state } from '../studio.js';
import { div, tabbed } from '../workshop.js';

export const id = 'burn-back-reveal',
  name = 'Burn-back reveal',
  about = 'Uncover a print';
export const use = 'Move a glowing lens across two prints. Adjust the size to see a wider area.';
export const keys = [['Keyboard', 'Arrow keys move the lens. Home centers it.']];
const modes = ['Small', 'Medium', 'Large'];
export const settings = (t) => [select(t, 'mode', 'Lens', 'small', modes, 'Choose the starting lens.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#burn-back-reveal');
mount(demo, pictures, demo.dataset);
demo.addEventListener('burnbackrevealchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'burnbackrevealchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const board = plate('Twin prints'),
    layer = div('st-cut lens', photo(pictures[0]), photo(pictures[3]), board.el),
    name = state('');
  const tabs = tabbed('Lens', modes, index, (i) => {
    index = i;
    move();
  });
  const move = aim(board, 'Reveal', onClose, (x, y, send) => {
    layer.style.setProperty('--point', x / 3.8 + '% ' + y / 2.28 + '%');
    layer.style.setProperty('--rays', [27, 46, 70][index] + 'cqi');
    name.textContent = modes[index] + ' · ' + Math.round(x / 3.8) + '%';
    if (send) emit({ x, y });
  });
  host.replaceChildren(layer, tabs, row(code('Reveal'), name));
  move(190, 114, false);
  return { destroy: dispose };
}
