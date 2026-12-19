import { action as primary } from '../studio-action.js';
import { captionField } from '../preview-field.js';
import { h } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select } from '../studio.js';

export const id = 'paste-to-fill',
  name = 'Paste to fill',
  about = 'Read an order';
export const use =
  'Paste an order like “Flux, A3, 4 copies” into the first field. Check the extracted details and edit any value. Only matching orders fill the form.';
export const keys = [
  ['Control or Command + V', 'Paste an order'],
  ['Tab', 'Review the extracted fields'],
];
export const settings = (t) => [
  select(t, 'sample', 'Example', 'flux', ['Flux', 'Passage', 'Limen'], 'Choose a sample order.'),
  t.B('filled', 'Filled', false, 'Show the extracted values.'),
];
export const variants = [
  ['Postcard', { sample: 'limen', filled: true }],
  ['Large run', { sample: 'passage', filled: true }],
  ['Needs review', { invalid: true }],
];
export const connect = `const demo = document.querySelector('#paste-to-fill');
mount(demo, [], demo.dataset);
demo.addEventListener('orderfill', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, pop, dispose, onClose } = studio(host, id, 'orderfill');
  const sample =
    { limen: 'Limen, A6, 24 copies', passage: 'Passage, A2, 10 prints' }[options.sample] ??
    'Flux, A3, 4 copies';
  const fields = ['Paste an order', 'Print', 'Size', 'Copies'].map(captionField);
  const [source, title, size, copies] = fields.map((f) => f.input);
  title.placeholder = 'Series name';
  size.placeholder = 'A3';
  copies.placeholder = '4';
  fields.forEach((f) => onClose(() => f.api.destroy()));
  copies.inputMode = 'numeric';
  const sourceLabel = h('span', { class: 'st-sub' }, sample);
  const status = h('span', { role: 'status', class: 'st-sub' });
  const use = primary(onClose, ['Try example'], () => {
    source.value = sample;
    parse();
  });
  const clear = key('Clear order', 'Clear', () => {
    fields.forEach(({ input }) => (input.value = ''));
    status.textContent = 'Ready for an order';
    source.focus();
  });
  function parse() {
    const match = source.value
      .trim()
      .match(
        /^(.{1,60}?)\s*[,|;]\s*(A[0-6]|\d+\s*[x×]\s*\d+)\s*[,|;]\s*(\d{1,3})(?:\s*(?:copies|prints?|copy))?$/i,
      );
    if (!match || !+match[3]) {
      status.textContent = source.value ? 'Use title, size and quantity' : 'Ready for an order';
      return;
    }
    title.value = match[1].trim();
    size.value = match[2].toUpperCase();
    copies.value = String(+match[3]);
    status.textContent = '3 fields filled';
    pop(fields[1].root, 0.96);
    emit({ title: title.value, size: size.value, copies: +copies.value });
  }
  source.addEventListener('input', parse);
  source.addEventListener('paste', (e) => {
    const raw = e.clipboardData?.getData('text/plain');
    if (!raw || !/[\r\n\t]/.test(raw)) return;
    e.preventDefault();
    source.value = raw.trim().replace(/[\r\n\t]+/g, ', ');
    parse();
  });
  const labeled = (i, text) =>
    h('div', { class: 'fill-label' }, h('span', { class: 'st-sub' }, text), fields[i].root);
  host.replaceChildren(
    sourceLabel,
    fields[0].root,
    h('div', { class: 'st-grid' }, clear, use),
    labeled(1, 'Print'),
    h('div', { class: 'st-grid' }, labeled(2, 'Size'), labeled(3, 'Copies')),
    status,
  );
  source.value = options.invalid ? 'Flux, four' : String(options.filled) === 'true' ? sample : '';
  parse();
  return { destroy: dispose };
}
