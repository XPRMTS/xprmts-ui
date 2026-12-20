import { retention as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, pile, hint, state } from '../studio.js';

export const id = 'retention-by-group',
  name = 'Retention by group',
  about = 'Returns';
export const use =
  'Choose a signup month and week. Darker ink means more readers came back. Each group starts with 100 readers.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Group', 'march', ['March', 'April', 'May'], 'Choose the starting group.'),
];
export const variants = [
  ['March', { mode: 'march' }],
  ['April', { mode: 'april' }],
  ['May', { mode: 'may' }],
];
export const connect = `const demo = document.querySelector('#retention-by-group');
mount(demo, [], demo.dataset);
demo.addEventListener('retentionbygroupchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'cohorts')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose } = studio(host, id, 'retentionbygroupchange');
  const months = options.cohorts?.map((c) => c.name) ?? ['March', 'April', 'May'],
    data = options.cohorts?.map((c) => c.percent) ?? [
      [100, 78, 65, 44],
      [100, 85, 72, 63],
      [100, 59, 48, 32],
    ];
  let month = Math.max(
      0,
      months.findIndex((m) => m.toLowerCase() === options.mode),
    ),
    week = 2;
  const total = h('strong', { class: 'st-stat' }),
    title = state('');
  const rows = data.map((values, i) =>
    h(
      'div',
      { class: 'cohort' },
      hint(months[i].slice(0, 3)),
      values.map((n, j) => {
        const b = key(
          months[i] + ' week ' + j + ', ' + n + ' percent',
          n,
          () => {
            month = i;
            week = j;
            show(true);
          },
          'cell',
        );
        b.onpointerenter = (e) => {
          if (e.pointerType !== 'touch') show(false, i, j);
        };
        b.onpointerleave = () => show(false);
        b.style.setProperty('--pct', n * 0.64 + '%');
        return b;
      }),
    ),
  );
  function show(send, m = month, w = week) {
    const returning = data[m][w];
    title.textContent = months[m] + ' · Week ' + w;
    number(total, returning + '%');
    rows.forEach((r, i) =>
      r.querySelectorAll('button').forEach((b, j) => press(b, i === month && j === week)),
    );
    if (send) emit({ month: months[month], week, returning });
  }
  host.replaceChildren(
    row(total, title),
    pile(
      h(
        'div',
        { class: 'cohort' },
        hint(''),
        [0, 1, 2, 3].map((n) => hint('W' + n)),
      ),
      rows,
    ),
    hint('Readers who returned'),
  );
  show(false);
  return { destroy: dispose };
}
