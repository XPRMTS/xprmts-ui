import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, mark, choices } from '../specimen.js';
import { studio, photo, stack, select, icons } from '../studio.js';

export const id = 'add-to-cart',
  name = 'Add to cart',
  about = 'Choose a print';
export const use =
  'Choose a size and add a print. Adjust the quantity for each size separately. Prices are examples.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'size', 'Print size', 'small', ['Small', 'Medium', 'Large'], 'Select a starting size.'),
  t.B('framed', 'Add a frame', false, 'Include a frame in each price.'),
];
export const variants = [
  ['Framed', { framed: true, size: 'large' }],
  ['Two small', { items: [2, 0, 0] }],
  ['Mixed sizes', { size: 'medium', items: [1, 1, 1] }],
];
export const connect = `const demo = document.querySelector('#add-to-cart');
mount(demo, pictures, demo.dataset);
demo.addEventListener('cartchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose, onClose } = studio(host, id, 'cartchange');
  const sizes = ['Small', 'Medium', 'Large'],
    dims = ['8 × 10', '12 × 15', '16 × 20'];
  const framed = String(options.framed) === 'true';
  const prices = [28, 45, 72].map((p) => p + (framed ? 20 : 0));
  let size = Math.max(
    0,
    sizes.findIndex((s) => s.toLowerCase() === options.size),
  );
  const items = options.items?.slice() ?? [0, 0, 0];
  const paper = photo(pictures[2]),
    wall = h('div', { class: 'cart-wall' }, paper);
  const info = h('span'),
    price = h('strong'),
    amount = h('strong'),
    summary = h('span', { role: 'status', class: 'st-sub' });
  const picker = choices('Size', sizes, (i) => {
    size = i;
    show();
  });
  const add = primary(onClose, ['Add to cart'], () => adjust(1), { symbol: mark(icons.plus) });
  const remove = key('Remove one', mark(icons.minus), () => adjust(-1), 'st-icon');
  const more = key('Add one', mark(icons.plus), () => adjust(1), 'st-icon');
  const stepper = h('div', { class: 'xpui-tool-row st-surface' }, remove, amount, more);
  host.replaceChildren(
    wall,
    h('div', { class: 'st-row' }, stack(pictures[2].name, info), price),
    picker.row,
    add,
    stepper,
    summary,
  );
  function adjust(d) {
    items[size] += d;
    show(true);
    (items[size] ? more : add.button).focus({ preventScroll: true });
  }
  function show(change) {
    picker.show(size);
    paper.style.height = [49, 66, 84][size] + '%';
    paper.style.borderWidth = framed ? '6px' : '0';
    info.textContent = dims[size] + ' in' + (framed ? ' · Framed' : '');
    number(price, '$' + prices[size]);
    number(amount, items[size]);
    add.hidden = !!items[size];
    stepper.hidden = !add.hidden;
    more.disabled = items[size] >= 9;
    const n = items.reduce((a, b) => a + b),
      total = items.reduce((v, k, j) => v + k * prices[j], 0);
    summary.textContent = n
      ? n + (n === 1 ? ' print' : ' prints') + ' in cart · $' + total
      : 'Your cart is empty';
    if (change) emit({ quantities: [...items], total });
  }
  show();
  return { destroy: dispose };
}
