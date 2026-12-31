import { accepts, row_of_numbers as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, state } from '../studio.js';
import { tabbed } from '../workshop.js';

export const id = 'row-of-numbers',
  name = 'Row of numbers',
  about = 'Trace a change';
export const use =
  'Choose a studio total to explain the change from the previous period. Compare traffic, orders and prints per order using sample data.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['7 days', '30 days', 'Year'];
export const settings = (t) => [select(t, 'mode', 'Window', '7 days', modes, 'Choose the starting window.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#row-of-numbers');
mount(demo, [], demo.dataset);
demo.addEventListener('rowofnumberschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. For 7 days, 30 days and a year, give prior and current visits, orders and prints. Ratios with a zero denominator show N/A.',
    );

  const { emit, number, dispose } = studio(host, id, 'rowofnumberschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const metrics = ['Visits', 'Orders', 'Prints'];
  const periods = input?.periods ?? [
    [
      [100, 10, 15],
      [120, 9, 18],
    ],
    [
      [480, 30, 72],
      [520, 34, 67],
    ],
    [
      [5980, 410, 733],
      [6240, 456, 804],
    ],
  ];
  let metric = 1;
  const info = state(''),
    change = state('');
  const figures = metrics.map((name, i) => {
    const value = h('strong'),
      delta = h('span');
    const button = key(null, [h('span', {}, name), value, delta], () => {
      metric = i;
      show(index, true);
    });
    return { value, delta, button };
  });
  const bars = ['Prior', 'Now'].map((title) => {
    const meter = h('i'),
      amount = h('span');
    return { meter, amount, line: h('div', { class: 'total-line' }, title, h('span', {}, meter), amount) };
  });
  const detail = h(
    'div',
    { class: 'total-detail' },
    h('div', { class: 'total-stem' }),
    change,
    bars.map((b) => b.line),
  );
  function show(i, send) {
    index = i;
    const [prior, now] = periods[i];
    info.textContent = modes[i] + ' · studio totals';
    figures.forEach(({ button, value, delta }, j) => {
      const diff = now[j] - prior[j];
      number(value, now[j]);
      delta.textContent = (diff > 0 ? '+' : diff < 0 ? '−' : '') + Math.abs(diff);
      button.setAttribute('aria-description', 'Previously ' + prior[j]);
      press(button, metric === j);
    });
    const ratio = (values) =>
      [
        String(values[0]),
        !values[0] ? 'N/A' : ((100 * values[1]) / values[0]).toFixed(1) + '%',
        !values[1] ? 'N/A' : (values[2] / values[1]).toFixed(2),
      ][metric];
    detail.style.setProperty('--metric', metric);
    change.textContent = ['Visits', 'Orders ÷ visits', 'Prints per order'][metric];
    const scale = (values) =>
      [values[0], values[0] ? values[1] / values[0] : 0, values[1] ? values[2] / values[1] : 0][metric];
    const top = Math.max(scale(now), scale(prior));
    bars.forEach(({ meter, amount }, j) => {
      const data = j ? now : prior;
      meter.style.setProperty('--length', top ? scale(data) / top : 0);
      amount.textContent = ratio(data);
    });
    if (send)
      emit({
        selection: modes[i],
        index: i,
        metric: metrics[metric],
        value: now[metric],
        previous: prior[metric],
      });
  }
  const tabs = tabbed('Window', modes, index, (i) => show(i, true));
  host.replaceChildren(
    info,
    h(
      'div',
      { class: 'totals' },
      h(
        'div',
        { class: 'figures' },
        figures.map((f) => f.button),
      ),
      detail,
    ),
    tabs,
  );
  show(index, false);
  return { destroy: dispose };
}
