import { key } from '../specimen.js';
import { studio, select, row, code, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div } from '../workshop.js';

export const id = 'mines-game',
  name = 'Mines game',
  about = 'Clear a field';
export const use =
  'Clear the grid without touching a mine. Each number counts neighboring mines. Your first cell is safe.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Easy', 'Medium', 'Hard'];
export const settings = (t) => [
  select(t, 'mode', 'Difficulty', 'easy', modes, 'Choose the starting difficulty.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#mines-game');
mount(demo, [], demo.dataset);
demo.addEventListener('minesgamechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'minesgamechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let mines,
    found,
    over = false;
  const board = div('board'),
    message = state(''),
    total = code(''),
    tiles = Array.from({ length: 16 }, (_, i) => key('Cell ' + (i + 1), '', () => open(i), 'ws-cell'));
  const reset = primary(onClose, ['New field'], start);
  board.append(...tiles);
  function start() {
    mines = new Set();
    found = new Set();
    over = false;
    tiles.forEach((b, i) => {
      b.textContent = '';
      b.disabled = false;
      b.setAttribute('aria-label', 'Cell ' + (i + 1));
    });
    message.textContent = 'Choose a cell';
    total.textContent = index + 2 + ' mines';
  }
  function open(i) {
    if (over || found.has(i)) return;
    if (!mines.size)
      while (mines.size < index + 2) {
        const k = Math.floor(Math.random() * 16);
        if (k !== i) mines.add(k);
      }
    found.add(i);
    const near = [...mines].filter(
      (k) => Math.abs((i % 4) - (k % 4)) <= 1 && Math.abs((i >> 2) - (k >> 2)) <= 1,
    ).length;
    const b = tiles[i];
    b.disabled = true;
    b.textContent = near;
    b.setAttribute('aria-label', 'Cell ' + (i + 1) + ', ' + near + ' nearby');
    pop(b);
    over = mines.has(i) || found.size === 16 - mines.size;
    message.textContent = over ? (mines.has(i) ? 'Mine found' : 'Field cleared') : found.size + ' clear';
    if (over)
      tiles.forEach((node, j) => {
        node.disabled = true;
        if (mines.has(j)) {
          node.textContent = '×';
          node.setAttribute('aria-label', 'Mine');
        }
      });
    emit({ revealed: found.size, over });
  }
  host.replaceChildren(row(message, total), board, reset);
  start();
  return { destroy: dispose };
}
