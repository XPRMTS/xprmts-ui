import { accepts, explained_number as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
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
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give new orders, repeat orders and returns. The total subtracts returns.',
    );
  const counts = input?.counts ?? [24, 13, 6],
    net = counts[0] + counts[1] - counts[2];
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
    graph.set(counts, i);
    number(amount, (i === 2 ? '−' : '+') + counts[i]);
    detail.textContent = ['First purchases', 'Repeat orders', 'Refunded orders'][i];
    info.textContent = 'Net ' + (net > 0 ? '+' : '') + net;
    if (send) emit({ selection: current, index: i, net });
  }
  const tabs = tabbed('Driver', modes, index, (i) => show(i, true));
  host.replaceChildren(row(amount, info), detail, graph, tabs);
  show(index, false);
  return { destroy: dispose };
}
