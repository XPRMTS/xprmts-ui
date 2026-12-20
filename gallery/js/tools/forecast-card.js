import { accepts, forecast_card as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { outcomes as modes, chances, prices } from '../forecast.js';
import { h } from '../../pieces/core.js';
import { key, press, mark } from '../specimen.js';
import { studio, select, row, state } from '../studio.js';

export const id = 'forecast-card',
  name = 'Forecast card',
  about = 'Compare outcomes';
export const use =
  'Compare four sample probabilities and their fictional quotes. Each dot represents one of 100 scenarios. Select an outcome to locate its share.';
export const keys = [['Space or Enter', 'Use the focused control.']];
export const settings = (t) => [select(t, 'mode', 'Event', 'rain', modes, 'Choose the starting event.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#forecast-card');
mount(demo, [], demo.dataset);
demo.addEventListener('forecastcardchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Use percentages totaling 100 and quotes in cents for rain, sun, snow and fog.',
    );
  const probabilities = input?.percent ?? chances,
    quotes = input?.quotes ?? prices;
  const { emit, dispose, number } = studio(host, id, 'forecastcardchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const symbols = [
    'M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 4 4 0 0 1 0 8h-1M6 18l-1 3m6-5-2 6m7-4-1 3',
    'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
    'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4m12 14-1-4 4-2',
    'M4 7h13M7 12h14M3 17h14',
  ];
  const note = state(''),
    chance = h('strong'),
    quote = h('span');
  const sheets = probabilities.map((amount, i) => {
    const dots = Array.from({ length: amount }, (_, j) =>
      h('i', { style: '--delay:' + Math.round((j * 125) / amount) + 'ms' }),
    );
    const label = quotes[i] + '¢ quote';
    const pick = key(null, [mark(symbols[i]), h('b', {}, modes[i]), h('span', {}, amount + '%')], () =>
      show(i, true),
    );
    pick.setAttribute('aria-description', label);
    return { pick, dots };
  });
  const field = h('div', { class: 'odds-field', 'aria-hidden': true }, ...sheets.flatMap((s) => s.dots));
  const summary = h('div', { class: 'odds-summary' }, chance, quote);
  function show(i, send) {
    sheets.forEach(({ pick, dots }, j) => {
      press(pick, j === i);
      dots.forEach((el) => el.toggleAttribute('data-lit', i === j));
    });
    number(chance, probabilities[i] + '%');
    quote.textContent = quotes[i] + '¢ quote';
    note.textContent = modes[i] + (input ? ' · outlook' : ' · sample outlook');
    if (send)
      emit({ selection: modes[i], index: i, probability: probabilities[i] / 100, priceCents: quotes[i] });
  }
  const title = row(note, h('span', { class: 'st-code' }, '100 samples'));
  title.classList.add('odds-title');
  host.replaceChildren(
    title,
    row(summary, field),
    h(
      'div',
      { class: 'outcomes' },
      sheets.map((s) => s.pick),
    ),
  );
  show(index, false);
  return { destroy: dispose };
}
