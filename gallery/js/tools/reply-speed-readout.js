import { speed as validateRecords, showIssue } from '../record-inputs.js';
import { studio, select, state, reveal, rail, row, hint, code } from '../studio.js';
import { div, stat, heading, tabbed, bars } from '../workshop.js';

export const id = 'reply-speed-readout',
  name = 'Reply speed readout',
  about = 'Compare speed';
export const use =
  'Move the output length. A short first-token delay can beat faster decoding on a short reply. The estimate assumes a constant rate after token one.';
export const keys = [['Keyboard', 'Use arrows to inspect. Enter pins a value. Escape clears the pin.']];
const defaults = ['Lite', 'Core', 'Max'];
export const settings = (t) => [select(t, 'mode', 'Model', 'lite', defaults, 'Choose the starting model.')];
export const variants = defaults.map((text) => [
  text,
  { mode: text.toLowerCase(), tokens: [1, 32, 512][defaults.indexOf(text)] },
]);
export const connect = `const demo = document.querySelector('#reply-speed-readout');
mount(demo, [], demo.dataset);
demo.addEventListener('replyspeedreadoutchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'benchmarks')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose } = studio(host, id, 'replyspeedreadoutchange');
  const modes = options.benchmarks?.map((m) => m.name) ?? defaults;
  const latency = options.benchmarks?.map((m) => m.firstMs) ?? [120, 240, 510];
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const output = stat(''),
    caption = state(''),
    chart = div('figure'),
    values = options.benchmarks?.map((m) => String(m.rate)) ?? ['38', '56', '82'],
    notes = latency.map((ms) => 'First token · ' + ms + ' ms');
  const elapsed = code(''),
    length = hint(''),
    winner = hint('');
  let tokens = options.tokens ?? 128;
  const range = rail(
    'Output tokens',
    tokens,
    1024,
    (n) => {
      tokens = n;
      estimate(index, true);
    },
    1,
  );
  function estimate(i, send) {
    const times = latency.map((ms, j) => ms + (1000 * (tokens - 1)) / Number(values[j]));
    const durationMs = Math.round(times[i]);
    const fastest = modes[times.indexOf(Math.min(...times))];
    length.textContent = tokens + ' output ' + (tokens === 1 ? 'token' : 'tokens');
    elapsed.textContent = durationMs.toLocaleString('en-US') + ' ms total';
    winner.textContent = 'Fastest for this length · ' + fastest;
    if (send) emit({ selection: modes[i], index: i, tokens, durationMs, fastest });
  }
  function show(i, send) {
    index = i;
    estimate(i, send);
    number(output, values[i]);
    caption.textContent = notes[i];
    chart.replaceChildren(
      bars(values.map(parseFloat), i, {
        label: 'Tokens per second',
        text: (j, v) => modes[j] + ' · ' + v + '/s',
        change: emit,
      }),
    );
    if (send) reveal(caption);
  }
  const tabs = tabbed('Model', modes, index, (i) => show(i, true));
  host.replaceChildren(
    heading('Tokens per second', options.benchmarks ? 'Estimate' : 'Sample'),
    tabs,
    output,
    chart,
    caption,
    row(length, elapsed),
    range,
    winner,
  );
  show(index, false);
  return { destroy: dispose };
}
