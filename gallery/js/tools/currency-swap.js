import { accepts, currency_swap as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { mark, key } from '../specimen.js';
import { studio, select, row, code, state } from '../studio.js';
import { captionField } from '../preview-field.js';
import { stat, tabbed } from '../workshop.js';

export const id = 'currency-swap',
  name = 'Currency swap',
  about = 'Swap currencies';
export const use = 'Enter an amount and reverse the conversion direction. Rates are fixed examples.';
export const keys = [['Tab', 'Move to Amount.'], ['Typing', 'Type an amount and check the conversion.'], ['Space or Enter', 'Choose a currency or reverse the pair.']];
const defaultModes = ['EUR', 'GBP', 'CAD'];
export const settings = (t) => [select(t, 'mode', 'Pair', 'eur', defaultModes, 'Choose the starting pair.')];
export const variants = defaultModes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#currency-swap');
mount(demo, [], demo.dataset);
demo.addEventListener('currencyswapchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Give three distinct three-letter codes, rates per USD from 0.0001 to 100000 and a timestamp.',
    );
  const modes = input ? input.currencies : defaultModes;
  const { emit, number, pop, dispose, onClose } = studio(host, id, 'currencyswapchange');
  let index = Math.max(
    0,
    modes.findIndex((v) => v.toLowerCase() === options.mode),
  );
  let flipped = false;
  const field = captionField('Amount'),
    target = stat(''),
    note = state(''),
    headingLine = code(''),
    rates = input?.rates ?? [0.92, 0.79, 1.37];
  onClose(() => field.api.destroy());
  field.input.inputMode = 'decimal';
  field.input.value = '100';
  field.input.maxLength = 7;
  const swap = key('Reverse pair', mark('M3 7H21L17 3M21 17H3L7 21'), () => {}, 'st-icon');
  swap.onclick = () => {
    flipped = !flipped;
    pop(swap);
    show();
  };
  const group = tabbed('Currency', modes, index, (i) => {
    index = i;
    show();
  });
  function show() {
    const amount = field.input.value.trim(),
      a = flipped ? modes[index] : 'USD',
      b = flipped ? 'USD' : modes[index];
    headingLine.textContent = a + ' → ' + b;
    const rate = flipped ? 1 / rates[index] : rates[index],
      valid = /^\d+(\.\d{0,2})?$/.test(amount);
    number(target, valid ? (+amount * rate).toFixed(2) : 'N/A');
    note.textContent = valid
      ? (input?.asOf ?? 'Sample rate') + ' · ' + Number(rate.toPrecision(6))
      : 'Use a positive amount';
    emit({ from: a, to: b, rate });
  }
  field.input.oninput = show;
  host.replaceChildren(group, row(headingLine, swap), field.root, target, note);
  show();
  return { destroy: dispose };
}
