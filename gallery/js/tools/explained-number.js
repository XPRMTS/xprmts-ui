import { studio, select, row, code, state } from '../studio.js';
import { stat, tabbed, bars } from '../workshop.js';

export const id = 'explained-number',
  name = 'Explained number',
  about = 'Explain a change';
export const use =
  'Inspect the three changes behind a net increase of 31 orders. Hover to inspect a value. Tap to pin or release it.';
export const keys = [['Keyboard', 'Use arrows to inspect. Enter pins a value. Escape clears the pin.']];
const modes = ['New', 'Repeat', 'Returns'];
export const settings = (t) => [select(t, 'mode', 'Driver', 'new', modes, 'Choose the starting driver.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#explained-number');
mount(demo, [], demo.dataset);
demo.addEventListener('explainednumberchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'explainednumberchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const amount = stat(''),
    detail = state(''),
    graph = bars([1, 2, 3], -1, {
      label: 'Order changes',
      text: (j, v) => modes[j] + ' · ' + (j === 2 ? '−' : '+') + v,
      change: emit,
    }),
    info = code('');
  function show(i, send) {
    const current = modes[i];
    graph.set([24, 13, 6], i);
    number(amount, ['+24', '+13', '−6'][i]);
    detail.textContent = ['First purchases', 'Repeat orders', 'Refunded orders'][i];
    info.textContent = 'Net +31';
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Driver', modes, index, (i) => show(i, true));
  host.replaceChildren(row(amount, info), detail, graph, tabs);
  show(index, false);
  return { destroy: dispose };
}
