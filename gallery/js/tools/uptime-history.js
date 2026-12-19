import { h } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { inspect } from '../inspect.js';
import { studio, select } from '../studio.js';

export const id = 'uptime-history',
  name = 'Uptime history',
  about = 'Review uptime';
export const use =
  'Slide across the bars to compare days. Tap to pin an incident. Jump between incidents or switch services. All figures are samples.';
export const keys = [
  ['Left or Right', 'Inspect the previous or next day'],
  ['Space or Enter', 'Pin or unpin the selected day'],
  ['Escape', 'Clear the pin'],
];
export const settings = (t) => [
  select(
    t,
    'service',
    'Service',
    'gallery',
    ['Gallery', 'Exports', 'Orders'],
    'Compare the service history.',
  ),
];
export const variants = [
  ['Fully available', { service: 'orders' }],
  ['Export delay', { service: 'exports', day: 4 }],
  ['Restored', { day: 13 }],
];
export const connect = `const demo = document.querySelector('#uptime-history');
mount(demo, [], demo.dataset);
demo.addEventListener('uptimeselect', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'uptimeselect');
  const names = ['Gallery', 'Exports', 'Orders'],
    outages = [{ 3: 12, 10: 31 }, { 4: 55, 7: 3, 12: 22 }, {}];
  let service = Math.max(
    0,
    names.findIndex((n) => n.toLowerCase() === options.service),
  );
  const score = h('strong'),
    summary = h('span', { class: 'st-sub' }),
    caption = h('span', { role: 'status' });
  const choice = choices('Service', names, (i) => {
    service = i;
    show(true);
  });
  const next = key('Next incident', 'Next incident', () => {
    const days = Object.keys(outages[service]).map(Number);
    history.select(days.find((i) => i > history.index) ?? days[0]);
  });
  const cells = Array.from({ length: 14 }, () => h('i'));
  const strip = h('div', { class: 'uptime-strip' }, cells);
  function describe(i) {
    const minutes = outages[service][i] ?? 0;
    return 'Day ' + (i + 1) + ' · ' + (minutes ? minutes + ' min down' : 'Online');
  }
  const history = inspect(strip, {
    label: 'Daily uptime',
    count: cells.length,
    tooltip: false,
    start: options.day ?? 10,
    describe,
    paint(i, active, pin) {
      cells.forEach((b, j) => {
        b.classList.toggle('picked', i === j);
        b.classList.toggle('held', pin === j);
      });
      caption.textContent = describe(i);
    },
    commit(i) {
      emit({ service: names[service], day: i + 1, minutes: outages[service][i] ?? 0 });
    },
  });
  host.replaceChildren(
    choice.row,
    h('div', { class: 'xpui-tool-row' }, score, summary),
    strip,
    h('div', { class: 'xpui-tool-row' }, caption, next),
  );
  function show(change) {
    const incidents = outages[service],
      total = Object.values(incidents).reduce((a, b) => a + b, 0);
    choice.show(service);
    number(score, (((20160 - total) / 20160) * 100).toFixed(2) + '%');
    summary.textContent = '14 days · ' + total + ' min down';
    next.disabled = !total;
    cells.forEach((b, i) => {
      const m = incidents[i] ?? 0;
      b.style.setProperty('--outage', Math.min(96, m * 1.6) + '%');
    });
    if (change) history.select(history.index, false);
    else history.draw();
  }
  show(false);
  return { destroy: dispose };
}
