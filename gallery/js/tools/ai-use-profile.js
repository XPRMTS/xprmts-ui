import { studio, select, pile, state } from '../studio.js';
import { stat, heading, tabbed, bars } from '../workshop.js';

export const id = 'ai-use-profile',
  name = 'AI use profile',
  about = 'Review a year';
export const use =
  'Choose a category to see total prompts and the busiest month in a sample year. Hover to inspect a value. Tap to pin or release it.';
export const keys = [['Keyboard', 'Use arrows to inspect. Enter pins a value. Escape clears the pin.']];
const modes = ['Text', 'Image', 'Data'];
export const settings = (t) => [select(t, 'mode', 'Use', 'text', modes, 'Choose the starting use.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#ai-use-profile');
mount(demo, [], demo.dataset);
demo.addEventListener('aiuseprofilechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'aiuseprofilechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const total = stat(''),
    figureBox = pile(),
    peak = state(''),
    data = options.months ?? [
      [9, 27, 34, 22, 51, 62, 48, 37, 10, 16, 19, 33],
      [5, 14, 37, 28, 21, 31, 82, 66, 49, 57, 69, 24],
      [12, 14, 15, 30, 21, 39, 66, 14, 18, 95, 42, 29],
    ];
  function show(i, send) {
    const current = modes[i];
    const v = data[i];
    number(
      total,
      v.reduce((a, b) => a + b),
    );
    figureBox.replaceChildren(
      bars(v, v.indexOf(Math.max(...v)), {
        label: 'Prompts by month',
        text: (j, v) => 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[j] + ' · ' + v,
        change: emit,
      }),
    );
    const maximum = Math.max(...v);
    const months =
      'January February March April May June July August September October November December'.split(' ');
    const peaks = months.filter((_, j) => v[j] === maximum);
    peak.textContent = !maximum
      ? 'No prompts'
      : peaks.length === 1
        ? peaks[0] + ' was busiest'
        : peaks.length + ' months tied at ' + maximum;
    if (send)
      emit({
        selection: current,
        index: i,
        total: v.reduce((a, b) => a + b),
        maximum,
        peaks: maximum ? peaks : [],
      });
  }
  const tabs = tabbed('Use', modes, index, (i) => show(i, true));
  host.replaceChildren(
    heading((options.year ?? 2026) + ' in prompts', options.months ? 'Monthly' : 'Sample'),
    total,
    figureBox,
    peak,
    tabs,
  );
  show(index, false);
  return { destroy: dispose };
}
