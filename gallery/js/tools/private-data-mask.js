import { accepts, private_data_mask as contract } from '../contracts.js';
import { showIssue } from '../record-inputs.js';
import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, press } from '../specimen.js';
import { studio, select, row, panel, state, reveal } from '../studio.js';

export const id = 'private-data-mask',
  name = 'Private data mask',
  about = 'Hide details';
export const use =
  'Choose which details to omit from a sample message. Preview replaces those values before you share the text. The original stays in the demo.';
export const keys = [['Space or Enter', 'Activate the focused button']];
export const settings = (t) => [
  select(t, 'mode', 'Mask', 'all', ['All', 'Name', 'Email'], 'Choose the starting mask.'),
];
export const variants = [
  ['All', { mode: 'all' }],
  ['Name', { mode: 'name' }],
  ['Email', { mode: 'email' }],
];
export const connect = `const demo = document.querySelector('#private-data-mask');
mount(demo, [], demo.dataset);
demo.addEventListener('privatedatamaskchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const input = options.input;
  if (Object.hasOwn(options, 'input') && !accepts(input, contract))
    return showIssue(
      host,
      'Check the input. Use fictional values only. The browser retains the unmasked name, email and order number.',
    );

  const { emit, dispose, onClose } = studio(host, id, 'privatedatamaskchange');
  const values = input ? [input.name, input.email, input.order] : ['Mira', 'mira@example.test', '#0427'],
    labels = ['Name', 'Email', 'Order'];
  const flags = [
    [true, true, true],
    [true, false, false],
    [false, true, false],
  ][Math.max(0, ['all', 'name', 'email'].indexOf(options.mode))];
  let preview = false;
  const parts = [...values, values[2]].map(() => h('span', { class: 'sensitive' }));
  const text = h(
    'div',
    { class: 'message-text' },
    'Send the proof for ',
    parts[2],
    ' to ',
    parts[0],
    ' at ',
    parts[1],
    '. Keep ',
    parts[3],
    ' in the subject.',
  );
  const buttons = labels.map((s, i) =>
    key(
      s,
      s,
      () => {
        flags[i] = !flags[i];
        show(true);
      },
      'st-on',
    ),
  );
  const action = primary(onClose, ['Preview', 'Edit mask'], () => {
    preview = !preview;
    show(true);
  });
  const title = state('');
  const source = h('div', { class: 'message-text' });
  const compare = h('details', {}, h('summary', {}, 'Compare with original'), source);
  compare.ontoggle = () => {
    source.textContent =
      preview && compare.open
        ? 'Send the proof for ' +
          values[2] +
          ' to ' +
          values[0] +
          ' at ' +
          values[1] +
          '. Keep ' +
          values[2] +
          ' in the subject.'
        : '';
  };
  function show(send) {
    parts.forEach((el, part) => {
      const i = part === 3 ? 2 : part;
      el.textContent = flags[i] ? (preview ? '[' + labels[i] + ']' : '•••••') : values[i];
      el.classList.toggle('masked', flags[i]);
    });
    buttons.forEach((b, i) => {
      press(b, flags[i]);
      b.disabled = preview;
    });
    title.textContent = preview ? 'Redacted copy' : 'Hide selected details';
    compare.hidden = !preview;
    if (!preview) {
      compare.open = false;
      source.textContent = '';
    }
    action.say(preview ? 'Edit mask' : 'Preview');
    if (send) {
      reveal(text);
      emit({
        masked: labels.filter((s, i) => flags[i]),
        preview,
        payload: preview ? text.textContent : null,
      });
    }
  }
  host.replaceChildren(panel(title, text), compare, row(...buttons), action);
  show(false);
  return { destroy: dispose };
}
