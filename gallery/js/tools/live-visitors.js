import { accepts, live_visitors as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { key } from '../specimen.js';
import { studio, select, motion, row, hint, state } from '../studio.js';
import { stat, heading, tabbed, bars } from '../workshop.js';

export const id = 'live-visitors',
  name = 'Live visitors',
  about = 'See visits now';
export const use =
  'Switch pages to compare simulated live traffic. Pause the rolling chart at any time. Hover to inspect a value. Tap to pin or release it.';
export const keys = [['Keyboard', 'Use arrows to inspect. Enter pins a value. Escape clears the pin.']];
const defaultModes = ['Prints', 'Shows', 'About'];
export const settings = (t) => [
  select(t, 'mode', 'Page', 'prints', defaultModes, 'Choose the starting page.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#live-visitors');
mount(demo, [], demo.dataset);
demo.addEventListener('livevisitorschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Supply three sections and the last 17 one-second counts per section, oldest first. Configure again for a new snapshot.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, number, dispose, onClose } = studio(host, id, 'livevisitorschange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const total = stat(''),
    source = state(''),
    graph = bars(Array(17).fill(1), -1, {
      label: 'Recent visitors',
      text: (j, v) => (j === 16 ? (input?.end ?? 'Now') : 16 - j + 's ago') + ' · ' + v,
      change: emit,
    }),
    fields = input?.counts ?? [
      [2, 6, 12, 9, 13, 15, 7, 4, 11, 10, 21, 11, 14, 9, 8, 7, 13],
      [6, 5, 3, 9, 2, 9, 1, 7, 6, 14, 9, 12, 19, 6, 2, 3, 8],
      [2, 4, 3, 2, 1, 2, 6, 5, 4, 2, 3, 6, 7, 9, 11, 5, 4],
    ];
  const group = tabbed('Section', modes, index, (i) => {
    index = i;
    paint();
    emit({ page: modes[i] });
  });
  function paint() {
    const series = fields[index];
    graph.set(series);
    number(total, series.at(-1));
    source.textContent = modes[index] + (input ? ' · ' + input.end : ' · now');
  }
  let clock = 0;
  const pause = key('Pause', 'Pause', () => {
    paused = !paused;
    play(!paused);
    pause.textContent = paused ? 'Resume' : 'Pause';
    pause.setAttribute('aria-label', pause.textContent);
  });
  let paused = false;
  host.replaceChildren(
    heading('Visitors', input?.end ?? 'Simulation'),
    row(total, source),
    graph,
    group,
    input ? hint('17 seconds ending ' + input.end) : row(hint('Last 17 seconds'), pause),
  );
  paint();
  if (input) return { destroy: dispose };
  const play = motion(host, onClose, (dt) => {
    if (!graph.control.busy && (clock += dt) >= 1) {
      clock = 0;
      const x = fields[index];
      x.push(x.shift());
      paint();
    }
  });
  return { destroy: dispose };
}
