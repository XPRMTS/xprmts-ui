import { captionField, previewField } from '../preview-field.js';
import { action as primary } from '../studio-action.js';
import { h } from '../../pieces/core.js';
import { key, choices } from '../specimen.js';
import { studio, photo, select, row, head, state } from '../studio.js';

export const id = 'newsletter-signup',
  name = 'Newsletter signup',
  about = 'Studio mail';
export const use =
  'Try a sample signup. A valid address produces a local confirmation. This demo sends no email.';
export const keys = [['Tab', 'Move to Email address.'], ['Typing', 'Type your address after choosing topics.'], ['Space or Enter', 'Choose Subscribe to check the address.']];
export const settings = (t) => [
  select(t, 'mode', 'Topic', 'prints', ['Prints', 'Sessions', 'Shows'], 'Choose the starting topic.'),
];
export const variants = [
  ['Prints', { mode: 'prints' }],
  ['Sessions', { mode: 'sessions' }],
  ['Shows', { mode: 'shows' }],
];
export const connect = `const demo = document.querySelector('#newsletter-signup');
mount(demo, pictures, demo.dataset);
demo.addEventListener('newslettersignupchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, onClose } = studio(host, id, 'newslettersignupchange');
  const topics = ['Prints', 'Sessions', 'Shows'];
  let topic = Math.max(0, ['prints', 'sessions', 'shows'].indexOf(options.mode)),
    joined = false;
  const field = captionField('Email address');
  onClose(() => field.api.destroy());
  const input = field.input;
  input.type = 'email';
  input.required = true;
  input.autocomplete = 'email';
  input.maxLength = 100;
  const note = state('Sample signup · No mail sent');
  const group = choices('Letters', topics, (i) => {
    topic = i;
    group.show(i);
  });
  const send = primary(onClose, ['Subscribe', 'Edit signup'], submit);
  function submit() {
    if (!joined && !input.validity.valid) {
      note.textContent = 'Enter a valid email address';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    joined = !joined;
    input.removeAttribute('aria-invalid');
    note.textContent = joined
      ? 'Subscribed to ' + topics[topic] + ' in this demo'
      : 'Sample signup · No mail sent';
    input.readOnly = joined;
    group.row.querySelectorAll('button').forEach((b) => (b.disabled = joined));
    send.say(joined ? 'Edit signup' : 'Subscribe');
    if (!joined) input.focus();
    emit({ topic: topics[topic], subscribed: joined });
  }
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  };
  input.oninput = () => {
    input.removeAttribute('aria-invalid');
    note.textContent = 'Sample signup · No mail sent';
  };
  host.replaceChildren(
    h('div', { class: 'st-cut mailer' }, photo(pictures[1]), head('Studio letters')),
    group.row,
    field.root,
    send,
    note,
  );
  group.show(topic);
  return { destroy: dispose };
}
