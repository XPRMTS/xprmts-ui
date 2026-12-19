import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, pile, code, state } from '../studio.js';
import { action as primary } from '../studio-action.js';
import { grid, label, heading } from '../workshop.js';

export const id = 'data-import',
  name = 'Data import',
  about = 'Import a list';
export const use =
  'Choose a plain two-column file up to 100 KB with a header. Select its delimiter in settings. Quoted fields are unsupported.';
export const keys = [['Space or Enter', 'Use the focused control.']];
const modes = ['Comma', 'Tab', 'Pipe'];
export const settings = (t) => [
  select(t, 'mode', 'Delimiter', 'comma', modes, 'Choose the starting delimiter.'),
];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#data-import');
mount(demo, [], demo.dataset);
demo.addEventListener('dataimportchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'dataimportchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const delimiters = [',', '\t', '|'],
    sep = delimiters[index],
    rows = pile(),
    note = state('Ready'),
    file = h('input', { type: 'file', accept: '.csv,.txt,.tsv', hidden: true }),
    open = key('Choose file', 'Choose file', () => file.click());
  const sample = primary(onClose, ['Try sample'], () =>
    parse(['Title' + sep + 'Prints', 'Flux' + sep + '22', 'Limen' + sep + '14'].join('\n')),
  );
  function parse(text) {
    const data = text
      .trim()
      .split(/\r?\n/)
      .map((line) => line.split(sep));
    if (!text.trim() || data.some((items) => items.length !== 2)) {
      note.textContent = 'Use two columns';
      rows.replaceChildren();
      return;
    }
    rows.replaceChildren(...data.slice(0, 6).map(([a, b]) => row(label(a), code(b))));
    note.textContent = data.length - 1 + ' rows imported';
    emit({ rows: data });
  }
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    if (f.size > 100000) {
      note.textContent = 'File too large';
      return;
    }
    parse(await f.text());
  };
  host.replaceChildren(heading('Table', modes[index]), grid(open, sample), file, note, rows);
  return { destroy: dispose };
}
