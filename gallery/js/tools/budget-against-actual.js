import { expenses as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, hint, code } from '../studio.js';
import { tabbed } from '../workshop.js';

export const id = 'budget-against-actual',
  name = 'Budget against actual',
  about = 'Find cost overruns';
export const use =
  'Switch print runs to compare total spending. Bars to the left saved money. Striped bars to the right went over budget. Select a cost to see the actual amount and plan.';
export const keys = [['Space or Enter', 'Choose a print run or cost.']];
const seasons = ['Spring', 'Autumn'];
export const settings = (t) => [
  select(t, 'run', 'Print run', 'spring', seasons, 'Compare two sets of expenses.'),
];
export const variants = [
  ['Ink over budget', { item: 1 }],
  ['Shipping on budget', { item: 2 }],
  ['Paper over budget', { run: 'autumn' }],
];
export const connect = `document.querySelector('#budget-against-actual').addEventListener('costchange', e => {
  console.log(e.detail);
});`;

const defaults = [
  { name: 'Paper', planned: 400, actual: [320, 440] },
  { name: 'Ink', planned: 260, actual: [295, 216] },
  { name: 'Shipping', planned: 180, actual: [180, 156] },
];
export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'runs') || Object.hasOwn(options, 'costs')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const costs = options.costs ?? defaults;
  const budget = costs.reduce((sum, cost) => sum + cost.planned, 0);
  const limit = Math.max(
    1,
    ...costs.flatMap((cost) => cost.actual.map((value) => Math.abs(value - cost.planned))),
  );

  const { emit, number, dispose } = studio(host, id, 'costchange');
  let mode = Number(options.run === 'autumn'),
    item = costs[options.item] ? options.item : 0;
  const total = h('strong', { class: 'fin-price' }),
    balance = code('');
  const tabs = tabbed('Print run', options.runs ?? seasons, mode, (i) => {
    if (mode === i) return;
    mode = i;
    show(true);
  });
  const spent = h('div', { class: 'cost-spent' }, total, hint('of $' + budget));
  const summary = h('div', { class: 'cost-summary', role: 'status' });
  const axis = row(hint('Under'), hint('Plan'), hint('Over'));
  axis.classList.add('cost-axis');
  const rows = costs.map(({ name }, i) => {
    const value = h('span'),
      bar = h('i');
    const track = h('span', { class: 'cost-track', 'aria-hidden': true }, bar);
    const button = key(null, [row(name, value), track], () => {
      item = i;
      show(true);
    });
    return { button, bar, value };
  });
  host.replaceChildren(
    tabs,
    row(spent, balance),
    h(
      'div',
      { class: 'cost-rows' },
      axis,
      rows.map((r) => r.button),
    ),
    summary,
  );

  function show(change) {
    const sum = costs.reduce((n, cost) => n + cost.actual[mode], 0);
    number(total, '$' + sum);
    number(balance, '$' + Math.abs(budget - sum) + (sum > budget ? ' over' : ' left'));
    rows.forEach(({ button, bar, value }, i) => {
      const { name, planned, actual } = costs[i];
      const delta = actual[mode] - planned;
      const amount = '$' + Math.abs(delta);
      press(button, item === i);
      button.setAttribute(
        'aria-description',
        '$' +
          actual[mode] +
          ' of $' +
          planned +
          (delta ? (delta > 0 ? ', over budget' : ', under budget') : ''),
      );
      number(value, delta ? (delta > 0 ? '+' : '−') + amount : 'On plan');
      bar.style.width = (Math.abs(delta) / limit) * 49 + '%';
      bar.style.left = 50 + (Math.min(0, delta) / limit) * 49 + '%';
      button.toggleAttribute('data-over', delta > 0);
    });
    const { name, planned, actual: series } = costs[item];
    const actual = series[mode],
      variance = actual - planned;
    summary.replaceChildren(
      h('span', {}, name + (variance > 0 ? ' over budget' : variance < 0 ? ' under budget' : ' on budget')),
      hint('$' + actual + ' of $' + planned),
    );
    if (change) emit({ name, planned, actual, variance });
  }
  show(false);
  return { destroy: dispose };
}
