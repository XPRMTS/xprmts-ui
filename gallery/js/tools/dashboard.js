import { accepts, dashboard as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, pile, hint, head, panel, state } from '../studio.js';
import { grid, stat, badge, tabbed, bars } from '../workshop.js';

export const id = 'dashboard',
  name = 'Dashboard',
  about = 'Track studio orders';
export const use =
  'Compare sales, visits and orders over three periods. The columns divide the selected period into twelve intervals. Hover to inspect a value. Tap to pin or release it.';
export const keys = [['Keyboard', 'Use arrows to inspect. Enter pins a value. Escape clears the pin.']];
const modes = ['Week', 'Month', 'Year'];
export const settings = (t) => [select(t, 'mode', 'Period', 'week', modes, 'Choose the starting period.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#dashboard');
mount(demo, [], demo.dataset);
demo.addEventListener('dashboardchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give visits, orders and 12 print counts for each of week, month and year.',
    );

  const { emit, number, dispose } = studio(host, id, 'dashboardchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const volume = stat(''),
    visits = head(''),
    orders = head(''),
    chart = bars(Array(12).fill(1), -1, {
      label: 'Sales intervals',
      text: (j, v) => j + 1 + '/12 · ' + v + ' prints',
      change: emit,
    }),
    note = state('');
  function show(i, send) {
    const current = modes[i];
    const series =
      input?.prints[i] ??
      [
        [3, 2, 4, 2, 7, 5, 8, 10, 4, 6, 11, 12],
        [9, 6, 13, 18, 12, 9, 14, 22, 20, 28, 25, 34],
        [28, 52, 44, 70, 68, 90, 82, 63, 92, 100, 110, 152],
      ][i];
    chart.set(series);
    const sum = series.reduce((a, b) => a + b);
    number(volume, sum);
    number(visits, input?.visits[i] ?? [470, 1260, 5340][i]);
    number(orders, input?.orders[i] ?? [36, 98, 410][i]);
    note.textContent = current + ' · prints sold';
    if (send) emit({ selection: current, index: i, orders: input?.orders[i] ?? [36, 98, 410][i] });
  }
  const tabs = tabbed('Period', modes, index, (i) => show(i, true));
  host.replaceChildren(
    row(head('Studio'), badge('Sales')),
    tabs,
    pile(note, volume, chart),
    grid(panel(hint('Visits'), visits), panel(hint('Orders'), orders)),
  );
  show(index, false);
  return { destroy: dispose };
}
