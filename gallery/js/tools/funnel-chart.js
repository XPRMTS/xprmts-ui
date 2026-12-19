import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, state, drawing } from '../studio.js';

export const id = 'funnel-chart',
  name = 'Funnel chart',
  about = 'Trace a sale';
export const use =
  'Inspect each stage of a sample print sale. The band width shows the share of visits that reached that step.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Stage', 'visits', ['Visits', 'Cart', 'Paid'], 'Choose the starting stage.'),
];
export const variants = [
  ['Visits', { mode: 'visits' }],
  ['Cart', { mode: 'cart' }],
  ['Paid', { mode: 'paid' }],
];
export const connect = `const demo = document.querySelector('#funnel-chart');
mount(demo, [], demo.dataset);
demo.addEventListener('funnelchartchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'funnelchartchange');
  const labels = ['Visits', 'Cart', 'Paid'],
    totals = [480, 216, 132];
  let index = Math.max(0, ['visits', 'cart', 'paid'].indexOf(options.mode));
  const count = h('strong', { class: 'st-stat' }),
    note = state('');
  const bands = labels.map((s, i) =>
    key(
      null,
      [h('span', {}, s), h('b', {}, totals[i])],
      () => {
        index = i;
        show(true);
      },
      'band',
    ),
  );
  const chart = drawing(
    'Steps from visit to sale',
    totals
      .map((n, i) => {
        const a = (150 * n) / 480,
          b = (150 * (totals[i + 1] ?? n)) / 480,
          y = i * 56;
        return '<path d="M' + (150 - a) + ' ' + y + 'h' + 2 * a + 'l' + (b - a) + ' 50h-' + 2 * b + 'Z"/>';
      })
      .join(''),
    162,
  );
  chart.firstChild.setAttribute('preserveAspectRatio', 'none');
  bands.forEach((button, i) => {
    const segment = chart.firstChild.children[i];
    segment.style.cursor = 'pointer';
    segment.onclick = () => button.click();
    for (const el of [segment, button]) {
      el.onpointerenter = (e) => {
        if (e.pointerType !== 'touch') show(false, i);
      };
      el.onpointerleave = () => show(false);
    }
  });
  function show(send, stage = index) {
    bands.forEach((b, i) => {
      press(b, i === index);
      chart.firstChild.children[i].style.fill = i === stage ? 'var(--accent)' : 'var(--wash)';
    });
    const total = totals[stage],
      lost = (totals[stage - 1] ?? total) - total;
    note.textContent = stage ? lost + ' left before ' + labels[stage].toLowerCase() : 'All visits';
    number(count, Math.round(total / 4.8) + '%');
    if (send) emit({ stage: labels[index], total, lost });
  }
  host.replaceChildren(row(count, note), h('div', { class: 'funnel' }, chart, h('div', {}, bands)));
  show(false);
  return { destroy: dispose };
}
