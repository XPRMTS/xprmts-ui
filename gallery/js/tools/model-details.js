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
const modes = ['Swift', 'Canvas', 'Deep'];
export const settings = (t) => [select(t, 'mode', 'Model', 'swift', modes, 'Choose the starting model.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#model-details');
mount(demo, [], demo.dataset);
demo.addEventListener('modeldetailschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose } = studio(host, id, 'modeldetailschange');
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const records = [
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
    'Sample models',
    modes,
    index,
    (i) => recordKey(symbols[i], modes[i], records[i][0]),
    (i) => {
      const [, detail, extra] = records[i];
      return panel(
        row(head(detail), code(extra)),
        meter([25, 50, 100][i]),
        hint('Sample price per million input tokens'),
      );
    },
    emit,
    'rows',
  );
  host.replaceChildren(heading('Sample models', '0' + modes.length), group, result);
  return { destroy: dispose };
}
