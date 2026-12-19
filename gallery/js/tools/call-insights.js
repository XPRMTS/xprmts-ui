import { studio, select, row, code, panel, state, reveal } from '../studio.js';
import { stat, tabbed, bars } from '../workshop.js';

export const id = 'call-insights',
  name = 'Call insights',
  about = 'Review a call';
export const use =
  'Filter a sample call by speaker to see talk time and a transcript excerpt. Hover to inspect a value. Tap to pin or release it.';
export const keys = [['Keyboard', 'Use arrows to inspect. Enter pins a value. Escape clears the pin.']];
const modes = ['Both', 'Mina', 'Jae'];
export const settings = (t) => [select(t, 'mode', 'Speaker', 'both', modes, 'Choose the starting speaker.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#call-insights');
mount(demo, [], demo.dataset);
demo.addEventListener('callinsightschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'callinsightschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const graph = bars(Array(34).fill(1), -1, {
      label: 'Call speakers',
      text: (j, v) =>
        Math.floor(j / 8) +
        ':' +
        String(Math.floor((j % 8) * 7.5)).padStart(2, '0') +
        ' · ' +
        (v
          ? [1, 1, 2, 2, 2, 1, 1, 1, 2, 2, 1, 1, 2, 2, 2, 1, 2][j >> 1] === 1
            ? 'Mina'
            : 'Jae'
          : 'Filtered'),
      change: emit,
    }),
    title = state(''),
    quote = panel(),
    duration = stat('');
  function show(i, send) {
    const current = modes[i];
    const mask = [1, 1, 2, 2, 2, 1, 1, 1, 2, 2, 1, 1, 2, 2, 2, 1, 2];
    graph.set(
      Array.from({ length: 34 }, (_, j) =>
        i === 0 || i === mask[j >> 1] ? 12 + Math.sin(j * 1.45) * 7 + (j % 7) : 0,
      ),
    );
    title.textContent = ['Full call', 'Mina speaking', 'Jae speaking'][i];
    number(duration, ['4:15', '2:00', '2:15'][i]);
    quote.replaceChildren(
      code(['Decision', '00:42', '03:16'][i]),
      ['Two A3 proofs by Friday.', '“Can we see it on cotton paper?”', '“I’ll bring both proofs on Friday.”'][
        i
      ],
    );
    if (send) reveal(quote);
    if (send) emit({ selection: current, index: i });
  }
  const tabs = tabbed('Speaker', modes, index, (i) => show(i, true));
  host.replaceChildren(row(duration, title), graph, tabs, quote);
  show(index, false);
  return { destroy: dispose };
}
