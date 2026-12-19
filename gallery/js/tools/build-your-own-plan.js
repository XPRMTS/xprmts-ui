import { h } from '../../pieces/core.js';
import { key, mark, press } from '../specimen.js';
import { studio, stack, select, icons, row, pile, hint, head, state } from '../studio.js';

export const id = 'build-your-own-plan',
  name = 'Build your own plan',
  about = 'Pick tools';
export const use =
  'Build a monthly toolkit by adding or removing services. The price includes the $6 studio plan.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Bundle', 'solo', ['Solo', 'Print', 'Full'], 'Choose the starting bundle.'),
];
export const variants = [
  ['Solo', { mode: 'solo' }],
  ['Print', { mode: 'print' }],
  ['Full', { mode: 'full' }],
];
export const connect = `const demo = document.querySelector('#build-your-own-plan');
mount(demo, [], demo.dataset);
demo.addEventListener('buildyourownplanchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, pop, dispose } = studio(host, id, 'buildyourownplanchange');
  const labels = ['Proofing', 'Print archive', 'Team seats'],
    fees = [4, 8, 14];
  const active = labels.map(
    (_, i) => i < [0, 2, 3][Math.max(0, ['solo', 'print', 'full'].indexOf(options.mode))],
  );
  const price = h('strong', { class: 'st-stat' }),
    tag = state('');
  const cards = labels.map((s, i) =>
    key(
      null,
      [mark(icons.plus), stack(s, '+$' + fees[i] + ' a month')],
      () => {
        active[i] = !active[i];
        pop(cards[i].firstChild);
        update(true);
      },
      'st-wide',
    ),
  );
  const bands = [6, ...fees].map(() => h('i'));
  function update(send) {
    const extras = labels.filter((_, i) => active[i]),
      monthly = 6 + fees.reduce((n, v, i) => n + (active[i] ? v : 0), 0);
    cards.forEach((b, i) => {
      press(b, active[i]);
      b.querySelector('path').setAttribute('d', active[i] ? icons.check : icons.plus);
    });
    bands.forEach((b, i) => (b.style.flexGrow = i === 0 ? 6 : active[i - 1] ? fees[i - 1] : 0));
    number(price, '$' + monthly);
    tag.textContent = extras.length + (extras.length === 1 ? ' extra' : ' extras');
    if (send) emit({ extras, monthly });
  }
  host.replaceChildren(
    row(price, hint('per month')),
    h('div', { class: 'costs' }, bands),
    row(head('Studio · $6'), tag),
    pile(cards),
  );
  update(false);
  return { destroy: dispose };
}
