import { key, press } from '../specimen.js';
import { studio, select, photo, row, state } from '../studio.js';
import { div, stat, heading } from '../workshop.js';

export const id = 'found-products',
  name = 'Found products',
  about = 'Compare matches';
export const use = 'Select a print under the sample budget to reveal its price.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Flux', 'Limen', 'Passage'];
export const settings = (t) => [select(t, 'mode', 'Item', 'flux', modes, 'Choose the starting item.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#found-products');
mount(demo, pictures, demo.dataset);
demo.addEventListener('foundproductschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'foundproductschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const picks = [0, 1, 3],
    name = state(''),
    amount = stat(''),
    tray = div('prints');
  const items = picks.map((p, i) =>
    key(
      modes[i],
      photo(pictures[p]),
      () => {
        choose(i);
        emit({ item: modes[i] });
      },
      'st-cut',
    ),
  );
  function choose(i) {
    items.forEach((b, j) => press(b, i === j));
    name.textContent = modes[i] + ' · A3';
    number(amount, '$' + [36, 48, 42][i]);
  }
  tray.append(...items);
  host.replaceChildren(heading('Three matches', 'Under $50'), tray, row(name, amount));
  choose(index);
  return { destroy: dispose };
}
