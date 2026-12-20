import { accepts, model_details as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, row, hint, code, head, panel } from '../studio.js';
import { inspector, recordKey, heading, meter } from '../workshop.js';

export const id = 'model-details',
  name = 'Model details',
  about = 'Compare limits';
export const use = 'Choose a fictional model to compare its context size and example price.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const defaultModes = ['Swift', 'Canvas', 'Deep'];
export const settings = (t) => [
  select(t, 'mode', 'Model', 'swift', defaultModes, 'Choose the starting model.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#model-details');
mount(demo, [], demo.dataset);
demo.addEventListener('modeldetailschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Supply three models with roles, context sizes in tokens and prices in cents per million input tokens.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose } = studio(host, id, 'modeldetailschange');
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const records = input
    ? modes.map((_, i) => [
        input.roles[i],
        input.context[i] + ' tokens',
        '$' + (input.cents[i] / 100).toFixed(2) + ' / 1M',
      ])
    : [
        ['Fast text', '32k context', '$0.20 / 1M'],
        ['Images', '64k context', '$0.80 / 1M'],
        ['Analysis', '128k context', '$2.00 / 1M'],
      ];
  const symbols = [
    'M14 2 4 14h7l-1 8 10-13h-7Z',
    'M3 4h18v16H3ZM4 17l6-6 4 4 3-3 4 4M15 8h1',
    'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  ];
  const { group, result } = inspector(
    input ? 'Models' : 'Sample models',
    modes,
    index,
    (i) => recordKey(symbols[i], modes[i], records[i][0]),
    (i) => {
      const [, detail, extra] = records[i];
      return panel(
        row(head(detail), code(extra)),
        meter(input ? (input.context[i] / Math.max(...input.context)) * 100 : [25, 50, 100][i]),
        hint('Price per million input tokens'),
      );
    },
    emit,
    'rows',
  );
  host.replaceChildren(heading(input ? 'Models' : 'Sample models', '0' + modes.length), group, result);
  return { destroy: dispose };
}
