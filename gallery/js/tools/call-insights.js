import { accepts, call_insights as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, code, panel, state, reveal } from '../studio.js';
import { stat, tabbed, bars } from '../workshop.js';

export const id = 'call-insights',
  name = 'Call insights',
  about = 'Review a call';
export const use =
  'Filter a sample call by speaker to see talk time and a transcript excerpt. Hover to inspect a value. Tap to pin or release it.';
export const keys = [['Keyboard', 'Use arrows to inspect. Enter pins a value. Escape clears the pin.']];
const defaultModes = ['Both', 'Mina', 'Jae'];
export const settings = (t) => [
  select(t, 'mode', 'Speaker', 'both', defaultModes, 'Choose the starting speaker.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#call-insights');
mount(demo, [], demo.dataset);
demo.addEventListener('callinsightschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give two names, 17 consecutive 15-second speaker IDs (1 or 2) and three notes for the call and each speaker.',
    );
  const modes = input ? ['Both', ...input.speakers] : defaultModes;
  const turns = input?.turns ?? [1, 1, 2, 2, 2, 1, 1, 1, 2, 2, 1, 1, 2, 2, 2, 1, 2];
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
        (v ? modes[turns[j >> 1]] : 'Filtered'),
      change: emit,
    }),
    title = state(''),
    quote = panel(),
    duration = stat('');
  function show(i, send) {
    const current = modes[i];
    const mask = turns;
    graph.set(
      Array.from({ length: 34 }, (_, j) =>
        i === 0 || i === mask[j >> 1] ? 12 + Math.sin(j * 1.45) * 7 + (j % 7) : 0,
      ),
    );
    title.textContent = i ? current + ' speaking' : 'Full call';
    const seconds = turns.filter((t) => !i || t === i).length * 15;
    number(duration, Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'));
    quote.replaceChildren(
      code(input ? current : ['Decision', '00:42', '03:16'][i]),
      input?.notes[i] ??
        [
          'Two A3 proofs by Friday.',
          '“Can we see it on cotton paper?”',
          '“I’ll bring both proofs on Friday.”',
        ][i],
    );
    if (send) reveal(quote);
    if (send) emit({ selection: current, index: i, seconds });
  }
  const tabs = tabbed('Speaker', modes, index, (i) => show(i, true));
  host.replaceChildren(row(duration, title), graph, tabs, quote);
  show(index, false);
  return { destroy: dispose };
}
