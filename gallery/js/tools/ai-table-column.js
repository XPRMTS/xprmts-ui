import { studio, select, row, pile, code, reveal } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { label, heading } from '../workshop.js';

export const id = 'ai-table-column',
  name = 'AI table column',
  about = 'Fill a column';
export const use = 'Preview a suggested column of sample values. Clear removes the suggestions.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Size', 'Price', 'Status'];
export const settings = (t) => [select(t, 'mode', 'Column', 'size', modes, 'Choose the starting column.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#ai-table-column');
mount(demo, [], demo.dataset);
demo.addEventListener('aitablecolumnchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'aitablecolumnchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const titles = options.prints?.map((print) => print.name) ?? ['Flux', 'Limen', 'Passage'];
  const content = options.prints
      ? modes.map((key) => options.prints.map((print) => print[key.toLowerCase()]))
      : [
          ['A4', 'A3', 'A2'],
          ['$24', '$36', '$48'],
          ['In stock', 'Low', 'Sold out'],
        ],
    cells = titles.map(() => code('Empty'));
  let done = false;
  const list = pile(titles.map((text, i) => row(label(text), cells[i])));
  const action = primary(onClose, ['Fill column', 'Clear'], () => {
    done = !done;
    cells.forEach((cell, i) => {
      cell.textContent = done ? content[index][i] : 'Empty';
      reveal(cell);
    });
    action.say(done ? 'Clear' : 'Fill column');
    emit({ titles, column: modes[index], values: done ? content[index] : [] });
  });
  host.replaceChildren(heading('Prints', modes[index]), list, action);
  return { destroy: dispose };
}
