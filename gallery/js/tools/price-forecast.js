import { accepts, price_forecast as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, hint, code, state, reveal } from '../studio.js';
import { inspect } from '../inspect.js';
import { drawing } from '../studio.js';
import { div, stat, heading, tabbed } from '../workshop.js';

export const id = 'price-forecast',
  name = 'Price forecast',
  about = 'Read a range';
export const use =
  'Compare simulated forecasts. The fan widens as the selected date moves farther out. Hover to inspect a value. Tap to pin or release it.';
export const keys = [['Keyboard', 'Use arrows to inspect. Enter pins a value. Escape clears the pin.']];
const modes = ['7 days', '14 days', '30 days'];
export const settings = (t) => [
  select(t, 'mode', 'Horizon', '7 days', modes, 'Choose the starting horizon.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#price-forecast');
mount(demo, [], demo.dataset);
demo.addEventListener('priceforecastchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Use whole dollars today and estimates with symmetric spreads at 7, 14 and 30 days. The intermediate curve is illustrative.',
    );
  const initial = input?.today ?? 48;
  const { emit, number, dispose } = studio(host, id, 'priceforecastchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const low = code(''),
    high = code(''),
    mid = stat(''),
    graph = div('forecast'),
    info = state('');
  function show(i, send) {
    const value = input?.estimates[i] ?? [54, 57, 63][i],
      delta = input?.spreads[i] ?? [3, 7, 14][i];
    const days = parseInt(modes[i]);
    const samples = Array.from({ length: days + 1 }, (_, j) => {
      const progress = j / days;
      return {
        estimate: initial + (value - initial) * progress,
        spread: Math.min(initial + (value - initial) * progress, delta * Math.sqrt(progress)),
      };
    });
    const ceiling = Math.max(...samples.map((s) => s.estimate + s.spread)) + 1;
    const x = (j) => 10 + (280 * j) / days;
    const floor = Math.min(...samples.map((s) => s.estimate - s.spread)) - 1;
    const y = (v) => 145 - ((v - floor) / (ceiling - floor)) * 130;
    const edge = (f) => samples.map(({ estimate, spread }, j) => x(j) + ',' + y(estimate + spread * f));
    const fan = drawing(
      'Simulated range in dollars',
      [1, 0.65, 0.32]
        .map(
          (f) =>
            '<polygon fill="currentColor" opacity=".18" points="' +
            edge(f).concat(edge(-f).reverse()).join(' ') +
            '"/>',
        )
        .join('') +
        '<polyline points="' +
        edge(0).join(' ') +
        '" stroke="currentColor" fill="none" stroke-width="2" stroke-dasharray="4 3"/>' +
        '<line stroke="var(--text)" stroke-width="1.5"/><circle r="5" fill="var(--text)"/>',
      158,
    );
    const line = fan.querySelector('line'),
      point = fan.querySelector('circle');
    const dollars = (v) => '$' + Math.round(v);
    inspect(fan, {
      label: 'Forecast day',
      count: samples.length,
      start: days,
      tooltip: false,
      pick: (f) => Math.round(((f * 300 - 10) * days) / 280),
      describe: (j) => 'Day ' + j + ' · ' + dollars(samples[j].estimate),
      paint(j) {
        const { estimate, spread } = samples[j];
        line.setAttribute('x1', x(j));
        line.setAttribute('x2', x(j));
        line.setAttribute('y1', y(estimate + spread));
        line.setAttribute('y2', y(estimate - spread));
        point.setAttribute('cx', x(j));
        point.setAttribute('cy', y(estimate));
        info.textContent = j ? 'After ' + j + (j === 1 ? ' day' : ' days') : 'Today';
        number(mid, dollars(estimate));
        number(low, dollars(estimate - spread));
        number(high, dollars(estimate + spread));
      },
      commit: (j, pinned) => emit({ index: j, value: Math.round(samples[j].estimate), pinned }),
    });
    graph.replaceChildren(fan);
    if (send) {
      reveal(graph);
      emit({ value, delta });
    }
  }
  host.replaceChildren(
    heading(input?.title ?? 'Print price', input ? 'USD' : 'Sample'),
    row(mid, info),
    graph,
    row(low, hint('Range'), high),
    tabbed('Horizon', modes, index, (i) => show(i, true)),
  );
  show(index, false);
  return { destroy: dispose };
}
