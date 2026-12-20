import { accepts, customer_map as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, noise, row, state, drawing } from '../studio.js';
import { stat, heading, mapPins } from '../workshop.js';

export const id = 'customer-map',
  name = 'Customer map',
  about = 'Explore stars';
export const use = 'Choose a bright star to see that collector’s print count.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const defaultModes = ['Noa', 'Ivo', 'Liv'];
export const settings = (t) => [
  select(t, 'mode', 'Customer', 'noa', defaultModes, 'Choose the starting customer.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#customer-map');
mount(demo, [], demo.dataset);
demo.addEventListener('customermapchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give an edition, three collector aliases and their whole print counts.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, number, dispose } = studio(host, id, 'customermapchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const random = noise(47),
    cloud = drawing(
      'Purchases by edition',
      '<path d="M78 51L150 128L231 66Z" stroke="currentColor" stroke-dasharray="4 5" fill="none"/>' +
        Array.from(
          { length: 140 },
          () =>
            '<circle cx="' +
            300 * random() +
            '" cy="' +
            178 * random() +
            '" r="' +
            random() * 2.2 +
            '" fill="currentColor" opacity="' +
            random() +
            '"/>',
        ).join(''),
    );
  const total = stat(''),
    name = state(''),
    places = input
      ? [
          [modes[0], 26, 29],
          [modes[1], 50, 72],
          [modes[2], 77, 37],
        ]
      : [
          ['Noa', 26, 29],
          ['Ivo', 50, 72],
          ['Liv', 77, 37],
        ];
  function show(i, send) {
    name.textContent = modes[i] + ' · prints';
    number(total, input?.prints[i] ?? [8, 14, 3][i]);
    if (send) emit({ customer: modes[i] });
  }
  host.replaceChildren(
    heading('Collectors', input?.edition ?? 'Edition 04'),
    mapPins(
      cloud,
      places,
      index,
      (i) => show(i, true),
      (i) => show(i, false),
    ),
    row(name, total),
  );
  show(index, false);
  return { destroy: dispose };
}
