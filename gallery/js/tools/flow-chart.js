import { studio, select, row, hint, code, state, drawing } from '../studio.js';
import { stat, paths, tabbed } from '../workshop.js';

export const id = 'flow-chart',
  name = 'Flow chart',
  about = 'Trace orders';
export const use =
  'Choose a route to isolate its flow. A wider ribbon represents more volume. Hover a ribbon to preview it. Tap to select it.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Shop', 'Studio', 'Fair'];
export const settings = (t) => [select(t, 'mode', 'Route', 'shop', modes, 'Choose the starting route.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#flow-chart');
mount(demo, [], demo.dataset);
demo.addEventListener('flowchartchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'flowchartchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const count = stat(''),
    note = state(''),
    routes = [84, 107, 52];
  const total = routes.reduce((a, b) => a + b, 0);
  // Proportional ribbons end in one continuous column. No gaps or crossings.
  const scale = 116 / total;
  let sum = 0;
  const ribbons = routes.map((amount, i) => {
    const width = amount * scale;
    const y = (sum + amount / 2) * scale;
    sum += amount;
    const left = 9 + y + i * 22,
      right = 31 + y;
    return (
      '<text x="0" y="' +
      (left + 4) +
      '" fill="var(--text)" font-size="13">' +
      modes[i] +
      '</text>' +
      '<path d="M55 ' +
      left +
      ' C155 ' +
      left +
      ' 190 ' +
      right +
      ' 286 ' +
      right +
      '" fill="none" stroke="currentColor" stroke-width="' +
      width +
      '"/>'
    );
  });
  const canvas = drawing(
    'Orders shipped from ' + modes.map((m, i) => m + ' ' + routes[i]).join(', '),
    ribbons.join('') + '<rect x="286" y="31" width="8" height="116" rx="3" fill="var(--text)"/>',
  );
  function show(i, send) {
    const current = modes[i];
    canvas.querySelectorAll('path').forEach((p, j) => (p.style.opacity = j === i ? 1 : 0.18));
    number(count, routes[i]);
    note.textContent = current + ' · Shipped ' + Math.round((100 * routes[i]) / total) + '%';
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Route', modes, index, (i) => show(i, true));
  paths(canvas, 'path', tabs, index, show);
  host.replaceChildren(row(code('Source'), hint(total + ' shipped')), canvas, row(count, note), tabs);
  show(index, false);
  return { destroy: dispose };
}
