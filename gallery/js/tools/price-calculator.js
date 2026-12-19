import { h, run } from '../../pieces/core.js';
import { choices } from '../specimen.js';
import { studio, photo, stack, select } from '../studio.js';

export const id = 'price-calculator',
  name = 'Price calculator',
  about = 'Price a run';
export const use =
  'Choose a stock and quantity for a run of prints. Runs of ten or more get a 20% discount. Prices are examples.';
export const keys = [
  ['Arrows', 'Adjust the quantity'],
  ['Home or End', 'Choose one or 25 prints'],
];
export const settings = (t) => [
  select(t, 'stock', 'Paper', 'cotton', ['Cotton', 'Luster', 'Canvas'], 'Choose a material.'),
  select(t, 'run', 'Quantity', '5', ['1', '5', '20'], 'Choose the number of prints.'),
];
export const variants = [
  ['Single canvas', { run: 1, stock: 'canvas' }],
  ['Discounted', { run: 20 }],
  ['Glossy', { stock: 'luster', run: 8 }],
];
export const connect = `const demo = document.querySelector('#price-calculator');
mount(demo, pictures, demo.dataset);
demo.addEventListener('estimatechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'estimatechange');
  const stocks = ['Cotton', 'Luster', 'Canvas'];
  let index = Math.max(
    0,
    stocks.findIndex((s) => s.toLowerCase() === options.stock),
  );
  const total = h('strong'),
    count = h('span'),
    saving = h('span', { class: 'st-sub' }),
    status = h('span', { class: 'ec-sr', role: 'status' });
  const slider = h('input', {
    type: 'range',
    min: 1,
    max: 25,
    value: options.run ?? 5,
    'aria-label': 'Print quantity',
    oninput: () => show(true),
  });
  const cards = pictures.map((p) => photo(p));
  const choice = choices('Paper', stocks, (i) => {
    index = i;
    show(true);
  });
  host.replaceChildren(
    h(
      'div',
      { class: 'xpui-tool-row' },
      h('div', { class: 'calc-price' }, total, saving),
      h('div', { class: 'calc-stack' }, cards),
    ),
    choice.row,
    h('div', { class: 'xpui-tool-row' }, 'Print quantity', count),
    slider,
    status,
  );
  function show(change) {
    const copies = +slider.value,
      rate = [10, 15, 25][index],
      discount = copies >= 10;
    const cost = rate * copies * (discount ? 80 : 100);
    choice.show(index);
    number(total, '$' + cost / 100);
    number(count, copies);
    saving.textContent = discount
      ? '20% off · $' + rate * 0.8 + ' each'
      : '$' + rate + ' each · 20% off at 10';
    cards.forEach((card, i) => {
      const d = i * Math.min(1, (copies - 1) / 12);
      card.style.transform = 'translateX(' + -d * 14 + '%) rotate(' + -d * 8 + 'deg)';
      card.style.opacity = i < copies ? '1' : '0';
    });
    status.textContent = copies + ' prints · $' + cost / 100;
    if (change) emit({ copies, stock: stocks[index], total: cost });
  }
  show(false);
  return { destroy: dispose };
}
