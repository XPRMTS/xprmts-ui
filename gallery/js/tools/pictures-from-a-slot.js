import { action as primary } from '../studio-action.js';
import { h, still, T } from '../../pieces/core.js';
import { mark } from '../specimen.js';
import { studio, photo, select, row, code, state } from '../studio.js';

export const id = 'pictures-from-a-slot',
  name = 'Pictures from a slot',
  about = 'Print';
export const use =
  'Press Print next to feed the next exposure out of a desktop printer. Finish the queue, then start another batch.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(
    t,
    'mode',
    'Exposure',
    'first',
    ['First', 'Second', 'Third', 'Fourth'],
    'Choose the starting exposure.',
  ),
];
export const variants = [
  ['First', { mode: 'first' }],
  ['Second', { mode: 'second' }],
  ['Third', { mode: 'third' }],
  ['Fourth', { mode: 'fourth' }],
];
export const connect = `const demo = document.querySelector('#pictures-from-a-slot');
mount(demo, pictures, demo.dataset);
demo.addEventListener('picturesfromaslotchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'picturesfromaslotchange');
  let index = Math.max(0, ['first', 'second', 'third', 'fourth'].indexOf(options.mode));
  const sheet = h('div', { class: 'slip' }),
    count = code(''),
    name = state('');
  const feed = h('div', { class: 'feed' }, sheet);
  const printer = h(
    'div',
    { class: 'printer' },
    row(h('strong', {}, 'XPRMTS'), count),
    h('div', { class: 'slot' }),
  );
  const action = primary(
    onClose,
    ['Print next', 'Start over'],
    () => {
      index = (index + 1) % 4;
      show(true);
    },
    { symbol: mark('M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6Z') },
  );
  function show(send) {
    const p = pictures[index];
    sheet.replaceChildren(photo(p), h('span', {}, p.title + ' / 0' + (index + 1)));
    count.textContent = '0' + (index + 1) + ' / 04';
    name.textContent = (p.title || p.name) + ' · ' + (index === 3 ? 'Queue complete' : 3 - index + ' left');
    action.say(index === 3 ? 'Start over' : 'Print next');
    if (send) {
      sheet.getAnimations().forEach((a) => a.cancel());
      if (!still.matches)
        sheet.animate(
          [
            { transform: 'translateY(-101%)' },
            { transform: 'translateY(-22%)', offset: 0.63 },
            { transform: 'translateY(-21%)', offset: 0.72 },
            { transform: 'translateY(0)' },
          ],
          { duration: T(740), easing: 'cubic-bezier(.2,.7,.3,1)' },
        );
      emit({ index, title: p.name, job: p.title, remaining: 3 - index, complete: index === 3 });
    }
  }
  host.replaceChildren(h('div', { class: 'machine' }, printer, feed), name, action);
  show(false);
  return { destroy: dispose };
}
