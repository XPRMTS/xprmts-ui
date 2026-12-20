import { weekly as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press, choices } from '../specimen.js';
import { studio, select } from '../studio.js';

export const id = 'busiest-days',
  name = 'Busiest days',
  about = 'Find peak days';
export const use =
  'Compare orders or visitors across a sample week. Select a column to inspect its value or jump to the peak.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'metric', 'Measure', 'orders', ['Orders', 'Visitors'], 'Compare two weekly patterns.'),
];
export const variants = [
  ['Monday', { day: 0 }],
  ['Visitor peak', { metric: 'visitors' }],
  ['Sunday', { day: 6 }],
];
export const connect = `const demo = document.querySelector('#busiest-days');
mount(demo, [], demo.dataset);
demo.addEventListener('weekdaychange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'orders') || Object.hasOwn(options, 'visitors')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose } = studio(host, id, 'weekdaychange');
  const series = options.orders
    ? [options.orders, options.visitors]
    : [
        [19, 24, 16, 26, 30, 42, 28],
        [78, 64, 112, 82, 91, 75, 43],
      ];
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  let mode = Number(options.metric === 'visitors'),
    day = options.day ?? peak();
  function peak() {
    return series[mode].indexOf(Math.max(...series[mode]));
  }
  const label = h('span', { role: 'status' }),
    value = h('strong');
  const toggle = choices('Metric', ['Orders', 'Visitors'], (i) => {
    mode = i;
    day = peak();
    show(true);
  });
  const bars = names.map((n, i) =>
    key(n.slice(0, 2) + ', ' + n, [h('i'), h('span', {}, n.slice(0, 2))], () => {
      day = i;
      show(true);
    }),
  );
  const jump = key(
    'Show peak',
    'Peak',
    () => {
      day = peak();
      show(true);
    },
    'st-on',
  );
  host.replaceChildren(
    toggle.row,
    h('div', { class: 'xpui-tool-row' }, h('div', { class: 'st-row' }, value, label), jump),
    h('div', { class: 'peak-chart' }, bars),
  );
  function show(change) {
    toggle.show(mode);
    label.textContent = names[day];
    const data = series[mode];
    number(value, data[day]);
    press(jump, day === peak());
    bars.forEach((b, i) => {
      b.querySelector('i').style.height = (72 * data[i]) / Math.max(1, data[peak()]) + '%';
      press(b, i === day);
      b.title = names[i] + ' · ' + data[i];
    });
    if (change) emit({ metric: mode ? 'visitors' : 'orders', weekday: names[day], value: data[day] });
  }
  show(false);
  return { destroy: dispose };
}
