import { h } from '../../pieces/core.js';
import { studio, select, row, hint, code, head, state, reveal } from '../studio.js';
import { key, press } from '../specimen.js';
import { action } from '../studio-action.js';
import { samples, dataScript } from '../tool-samples.js';

export const id = 'document-to-data',
  name = 'Document to data',
  about = 'Verify extracted fields';
export const use =
  'Select a field to see its source. The local parser expects a name, print count and USD total separated by middle dots. Missing or malformed fields stay empty.';
export const keys = [['Space or Enter', 'Extract, inspect a field or reset']];
const modes = ['Complete', 'Missing total', 'Invalid count'];
export const settings = (t) => [
  t.E(
    'mode',
    'Invoice',
    'a',
    modes.map((text, i) => ['abc'[i], text]),
    'Choose a source line.',
  ),
];
export const variants = modes.map((text, i) => [text, { mode: 'abc'[i], open: true }]);
export const connect = dataScript(id, 'documenttodatachange');

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'documenttodatachange');
  const line =
    options.line ??
    ({ b: 'Noa · 7 prints · ', c: 'Lou · two prints · $40' }[options.mode] || samples[id][1].line);
  const fields = ['Name', 'Quantity', 'Total'];
  const raw = typeof line === 'string' ? line.split('·').map((s) => s.trim()) : [];
  const [name, qty = '', total = ''] = raw;
  const quantity = /^[1-9]\d{0,7} prints?$/.test(qty) ? parseInt(qty, 10) : null;
  const cents = /^\$\d{1,9}(\.\d{2})?$/.test(total) ? Math.round(Number(total.slice(1)) * 100) : null;
  const values = [name || null, quantity, cents];
  const matches = fields.map((_, i) => h('mark', {}, raw[i] || '—'));
  const source = h('div', { class: 'extract-source' }, matches[0], ' · ', matches[1], ' · ', matches[2]);
  if (raw.length > 3) {
    host.replaceChildren(hint('Use three fields.'));
    return { destroy: dispose };
  }
  const status = state(''),
    rows = fields.map((field, i) =>
      key(
        null,
        [hint(field), code(values[i] === null ? 'Check source' : raw[i])],
        () => show(true, i, true),
        'extract-row',
      ),
    );
  const output = h('div', { class: 'extract-output' }, rows, status);
  let done = !!options.open;
  const run = action(onClose, ['Extract', 'Reset'], () => show(!done, 0, true));
  function show(open, index, send) {
    done = open;
    output.hidden = !open;
    run.say(open ? 'Reset' : 'Extract');
    rows.forEach((b, i) => {
      press(b, i === index);
      matches[i].toggleAttribute('data-source', open && i === index);
    });
    const ok = values.every((v) => v !== null);
    status.textContent = ok
      ? 'Three fields verified against the format.'
      : 'Check ' +
        fields
          .filter((_, i) => values[i] === null)
          .join(', ')
          .toLowerCase() +
        ' before saving.';
    if (send) {
      if (open) reveal(matches[index]);
      emit({
        values: open ? fields.map((_, i) => raw[i] || null) : null,
        field: open ? fields[index] : null,
        record: open ? { name: values[0], quantity, totalCents: cents } : null,
        valid: open && ok,
      });
    }
  }
  host.replaceChildren(row(head('Invoice'), code('USD')), source, output, run);
  show(done, 0, false);
  return { destroy: dispose };
}
