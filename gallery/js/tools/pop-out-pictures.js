import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, photo, select, row, code, state } from '../studio.js';

export const id = 'pop-out-pictures',
  name = 'Pop-out pictures',
  about = 'Fan prints';
export const use =
  'Spread the prints, then select a side print to bring it to the front. Stack them to keep your choice.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Lead print', 'first', ['First', 'Second', 'Third'], 'Choose the starting lead print.'),
];
export const variants = [
  ['First', { mode: 'first' }],
  ['Second', { mode: 'second' }],
  ['Third', { mode: 'third' }],
];
export const connect = `const demo = document.querySelector('#pop-out-pictures');
mount(demo, pictures, demo.dataset);
demo.addEventListener('popoutpictureschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'popoutpictureschange');
  let index = Math.max(0, ['first', 'second', 'third'].indexOf(options.mode)),
    expanded = false;
  const position = code('');
  const deck = h('div', { class: 'deck' }),
    name = state('');
  const action = primary(onClose, ['Spread prints', 'Stack prints'], () => {
    expanded = !expanded;
    show(true);
  });
  const cards = pictures.slice(0, 3).map((p, i) =>
    key(
      'Print ' + (i + 1),
      photo(p),
      () => {
        if (index === i) expanded = !expanded;
        index = i;
        show(true);
      },
      'print',
    ),
  );
  function show(send) {
    deck.classList.toggle('spread', expanded);
    cards.forEach((c, i) => {
      const side = ((i - index + 4) % 3) - 1;
      c.style.setProperty('--side', side);
      c.inert = !expanded && side !== 0;
      press(c, side === 0);
    });
    position.textContent = '0' + (index + 1) + ' / 03';
    name.textContent = pictures[index].name;
    action.say(expanded ? 'Stack prints' : 'Spread prints');
    action.button.setAttribute('aria-expanded', expanded);
    if (send) emit({ index, expanded });
  }
  deck.append(...cards);
  host.replaceChildren(deck, row(position, name), action);
  show(false);
  return { destroy: dispose };
}
