import { pivot as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { choices } from '../specimen.js';
import { studio, select, row, pile, code, head } from '../studio.js';

export const id = 'pivot-table',
  name = 'Pivot table',
  about = 'Regroup sales';
export const use =
  'Summarize the same print orders by size, channel or day. The total stays constant while the subtotals change.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Dimension', 'size', ['Size', 'Channel', 'Day'], 'Choose the starting dimension.'),
];
export const variants = [
  ['Size', { mode: 'size' }],
  ['Channel', { mode: 'channel' }],
  ['Day', { mode: 'day' }],
];
export const connect = `const demo = document.querySelector('#pivot-table');
mount(demo, [], demo.dataset);
demo.addEventListener('pivottablechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'orders')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose } = studio(host, id, 'pivottablechange');
  const fields = ['Size', 'Channel', 'Day'];
  const orders = options.orders?.map((r) => [r.size, r.channel, r.day, r.copies]) ?? [
    ['A3', 'Studio', 'Fri', 7],
    ['A4', 'Shop', 'Sat', 12],
    ['A3', 'Shop', 'Fri', 4],
    ['A2', 'Shop', 'Sun', 6],
    ['A4', 'Fair', 'Sat', 8],
    ['A4', 'Fair', 'Fri', 5],
  ];
  const group = choices('Group by', fields, (i) => draw(i, true));
  const bars = pile([]),
    pool = [];
  const sum = orders.reduce((a, b) => a + b[3], 0);
  function draw(i, send) {
    group.show(i);
    const totals = Object.create(null);
    bars.replaceChildren();
    orders.forEach((r) => (totals[r[i]] = (totals[r[i]] ?? 0) + r[3]));
    Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .forEach(([name, v], index) => {
        const bar = (pool[index] ??= h('div', { class: 'subtotal' }, h('i'), row(h('span'), h('strong'))));
        bars.append(bar);
        bar.firstChild.style.width = (v / Math.max(1, sum)) * 100 + '%';
        bar.lastChild.firstChild.textContent = name;
        number(bar.lastChild.lastChild, v);
      });
    if (send) emit({ dimension: fields[i], totals });
  }
  host.replaceChildren(row(head('Print orders'), code(sum + ' prints')), group.row, bars);
  draw(Math.max(0, ['size', 'channel', 'day'].indexOf(options.mode)), false);
  return { destroy: dispose };
}
