import { studio, select, row, code, state, reveal } from '../studio.js';
import { div, stat, tabbed, plot } from '../workshop.js';

export const id = 'chart-base',
  name = 'Chart base',
  about = 'Frame a series';
export const use =
  'Switch the date range. The total, plot and time labels update together. Hover to inspect a value. Tap to pin or release it.';
export const keys = [['Keyboard', 'Use arrows to inspect. Enter pins a value. Escape clears the pin.']];
const modes = ['Week', 'Month', 'Year'];
export const settings = (t) => [select(t, 'mode', 'Period', 'week', modes, 'Choose the starting period.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#chart-base');
mount(demo, [], demo.dataset);
demo.addEventListener('chartbasechange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, number, dispose } = studio(host, id, 'chartbasechange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const value = stat(''),
    graph = div('series'),
    caption = state('');
  if (
    Array.isArray(options.values) &&
    options.values.length > 1 &&
    options.labels?.length === options.values.length
  ) {
    const { unit, labels, values } = options;
    const counts = values.filter(Number.isFinite);
    if (counts.length) {
      const gaps = values.length - counts.length;
      const label = (i) =>
        labels[i] + ' · ' + (Number.isFinite(values[i]) ? values[i] + ' ' + unit : 'No reading');
      const summary = labels[0] + ' to ' + labels.at(-1) + (gaps ? ' · ' + gaps + ' missing' : '');
      graph.replaceChildren(
        plot(values, unit, 0, {
          text: label,
          preview: (i, v, active) => {
            caption.textContent = active ? label(i) : summary;
          },
          change: (detail) => emit({ ...detail, label: labels[detail.index] }),
        }),
      );
      value.textContent = counts.reduce((a, b) => a + b, 0).toLocaleString('en');
      host.replaceChildren(row(value, code(gaps ? unit + ' · partial' : unit)), graph, caption);
      return { destroy: dispose };
    }
  }
  const group = tabbed('Period', modes, index, (i) => show(i, true));
  function show(i, send) {
    const a = [
      [8, 17, 12, 18, 14, 28, 25],
      [32, 42, 39, 68],
      [98, 88, 105, 166, 130, 89, 141, 120, 126, 177, 165, 187],
    ][i];
    number(
      value,
      a.reduce((x, y) => x + y),
    );
    graph.replaceChildren(
      plot(a, 'Prints per ' + ['day', 'week', 'month'][i], 0, {
        text: (j, v) =>
          [
            ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            ['W1', 'W2', 'W3', 'W4'],
            'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
          ][i][j] +
          ' · ' +
          v +
          ' prints',
        change: emit,
      }),
    );
    caption.textContent = ['Mon to Sun', 'Weeks 1 to 4', 'Jan to Dec'][i];
    if (send) {
      reveal(graph);
      emit({ period: modes[i], series: a });
    }
  }
  host.replaceChildren(row(value, code('Prints')), graph, caption, group);
  show(index, false);
  return { destroy: dispose };
}
