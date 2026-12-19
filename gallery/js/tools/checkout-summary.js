import { h } from '../../pieces/core.js';
import { key, mark, choices } from '../specimen.js';
import { studio, photo, stack, select, icons, row, pile, code, head } from '../studio.js';

export const id = 'checkout-summary',
  name = 'Checkout summary',
  about = 'Totals';
export const use = 'Adjust the number of framed prints and switch delivery options to compare sample totals.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Delivery', 'pickup', ['Pickup', 'Post', 'Express'], 'Choose the starting delivery.'),
];
export const variants = [
  ['Pickup', { mode: 'pickup' }],
  ['Post', { mode: 'post' }],
  ['Express', { mode: 'express' }],
];
export const connect = `const demo = document.querySelector('#checkout-summary');
mount(demo, pictures, demo.dataset);
demo.addEventListener('checkoutsummarychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'checkoutsummarychange');
  const labels = ['Pickup', 'Post', 'Express'],
    fees = [0, 6, 18];
  let index = Math.max(0, ['pickup', 'post', 'express'].indexOf(options.mode)),
    quantity = 1;
  const qty = head(''),
    price = code(''),
    cost = code(''),
    total = h('strong', { class: 'st-stat' });
  const ship = choices('Delivery', labels, (i) => {
    index = i;
    show(true);
  });
  const less = key(
    'Remove print',
    mark(icons.minus),
    () => {
      quantity--;
      show(true);
    },
    'st-icon',
  );
  const more = key(
    'Add print',
    mark(icons.plus),
    () => {
      quantity++;
      show(true);
    },
    'st-icon',
  );
  function show(send) {
    const amount = quantity * 48 + fees[index];
    ship.show(index);
    number(qty, quantity);
    number(price, '$' + quantity * 48);
    number(cost, '$' + fees[index]);
    number(total, '$' + amount);
    more.disabled = quantity === 8;
    less.disabled = quantity === 1;
    if (send) emit({ quantity, delivery: labels[index], total: amount });
  }
  host.replaceChildren(
    h(
      'div',
      { class: 'st-row' },
      photo(pictures[0]),
      pile(stack('Framed print', 'A4 · $48 each'), row(less, qty, more)),
    ),
    ship.row,
    pile(row('Prints', price), row('Delivery', cost)),
    row(head('Total'), total),
  );
  show(false);
  return { destroy: dispose };
}
