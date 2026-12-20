import { dividends as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { studio, select, row, head, hint, code, state } from '../studio.js';
import { key, press } from '../specimen.js';
import { quotes as defaults, usd, weight } from '../finance.js';

const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
const colors = ['var(--accent)', 'var(--text)', 'var(--text-2)'];
export const id = 'dividend-income',
  name = 'Dividend income',
  about = 'Trace a quarterly payout';
export const use =
  'Select a bar to see the simulated payouts for that quarter. Year to date adds payments from Q1 through your selection. Choose a holding to check its share count and rate.';
export const keys = [
  ['Left or Right', 'Compare quarters.'],
  ['Enter or Space', 'Select a quarter, period or holding.'],
];
export const connect = `document.querySelector('#dividend-income').addEventListener('dividendincomechange', e => {
  console.log(e.detail);
});`;
export const settings = (t) => [select(t, 'mode', 'Start', 'q1', quarters, 'Choose a starting quarter.')];
export const variants = [
  ['First payout', {}],
  ['Rate cut', { mode: 'q2', holding: 1 }],
  ['Full year', { mode: 'q4', cumulative: true, holding: 2 }],
];

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'positions')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose } = studio(host, id, 'dividendincomechange');
  const quotes = options.positions ?? defaults;
  let index = Math.max(
    0,
    quarters.findIndex((q) => q.toLowerCase() === options.mode),
  );
  let selected = quotes[options.holding] ? options.holding : 0,
    cumulative = !!options.cumulative;
  const total = h('strong', { class: 'fin-price' }),
    change = hint(''),
    detail = state(''),
    attribution = hint('');
  const period = key(
    'Year to date',
    ['Year to date'],
    () => {
      cumulative = !cumulative;
      draw(true);
    },
    'income-period',
  );
  const bars = quarters.map((q, i) => {
    const parts = colors.slice(0, quotes.length).map((color) => h('i', { style: '--ink:' + color }));
    const amount = h('span');
    const button = key(null, [amount, h('span', { class: 'income-stack' }, parts), h('b', {}, q)], () => {
      index = i;
      draw(true);
    });
    button.dataset.quarter = q;
    button.onkeydown = (e) => {
      const target = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: quarters.length - 1 }[e.key];
      if (target === undefined) return;
      e.preventDefault();
      const next = bars[Math.max(0, Math.min(target, bars.length - 1))].button;
      next.focus();
      next.click();
    };
    return { parts, button, amount };
  });
  const holdings = quotes.map(({ symbol }, i) => {
    const share = hint(''),
      value = h('strong'),
      rate = hint('');
    const button = key(null, [h('strong', {}, symbol), rate, share, value], () => {
      selected = i;
      draw(true);
    });
    button.style.setProperty('--ink', colors[i]);
    return { button, share, rate, value };
  });
  const compact = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumSignificantDigits: 3,
  });
  const rows = h(
    'div',
    { class: 'income-rows' },
    holdings.map((b) => b.button),
  );
  host.replaceChildren(
    row(head(name), code(options.positions ? 'USD' : 'SIM · USD')),
    row(h('div', { class: 'income-sum' }, total, change), period),
    h(
      'div',
      { class: 'income-history', role: 'group', 'aria-label': 'Payouts by quarter' },
      bars.map((b) => b.button),
    ),
    rows,
    h('div', { class: 'income-note' }, detail, attribution),
  );

  function draw(send) {
    press(period, cumulative);
    const sum = (values) => values.reduce((a, b) => a + b, 0);
    const rates = quarters.map((_, i) =>
      quotes.map((q) => (cumulative ? sum(q.income.slice(0, i + 1)) : q.income[i])),
    );
    const payments = rates.map((row) => row.map((rate, i) => rate * quotes[i].shares));
    const totals = payments.map(sum);
    const totalCents = totals[index],
      previous = totals[index - 1];
    total.toggleAttribute('data-large', totalCents >= 1000000);
    rows.toggleAttribute('data-wide', !!options.positions);
    number(total, usd(totalCents));
    const diff = totalCents - (previous ?? 0);
    change.textContent = cumulative
      ? 'Paid through ' + quarters[index]
      : index === 0
        ? 'First quarter'
        : (diff > 0 ? '+' : '') +
          usd(diff) +
          ' vs ' +
          quarters[index - 1] +
          (previous ? '  (' + weight(diff, previous) + ')' : '');
    bars.forEach(({ parts, button, amount }, i) => {
      press(button, i === index);
      amount.textContent = totals[i] >= 100000 ? compact.format(totals[i] / 100) : usd(totals[i]);
      amount.title = usd(totals[i]);
      button.setAttribute(
        'aria-description',
        (cumulative ? 'Year to date ' : 'Quarterly payout ') + usd(totals[i]),
      );
      parts.forEach((part, j) => {
        part.style.height = (payments[i][j] / Math.max(1, ...totals)) * 94 + '%';
        part.toggleAttribute('data-trace', j === selected);
      });
    });
    holdings.forEach(({ button, share, rate, value }, i) => {
      press(button, i === selected);
      button.setAttribute('aria-description', 'Rate per share, share of income and amount paid');
      share.textContent = weight(payments[index][i], totalCents);
      rate.textContent = usd(rates[index][i]) + ' / sh';
      number(value, usd(payments[index][i]));
    });
    const { symbol, shares } = quotes[selected];
    const rateCents = rates[index][selected],
      payoutCents = payments[index][selected];
    detail.textContent = symbol + ' · ' + shares + ' shares × ' + usd(rateCents) + ' = ' + usd(payoutCents);
    const movement = index ? payoutCents - payments[index - 1][selected] : 0;
    attribution.textContent = cumulative
      ? 'Total paid over ' + (index + 1) + (index ? ' quarters' : ' quarter')
      : !index
        ? 'Opening payout for the year'
        : (movement
            ? usd(Math.abs(movement)) + (movement < 0 ? ' less than ' : ' more than ')
            : 'Unchanged from ') + quarters[index - 1];
    if (send) emit({ quarter: index + 1, symbol, totalCents, cumulative, shares, rateCents, payoutCents });
  }
  draw(false);
  return { destroy: dispose };
}
