import { accepts, table_with_inner_rows as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, mark } from '../specimen.js';
import { studio, select, icons, row, pile, hint, code, head } from '../studio.js';

export const id = 'table-with-inner-rows',
  name = 'Table with inner rows',
  about = 'Orders';
export const use =
  'Expand an order to see its line items and prices. Keep several orders open to compare them.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Order', 'first', ['First', 'Second', 'Third'], 'Choose the starting order.'),
];
export const variants = [
  ['First', { mode: 'first' }],
  ['Second', { mode: 'second' }],
  ['Third', { mode: 'third' }],
];
export const connect = `const demo = document.querySelector('#table-with-inner-rows');
mount(demo, [], demo.dataset);
demo.addEventListener('tablewithinnerrowschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Use 1–12 named orders. Give each 1–20 line items with a label and whole dollar amount.',
    );

  const { emit, dispose } = studio(host, id, 'tablewithinnerrowschange');
  const orders = input?.orders.map((r) => r.items.map((i) => [i.label, i.usd])) ?? [
    [
      ['Rag print', 48],
      ['Shipping', 7],
    ],
    [
      ['Silk print', 30],
      ['Oak frame', 25],
      ['Shipping', 9],
    ],
    [
      ['Two cards', 12],
      ['Sleeves', 3],
    ],
  ];
  const rows = orders.map((items, i) => {
    const name = input?.orders[i].name ?? 'Order ' + (318 - i),
      total = items.reduce((a, x) => a + x[1], 0);
    const b = key(
      null,
      [mark(icons.plus), name, h('strong', {}, '$' + total)],
      () => toggle(b.getAttribute('aria-expanded') !== 'true', true),
      'st-wide',
    );
    const lines = pile(items.map(([s, n]) => row(hint(s), code('$' + n))));
    const content = h('div', { class: 'nested' }, h('div', {}, lines));
    function toggle(expanded, send) {
      b.setAttribute('aria-expanded', expanded);
      content.setAttribute('aria-hidden', !expanded);
      if (send) emit({ order: name, expanded });
    }
    toggle(Math.max(0, ['first', 'second', 'third'].indexOf(options.mode)) === i, false);
    return h('div', { class: 'order-row' }, b, content);
  });
  host.replaceChildren(row(head('Orders'), code('USD')), pile(rows));
  return { destroy: dispose };
}
