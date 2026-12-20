import { accepts, result_cards as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { studio, select, hint, code, panel } from '../studio.js';
import { inspector, recordKey, heading, label } from '../workshop.js';

export const id = 'result-cards',
  name = 'Result cards',
  about = 'Open a result';
export const use = 'Select a result to read the relevant paragraph with its source.';
export const keys = [
  ['Arrow keys', 'Change the selection.'],
  ['Space or Enter', 'Choose the focused item.'],
];
const defaultModes = ['Paper', 'Color', 'Sizes'];
export const settings = (t) => [
  select(t, 'mode', 'Source', 'paper', defaultModes, 'Choose the starting source.'),
];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#result-cards');
mount(demo, [], demo.dataset);
demo.addEventListener('resultcardschange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give three result titles with a source, passage and note for each.',
    );
  const modes = input ? input.labels : defaultModes;
  const { emit, dispose } = studio(host, id, 'resultcardschange');
  const index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const records = input?.results ?? [
    ['Print guide · §1', 'Use a cotton sheet.', 'A soft surface for matte inks.'],
    ['Print guide · §3', 'Check a printed proof.', 'Screen brightness can hide dark detail.'],
    ['Catalog · §2', 'Three sizes are available.', 'A4, A3 and A2.'],
  ];
  const symbols = [
    'M4 6h13v15H4ZM8 3h12v14',
    'M12 2Q5 11 5 14a7 7 0 0 0 14 0q0-3-7-12ZM9 14a3 3 0 0 0 3 3',
    'M4 4h16v16H4ZM8 4v4m4-4v2m4-2v4M4 12h4m-4 4h2',
  ];
  const { group, result } = inspector(
    'Studio results',
    modes,
    index,
    (i) => recordKey(symbols[i], modes[i], records[i][0]),
    (i) => {
      const [note, detail, extra] = records[i];
      return panel(code(note), label(detail), hint(extra));
    },
    emit,
    'rows',
  );
  host.replaceChildren(heading('Studio results', '0' + modes.length), group, result);
  return { destroy: dispose };
}
