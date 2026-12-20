import { servers as validateRecords, showIssue } from '../record-inputs.js';
import { h } from '../../pieces/core.js';
import { key, press, choices } from '../specimen.js';
import { studio, row, select } from '../studio.js';

export const id = 'server-rack',
  name = 'Server rack',
  about = 'Inspect nodes';
export const use =
  'Compare CPU load across four servers. Pick one to inspect its last 15 minutes and remaining capacity during a sample traffic spike.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'load', 'Traffic', 'steady', ['Steady', 'Spike'], 'Preview two load patterns.'),
];
export const variants = [
  ['Storage', { index: 2 }],
  ['High load', { index: 1, load: 'spike' }],
  ['Worker', { index: 3 }],
];
export const connect = `const demo = document.querySelector('#server-rack');
mount(demo, [], demo.dataset);
demo.addEventListener('nodechange', e => {
  console.log(e.detail);
});`;

const defaults = [
  ['Gallery', [31, 33, 42, 32, 36, 40, 37, 28, 32, 30, 36, 37, 40, 39, 42], [58, 79, 86, 73, 70, 75, 81]],
  ['Image cache', [55, 58, 56, 62, 60, 61, 52, 59, 57, 58, 55, 63, 67, 67, 64], [68, 74, 86, 95, 99, 94, 96]],
  ['Storage', [20, 21, 22, 21, 22, 26, 24, 23, 21, 25, 27, 21, 20, 18, 21], [24, 27, 27, 29, 31, 33, 33]],
  [
    'Export worker',
    [42, 43, 39, 46, 49, 51, 55, 44, 45, 46, 62, 59, 54, 50, 52],
    [52, 66, 77, 62, 65, 69, 72],
  ],
];

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'nodes')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose } = studio(host, id, 'nodechange');
  const nodes = options.nodes?.map((n) => [n.name, n.steady, n.spike]) ?? defaults;
  let mode = Number(options.load === 'spike'),
    index = nodes[options.index] ? Number(options.index) : 0;
  const value = h('strong'),
    readout = h('b'),
    status = h('span'),
    free = h('span');
  const tabs = choices('Traffic', ['Steady', 'Spike'], (i) => {
    mode = i;
    render(true);
  });
  const bars = nodes[0][1].map(() => h('i'));
  const graph = h('div', { class: 'rack-history', role: 'img' }, bars);
  const servers = nodes.map(([name], i) => {
    const cells = Array.from({ length: 16 }, () => h('i'));
    const percent = h('span');
    const button = key(null, [h('b', {}, name), h('span', { class: 'slots' }, cells), percent], () => {
      index = i;
      render(true);
    });
    return { cells, button, percent };
  });
  const head = row(h('span', {}, 'CPU load'), tabs.row);
  head.classList.add('rack-head');
  const panel = h(
    'div',
    { class: 'rack-panel' },
    row(h('div', { class: 'rack-reading' }, readout, value), graph),
    h('div', { class: 'rack-foot', role: 'status' }, status, free),
  );
  host.replaceChildren(
    head,
    panel,
    h(
      'div',
      { class: 'server-units' },
      servers.map((s) => s.button),
    ),
  );
  function render(change) {
    tabs.show(mode);
    servers.forEach(({ cells, button, percent }, i) => {
      const [name, steady, spike] = nodes[i];
      const series = mode ? steady.slice(0, -spike.length).concat(spike) : steady;
      const load = series.at(-1);
      const health = load > 90 ? 'High load' : 'Healthy';
      button.toggleAttribute('data-hot', load > 90);
      button.setAttribute('aria-description', health);
      press(button, index === i);
      percent.textContent = load + '%';
      cells.forEach((c, j) => {
        c.style.transitionDelay = j * 8 + 'ms';
        c.toggleAttribute('data-used', j < Math.round(load * 0.16));
      });
      if (index !== i) return;
      panel.toggleAttribute('data-hot', load > 90);
      bars.forEach((bar, j) => {
        bar.style.setProperty('--load', series[j] / 100);
        bar.toggleAttribute('data-hot', series[j] > 90);
      });
      graph.setAttribute('aria-label', 'CPU load over 15 minutes, ' + series.join(', ') + ' percent');
      number(value, load + '%');
      readout.textContent = name;
      status.textContent = health + ' · ' + (100 - load) + '% free';
      free.textContent = '15m peak ' + Math.max(...series) + '%';
      if (change) emit({ node: name, load, status: health });
    });
  }
  render(false);
  return { destroy: dispose };
}
