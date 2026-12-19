import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, photo, select, icons, row, code, state } from '../studio.js';

export const id = 'folder',
  name = 'Folder',
  about = 'Open a folio';
export const use =
  'Open the folder to fan out three prints. Select a print to bring it forward and read its title.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'View', 'open', ['Open', 'Closed', 'Last'], 'Choose the starting view.'),
];
export const variants = [
  ['Open', { mode: 'open' }],
  ['Closed', { mode: 'closed' }],
  ['Last', { mode: 'last' }],
];
export const connect = `const demo = document.querySelector('#folder');
mount(demo, pictures, demo.dataset);
demo.addEventListener('folderchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'folderchange');
  let open = Math.max(0, ['open', 'closed', 'last'].indexOf(options.mode)) !== 1,
    index = Math.max(0, ['open', 'closed', 'last'].indexOf(options.mode)) === 2 ? 2 : 1;
  const name = state(''),
    deck = h('div', { class: 'folio' });
  const cards = pictures.slice(0, 3).map((p, i) =>
    key(
      'Print ' + (i + 1),
      photo(p),
      () => {
        index = i;
        show(true);
      },
      'folio-card',
    ),
  );
  const lid = key(
    'Close folder',
    [h('span', {}, 'Prints'), mark(icons.plus)],
    () => {
      open = !open;
      show(true);
    },
    'lid',
  );
  deck.append(...cards, lid);
  function show(send) {
    deck.classList.toggle('open', open);
    cards.forEach((c, i) => {
      c.style.setProperty('--i', i - 1);
      press(c, i === index);
      c.inert = !open;
    });
    name.textContent = open ? pictures[index].name : '3 prints';
    lid.setAttribute('aria-expanded', open);
    lid.setAttribute('aria-label', open ? 'Close folder, Prints' : 'Open folder, Prints');
    if (send) emit({ open, index });
  }
  host.replaceChildren(deck, row(code('Portfolio'), name));
  show(false);
  return { destroy: dispose };
}
