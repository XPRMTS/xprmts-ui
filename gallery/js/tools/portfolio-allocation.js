import { h } from '../../pieces/core.js';
import { studio, select, row, head, state, code } from '../studio.js';
import { counterKey, key, press } from '../specimen.js';
import { quotes, cash, usd, tickers, sparkline, valuation, weight } from '../finance.js';

const modes = ['Total', ...tickers, 'Cash'];
export const id = 'portfolio-allocation',
  name = 'Portfolio allocation',
  about = 'Inspect each holding';
export const use =
  'Select a holding to inspect its value and weight. Select it again to see the total. Prices and balances are fictional.';
export const keys = [
  ['Tab', 'Move between controls.'],
  ['Enter or Space', 'Select a button.'],
];
export const connect = `document.querySelector('#portfolio-allocation').addEventListener('portfolioallocationchange', e => {
  console.log(e.detail);
});`;
export const settings = (t) => [
  select(t, 'mode', 'Start', modes[0].toLowerCase(), modes, 'Choose the opening view.'),
];
export const variants = modes.map((label) => [label, { mode: label.toLowerCase() }]);

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'portfolioallocationchange');
  let index = Math.max(
    0,
    modes.findIndex((label) => label.toLowerCase() === options.mode),
  );
  const market = options.market ?? quotes;
  const symbols = market.map((q) => q.symbol);
  const labels = ['Total', ...symbols, 'Cash'];
  const positions = market.map((q) => q.shares);
  let balance = cash;
  const values = [];
  let total = 0;
  const colors = [
    'var(--accent)',
    'var(--text)',
    'var(--text-2)',
    'color-mix(in srgb,var(--accent),var(--soft) 65%)',
  ];
  const price = h('strong', { class: 'fin-price' }),
    caption = h('span', { class: 'st-sub' });
  const summary = counterKey('Show total', [caption, price], () => choose(0), 'allocation-total');
  const segments = colors.map((color) => h('span', { style: 'background:' + color }));
  const bar = h('div', { class: 'allocation-band', 'aria-hidden': true }, segments);
  const projected = bar.cloneNode(true);
  const impact = state('');
  const forecast = h('div', { class: 'portfolio-preview', hidden: true }, impact, projected);
  const rows = colors.map((color, i) => {
    const symbol = labels[i + 1],
      q = market[i];
    const item = key(
      null,
      [
        h('span', { class: 'st-stack' }, h('strong', {}, symbol), h('span')),
        h('span', { class: 'position-spark', html: q ? sparkline(q.prices) : '' }),
        h('span', { class: 'position-value' }),
        h('small'),
      ],
      () => choose(i + 1),
      'position',
    );
    item.style.setProperty('--ink', color);
    item.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') paint(i + 1);
    };
    item.onpointerleave = item.onpointercancel = () => paint(index);
    item.onfocus = () => paint(i + 1);
    item.onblur = () => paint(index);
    return item;
  });
  function paint(n) {
    segments.forEach((el, i) => {
      el.style.opacity = !n || i + 1 === n ? '1' : '.25';
    });
    number(price, usd(n ? values[n - 1] : total));
    caption.textContent =
      n === 0 ? 'Total value' : n === 4 ? 'Cash' : labels[n] + ' · ' + positions[n - 1] + ' shares';
  }
  function choose(n, send = true) {
    index = n === index && send ? 0 : n;
    rows.forEach((el, i) => press(el, i + 1 === index));
    paint(index);
    if (send)
      emit({ symbol: labels[index], valueCents: index ? values[index - 1] : total, totalCents: total });
  }
  function preview(order) {
    forecast.hidden = !order;
    if (!order) return;
    const future = valuation(order.holdings, order.cashCents, market);
    future.forEach((v, i) => (projected.children[i].style.width = (total ? (v / total) * 100 : 0) + '%'));
    const i = symbols.indexOf(order.symbol);
    impact.textContent =
      'After order · ' + order.symbol + ' ' + weight(values[i], total) + ' → ' + weight(future[i], total);
  }
  function refresh() {
    values.splice(0, 4, ...valuation(positions, balance, market));
    total = values.reduce((sum, v) => sum + v, 0);
    values.forEach((v, i) => {
      const percent = total ? (v / total) * 100 : 0;
      segments[i].style.width = percent + '%';
      const b = rows[i];
      const subtitle = i < 3 ? positions[i] + ' × ' + usd(market[i].prices.at(-1) * 100) : 'Available';
      b.firstChild.lastChild.textContent = subtitle;
      b.children[2].textContent = usd(v);
      b.lastChild.textContent = weight(v, total);
    });
    choose(index, false);
  }
  function update({ holdings, cashCents }) {
    if (holdings?.length !== 3 || ![...holdings, cashCents].every((n) => Number.isSafeInteger(n) && n >= 0))
      return;
    positions.splice(0, 3, ...holdings);
    balance = cashCents;
    preview(null);
    refresh();
  }
  host.replaceChildren(
    row(head('Portfolio'), code('SIM · USD')),
    summary,
    bar,
    h('div', { class: 'positions' }, rows),
    forecast,
  );
  refresh();
  if (options.holdings) update(options);
  function reprice() {
    market.forEach((q, i) => (rows[i].children[1].innerHTML = sparkline(q.prices)));
    refresh();
  }
  return { destroy: dispose, update, preview, reprice };
}
