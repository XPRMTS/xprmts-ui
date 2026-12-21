import { inventory as validateRecords, showIssue } from '../record-inputs.js';
import { key, press } from '../specimen.js';
import { studio, select, row, pile, code, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { label, stat } from '../workshop.js';

export const id = 'editable-data-grid',
  name = 'Editable data grid',
  about = 'Edit inventory';
export const use = 'Select a size, edit the quantity, then update the row and total.';
export const keys = [['Tab', 'Move to Copies.'], ['Typing', 'Choose a size. Type a quantity from 0 to 999.'], ['Enter', 'Press Enter in Copies to update the row and total.']];
const editions = ['A4', 'A3', 'A2'];
export const settings = (t) => [select(t, 'mode', 'Edition', 'a4', editions, 'Choose the starting edition.')];
export const variants = editions.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#editable-data-grid');
mount(demo, [], demo.dataset);
demo.addEventListener('editabledatagridchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  if (Object.hasOwn(options, 'items')) {
    const issue = validateRecords(options);
    if (issue) return showIssue(host, issue);
  }
  const { emit, number, dispose, onClose } = studio(host, id, 'editabledatagridchange');
  const modes = options.items?.map((row) => row.name) ?? editions;
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  const field = captionField('Copies'),
    input = field.input;
  onClose(() => field.api.destroy());
  input.inputMode = 'numeric';
  const sizes = options.items?.map((row) => row.copies) ?? [12, 9, 4],
    rows = modes.map((s, i) => key(null, [], () => pick(i), 'st-wide')),
    sum = stat(''),
    message = state('');
  function pick(i) {
    index = i;
    rows.forEach((r, j) => {
      r.replaceChildren(label(modes[j]), code(sizes[j] + ' copies'));
      press(r, i === j);
    });
    input.value = sizes[i];
    input.dispatchEvent(new Event('input'));
    message.textContent = 'Editing ' + modes[index];
    number(
      sum,
      sizes.reduce((a, b) => a + b),
    );
  }
  const save = primary(onClose, ['Update'], () => {
    if (!/^\d{1,3}$/.test(input.value)) {
      message.textContent = 'Enter 0 to 999';
      return;
    }
    sizes[index] = +input.value;
    pick(index);
    message.textContent = 'Saved ' + modes[index];
    emit({ sizes: [...sizes], items: modes.map((name, i) => ({ name, copies: sizes[i] })) });
  });
  input.onkeydown = (e) => {
    if (e.key === 'Enter') save.button.click();
  };
  host.replaceChildren(row(label('Copies'), sum), pile(rows), message, field.root, save);
  pick(index);
  return { destroy: dispose };
}
