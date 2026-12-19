import { studio, select, photo, row, head, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { div, line, label, stat, tabbed } from '../workshop.js';

export const id = 'product-page',
  name = 'Product page',
  about = 'Choose a print size';
export const use = 'Change the size to compare print scale and price. The sample bag holds one of each size.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['A4', 'A3', 'A2'];
export const settings = (t) => [select(t, 'mode', 'Size', 'a4', modes, 'Choose the starting size.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#product-page');
mount(demo, pictures, demo.dataset);
demo.addEventListener('productpagechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'productpagechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const amount = stat(''),
    size = state(''),
    frame = div('ws-frame', photo(pictures[3]));
  let selected = index;
  const bag = new Set(),
    action = primary(onClose, ['Add to bag', 'Remove'], () => {
      bag.has(selected) ? bag.delete(selected) : bag.add(selected);
      render();
      emit({ bag: [...bag].map((i) => modes[i]) });
    });
  function render() {
    action.say(bag.has(selected) ? 'Remove' : 'Add to bag');
    size.textContent = ['21 × 30 cm', '30 × 42 cm', '42 × 59 cm'][selected] + ' · Bag ' + bag.size;
  }
  function show(i, send) {
    const current = modes[i];
    selected = i;
    frame.firstChild.style.scale = [0.62, 0.79, 1][i];
    number(amount, [24, 40, 64][i]);
    render();
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Size', modes, index, (i) => show(i, true));
  host.replaceChildren(frame, row(head('Art print'), line(label('$'), amount)), tabs, size, action);
  show(index, false);
  return { destroy: dispose };
}
